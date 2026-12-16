import test from 'node:test';
import assert from 'node:assert/strict';
import { measureRange, nextRound, passage, suggestFingers, troubleMap } from './study.mjs';
import { parseNotebookBackup } from './score-practice.mjs';
import { WebAudioTransport } from './playback.js';

const measures = [{ startBeat: 0, length: .25 }, { startBeat: .25, length: 4 }, { startBeat: 4.25, length: 3 }];
const range = passage(measures, 1, 0);
const success = { clean: 4, total: 4, errors: 0, skipped: 0 };

test('reverse range includes a pickup and excludes the next attack', () => {
  assert.deepEqual(range, { start: 0, end: 4.25, label: 'Compases 1–2' });
  assert.deepEqual(measureRange(measures, range), [0, 1]);
  assert.deepEqual(measureRange(measures, {start:.25, end:4.250000001}), [1, 1]);
});
test('only three clean rounds expand, capped by the score and tempo limits', () => {
  const grow = (result, streak, tempo, region) => nextRound(result, streak, tempo, true, measures, region);
  assert.deepEqual(grow(success, 1, 70, range), { streak: 2, bpm: 70, region: range });
  const third = grow(success, 2, 218, range);
  assert.deepEqual(third, { streak: 0, bpm: 220, region: passage(measures, 0, 2) });
  assert.deepEqual(grow(success, 2, 220, third.region), third);
  assert.deepEqual(grow({ ...success, clean: 2, errors: 1, skipped: 1 }, 2, 32, range),
    { streak: 0, bpm: 30, region: range });
});
test('difficulty distinguishes omissions from wrong notes per hand', () => {
  const record = mode => ({ context: { mode }, summary: { trouble: [{measure: 1, errors: 2, skipped: 1}] } });
  assert.deepEqual(troubleMap([record('left'),record('right'),record('left')], 'left').get(1), { errors: 4, skipped: 2 });
});
test('fingering respects fixed digits, direction, polyphony and impossible pins', () => {
  const notes = [60,62,64,65].map((pitch, time) => ({pitch, time, id:String(time)}));
  for (const hand of ['right','left']) {
    const choices = suggestFingers(notes, hand, new Map([['1','3']]));
    assert.equal(choices.length, 2);
    assert.ok(choices.every(path => path[1] === 3));
    assert.equal(choices[0][0] < choices[0][1], hand === 'right');
  }
  assert.deepEqual(suggestFingers(notes, 'right', new Map([['1',3],['2',3]])), []);
  assert.deepEqual(suggestFingers([notes[0],notes[0]], 'right', new Map()), []);
});
test('notebook backup retains marks, hands and existing records, rejecting unknown styles', () => {
  const targets = new Map([['m/0', {time:0}]]);
  const record = {id:'1',kind:'marker',start:'m/0',end:'m/0',label:'Entrada'};
  const read = props => parseNotebookBackup(JSON.stringify({version:1,format:'piano-notebook',scoreKey:'x',
    records:[{...record,...props}]}), 'x', targets)[0];
  assert.equal(read({}).label,'Entrada');
  assert.equal(read({hand:'left',kind:'region'}).hand,'left');
  assert.equal(read({symbol:'arrow',color:'amber'}).color,'amber');
  assert.throws(()=>read({symbol:'bad'}));
});
test('echo clock rewinds silently, ends after a pair or loops back into sound', () => {
  const audio = Object.assign(new WebAudioTransport(), { playing:true, context:{currentTime:0}, startedAt:0,
    echo:true, initialSilent:0, loopDuration:4, firstDuration:4, loopStart:3, fromBeat:3, totalBeats:7,
    clock:{secondsAt:b=>b,beatAt:t=>t} });
  for (const [time, beat, silent] of [[0,3,false],[3,6,false],[4,3,true],[7,6,true],[8,7,false]]) {
    audio.context.currentTime = time;
    assert.equal(audio.currentPosition(),beat);
    assert.equal(audio.silent,silent);
  }
  audio.repeat = true;
  assert.equal(audio.currentPosition(),3);
});
