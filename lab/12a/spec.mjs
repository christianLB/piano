import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Navigator,Explorer,dispatch} from './navigator.mjs';
import {Fixed} from './markov.mjs';
import {cases,seeded} from './cases.mjs';
import {trial} from './trial.mjs';
import {chords,tonal,local,voices} from './theory.mjs';

for(const Engine of [Navigator,Explorer]){
  test(Engine.name+' reaches the goal only through observed transitions',()=>{
    for(const {rows,requests} of cases){
      const model=new Engine(rows,seeded(1));
      for(const q of requests){
        const result=model.generate(q);
        assert.equal(result.length,8);
        assert.equal(result.at(-1),q.target);
        result.forEach((note,i)=>{
          const prev=i?result[i-1]:q.prefix.at(-1);
          assert.ok(rows.some(row=>row.some((p,j)=>prev===p&&row[j+1]===note)));
        });
      }
    }
  });
  test(Engine.name+' declines disconnected routes, learns without resetting and invalidates paths',()=>{
    const model=new Engine([[60,61],[63,64]]);
    const q={prefix:[60],target:64};
    assert.equal(model.generate(q,3),null);
    model.learn([61,63]);
    assert.deepEqual(model.generate(q,3),[61,63,64]);
    assert.equal(model.generate({...q,prefix:[67]},3),null);
    assert.equal(model.generate({...q,target:97},3),null);
    assert.equal(model.generate({...q,prefix:[]}),null);
    assert.throws(()=>model.learn([170]));
    assert.throws(()=>model.generate(q,0));
    assert.throws(()=>model.generate(q,65));
  });
}
test('fixed-order baseline never silently changes an impossible goal',()=>{
  const r=trial(Fixed,cases[0]);
  assert.ok(r.rejected&&!r.unknown&&r.changing.hit>0);
});
test('reproducible, isolated RNG and no changes to input',()=>{
  const before=JSON.stringify(cases),random=Math.random;
  for(const Engine of [Fixed,Explorer,Navigator]){
    const stats=()=>trial(Engine,cases[0]).repeated.distinct;
    assert.equal(stats(),stats());
  }
  assert.equal(random,Math.random);assert.equal(before,JSON.stringify(cases));
});
test('role handoff ignores old plans and preserves approved backing on timeout',()=>{
  const q={epoch:2,id:2,now:1,deadline:2,phrase:[60],backing:[36]};
  const run=(role,params)=>dispatch({...q,role,...params});
  assert.deepEqual(run('auto'),{left:[36],right:[60]});
  assert.deepEqual(run('left'),{left:[36],right:[]});
  assert.deepEqual(run('right'),{left:[],right:[60]});
  assert.deepEqual(run('listen'),{left:[],right:[]});
  assert.deepEqual(run('auto',{id:1}),run('listen'));
  assert.deepEqual(run('auto',{phrase:null}),run('left'));
  assert.deepEqual(run('auto',{now:3}),run('left'));
});
test('triads, sevenths and inversions across twelve roots',()=>{
  for(const {notes,expected} of chords()){
    for(const fn of [tonal,local])assert.equal(fn(notes)[0],expected);
  }
  for(const external of [false,true])assert.deepEqual(voices(external),{count:13,deviations:[]});
});
