import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { DOMParser,parseHTML } from 'linkedom';
import JSZip from 'jszip';
import { catalog,hashXml } from '../lib/library.mjs';
import { describeXml } from '../lib/repertoire.mjs';
globalThis.DOMParser=DOMParser;
const path='public/volumes';
await fs.mkdir(path,{recursive:true});
// Rebuild from the previously packaged, hash-checked originals in a clean checkout.
const saved=existsSync('lib/shelf.json') ? JSON.parse(await fs.readFile('lib/shelf.json','utf8')).filter(e=>e.volume) : [];
const raw=existsSync('public/repertoire');
const files=raw ? await fs.readdir('public/repertoire') : saved.map(e=>e.path);
const archived=new Map();
async function sourceXml(item) {
  if(item.file || !item.url.startsWith('/repertoire/') || raw)
    return fs.readFile(item.file?'tests/fixtures/real/'+item.file:'public'+item.url,'utf8');
  const row=saved.find(e=>e.id===item.id);
  if(!archived.has(row.volume))archived.set(row.volume,await JSZip.loadAsync(await fs.readFile('public'+row.volume)));
  const xml=await archived.get(row.volume).file(row.path).async('string');
  if(await hashXml(xml)!==row.hash)throw Error('Archivo alterado '+item.id);
  return xml;
}
const eras={Barroco:'anon bach handel petzold',Clasicismo:'beethoven clementi haydn kuhlau mozart',Romanticismo:'burgmuller chopin czerny grieg mendelssohn rachmaninov schubert schumann tchaikovsky',Modernismo:'debussy ravel satie',Ragtime:'joplin'};
const input=files.filter(f=>f.endsWith('.musicxml')).sort().map(f=>({
  id:f.slice(0,-9),url:'/repertoire/'+f,
  era:Object.keys(eras).find(era=>eras[era].split(' ').includes(f.split('-')[0])),
  edition:'https://noctavepiano.com/partitions/'+f.slice(0,-9)+'/'
}));
const omitted=new Set(process.argv.slice(2));
const originals=input.filter(e=>!omitted.has(e.id));
const entries=[], hashes=new Set(), ids=new Set();
let volume=new JSZip(), total=0, pieces=[];
const date=new Date('2000-01-01T00:00:00Z');
async function publish() {
  if(!pieces.length) return;
  const bytes=await volume.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:9}});
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const filename=Buffer.from(digest).toString('hex').slice(0,14)+'.zip';
  await fs.writeFile(path+'/'+filename,bytes);
  for(const entry of pieces) entry.volume='/volumes/'+filename;
  console.log(filename,bytes.length,pieces.length);
  total=0;volume=new JSZip();pieces=[];
}
const sourceIndex=process.env.NOCTAVE_INDEX;
const source=sourceIndex?parseHTML(await fs.readFile(sourceIndex,'utf8')).document:null;
const index=source?[...source.querySelectorAll('.song-card')].map(node=>({
  title:node.querySelector('.song-card-title').textContent.trim(),
  composer:node.querySelector('.song-card-meta').textContent.split(' · ')[0].trim(),
  difficulty:Number(node.querySelector('.level').textContent.match(/(\d+)\/10/)?.[1]),
  edition:new URL(node.querySelector('a').getAttribute('href'),'https://noctavepiano.com').href
})):JSON.parse(await fs.readFile('lib/noctave-index.json','utf8'));
if(source) await fs.writeFile('lib/noctave-index.json',JSON.stringify(index,null,2)+'\n');
for(const item of [...catalog,...originals]) {
  const builtIn=catalog.includes(item);
  const xml=(await sourceXml(item)).replace(/^\uFEFF/,'');
  const hash=await hashXml(xml);
  if(ids.has(item.id)||hashes.has(hash))throw Error('Duplicado '+item.id);
  ids.add(item.id);hashes.add(hash);
  const {metadata}=describeXml(xml);
  const from=index.find(e=>e.edition===item.edition);
  const era=({bach:'Barroco',clementi:'Clasicismo','clementi-3':'Clasicismo','mozart-k545':'Clasicismo',moonlight:'Clasicismo',mozart:'Clasicismo',alkan:'Romanticismo',melodie:'Romanticismo',chopin:'Romanticismo',schumann:'Romanticismo',satie:'Modernismo',arabesque:'Romanticismo'})[item.id];
  const keys={demo:'Do mayor','mozart-k545':'Do mayor',moonlight:'Do♯ menor',satie:'Re mayor',
    'anon-polonaise-bwv-anh119':'Sol menor','bach-invention-8':'Fa mayor','bach-petit-prelude-bwv934':'Do menor',
    'chopin-nocturne-b108':'Do menor','chopin-nocturne-b49':'Do♯ menor','handel-sarabande-hwv437':'Re menor',
    'schubert-moment-musical-d780-3':'Fa menor','beethoven-sonatine-anh5-1-1':'Sol mayor','beethoven-sonatine-anh5-2-1':'Fa mayor',
    'petzold-menuet-bwv-anh114':'Sol mayor','mendelssohn-romance-op19-1':'Mi mayor','mozart-sonate-k545-2':'Sol mayor'};
  const entry={...item,hash,era:item.era||era,alias:from?.title,difficulty:item.difficulty||from?.difficulty,
    keySignature:keys[item.id]||metadata.keySignature||item.keySignature,report:metadata.report};
  entries.push(entry);
  if(!builtIn) {
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    const credit=doc.querySelector('rights[type="noctave"]')?.textContent;
    const [,license,licenseUrl]=credit?.match(/Noctave edition, (.+?) \((https:\/\/creativecommons.org\/[^)]+)\)/)||[];
    if(!from||!['CC0 1.0','CC BY-SA 4.0','CC BY 4.0'].includes(license)||!credit.includes(item.edition))throw Error('Créditos pendientes '+item.id);
    const translations={'Menuet':'Minué','Prélude':'Preludio','Nocturne':'Nocturno','Étude':'Estudio','Sonatine':'Sonatina','Sonate':'Sonata','Valse':'Vals','Lettre à Élise':'Para Elisa','La Lettre à Élise':'Para Elisa','Clair de lune':'Claro de luna','Invention':'Invención','Petite':'Pequeña','Petit':'Pequeño','Berceuse':'Canción de cuna','Polonaise':'Polonesa','majeur':'mayor','mineur':'menor','dièse':'sostenido','bémol':'bemol'};
    let title=from.title;
    for(const [orig,es] of Object.entries(translations)) title=title.replace(new RegExp('(^| )'+orig+'(?= |,|$)','g'),'$1'+es);
    const replacements=[['Variations Goldberg','Variaciones Goldberg'],['Aria des','Aria de las'],['Variation ','Variación '],['canon à l’unisson','canon al unísono'],['prélude','preludio'],['en ré ','en re '],['Marche turque','Marcha turca'],['sonate K.','sonata K.'],['Exercice en huit mesures','Ejercicio de ocho compases'],['(posthume)','(póstumo)'],['Première arabesque','Primera arabesca'],['Pathétique','Patética'],['La goutte d’eau','La gota de lluvia'],['Sarabande','Zarabanda'],['Romance sans paroles','Romance sin palabras'],['Moment musical','Momento musical'],['n° ','n.º ']];
    for(const [a,b] of replacements)title=title.replace(a,b);
    Object.assign(entry,{title,composer:from.composer,credit,license,licenseUrl,sourceName:'Noctave',detail:metadata.report.measures+' compases · piano solo'});
    entry.path=item.id+'.musicxml';
    delete entry.url;
    volume.file(entry.path,xml,{date});
    pieces.push(entry);total+=xml.length;
    if(total>=7500000)await publish();
  }
}
await publish();
await fs.writeFile('lib/shelf.json',JSON.stringify(entries,null,1)+'\n');
console.log(entries.length,'obras locales y del catálogo original', index.length,'referencias externas');
