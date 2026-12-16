import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audibleNotes, readSession } from './library.mjs';
import { parseNotebookBackup } from './score-practice.mjs';

test('isolating a staff preserves tied durations and separates identical staff numbers in different parts', () => {
  const notes = [{ part:'P1',staff:1,startBeat:0,durationBeats:8 },{part:'P1',staff:2,startBeat:0,durationBeats:2},{part:'P2',staff:1,startBeat:0,durationBeats:1}];
  assert.deepEqual(audibleNotes(notes,'P1/1'),[notes[0]]);
  assert.equal(audibleNotes(notes,'all'),notes);
  assert.equal(audibleNotes(notes,'P3/1').length,0);
});

test('session recovery rejects corrupt settings and retains a valid practice region', () => {
  const storage = {getItem:()=>JSON.stringify({position:-1,performanceBeat:'NaN',bpm:900,zoom:25,channel:null,loop:true,region:{start:4,end:8}})};
  assert.deepEqual(readSession(storage,'abc'),{position:0,performanceBeat:0,bpm:undefined,zoom:100,channel:'all',loop:true,region:{start:4,end:8}});
  assert.deepEqual(readSession({getItem:()=>'{bad'},'abc'),{});
});

test('notebook import is tied to exact score and validates entire batch before any write', () => {
  const targets=new Map([['m/0',{time:0}],['m/1',{time:4}]]);
  const data={format:'piano-notebook',version:1,scoreKey:'abc',records:[{id:'a',kind:'region',label:'Tema',start:'m/0',end:'m/1',status:'working',targetBpm:90,notes:'Ligado'}]};
  assert.equal(parseNotebookBackup(JSON.stringify(data),'abc',targets)[0].targetBpm,90);
  assert.throws(()=>parseNotebookBackup(JSON.stringify(data),'other',targets),/otra partitura/);
  for (const invalid of [{id:'a'}, {start:'unknown'}, {targetBpm:999}, {notes:42}, {end:'m/0',start:'m/1'}]) {
    const broken={...data,records:[...data.records,{...data.records[0],id:'b',...invalid}]};
    assert.throws(()=>parseNotebookBackup(JSON.stringify(broken),'abc',targets),/inválida/);
  }
});
