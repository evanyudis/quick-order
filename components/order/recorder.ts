"use client";

// Microphone capture. Raw PCM goes through the pure Vad state machine; each finished
// utterance is encoded as a 16 kHz WAV. MediaRecorder is avoided on purpose: restarting it
// per sentence drops the first syllable on iOS, and its containers differ per browser.

import { encodeWav, rms } from "@/lib/audio";
import { Vad } from "@/lib/vad";

export type RecorderHandlers = {
  onUtterance: (wav: Blob) => void;
  onLevel: (level: number) => void;
  onSessionEnd: () => void;
};

export type Recorder = { stop: () => void };

export class MicError extends Error {
  constructor(public reason: "denied" | "unsupported" | "failed") {
    super(reason);
  }
}

const WORKLET = `
class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(1024); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.n = 0; }
    }
    return true;
  }
}
registerProcessor("tap", Tap);
`;

/** Must be called from a user gesture (a tap), or iOS keeps the AudioContext suspended. */
export async function startRecorder(handlers: RecorderHandlers): Promise<Recorder> {
  const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC || !navigator.mediaDevices?.getUserMedia) throw new MicError("unsupported");

  const ctx = new AC(); // created synchronously, inside the tap
  void ctx.resume();

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    void ctx.close();
    throw new MicError((e as DOMException)?.name === "NotAllowedError" ? "denied" : "failed");
  }

  const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
  try {
    await ctx.audioWorklet.addModule(url);
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close();
    throw new MicError("unsupported");
  } finally {
    URL.revokeObjectURL(url);
  }

  const source = ctx.createMediaStreamSource(stream);
  const tap = new AudioWorkletNode(ctx, "tap");
  const mute = ctx.createGain(); // some engines only pull audio through nodes that reach the destination
  mute.gain.value = 0;
  source.connect(tap).connect(mute).connect(ctx.destination);

  const vad = new Vad();
  let stopped = false;

  const emit = (events: ReturnType<Vad["push"]>) => {
    for (const e of events) {
      if (e.type === "utterance") handlers.onUtterance(encodeWav(e.frames, ctx.sampleRate));
      else if (e.type === "session-end" && !stopped) handlers.onSessionEnd();
    }
  };

  tap.port.onmessage = (msg: MessageEvent<Float32Array>) => {
    if (stopped) return;
    const frame = msg.data;
    const level = rms(frame);
    handlers.onLevel(Math.min(1, level * 6));
    emit(vad.push(frame, level, (frame.length / ctx.sampleRate) * 1000));
  };

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      emit(vad.flush());
      handlers.onLevel(0);
      tap.port.onmessage = null;
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
    },
  };
}
