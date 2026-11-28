// Voice activity detection as a pure state machine, so utterance cutting can be tested without a microphone.
// Feed it one frame at a time; it says when an utterance starts, ends, or the whole session has gone quiet.

export type VadConfig = {
  /** Silence that closes an utterance. */
  pauseMs: number;
  /** Silence after the last speech that ends the session. */
  sessionEndMs: number;
  /** Speech shorter than this is noise or a cough and is dropped. */
  minSpeechMs: number;
  /** Hard cap per utterance (the server rejects longer audio). */
  maxUtteranceMs: number;
  /** Audio kept from before speech was detected, so the first syllable survives. */
  preRollMs: number;
};

export const DEFAULT_VAD: VadConfig = { pauseMs: 700, sessionEndMs: 3000, minSpeechMs: 800, maxUtteranceMs: 14000, preRollMs: 300 };

export type VadEvent =
  | { type: "utterance"; frames: Float32Array[] }
  | { type: "discard" }
  | { type: "session-end" };

export class Vad {
  private cfg: VadConfig;
  private floor = 0.004;
  private preRoll: { frame: Float32Array; ms: number }[] = [];
  private buffer: Float32Array[] = [];
  private speaking = false;
  private speechMs = 0;
  private silenceMs = 0;
  private utteranceMs = 0;
  private heardAnything = false;
  private idleMs = 0;

  constructor(cfg: Partial<VadConfig> = {}) {
    this.cfg = { ...DEFAULT_VAD, ...cfg };
  }

  get inSpeech() {
    return this.speaking;
  }

  /** `level` is the frame RMS, `ms` its duration. Returns events in order. */
  push(frame: Float32Array, level: number, ms: number): VadEvent[] {
    const events: VadEvent[] = [];
    const threshold = Math.max(0.015, this.floor * 3.5);
    const voiced = level > threshold;

    if (!this.speaking) {
      // Track the room's noise floor only while nobody is talking.
      this.floor = this.floor * 0.97 + level * 0.03;
      this.preRoll.push({ frame, ms });
      let total = this.preRoll.reduce((n, p) => n + p.ms, 0);
      while (total > this.cfg.preRollMs && this.preRoll.length > 1) total -= this.preRoll.shift()!.ms;

      if (voiced) {
        this.speaking = true;
        this.buffer = this.preRoll.map((p) => p.frame);
        this.preRoll = [];
        this.speechMs = ms;
        this.silenceMs = 0;
        this.utteranceMs = total;
        this.heardAnything = true;
        this.idleMs = 0;
      } else {
        this.idleMs += ms;
        // No speech at all for a while: give up on the session instead of listening forever.
        if (this.idleMs >= (this.heardAnything ? this.cfg.sessionEndMs : this.cfg.sessionEndMs * 2)) {
          this.idleMs = 0;
          events.push({ type: "session-end" });
        }
      }
      return events;
    }

    this.buffer.push(frame);
    this.utteranceMs += ms;
    if (voiced) {
      this.speechMs += ms;
      this.silenceMs = 0;
    } else {
      this.silenceMs += ms;
    }

    if (this.silenceMs >= this.cfg.pauseMs || this.utteranceMs >= this.cfg.maxUtteranceMs) {
      events.push(this.close());
    }
    return events;
  }

  /** Called when the user stops the session: emit what is buffered. */
  flush(): VadEvent[] {
    return this.speaking ? [this.close()] : [];
  }

  private close(): VadEvent {
    const frames = this.buffer;
    const long = this.speechMs >= this.cfg.minSpeechMs;
    this.buffer = [];
    this.speaking = false;
    this.speechMs = 0;
    this.silenceMs = 0;
    this.utteranceMs = 0;
    this.idleMs = 0;
    return long ? { type: "utterance", frames } : { type: "discard" };
  }
}
