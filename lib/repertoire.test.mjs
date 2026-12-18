import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import JSZip from 'jszip';
import {DOMParser} from 'linkedom';
import {hashXml} from './library.mjs';
import {createPlan,defaults} from './tempo.mjs';
import {inferHands} from './hands.mjs';
import {matches,searchLibrary,updateCollection,describeXml,decodeScore,directScore,droppedFiles} from './repertoire.mjs';
globalThis.DOMParser=DOMParser;
const shelf=JSON.parse(readFileSync('lib/shelf.json','utf8'));
const additions=shelf.filter(e=>e.volume);
const xml=readFileSync('public/demo.musicxml','utf8');
test('search combines spelling, accents, punctuation, opus numbers and composer',()=>{
  const results=searchLibrary(shelf,{query:'Chopin nocturno op. 9 n.º 2'});
  assert.deepEqual(results.map(e=>e.id),['chopin-nocturne-op9-2']);
  assert.ok(matches(results[0],'op9 Chopin 2'));
  assert.ok(!matches(results[0],'90'));
  assert.ok(searchLibrary(shelf,{query:'burgmuller'}).length>=5);
  assert.ok(searchLibrary(shelf,{query:'clementi'}).length>=4);
  const title=searchLibrary(shelf,{era:'Barroco',order:'level',level:'Inicial'});
  assert.ok(title.length && title.every(item=>item.difficulty<=3&&item.era==='Barroco'));
});
test('collection operations leave other editions, scores and favorites intact',()=>{
  const a=updateCollection([],'abc',{name:'Estudios',item:'bach'});
  const b=updateCollection(a,'abc',{item:'demo'});
  assert.equal(searchLibrary(shelf,{collections:b,scope:'abc'}).length,2);
  assert.equal(searchLibrary(shelf,{scope:'favorites',favorites:['demo']}).length,1);
  assert.deepEqual(a[0].items,['bach']);
  assert.throws(()=>updateCollection(a,'def',{name:' estudios '}));
  assert.equal(updateCollection(a,'abc',{name:'Nuevo'})[0].name,'Nuevo');
  assert.deepEqual(updateCollection(b,'abc',{item:'demo'}),a);
  assert.deepEqual(updateCollection(b,'abc',{remove:true}),[]);
});
test('MXL reads declared nested MusicXML, never the first score by accident',async()=>{
  const mxl=new JSZip();
  mxl.file('other.xml','other');
  mxl.file('META-INF/container.xml','<container><rootfiles><rootfile full-path="scores/demo.xml"/><rootfile full-path="other.xml"/></rootfiles></container>');
  mxl.file('scores/demo.xml',xml);
  const bytes=await mxl.generateAsync({type:'uint8array',compression:'DEFLATE'});
  assert.equal(await decodeScore(bytes,'demo.mxl'),xml);
  assert.equal(await decodeScore(bytes,'unknown'),xml);
  mxl.file('scores/demo.xml','x'.repeat(5300000));
  await assert.rejects(decodeScore(await mxl.generateAsync({type:'uint8array',compression:'DEFLATE'}),'demo.mxl'),/excede/);
  mxl.file('META-INF/container.xml','<container><rootfiles><rootfile full-path="../other.xml"/></rootfiles></container>');
  await assert.rejects(decodeScore(await mxl.generateAsync({type:'uint8array',compression:'DEFLATE'}),'demo.mxl'),/Ruta/);
});
test('invalid input, external entities, malformed archives and unsupported protocols are rejected',async()=>{
  assert.throws(()=>describeXml('<html/>'));
  assert.throws(()=>describeXml('<!ENTITY test "x">'+xml));
  await assert.rejects(directScore('file:///score.xml'));
  await assert.rejects(directScore('https://user:pass@example.org/score.mxl'));
  await assert.rejects(decodeScore(new Uint8Array(4),'x.mxl'));
  await assert.rejects(decodeScore(new Uint8Array(6000000),'x.xml'));
});
test('directory drops read nested and multiple browser batches',async()=>{
  const leaf=name=>({isFile:true,file:fn=>fn({name})});
  const folder=batches=>({isDirectory:true,createReader:()=>({readEntries:fn=>fn(batches.shift()||[])})});
  const root=folder([[leaf('1')],[folder([[leaf('2')]])]]);
  const files=await droppedFiles({files:[],items:[{webkitGetAsEntry:()=>root}]});
  assert.deepEqual(files.map(f=>f.name),['1','2']);
});
test('catalogue counts distinct editions and retains original credits',()=>{
  assert.ok(additions.length>=50 && additions.length<=100);
  assert.equal(shelf.length,new Set(shelf.map(e=>e.id)).size);
  assert.equal(shelf.length,new Set(shelf.map(e=>e.hash)).size);
  assert.equal(new Set(additions.map(e=>e.edition)).size,additions.length);
});
test('limits on hierarchy and MXL directory are enforced for private imports',async()=>{
  assert.throws(()=>describeXml('<score-partwise>'+'<part>'.repeat(90)+'</part>'.repeat(90)+'</score-partwise>'),/complejidad/);
  const mxl=new JSZip();
  mxl.file('META-INF/container.xml','<container><rootfiles><rootfile full-path="main.xml"/></rootfiles></container>');
  mxl.file('main.xml',xml);
  for(let n=0;n<512;n++)mxl.file(String(n),'');
  await assert.rejects(decodeScore(await mxl.generateAsync({type:'uint8array'}),'lote.mxl'),/Directorio/);
});
const volumes=new Map();
for (const item of additions) test('both hands, tempo, attribution and integrity · '+item.id,async()=>{
  if(!volumes.has(item.volume)) volumes.set(item.volume,await JSZip.loadAsync(readFileSync('public'+item.volume)));
  const source=await volumes.get(item.volume).file(item.path).async('string');
  assert.equal(await hashXml(source),item.hash);
  assert.ok(source.includes(item.licenseUrl) && item.credit.includes(item.edition));
  const {score,metadata}=describeXml(source);
  assert.equal(metadata.report.measures,item.report.measures);
  const mapping=inferHands(score.staffChannels);
  for(const mode of ['right','left']){
    const plan=createPlan(score,{mode,mapping,region:null},90,defaults);
    assert.ok(plan.groups.length && plan.groups.every(g=>Number.isFinite(g.at)));
  }
});
