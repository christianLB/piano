import assert from "node:assert/strict";
import { test } from "node:test";
import { createPlaybackSchedule, WebAudioTransport } from "./playback.js";

test("maps beats to seconds without changing a chord's onset", () => {
  const result = createPlaybackSchedule([
    { pitch: 60, startBeat: 0, durationBeats: 2 },
    { pitch: 64, startBeat: 0, durationBeats: 1 },
    { pitch: 67, startBeat: 2, durationBeats: 1 },
  ], 120);
  assert.deepEqual(result, [
    { pitch: 60, startSeconds: 0, endSeconds: 1 },
    { pitch: 64, startSeconds: 0, endSeconds: 0.5 },
    { pitch: 67, startSeconds: 1, endSeconds: 1.5 },
  ]);
});

test("resuming after pause preserves a note already sounding", () => {
  assert.deepEqual(createPlaybackSchedule([
    { pitch: 60, startBeat: 0, durationBeats: 3 },
    { pitch: 62, startBeat: 1, durationBeats: 1 },
  ], 60, 1.5), [
    { pitch: 60, startSeconds: 0, endSeconds: 1.5 },
    { pitch: 62, startSeconds: 0, endSeconds: 0.5 },
  ]);
});

test("rejects an invalid tempo", () => {
  assert.throws(() => createPlaybackSchedule([], 0), /Tempo inválido/);
});

test("region clips sustained notes and excludes onsets at the end", () => {
  assert.deepEqual(createPlaybackSchedule([
    { pitch: 60, startBeat: 0, durationBeats: 8 },
    { pitch: 62, startBeat: 4, durationBeats: 1 },
  ], 120, 2, 4), [{ pitch: 60, startSeconds: 0, endSeconds: 1 }]);
});

test("stop cancels a pending AudioContext resume", async () => {
  let resume;
  const previous = globalThis.window;
  globalThis.window = { AudioContext: class {
    resume() { return new Promise(resolve => { resume = resolve; }); }
    createOscillator() { throw new Error("Audio must not start after stop"); }
  }};
  try {
    const transport = new WebAudioTransport(() => {}, () => {});
    const pending = transport.play([{pitch:60,startBeat:0,durationBeats:1}], 4, 120);
    transport.stop();
    resume();
    assert.equal(await pending, false);
    assert.equal(transport.playing, false);
  } finally { globalThis.window = previous; }
});
