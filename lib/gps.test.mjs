import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pc,tonality} from './harmony.mjs';
import {scenes,route,hear,guidance,bassLine,home,frames,advance} from './gps.mjs';
import {phrase} from './gps-phrase.mjs';
import {GpsClock,Planner} from './gps-clock.mjs';

const key=tonality(0);
const initial=(scene=scenes[0])=>({...scene,bar:0,heard:[],role:'auto',goal:key,path:route(home(key),key,scene)});
test('24 destinations · all routes resolve through their dominant, then continue',()=>{
  for(let i=0;i<24;i++)for(const scene of scenes){
    const goal=tonality(i,i>=12);
    for(const via of [null,0,1,2,3,4,5,6,7,8,9,10,11]){
      const current=home(key);
      const path=route(current,goal,scene,via);
      assert.equal(path[0],current);
      assert.equal(path.at(-2).root,pc(i+7));
      assert.deepEqual(path.at(-1),home(goal));
      if(via!=null)assert.ok(path[1].tones.includes(pc(via+4)));
      let state={...initial(scene),path,goal};
      for(let j=1;j<path.length;j++)state=advance(state);
      assert.equal(state.arrived,true);
      assert.deepEqual(state.path[0],home(goal));
      assert.ok(state.path.length>=3);
    }
  }
});
test('minimal density can move between any two major or minor tonalities',()=>{
  for(let i=0;i<24;i++)for(let j=0;j<24;j++){
    const state=initial(scenes[1]);
    const goal=tonality(i,i>=12);
    state.path=route(home(tonality(j,j>=12)),goal,state);
    const frame=frames({...state,density:0});
    assert.equal(phrase(frame).length,2);
  }
});
test('response respects each chord, hands, bounds, spacing and strong beats',()=>{
  for(let i=0;i<24;i++)for(const scene of scenes){
    const goal=tonality(i,i>=12);
    let state={...initial(scene),path:route(home(goal),goal,scene),goal};
    for(let j=0;j<10;j++){
      const frame=frames(state);
      const [a,b,c]=guidance(frame.current,frame.next,21+j*9);
      assert.ok([a,b].every(n=>frame.current.tones.includes(pc(n))));
      assert.ok(frame.next.tones.includes(pc(c)));
      const right=phrase(frame);
      assert.ok(right.length>=2);
      assert.deepEqual(phrase(frame),right);
      assert.equal(new Set(right.map(r=>r.slot)).size,right.length);
      assert.ok(frame.current.tones.includes(pc(right.at(-1).pitch)));
      for(const n of [...right,...bassLine(frame)]){
        assert.ok(n.slot>=0&&n.slot+n.span<=8);
        if(n.hand==='left')assert.ok(n.pitch>=36&&n.pitch<60);
        else assert.ok(n.pitch>=60&&n.pitch<=79);
        if(n.hand==='left'||n.slot%4===0)assert.ok(frame.current.tones.includes(pc(n.pitch)));
        else assert.ok([...frame.current.tones,...frame.current.key.scale].includes(pc(n.pitch)));
      }
      state=advance(state);
    }
  }
});
test('passing tone, delayed repetition, chord bounce and deliberate deviation differ',()=>{
  const state=initial();
  const first=hear(state,{pitch:66,time:100},92);
  assert.ok(first.foreign&&!first.redirect);
  for(const [pitch,time] of [[66,130],[66,2600],[67,340],[64,410]])
    assert.equal(hear(first,{pitch,time},92).redirect,false);
  const next=hear(first,{pitch:78,time:410},92);
  assert.equal(next.via,2);
  assert.equal(next.redirect,true);
  const path=route(state.path[0],key,state,next.via);
  assert.equal(path[0],state.path[0]);
  assert.ok(path[1].tones.includes(6));
  assert.equal(hear({...next,path},{pitch:66,time:800},92).redirect,false);
});
test('a held minor triad in inversion diverts the route, then fades unless pinned',()=>{
  const base=initial();
  const s=hear(base,{pitch:69,time:1300},90,[60,64,69]);
  // F–A–C is contained in Dm7, but the explicit triad changes the bass.
  const change=hear(base,{pitch:60,time:1500},90,[69,65,60]);
  assert.equal(change.via.root,5);
  assert.equal(hear({...base,path:route(base.path[0],key,base,change.via)},
    {pitch:60,time:1600},90,[69,65,60]).redirect,false);
  assert.equal(s.via.quality,'m');
  assert.equal(s.via.root,9);
  assert.equal(route(base.path[0],key,s,s.via)[1],s.via);
  assert.equal(frames(advance(advance(s))).motif.length,0);
  assert.equal(frames(advance(advance({...s,pin:s.heard}))).motif.length,1);
});
test('pinned motif keeps timing and contour even after other notes arrive',()=>{
  const pin=[{pitch:60,time:100},{pitch:64,time:700},{pitch:62,time:1000}];
  const state={...initial(),pin,bpm:100,density:30,heard:[{pitch:52,time:3400}]};
  const notes=phrase(frames(state));
  assert.equal(notes[0].pitch,60);
  assert.equal(notes[1].pitch,64);
  assert.equal(notes[1].slot,2);
  assert.ok(phrase(frames({...state,density:100})).length>notes.length);
  assert.ok(bassLine(frames({...state,density:100,heard:Array(6).fill(pin[0])})).length<
    bassLine(frames({...state,density:100})).length);
});
test('stale or duplicate worker plans cannot enter the current melody',()=>{
  const sent=[];
  const planner=new Planner(()=>({postMessage:m=>sent.push(m),terminate(){}}),()=>{});
  const state=initial();
  const pair=[frames(state),frames(advance(state))];
  planner.plan(pair);planner.plan(pair);
  for(const request of sent.slice(0,2))planner.accept({id:request.id,notes:[1]});
  assert.equal(planner.bars[0].right.length,0);
  assert.ok(planner.bars[1].left.length);
  planner.accept({id:sent[2].id,notes:[2]});
  planner.accept({id:sent[2].id,notes:[3]});
  assert.deepEqual(planner.bars[0].right,[2]);
  planner.dispose();planner.accept({id:sent[3].id,notes:[4]});
  assert.equal(planner.bars,null);
});
test('clock admits new hands on pulse and never attacks human held pitches',()=>{
  const planner=new Planner(()=>{throw Error();},()=>{});
  const clock=new GpsClock(planner,()=>{},()=>{});
  const log=[];
  clock.audio={currentTime:0};
  clock.due=0;
  clock.play=(n,t)=>log.push({...n,t});
  const step=()=>{clock.audio.currentTime=clock.due-.02;clock.tick();};
  clock.set({...initial(),role:'listen',density:100,bpm:120});
  step();clock.role('auto');step();
  assert.equal(log.length,0);
  clock.key(52,true);step();
  assert.ok(log.some(n=>n.hand==='left'));
  assert.ok(log.some(n=>n.hand==='right'));
  assert.ok(!log.some(n=>n.pitch===52));
  clock.key(52,false);
  const due=clock.due;
  clock.set({...clock.state,bpm:60});step();
  assert.equal(clock.due,due+.5);
  clock.audio.currentTime=30;
  clock.tick();clock.tick();
  assert.equal(clock.step,5);
  assert.ok(clock.due>30);
  const size=log.length;
  clock.role('listen');
  for(let i=0;i<48;i++)step();
  assert.equal(log.length,size);
  assert.equal(clock.state.bar,6);
  planner.dispose();
});
