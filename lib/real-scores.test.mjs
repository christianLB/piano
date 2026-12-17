import { createPlan, newTake, registerAttack, expireTargets, summarizeTake, defaults } from './tempo.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from 'linkedom';
import { parseMusicXML, sourcePosition } from './musicxml.js';
import { catalog } from './library.mjs';
import { inferHands } from './hands.mjs';
import { practiceGroups } from './practice-session.mjs';
import { playbackMarks } from './note-display.mjs';
globalThis.DOMParser = DOMParser;
const read = name => parseMusicXML(readFileSync('tests/fixtures/real/' + name, 'utf8'));
const range = (a,b) => Array.from({length:b-a+1},(_,i)=>a+i);

test('Clementi repeats measures 1–15 and 16–38 exactly twice', () => {
  const score = read('MuzioClementi_SonatinaOpus36No1_Part1.xml');
  assert.deepEqual(score.performance.occurrences.map(item=>item.index+1),
    [...range(1,15),...range(1,15),...range(16,38),...range(16,38)]);
  const second = score.performance.occurrences[15];
  assert.equal(sourcePosition(score.performance,second.startBeat).beat,0);
  assert.equal(sourcePosition(score.performance,second.startBeat).pass,2);
});
test('Saltarello follows first and second endings over two repeat sections', () => {
  const score = read('Saltarello.xml');
  assert.deepEqual(score.performance.occurrences.map(item=>item.index+1),
    [...range(1,8),...range(1,6),9,10,...range(11,20),...range(11,18),21,22]);
});
test('Bach ties reduce attacks and preserve a sustained duration', () => {
  const file=readFileSync('tests/fixtures/real/JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml','utf8');
  const xml=new DOMParser().parseFromString(file,'application/xml');
  const pitched=[...xml.querySelectorAll('note')].filter(note=>note.querySelector('pitch'));
  const stops=pitched.filter(note=>note.querySelector('tie[type="stop"]'));
  const score=parseMusicXML(file);
  assert.equal(score.notes.length,pitched.length-stops.length);
  assert.ok(score.notes.some(note=>note.durationBeats >= 4));
});
test('Schumann pickup uses the encoded quarter beat', () => {
  const score=read('Dichterliebe01.xml');
  assert.equal(score.measures[0].length,0.25);
  assert.equal(score.measures[1].startBeat,0.25);
});

// Written measures, attacks after merging ties, played measures including
// repeats, first right and left hand chords in MIDI pitch numbers.
const scores = [
  ['mozart-k545', 73, 1271, 146, [72], [60]],
  ['moonlight', 69, 1168, 69, [56], [37, 49]],
  ['chopin', 26, 598, 26, [59], [55, 59, 64]],
  ['melodie', 20, 256, 24, [76], [60]],
  ['arabesque', 33, 283, 55, [69], [57, 60, 64]],
  ['satie', 47, 282, 78, [78], [43]],
  ['clementi-3', 64, 1047, 64, [79], [64]],
];
for (const [id, measures, attacks, played, right, left] of scores) {
  test(`${id} preserves the written score, repetitions and first attacks for each hand`, () => {
    const entry = catalog.find(item => item.id === id);
    const score = entry.file ? read(entry.file) : parseMusicXML(readFileSync('public' + entry.url, 'utf8'));
    assert.equal(score.totalMeasures, measures);
    assert.equal(score.notes.length, attacks);
    assert.equal(score.performance.occurrences.length, played);
    const mapping = inferHands(score.staffChannels);
    for (const [hand, pitches] of [['right', right], ['left', left]]) {
      const groups = practiceGroups(score.performance, score.staffChannels, mapping, hand, 0, score.performance.totalBeats);
      assert.deepEqual(groups[0].notes.map(note => note.pitch), pitches);
    }
    if (id === 'moonlight') {
      // Triplet arithmetic once yielded -0.000000 for this C-sharp.
      const marks = playbackMarks(score.notes, score.staffChannels);
      assert.ok(marks.get(66).some(mark => mark.key === '66/1/0.000000/37'));
    }
  });
}

test('Beethoven Op. 98 keeps the vocal part out of both piano hands and reports unsupported notation', () => {
  const score = read('Beethoven_AnDieFerneGeliebte.xml');
  const mapping = inferHands(score.staffChannels);
  assert.deepEqual(Object.values(mapping), ['other', 'right', 'left']);
  const groups = practiceGroups(score.written, score.staffChannels, mapping, 'both', 0, score.totalBeats);
  assert.ok(groups.length > 0);
  assert.ok(groups.every(group => group.notes.every(note => note.staff > 0)));
  assert.ok(score.warnings.some(warning => warning.includes('pedal')));
  assert.ok(score.warnings.some(warning => warning.includes('adorno')));
});

for (const entry of catalog) test('tempo plan and perfect first passage · '+entry.id,()=>{
  const score=entry.file?read(entry.file):parseMusicXML(readFileSync('public'+entry.url,'utf8'));
  const mapping=inferHands(score.staffChannels);
  for (const mode of new Set(['both',...Object.values(mapping).filter(m=>m!=='other')])) {
    const context={mapping,mode,region:null};
    const settings={...defaults,backing:35,subdivision:2};
    const plan=createPlan(score,context,96,settings);
    assert.ok(plan.groups.length>0 && plan.duration>0);
    assert.ok(plan.events.every((e,i)=>Number.isFinite(e.startSeconds) && (!i || e.startSeconds>=plan.events[i-1].startSeconds)));
    assert.equal(plan.events.filter(e=>e.startSeconds<0).length,4);
    assert.ok(plan.groups.every(g=>g.at>=0 && g.at<=plan.duration*1000+.5 && score.measures[g.measure]));
    const bar=score.measures[plan.groups[0].measure];
    context.region={start:bar.startBeat,end:bar.startBeat+bar.length};
    const short=createPlan(score,context,96,settings);
    const take=newTake(short,context,96,settings,'virtual');
    assert.ok(take.targets.length>0);
    for(const n of take.targets) registerAttack(take,short.groups,{pitch:n.pitch},n.at);
    expireTargets(take,Infinity);
    assert.equal(summarizeTake(take).clean,true);
  }
});
