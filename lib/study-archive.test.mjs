import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DOMParser} from 'linkedom';
import JSZip from 'jszip';
import {allowedKey,lists,last,favorites} from './study-keys.mjs';
import {collect,empty,inventory,legacyJSON,notebookKey,reconcile,validateValue} from './study-data.mjs';
import {makeArchive,readArchive} from './study-archive.mjs';
import {hashXml} from './library.mjs';
import {describeXml} from './repertoire.mjs';
import {restoreHands} from './hands.mjs';
import {startPractice,skipPractice} from './practice-session.mjs';
import {practiceRecord,saveProgress} from './practice-progress.mjs';
import {defaults,createPlan,newTake,expireTargets,summarizeTake,saveTake} from './tempo.mjs';

globalThis.DOMParser=DOMParser;
const catalog=JSON.parse(readFileSync('lib/shelf.json'));
const demo=catalog.find(c=>c.id==='demo'),hash=demo.hash;
const xml=readFileSync('public/demo.musicxml','utf8');
const {score,grouped}=describeXml(xml);
const hands=restoreHands(score.staffChannels);
const context={mode:'both',mapping:hands.mapping,region:null};
const attempt=practiceRecord(skipPractice(startPractice(grouped)),context);
const plan=createPlan(score,context,72,defaults),take=newTake(plan,context,72,defaults,'virtual');
expireTargets(take,Infinity);take.summary=summarizeTake(take);
const notes=[{kind:'marker',id:'a',start:'m/1',end:'m/1',label:'Bajo'},
  {kind:'region',id:'b',start:'m/1',end:'m/2',label:'Repaso',notes:'Suave',targetBpm:72,hand:'right'},
  {kind:'finger',id:'finger:m/2/n/8',start:'m/2/n/8',end:'m/2/n/8',label:'3'}];
const book=notebookKey(hash);
const local={id:'local-'+hash,hash,xml,local:true,title:'Otra ficha',fileName:'privado/admin/nombre.xml'};
const source={scores:[{...demo,xml},local],unresolved:[],values:{
  [book]:JSON.stringify(notes),[lists]:JSON.stringify([{id:'c',name:'Estudio',items:['demo',local.id]}]),
  [last]:local.id,[favorites]:JSON.stringify([local.id,'bach']),
  ['piano-attempts:v1:'+hash]:JSON.stringify({version:1,attempts:[attempt]}),
  ['piano-tempo:v1:'+hash]:JSON.stringify([take]),
  ['piano-session:v1:'+hash]:JSON.stringify({position:2,performanceBeat:2,hands,region:{start:0,end:4},zoom:85,bpm:72,channel:'all',loop:true}),
  'piano-ui:notebook':'open','tempo-options:v1':JSON.stringify(defaults),'piano-reading:v1:alkan':'3',
  'finger-profiles:v2':JSON.stringify({left:{comfortable:9,maximum:12,style:'comfort',level:'middle',fourth:'light'}})
}};
const generate=async(data=source,opts)=>(await makeArchive(data,catalog,12,opts)).map(p=>p.blob);
const [original]=await generate();

