import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,keyName,tonality,chordName} from './harmony.mjs';
import {backing,tone,motion,progression,preset,recorder,transpose} from './improv.mjs';
import {ideas} from './study-keys.mjs';
import {empty,inventory,reconcile,validateValue} from './study-data.mjs';
import {makeArchive,readArchive} from './study-archive.mjs';

const C=tonality(0);
const run=(bars,changes={},extra=[])=>{
  const notes=bars.flatMap((pitches,i)=>pitches.map((p,j)=>({pitch:Array.isArray(p)?p[0]:p,
    startBeat:4*i+(p[1]||0),durationBeats:p[2]||4,voice:j}))).concat(extra).sort((a,b)=>a.startBeat-b.startBeat);
  const measures=bars.map((_,i)=>({startBeat:4*i,length:4,signature:changes[i]||{fifths:0,mode:'major'}}));
  return analyze({written:{notes},measures},{first:0,last:bars.length-1,start:0,end:bars.length*4,notes});
};
const I=[48,64,67],ii=[50,65,69],V=[43,59,62,65];
test('tonality, bass inversions and authentic arrival',()=>{
  const result=run([I,[48,62,65,69],[47,55,62,65],I]);
  assert.deepEqual(result.map(c=>chordName(c)),['C','Dm7/C','G7/B','C']);
  assert.deepEqual(result.map(c=>c.roman),['I','ii⁴₂','V⁶₅','I']);
  assert.match(result.at(-1).cadence,/auténtico/);
  assert.equal(keyName(result[0].global),'Do mayor');
});
test('distinguish secondary dominant, modal borrowing and written key change',()=>{
  const r=run([I,[50,54,57,60],V,[41,56,60],I,[43,59,62]],{5:{fifths:1,mode:'major'}});
  assert.equal(r[1].roman,'V⁷/V');
  assert.equal(r[3].role,'Préstamo posible');
  assert.ok(r[5].modulation);
  assert.equal(r[5].roman,'I');
});
test('arpeggio coalesces, two chords divide a measure, silences and dyads abstain',()=>{
  const r=run([[[48,0,1],[64,1,1],[67,2,1],[72,3,1]],
    [...ii.map(n=>[n,0,2]),...V.map(n=>[n,2,2])],[],[60,64],I]);
  assert.deepEqual(r.map(c=>chordName(c)),['C','Dm','G7','Silencio','Sin definir','C']);
  assert.equal(r[2].start,6);
});
test('passing tone stays outside the triad',()=>{
  const [c]=run([I],{},[60,62,64].map((pitch,i)=>({pitch,startBeat:i*.25,durationBeats:.25,voice:10})));
  assert.equal(c.ornaments[0].kind,'Nota de paso posible');
  assert.equal(c.ornaments[0].to,64);
});
test('inversions, minor key spelling, presets and unrecognized symbols',()=>{
  assert.equal(keyName(tonality(1,true)),'Do♯ menor');
  const g=tonality(7);
  const p=progression(preset('turn',g),g,'4/4');
  assert.deepEqual(p.map(c=>chordName(c)),['Am7','D7','Gmaj7','Gmaj7']);
  assert.equal(progression(preset('blues',C),C,'3/4').at(-1).end,36);
  assert.equal(progression('G7/B C',C,'6/8')[0].roman,'V⁶₅');
  for(const s of ['','G13x','constructor','Cconstructor','C '.repeat(65)])assert.deepEqual(progression(s,C,'4/4'),[]);
});
test('motion suggestions, colors, transposition leave the source untouched',()=>{
  const r=run([V,I]),copy=structuredClone(r);
  assert.deepEqual(motion(...r).map(m=>m.distance),[0,1,-2,-1]);
  assert.deepEqual([60,62,71,61].map(n=>tone(r[1],n)),['chord','color','scale','outside']);
  assert.equal(chordName(transpose(r,2)[0]),'A7');
  assert.deepEqual(r,copy);
});
test('patterns stay inside the passage, original clips held left note',()=>{
  const p=run([I,ii,V]).slice(1);
  const part={notes:[{pitch:40,staff:2,part:'P1',startBeat:2,durationBeats:16},{pitch:72,staff:1,part:'P1',startBeat:6,durationBeats:1}]};
  assert.deepEqual(backing(p,'left',part,{'P1/2':'left'},2),[{pitch:42,startBeat:0,durationBeats:8}]);
  for(const id of ['bass','block','voices','rhythm','arp','original']){
    const notes=backing(p,id,part);
    assert.ok(notes.length&&notes.every(n=>n.startBeat>=0&&n.startBeat+n.durationBeats<=8));
  }
});
test('recorded chords close held notes at stop and ignore key repeat',()=>{
  const r=recorder(120);
  for(const pitch of [60,60,64])r.add({pitch,type:'noteon',time:200});
  r.add({pitch:60,type:'noteoff',time:700});
  assert.deepEqual(r.finish(1200),[{pitch:60,startBeat:0,durationBeats:1},{pitch:64,startBeat:0,durationBeats:2}]);
});
test('cadential functions survive all twelve major and minor transpositions',()=>{
  for(let fifths=-5;fifths<=6;fifths++)for(const minor of [false,true]){
    const signature={fifths,mode:minor?'minor':'major'};
    const root=((7*fifths+(minor?9:0))%12+12)%12;
    const tonic=[48+root,60+root+(minor?3:4),67+root];
    const chords=run([V.map(n=>n+root),tonic],{0:signature,1:signature});
    assert.equal(chords[0].global.root,root);
    assert.equal(chords[0].global.minor,minor);
    assert.deepEqual(chords.map(c=>c.roman),['V⁷',minor?'i':'I']);
  }
});
test('retained bass determines inversion inside a clipped selection',()=>{
  const notes=[{pitch:48,startBeat:0,durationBeats:4},{pitch:65,startBeat:2,durationBeats:2},{pitch:69,startBeat:2,durationBeats:2}];
  const [chord]=analyze({written:{notes},measures:[{startBeat:0,length:4,signature:{fifths:0,mode:'major'}}]},
    {first:0,last:0,start:2,end:3,notes});
  assert.equal(chordName(chord),'F/C');
  assert.deepEqual(backing([chord],'original',{notes}).map(n=>n.durationBeats),[1,1,1]);
});
test('symmetric diminished seventh exposes alternatives and no false certainty',()=>{
  const [ambiguous]=run([[47,62,65,68],I]);
  assert.ok(ambiguous.options.length);
  assert.notEqual(ambiguous.confidence,'Alta');
});
test('recording is bounded and ignores a repeated release',()=>{
  const r=recorder(60);
  for(let i=0;i<4096;i++){
    r.add({pitch:62,type:'noteon',time:2*i});
    r.add({pitch:62,type:'noteoff',time:2*i+1});
  }
  assert.equal(r.add({pitch:64,type:'noteon',time:9999}),false);
  assert.equal(r.finish(10000).length,4096);
});
test('portable ideas round trip, deduplicate, require conflict resolution and validate',async()=>{
  const r={id:'one',date:1,name:'Tarde',origin:null,context:'Dm G7 C',bpm:72,notes:[{pitch:72,startBeat:0,durationBeats:1}]};
  const data=empty();
  data.values[ideas]=JSON.stringify([r]);
  const files=await makeArchive(data,[],5);
  const restored=await readArchive(files.map(p=>p.blob),[]);
  assert.deepEqual(data,restored);
  assert.equal(inventory(restored,[]).counts.ideas,1);
  assert.equal(reconcile(data,restored).duplicates,1);
  restored.values[ideas]=JSON.stringify([{...r,name:'Otra'}]);
  assert.equal(reconcile(data,restored).conflicts.length,1);
  for(const bad of [{pitch:-1},{durationBeats:0},{startBeat:null},{extra:true}]){
    assert.throws(()=>validateValue(ideas,JSON.stringify([{...r,notes:[{...r.notes[0],...bad}]}])));
  }
});
