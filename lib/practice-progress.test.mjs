import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from 'linkedom';
import { parseMusicXML } from './musicxml.js';
import { inferHands } from './hands.mjs';
import { practiceGroups, startPractice, practiceInput, skipPractice } from './practice-session.mjs';
import { practiceRecord, practiceSummary, restorePractice, readProgress, saveProgress, progressKey, scopeKey } from './practice-progress.mjs';

globalThis.DOMParser = DOMParser;
const score = parseMusicXML(readFileSync('public/demo.musicxml', 'utf8'));
const mapping = inferHands(score.staffChannels);
const context = { mode: 'right', mapping, region: null };
const groups = practiceGroups(score.performance, score.staffChannels, mapping, 'right', 0, score.performance.totalBeats);
const tap = (state, pitch) => practiceInput(practiceInput(state, { type: 'noteon', pitch }), { type: 'noteoff', pitch });
const memory = () => {
  const data = new Map();
  return { getItem: key => data.get(key) || null, setItem: (key, value) => data.set(key, value) };
};

test('partial chord resumes without held keys; errors and omissions remain distinct', () => {
  let state = startPractice(groups);
  state = tap(state, 61);
  state = tap(state, 60);
  const saved = practiceRecord(state, context);
  state = restorePractice(groups, JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(state.accepted, [60]);
  assert.deepEqual(state.held, []);
  assert.equal(state.correct.length, 1);
  state = tap(tap(state, 64), 67);
  state = skipPractice(state);
  const result = practiceSummary(state);
  assert.equal(result.errors, 1);
  assert.equal(result.solved, 1);
  assert.equal(result.clean, 0);
  assert.equal(result.skipped, 1);
  assert.equal(result.trouble[0].measure, 0);
  assert.equal(restorePractice(groups, practiceRecord(state, context)).index, 2);
});

test('progress merges attempts and scopes without touching notebook, XML or listening position', () => {
  const storage = memory();
  storage.setItem('piano-practice:v1:score', 'existing notebook');
  storage.setItem('piano-session:v1:score', 'existing position');
  const first = practiceRecord(tap(startPractice(groups), 61), context);
  const second = practiceRecord(startPractice(groups), { ...context, mode: 'left' });
  saveProgress(storage, 'score', first);
  saveProgress(storage, 'score', second);
  saveProgress(storage, 'score', { ...first, status: 'ended' });
  assert.equal(readProgress(storage, 'score').length, 2);
  assert.equal(readProgress(storage, 'other').length, 0);
  assert.equal(storage.getItem('piano-practice:v1:score'), 'existing notebook');
  assert.equal(storage.getItem('piano-session:v1:score'), 'existing position');
  assert.notEqual(scopeKey(first.context), scopeKey(second.context));
  assert.notEqual(scopeKey(context), scopeKey({ ...context, region: { start: 0, end: 4 } }));
  assert.equal(scopeKey(context), scopeKey({ ...context, mapping: Object.fromEntries(Object.entries(mapping).reverse()) }));
});

test('corrupt progress is never silently overwritten and mismatched checkpoints cannot resume', () => {
  const storage = memory();
  storage.setItem(progressKey('score'), '{broken');
  const saved = practiceRecord(startPractice(groups), context);
  assert.throws(() => saveProgress(storage, 'score', saved));
  assert.equal(storage.getItem(progressKey('score')), '{broken');
  assert.equal(restorePractice(groups.slice(1), saved), null);
  assert.equal(restorePractice(groups, { ...saved, accepted: [127] }), null);
  assert.equal(restorePractice(groups, { ...saved, index: 3 }), null);
});

test('held wrong keys count once and completed attempts cannot be resumed', () => {
  let state = startPractice(groups.slice(0, 1));
  state = practiceInput(state, { type: 'noteon', pitch: 61 });
  state = practiceInput(state, { type: 'noteon', pitch: 61 });
  assert.equal(practiceSummary(state).errors, 1);
  for (const pitch of [60, 64, 67]) state = tap(state, pitch);
  const record = practiceRecord(state, context);
  assert.equal(record.status, 'completed');
  assert.equal(restorePractice(groups.slice(0, 1), record), null);
});

test('repeat recovery clears previous-pass green notes and retains errors by written measure', () => {
  const repeated = parseMusicXML(readFileSync('tests/fixtures/repeat-tempo.musicxml', 'utf8'));
  const items = practiceGroups(repeated.performance, repeated.staffChannels, inferHands(repeated.staffChannels), 'both', 0, repeated.performance.totalBeats);
  let state = tap(tap(startPractice(items), 60), 62);
  assert.equal(state.index, 2);
  assert.deepEqual(state.correct, []);
  state = restorePractice(items, practiceRecord(state, { mode: 'both', mapping: inferHands(repeated.staffChannels), region: null }));
  assert.deepEqual(state.correct, []);
  assert.equal(state.index, 2);
});