test('portable file round trips two IDs, one XML, settings, musical annotations, both histories and collections',async()=>{
  const data=await readArchive([original],catalog);
  assert.deepEqual(data.values,source.values);
  assert.equal(data.scores.length,2);
  assert.equal(data.scores[1].xml,xml);
  assert.deepEqual(inventory(data,catalog).counts,{entries:2,personal:1,markers:1,regions:1,fingers:1,attempts:1,takes:1,sessions:1,collections:1,favorites:2,preferences:5,pending:0});
  assert.equal((await collect(data,catalog)).unresolved.length,0);
  const zip=await JSZip.loadAsync(await original.arrayBuffer());
  assert.equal(Object.keys(zip.files).filter(p=>p.endsWith('.musicxml')).length,1);
  assert.ok(!(await original.text()).includes('privado/admin'));
  const [safe]=await generate({...empty(),scores:[{...local,fileName:'Estudio 1.mxl'}]});
  assert.equal((await readArchive([safe],catalog)).scores[0].fileName,'Estudio 1.mxl');
});
test('remote scores use a verified reference and never carry remote XML',async()=>{
  const bach=catalog.find(s=>s.id==='bach');
  const data={...empty(),scores:[{...bach,xml:'private-data'}]};
  const [backup]=await generate(data);
  assert.ok(!(await backup.text()).includes('private-data'));
  const restored=await readArchive([backup],catalog);
  assert.equal(restored.scores[0].id,'bach');
  assert.equal(restored.scores[0].xml,undefined);
});
test('separate texts with the same title remain distinct',async()=>{
  const variant=xml+'\n',other=await hashXml(variant);
  const data={...empty(),scores:[local,{...local,hash:other,id:'local-'+other,xml:variant}]};
  data.values[book]=JSON.stringify(notes);
  data.values[notebookKey(other)]=JSON.stringify([{...notes[0],label:'Otra interpretación'}]);
  const items=await readArchive(await generate(data),catalog);
  assert.deepEqual(items.values,data.values);
  assert.notEqual(items.values[book],items.values[notebookKey(other)]);
  assert.deepEqual(items.scores.map(s=>s.hash),[hash,other]);
});
test('typed allowlist, stale destinations and malformed legacy data survive separately',async()=>{
  const raw={...source,values:{...source.values,'private-session':'never','piano-ui:notebook':'???','unrelated':'never'}};
  const data=await collect(raw,catalog);
  assert.equal(data.unresolved.length,1);
  assert.equal(data.values[book],raw.values[book]);
  assert.equal(allowedKey('piano-practice:v1:fake'),false);
  assert.equal(allowedKey('piano-ui:notebook:auth'),false);
  const [file]=await generate(data);
  assert.ok(!(await file.text()).includes('never'));
  assert.deepEqual((await readArchive([file],catalog)).unresolved,data.unresolved);
});
test('conflicts require distinct choices, repeated imports do not multiply records',()=>{
  const incoming=structuredClone(source);
  incoming.values[book]=JSON.stringify(notes.map((n,i)=>i===0?{...n,label:'Agudo'}:n));
  const result=reconcile(source,incoming);
  assert.equal(result.conflicts.length,1);
  assert.equal(result.added,0);
  assert.equal(result.result.values[book],source.values[book]);
  const decision={[result.conflicts[0].key]:'incoming'};
  const after=reconcile(source,incoming,decision).result;
  for(let i=0;i<3;i++)assert.equal(reconcile(after,incoming).added,0);
  assert.equal(after.values[book],incoming.values[book]);
});
test('reject unsupported, damaged, repeated, incomplete and mixed volumes',async()=>{
  const parts=await generate(source,{partBytes:Math.max(Buffer.byteLength(xml),Buffer.byteLength(source.values['piano-tempo:v1:'+hash]))+20});
  assert.ok(parts.length>1);
  await assert.rejects(readArchive([parts[0]],catalog));
  await assert.rejects(readArchive([parts[0],parts[0]],catalog));
  await assert.rejects(readArchive([parts[0],original],catalog));
  assert.deepEqual((await readArchive(parts.reverse(),catalog)).values,source.values);
  await assert.rejects(readArchive([original.slice(0,-10)],catalog));
});
for(const attack of ['invalid version','unlisted','wrong hash','wrong count','unknown path','bad schema','wrong edition','cross reference','duplicate path','compressed']){
  test('refuse '+attack,async()=>{
    const zip=await JSZip.loadAsync(await original.arrayBuffer());
    const m=JSON.parse(await zip.file('manifest.json').async('text'));
    if(attack==='invalid version')m.version=9;
    if(attack==='bad schema')m.schema.library=8;
    if(attack==='wrong count')m.counts.fingers=33;
    if(attack==='wrong hash')m.files[0].sha256=hash.replace(/^./,'0');
    if(attack==='duplicate path')m.files[1]=m.files[0];
    if(attack==='unlisted')zip.file('unresolved/3.json','{}',{createFolders:false});
    if(attack==='unknown path')zip.file('../ignored','{}',{createFolders:false});
    if(['wrong edition','cross reference'].includes(attack)){
      const path='library/entries.json';
      const entries=JSON.parse(await zip.file(path).async('text'));
      if(attack==='wrong edition')entries[0].id='bach';
      else entries[1].hash='0'.repeat(64);
      const value=JSON.stringify(entries);
      Object.assign(m.files.find(f=>f.path===path),{length:Buffer.byteLength(value),sha256:await hashXml(value)});
      zip.file(path,value,{createFolders:false});
    }
    zip.file('manifest.json',JSON.stringify(m));
    const blob=new Blob([await zip.generateAsync({type:'uint8array',compression:attack==='compressed'?'DEFLATE':'STORE'})]);
    await assert.rejects(readArchive([blob],catalog));
  });
}
test('notebook and progress v1 verify edition and shape before merge',()=>{
  const notebook={format:'piano-notebook',version:1,scoreKey:book,records:notes};
  const progress={format:'piano-progress',version:1,scoreHash:hash,attempts:[attempt],timed:[take]};
  for(const payload of [notebook,progress]){
    assert.equal(reconcile(source,legacyJSON(JSON.stringify(payload),hash)).added,0);
    assert.throws(()=>legacyJSON(JSON.stringify(payload),'b'.repeat(64)));
  }
  for(const invalid of [{...progress,timed:[{...take,targets:[{}]}]},{...progress,attempts:[{}]},
    {...progress,attempts:[{...attempt,summary:{...attempt.summary,audio:[12]}}]},
    {...notebook,records:[{...notes[2],label:'7'}]},{...progress,timed:[{...take,audio:[12]}]}]){
    assert.throws(()=>legacyJSON(JSON.stringify(invalid),hash));
  }
  assert.throws(()=>validateValue('tempo-options:v1','{"subdivision":100000}'));
});
test('the entire available v1 history and the paused attempt are portable together',async()=>{
  const data=structuredClone(source);
  const old=Array.from({length:50},(_,i)=>({...attempt,id:'a'+i,updatedAt:attempt.updatedAt-i}));
  const timed=Array.from({length:12},(_,i)=>({...take,id:'t'+i,date:take.date-i}));
  data.values['piano-attempts:v1:'+hash]=JSON.stringify({version:1,attempts:old});
  data.values['piano-tempo:v1:'+hash]=JSON.stringify(timed);
  assert.equal(old[0].status,'paused');
  const restored=await readArchive(await generate(data),catalog);
  assert.deepEqual(restored.values,data.values);
  const counts=inventory(restored,catalog).counts;
  assert.equal(counts.attempts,50);
  assert.equal(counts.takes,12);
});
test('old caps apply to v1 only. Durable profiles retain older IDs and merge resumed attempts',()=>{
  for(const durable of [false,true]){
    const map=new Map(),storage={durable,getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
    for(let i=0;i<51;i++){
      saveProgress(storage,hash,{...attempt,id:String(i)});
      if(i<13)saveTake(storage,hash,{...take,id:String(i)});
    }
    assert.equal(saveProgress(storage,hash,{...attempt,id:'1'}).length,durable?51:50);
    assert.equal(saveTake(storage,hash,{...take,id:'2'}).length,durable?13:12);
  }
});
