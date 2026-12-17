import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inspectSamples } from '../public/piano-detector.mjs';
import { newTake, registerAttack, expireTargets, summarizeTake, readTakes, saveTake, replayEvents, defaults } from './tempo.mjs';
import { suggestFingers } from './study.mjs';

const samples=n=>{
  const b=readFileSync('tests/fixtures/acoustic/'+n+'.wav');
  const start=b.indexOf('data')+8;
  return Float32Array.from(new Int16Array(b.buffer,b.byteOffset+start,72000),v=>v/32768);
};
for (const pitch of [45,48,60,66,69,84]) test('single recorded piano attack '+pitch,()=>{
  const result=inspectSamples(samples(pitch),48000);
  assert.deepEqual(result.map(e=>[e.pitch,e.uncertain]),[[pitch,false]]);
  assert.ok(Math.abs(result[0].time-.01)<.04);
});
test('noise gate, repeated attacks, custom tuning and experimental chords',()=>{
  const tone=f=>Float32Array.from({length:24000},(_,i)=>.1*Math.sin(i*2*Math.PI*f/48000));
  const a=tone(432),c=tone(261.6),e=tone(329.6);
  const silence=new Float32Array(5000);
  assert.deepEqual(inspectSamples(a.map(v=>v*.001),48000),[]);
  assert.deepEqual(inspectSamples(Float32Array.from([...a,...silence,...a]),48000,{tuning:432}).map(n=>n.pitch),[69,69]);
  assert.deepEqual(inspectSamples(c.map((v,i)=>v+e[i]),48000,{poly:true}).map(n=>n.pitch).sort(),[60,64]);
});
const groups=[[60,64,67],[60],[62],[65]].map((pitches,i)=>({at:i*500,measure:i,notes:pitches.map(pitch=>({pitch,locations:['n'+i]}))}));
const take=()=>newTake({groups,duration:2},{mode:'right',mapping:{}},120,defaults,'virtual');
test('separate pitch and timing, partial chords, tolerance edges, timestamps and uncertain readings',()=>{
  const t=take();
  const play=(pitch,ms,uncertain=false)=>registerAttack(t,groups,{pitch,uncertain},ms);
  assert.equal(play(70,-500),null);
  assert.equal(play(60,-80).status,'ok');
  assert.equal(play(64,81).status,'late');
  assert.equal(play(60,400).status,'early');
  assert.equal(play(62,1000,true).status,'uncertain');
  assert.equal(play(63,1030).status,'wrong');
  expireTargets(t,Infinity);
  assert.equal(play(65,1500).status,'ok');
  const s=summarizeTake(t);
  assert.equal(s.pitch,67); assert.equal(s.rhythm,50); assert.equal(s.incomplete,1);
  assert.equal(s.uncertain,1); assert.equal(s.missed,1); assert.equal(s.wrong,1);
  assert.equal(replayEvents(t).length,5);
  assert.equal(replayEvents(t)[0].startSeconds,-.08);
});
test('take history bounded, isolated from the score and protected against damaged data',()=>{
  const cache=new Map(),storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
  for(let i=0;i<13;i++) { const t=take();expireTargets(t,Infinity);t.summary=summarizeTake(t);saveTake(storage,'a',t); }
  assert.equal(readTakes(storage,'a').length,12);
  assert.deepEqual(readTakes(storage,'b'),[]);
  storage.setItem('piano-tempo:v1:a','broken');
  assert.throws(()=>saveTake(storage,'a',take()));
  assert.equal(storage.getItem('piano-tempo:v1:a'),'broken');
});
test('chord shape accounts for input order, held notes, rests and both hands',()=>{
  const notes=[67,60,64].map((pitch,id)=>({pitch,time:0,id,endTime:1}));
  for(const hand of ['right','left']) {
    const choices=suggestFingers(notes,hand,new Map());
    assert.equal(choices.length,2);
    for(const [g,c,e] of choices) assert.ok(hand==='right'?c<e&&e<g:c>e&&e>g);
  }
  assert.deepEqual(suggestFingers(notes,'right',new Map(),{maximum:6}),[]);
  const pins=new Map([[1,1],[3,1]]);
  assert.deepEqual(suggestFingers([...notes,{pitch:62,id:3,time:.5}],'right',pins),[]);
  assert.ok(suggestFingers([...notes,{pitch:62,id:3,time:2}],'right',pins).length);
});
test('solo microphone does not penalize the unverified pitches of a detected chord',()=>{
  const t=take();
  t.monophonic=true;
  registerAttack(t,groups,{pitch:60},10);
  expireTargets(t,Infinity);
  assert.equal(summarizeTake(t).uncertain,2);
  assert.equal(summarizeTake(t).missed,3);
  assert.equal(summarizeTake(t).incomplete,0);
});

for(const chord of [[45,60],[60,66],[60,69],[66,69],[60,66,69]]) {
  test('sustained mix of recorded notes produces no false retrigger · '+chord.join('/'),()=>{
    const notes=chord.map(samples);
    const mix=Float32Array.from(notes[0],(_,i)=>notes.reduce((sum,n)=>sum+n[i]/notes.length,0));
    const attacks=inspectSamples(mix,48000,{poly:true});
    assert.deepEqual(attacks.map(a=>a.pitch).sort((a,b)=>a-b),chord);
    assert.ok(attacks.every(a=>!a.uncertain && Math.abs(a.time)<.05));
  });
}
test('experimental pitch gate accepts a new note while the first continues',()=>{
  const wave=Float32Array.from({length:48000},(_,i)=>
    .15*Math.sin(i*2*Math.PI*261.63/48000)+(i>18000 ? .09*Math.sin(i*2*Math.PI*329.63/48000):0));
  const result=inspectSamples(wave,48000,{poly:true});
  assert.deepEqual(result.map(e=>e.pitch),[60,64]);
  assert.ok(Math.abs(result[1].time-.375)<.06);
});
