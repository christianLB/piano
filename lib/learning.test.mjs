import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DOMParser} from 'linkedom';
import {parseMusicXML} from './musicxml.js';
import {inferHands} from './hands.mjs';
import {musicSession,practiceScope,practicePlan,routeNote,excerpt} from './music-session.mjs';
import {startPractice,practiceInput,skipPractice} from './practice-session.mjs';
import {practiceRecord} from './practice-progress.mjs';
import {createPlan,newTake,defaults} from './tempo.mjs';
import {evidence,digest,nextReview} from './learning.mjs';

globalThis.DOMParser=DOMParser;
const score=parseMusicXML(readFileSync('public/demo.musicxml','utf8'));
const context={mode:'right',region:null,mapping:inferHands(score.staffChannels)};
const {groups}=practicePlan(score,context);
const links=(items=groups)=>new Map(items.flatMap(g=>g.notes.flatMap(n=>n.locations.map(k=>[k,1]))));
function take(id=1) {
  const plan=createPlan(score,context,80,defaults);
  const t=newTake(plan,context,80,defaults,'virtual');
  t.id='timed'+id;t.date=id;
  t.targets.forEach(x=>x.status='ok');
  return t;
}
const free=()=>practiceRecord(skipPractice(practiceInput(startPractice(groups),{type:'noteon',pitch:61})),context);
const report=(records,locations=links())=>digest(evidence(score,records,locations),'right');

test('free sessions require neither a MusicXML nor a dummy edition',()=>{
  const empty=musicSession();
  assert.equal(empty.material,null);
  assert.equal(practiceScope(empty),null);
  assert.equal(excerpt(score,empty),null);
});
test('selection snapshots omit DOM and retain the original written range',()=>{
  const selection=[{time:0,endTime:1,id:'a',elements:[{}],measureIndex:0}];
  const session=musicSession({hash:'x',selection,hands:context,pass:2,bpm:92,zoom:115});
  selection[0].time=5;
  assert.equal(session.pass,2);assert.equal(session.selection[0].elements,undefined);
  assert.deepEqual(practiceScope(session),context);
  assert.equal(excerpt(score,session).start,0);
  assert.equal(excerpt(score,session).end,1);
});
test('one input goes to only one activity and uncertain events never score at my pace',()=>{
  const got=[];
  const event={type:'noteon',time:4,pitch:61,source:'virtual'};
  const handlers={source:'virtual',observe:()=>got.push('observe'),practice:()=>got.push('score')};
  for(const activity of ['learn','compose','improvise','practice'])routeNote(event,{...handlers,activity});
  routeNote({...event,source:'mic'},{...handlers,activity:'practice'});
  routeNote({...event,uncertain:true},{...handlers,activity:'practice'});
  routeNote({...event,uncertain:true},{...handlers,activity:'practice',timed:e=>got.push(e.uncertain)});
  assert.deepEqual(got,['observe','observe','observe','score',true]);
});
test('pending chords are not counted as clean, duplicate attempt ID is counted only once',()=>{
  const partial=practiceRecord(practiceInput(startPractice(groups),{type:'noteon',pitch:60}),context);
  const r=free(), summary=report([r,r,partial]);
  assert.equal(summary.total.positions,1);
  assert.equal(summary.total.skipped,1);assert.equal(summary.total.errors,1);
  assert.equal(nextReview(summary,32).speed,30);
});
test('exclude unmapped, ambiguous or stale positions, never create a correction for them',()=>{
  const noCursor=evidence(score,[free()],links(),{cursorBeats:new Set()});
  assert.equal(digest(noCursor,'right').total.excluded,1);
  assert.equal(nextReview(digest(noCursor,'right'),80),null);
  for(const size of [0,2]){
    const map=links();map.set(groups[0].notes[0].locations[0],size);
    const result=report([free()],map);
    assert.equal(result.total.excluded,1);assert.equal(result.total.errors,0);
    assert.equal(nextReview(result,80),null);
  }
  const bad=take();bad.targets[0].locations=['absent'];
  const old=free();old.summary.total++;
  assert.equal(report([bad,old]).unresolved,2);
});
test('chords count once and uncertain pitches suppress incorrect, missed and mistimed attacks in that group',()=>{
  const r=take();
  r.targets[0].status='uncertain';r.targets[1].status='miss';r.targets[2].status='early';
  r.played=[{index:0,status:'wrong'}];
  const data=report([r]);
  assert.equal(data.total.positions,groups.length-1);
  assert.equal(data.total.excluded,1);
  assert.equal(data.trouble.size,0);
  r.targets[0].status='late';
  const after=report([r]);
  assert.equal(after.total.positions,groups.length);
  assert.equal(after.total.clean,groups.length-1);
  assert.deepEqual([after.total.late,after.total.early,after.total.errors,after.total.skipped],[1,1,1,1]);
  assert.equal(nextReview(after,110).speed,76);
});
test('hand, staff assignment, region and type filters operate on the original timeline',()=>{
  const r=take(), data=evidence(score,[r,free()],links());
  assert.equal(digest(data,'left').total.positions,0);
  assert.equal(digest(data,'right',null,'all',{}).total.positions,0);
  assert.equal(digest(data,'right',{start:0,end:groups[1].beat},'timed').total.positions,1);
  assert.equal(digest(data,'right',{start:groups[1].beat,end:999},'free').total.positions,0);
});
test('repeated passages keep distinct passes even at the same written location',()=>{
  const original=score.written;
  const length=original.totalBeats;
  const repeat={...score,performance:{...original,totalBeats:length*2,
    occurrences:[...original.occurrences,...original.occurrences.map(o=>({...o,startBeat:o.startBeat+length,pass:2}))],
    notes:[...original.notes,...original.notes.map(n=>({...n,startBeat:n.startBeat+length,segments:n.segments.map(s=>({...s,startBeat:s.startBeat+length,endBeat:s.endBeat+length}))}))]}};
  const items=practicePlan(repeat,context).groups;
  let state=startPractice(items);
  for(const _ of items)state=skipPractice(state);
  const rows=evidence(repeat,[practiceRecord(state,context)],links(items)).rows;
  assert.deepEqual(rows.filter(r=>r.measure===0).map(r=>r.pass),[2,1]);
  assert.equal(rows.reduce((n,r)=>n+r.skipped,0),items.length);
});
test('three distinct clean takes raise the goal and a new mistake brings the bar back',()=>{
  const a=take(1),b=take(2),c=take(3);
  assert.equal(nextReview(report([a,b,b]),70).speed,80);
  const goal=nextReview(report([a,b,c]),70);
  assert.equal(goal.speed,84);assert.equal(goal.version,1);
  assert.deepEqual(nextReview(report([c,b,a]),70),goal);
  c.targets.at(-1).status='early';
  const next=nextReview(report([a,b,c]),70);
  assert.equal(next.measure,c.targets.at(-1).measure);assert.equal(next.speed,76);
});
