import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DOMParser } from "linkedom";
import { parseMusicXML, sourcePosition, performancePosition } from "./musicxml.js";
import { tempoClock, createPlaybackSchedule } from "./playback.js";
import { playbackMarks } from "./note-display.mjs";

globalThis.DOMParser = DOMParser;

const example = readFileSync(new URL("../public/demo.musicxml", import.meta.url), "utf8");

test("reads two-staff MusicXML with synchronized voices and chords", () => {
  const score = parseMusicXML(example);

  assert.equal(score.totalMeasures, 4);
  assert.equal(score.totalBeats, 16);
  assert.equal(score.notes.length, 22);
  assert.deepEqual(
    score.notes.filter((note) => note.startBeat === 0).map((note) => note.pitch),
    [48, 60, 64, 67]
  );
  assert.deepEqual(
    score.notes.filter((note) => note.startBeat === 12).map((note) => note.pitch),
    [48, 60, 64, 67]
  );
});

test("rejects unsupported MusicXML score-timewise documents", () => {
  assert.throws(
    () => parseMusicXML("<score-timewise version=\"4.0\"/>"),
    /score-partwise/
  );
});

test("pickup, endings, ties and tempo share a coherent performance timeline", () => {
  const score = parseMusicXML(readFileSync("tests/fixtures/repeat-tempo.musicxml","utf8"));
  assert.deepEqual(score.performance.occurrences.map(item=>item.index), [0,1,2,1,3]);
  assert.equal(score.totalBeats,3.5);
  assert.equal(score.performance.totalBeats,4.5);
  assert.deepEqual(score.performance.notes.map(note=>[note.pitch,note.startBeat,note.durationBeats]),
    [[60,0,0.5],[62,0.5,2],[62,2.5,2]]);
  assert.deepEqual(sourcePosition(score.performance,2.5),{beat:0.5,pass:2,measure:2});
  assert.equal(performancePosition(score.performance,2.5),3.5);
  const clock=tempoClock(score.performance.tempos,120);
  assert.equal(clock.secondsAt(4.5),3.25);
  assert.equal(clock.beatAt(1.75),2.5);
  assert.equal(tempoClock(score.performance.tempos,60).secondsAt(4.5),6.5);
  const resumed=createPlaybackSchedule(score.performance.notes,120,1,4.5,score.performance.tempos);
  assert.equal(resumed[0].startSeconds,0);
  assert.equal(resumed[0].endSeconds,1.25);
  const marks = playbackMarks(score.performance.notes, score.staffChannels);
  assert.deepEqual(marks.get(1).map(mark => [mark.startBeat, mark.endBeat, mark.key]),
    [[0.5,1.5,'1/0/0.000000/62'],[2.5,3.5,'1/0/0.000000/62']]);
  assert.deepEqual(marks.get(3).map(mark => [mark.startBeat, mark.endBeat]), [[3.5,4.5]]);
});
