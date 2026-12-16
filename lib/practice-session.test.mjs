import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from 'linkedom';
import { parseMusicXML } from './musicxml.js';
import { inferHands } from './hands.mjs';
import { practiceGroups, startPractice, practiceInput, skipPractice } from './practice-session.mjs';
globalThis.DOMParser = DOMParser;
const load = file => parseMusicXML(readFileSync(file, 'utf8'));
const groups = (score, mode = 'both', start = 0, end = score.performance.totalBeats) =>
  practiceGroups(score.performance, score.staffChannels, inferHands(score.staffChannels), mode, start, end);
test('partial chords, wrong notes and held keys do not consume future attacks', () => {
  const score = load('public/demo.musicxml');
  let state = startPractice(groups(score, 'right'));
  const input = (pitch, type = 'noteon') => { state = practiceInput(state, { pitch, type }); };
  input(61); assert.equal(state.index, 0); assert.equal(state.wrong.pitch, 61);
  input(60); input(64); assert.equal(state.index, 0);
  input(67); assert.equal(state.index, 1); assert.equal(state.correct.length, 3);
  input(60); assert.equal(state.index, 1);
  state = skipPractice(state); assert.equal(state.index, 2); assert.equal(state.skipped, 1);
});
test('ties across repeats require one attack per tied chain and region boundary is playable', () => {
  const score = load('tests/fixtures/repeat-tempo.musicxml');
  assert.deepEqual(groups(score).map(group => group.beat), [0, .5, 2.5]);
  assert.equal(groups(score)[1].notes[0].locations.length, 2);
  assert.equal(groups(score, 'both', 1, 2)[0].beat, 1);
});
