import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteId, chordId, rectangle, intersects, toggleSelection, readAnnotations, storageKey } from './score-practice.mjs';
test('IDs distinguish duplicate pitches, voices and measures', () => {
  const chord = chordId(0, 1, '1_4', 2, 0);
  assert.notEqual(noteId(chord, 60, 0), noteId(chord, 60, 1));
  assert.notEqual(chord, chordId(0, 1, '1_4', 1, 0));
  assert.equal(chord, chordId(0, 1, '1_4', 2, 0));
});
test('reverse drag intersects only visible bounds', () => {
  const box = rectangle(50, 50, 10, 10);
  assert.ok(intersects(box, rectangle(20, 20, 30, 30)));
  assert.ok(!intersects(box, rectangle(60, 60, 70, 70)));
});
test('multiple selection toggles without mutating the prior set', () => {
  const before = new Set(['a', 'b']);
  assert.deepEqual([...toggleSelection(before, ['b', 'c'], true)], ['a','c']);
  assert.deepEqual([...before], ['a','b']);
});
test('persistence rejects malformed data and orphan references', () => {
  assert.deepEqual(readAnnotations({getItem: () => '{'}, 'x', new Map()), []);
  const records = [{id:'1',label:'A',kind:'marker',start:'a'}, {id:'2',label:'B',kind:'region',start:'a',end:'lost'}];
  assert.equal(readAnnotations({getItem:()=>JSON.stringify(records)}, 'x', new Map([['a',{}]])).length, 1);
});
test('score storage is deterministic and isolated by source', async () => {
  assert.equal(await storageKey('<a/>'), await storageKey('<a/>'));
  assert.notEqual(await storageKey('<a/>'), await storageKey('<b/>'));
});
