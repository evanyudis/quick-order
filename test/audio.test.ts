import assert from "node:assert/strict";
import { test } from "node:test";
import { downsample, encodeWav, rms, STT_RATE } from "@/lib/audio";
import { Vad } from "@/lib/vad";

const FRAME_MS = 32;
const frame = (amp: number) => new Float32Array(512).fill(amp);

function feed(vad: Vad, pattern: [amp: number, ms: number][]) {
  const events: ReturnType<Vad["push"]> = [];
  for (const [amp, ms] of pattern) {
    for (let t = 0; t < ms; t += FRAME_MS) events.push(...vad.push(frame(amp), rms(frame(amp)), FRAME_MS));
  }
  return events;
}

test("encodeWav writes a 16 kHz mono PCM16 header and downsamples", async () => {
  const wav = encodeWav([new Float32Array(48000).fill(0.5)], 48000);
  const view = new DataView(await wav.arrayBuffer());
  assert.equal(String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3)), "RIFF");
  assert.equal(view.getUint32(24, true), STT_RATE);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(40, true), STT_RATE * 2, "one second of 16-bit samples");
  assert.equal(wav.type, "audio/wav");
});

test("downsample keeps short or already-low-rate input as is", () => {
  const input = new Float32Array([0.1, 0.2]);
  assert.equal(downsample(input, 16000), input);
});

test("a pause closes the utterance and keeps pre-roll", () => {
  const vad = new Vad();
  const events = feed(vad, [[0.001, 500], [0.2, 1200], [0.001, 900]]);
  const utterances = events.filter((e) => e.type === "utterance");
  assert.equal(utterances.length, 1);
  const frames = (utterances[0] as { frames: Float32Array[] }).frames;
  assert.ok(frames.length * FRAME_MS >= 1200, "speech plus pre-roll is kept");
  assert.ok(frames[0][0] < 0.01, "starts with the quiet pre-roll, so the first syllable survives");
});

test("two sentences separated by a pause become two utterances", () => {
  const vad = new Vad();
  const events = feed(vad, [[0.001, 300], [0.2, 1000], [0.001, 800], [0.2, 1000], [0.001, 800]]);
  assert.equal(events.filter((e) => e.type === "utterance").length, 2);
});

test("a short blip is discarded, not sent", () => {
  const vad = new Vad();
  const events = feed(vad, [[0.001, 300], [0.2, 250], [0.001, 900]]);
  assert.equal(events.filter((e) => e.type === "utterance").length, 0);
  assert.equal(events.filter((e) => e.type === "discard").length, 1);
});

test("a breath inside a sentence does not split it", () => {
  const vad = new Vad();
  const events = feed(vad, [[0.001, 300], [0.2, 600], [0.001, 400], [0.2, 700], [0.001, 900]]);
  assert.equal(events.filter((e) => e.type === "utterance").length, 1);
});

test("long silence after speech ends the session", () => {
  const vad = new Vad();
  const events = feed(vad, [[0.001, 300], [0.2, 1000], [0.001, 4000]]);
  assert.equal(events.filter((e) => e.type === "session-end").length >= 1, true);
});

test("an utterance is force-cut at the maximum length", () => {
  const vad = new Vad({ maxUtteranceMs: 3000 });
  const events = feed(vad, [[0.001, 300], [0.2, 4000]]);
  assert.equal(events.filter((e) => e.type === "utterance").length >= 1, true);
});

test("stopping mid-sentence flushes what was said", () => {
  const vad = new Vad();
  feed(vad, [[0.001, 300], [0.2, 1500]]);
  assert.equal(vad.flush()[0].type, "utterance");
});
