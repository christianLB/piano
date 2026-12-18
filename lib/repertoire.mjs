import { parseMusicXML } from './musicxml.js';
import { inferHands } from './hands.mjs';
import { MAX_XML_BYTES, hashXml, fetchScore } from './library.mjs';
import { practiceGroups } from './practice-session.mjs';

export const collectionsKey='piano-library:collections:v1';
export const accept='.mxl,.xml,.musicxml,application/vnd.recordare.musicxml,application/vnd.recordare.musicxml+xml,text/xml';
export const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/♯/g,'#').replace(/♭/g,'b').replace(/\bn[.º°o]*\s*(?=\d)/g,' ').replace(/[^a-z0-9#]+/g,' ').trim();
const terms=value=>normalize(value).replace(/([a-z])(\d)/g,'$1 $2').split(/\s+/);

export function matches(item,query) {
  const tokens=terms([item.title,item.composer,item.detail,item.keySignature,item.era,item.alias,item.sourceName,item.fileName].join(' '));
  return terms(query).every(t=>tokens.some(token=>/^\d+$/.test(t)?token===t:token.includes(t)));
}

export function searchLibrary(items,{query='',scope='all',era='',level='',key='',composer='',order='featured',favorites=[],collections=[]}={}) {
  const list=collections.find(c=>c.id===scope);
  const filtered=items.filter(item=>{
    if (scope==='favorites' && !favorites.includes(item.id)) return false;
    if (scope==='mine' && !item.local) return false;
    if (scope==='recent' && !item.openedAt) return false;
    if (list && !list.items.includes(item.id)) return false;
    if (era && item.era!==era || composer && item.composer!==composer || key && item.keySignature!==key) return false;
    if (level && levelFor(item.difficulty)!==level) return false;
    return !query || matches(item,query);
  });
  const compare=(a,b)=>a.localeCompare(b,'es',{sensitivity:'base',numeric:true});
  return filtered.sort((a,b)=>{
    if (order==='recent'||scope==='recent') return (b.openedAt||0)-(a.openedAt||0);
    if (order==='title') return compare(a.title,b.title);
    if (order==='composer') return compare(a.composer,b.composer)||compare(a.title,b.title);
    if (order==='level') return (a.difficulty||99)-(b.difficulty||99);
    return Number(favorites.includes(b.id))-Number(favorites.includes(a.id));
  });
}
export function levelFor(n) {
  return !n?'':n<=3?'Inicial':n<=6?'Intermedio':n<=8?'Avanzado':'Experto';
}

export function updateCollection(lists,id,{name,item,remove}={}) {
  if(remove) return lists.filter(c=>c.id!==id);
  const old=lists.find(c=>c.id===id);
  const title=(name??old?.name??'').trim();
  if (!title || title.length>60) throw new Error('Elegí un nombre de hasta 60 caracteres.');
  if (lists.some(c=>c.id!==id && normalize(c.name)===normalize(title))) throw new Error('Ya existe una colección con ese nombre.');
  let items=old?.items||[];
  if(item) items=items.includes(item)?items.filter(key=>key!==item):[...items,item];
  const next={id,name:title,items};
  return old?lists.map(c=>c.id===id?next:c):[...lists,next];
}

function safeDocument(xml) {
  if (/<!ENTITY\b/i.test(xml)) throw new Error('No se admiten declaraciones de entidades XML.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  // Traverse without recursion before building the musical or graphical model.
  const queue=[[doc.documentElement,0]];
  let count=0;
  while(queue.length){
    const [node,depth]=queue.pop();
    if(!node)continue;
    if(depth>80||++count>180000)throw Error('El XML excede el límite de complejidad.');
    for(const child of node.children)queue.push([child,depth+1]);
  }
  if (doc.querySelector('parsererror')) throw new Error('El archivo no contiene XML válido.');
  return doc;
}

export function describeXml(xml) {
  const doc=safeDocument(xml);
  if (doc.documentElement?.localName!=='score-partwise') throw new Error('Se requiere MusicXML score-partwise.');
  if (Array.from(doc.querySelectorAll('staves, staff')).some(el=>Number(el.textContent)>64)) throw new Error('Demasiados pentagramas.');
  const score=parseMusicXML(xml);
  const composer=doc.querySelector('creator[type="composer"]')?.textContent?.trim()||'Mi partitura';
  const mapping=inferHands(score.staffChannels);
  const grouped=practiceGroups(score.written,score.staffChannels,mapping,'both',0,score.totalBeats);
  const key=doc.querySelector('attributes key');
  const fifths=key?.querySelector('fifths')?.textContent;
  const mode=key?.querySelector('mode')?.textContent;
  const major=['Do♭','Sol♭','Re♭','La♭','Mi♭','Si♭','Fa','Do','Sol','Re','La','Mi','Si','Fa♯','Do♯'];
  const minor=['La♭','Mi♭','Si♭','Fa','Do','Sol','Re','La','Mi','Si','Fa♯','Do♯','Sol♯','Re♯','La♯'];
  const root=(mode==='minor'?minor:major)[Number(fifths)+7];
  const keySignature=root?(root+(mode==='minor'?' menor':mode==='major'?' mayor':' (armadura)')):'';
  const pattern=grouped.slice(0,14).map(g=>Math.max(...g.notes.map(n=>n.pitch)));
  const hands=new Set(Object.values(mapping));
  const warnings=[...score.warnings];
  if (!grouped.length) throw new Error('No hay posiciones para practicar.');
  if (grouped.length>10000) throw new Error('La partitura supera el límite de posiciones de navegación.');
  const report={measures:score.totalMeasures,positions:grouped.length,notes:score.written.notes.length,
    hands:hands.has('right')&&hands.has('left'),staves:score.staffChannels.length,pattern,
    repeats:score.performance.occurrences.length!==score.totalMeasures,
    ties:score.written.notes.filter(n=>n.segments.length>1).length,
    fingers:doc.querySelectorAll('fingering').length,warnings};
  return {score,grouped,metadata:{composer,title:score.title,keySignature,report}};
}

async function unpackEntry(zip,path,limit) {
  const file=zip.file(path);
  if (!file || file.dir || file.unsafeOriginalName && file.unsafeOriginalName!==path) throw new Error('El MXL no contiene la partitura declarada.');
  return new Promise((resolve,reject)=>{
    const stream=file.internalStream('uint8array');
    const parts=[];
    let size=0;
    stream.on('data',part=>{
      size+=part.byteLength;
      if (size>limit) { stream.pause(); reject(new Error('El contenido descomprimido excede el límite.')); }
      else parts.push(part);
    });
    stream.on('error',reject);
    stream.on('end',()=>{
      const bytes=new Uint8Array(size);
      let offset=0;
      for(const p of parts) {bytes.set(p,offset);offset+=p.length;}
      resolve(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    });
    stream.resume();
  });
}

async function archive(data) {
  const {default:JSZip}=await import('jszip');
  try {return await JSZip.loadAsync(data);}
  catch {throw new Error('No se pudo leer el archivo comprimido.');}
}

export async function decodeScore(data,name='') {
  const bytes=new Uint8Array(data);
  if (bytes.length>MAX_XML_BYTES) throw new Error('El archivo supera el límite de 5 MB.');
  if (!(bytes[0]===80 && bytes[1]===75) && !/\.mxl$/i.test(name)) return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  // Bound directory work before JSZip. Only the container and the selected XML
  // are inflated, each through the bounded stream in unpackEntry.
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let end=bytes.length-22;
  const min=Math.max(0,end-65535);
  while(end>=min&&(view.getUint32(end,true)!==0x06054b50||end+22+view.getUint16(end+20,true)!==bytes.length))end--;
  if(end<min||view.getUint16(end+10,true)>512)throw Error('Directorio MXL inválido o demasiado grande.');
  const zip=await archive(bytes);
  if(Object.keys(zip.files).length>512)throw Error('Demasiados archivos en el MXL.');
  const manifest=safeDocument(await unpackEntry(zip,'META-INF/container.xml',65536));
  const root=manifest.querySelector('rootfiles > rootfile')?.getAttribute('full-path');
  if (!root || /(^\/|\\|(^|\/)\.\.(\/|$))/.test(root)) throw new Error('Ruta MXL inválida.');
  if(root.length>512||root.split('/').length>24)throw Error('Ruta MXL demasiado larga.');
  return unpackEntry(zip,root,MAX_XML_BYTES);
}

export async function directScore(value) {
  let url;
  try {url=new URL(value);} catch {throw new Error('Pegá el enlace completo de la partitura.');}
  if (url.protocol!=='https:' || url.username || url.password) throw new Error('Usá una URL HTTPS directa, sin credenciales.');
  const response=await fetch(url,{redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)})
    .catch(()=>{throw new Error('La fuente no permite la descarga directa o no responde. Descargá el archivo e importalo desde tu equipo.');});
  if (!response.ok || !response.body) throw new Error('La fuente no devolvió un archivo disponible.');
  const reader=response.body.getReader(), chunks=[];
  let size=0;
  while (true) {
    const {value,done}=await reader.read();
    if(done) break;
    size+=value.length;
    if(size>MAX_XML_BYTES) {await reader.cancel();throw new Error('El archivo supera el límite de 5 MB.');}
    chunks.push(value);
  }
  return {name:url.pathname.split('/').pop()||'partitura.xml',data:await new Blob(chunks).arrayBuffer()};
}

let lastVolume;
export async function obtainScore(entry) {
  if(!entry.volume) return fetchScore(entry);
  if(lastVolume?.url!==entry.volume) {
    const response=await fetch(entry.volume,{signal:AbortSignal.timeout(20000)});
    if(!response.ok) throw new Error('No se pudo abrir el volumen del repertorio.');
    lastVolume={url:entry.volume,zip:await archive(await response.arrayBuffer())};
  }
  const xml=await unpackEntry(lastVolume.zip,entry.path,MAX_XML_BYTES);
  if(await hashXml(xml)!==entry.hash) throw new Error('La edición cambió y no se pudo verificar.');
  return xml;
}

// Walk every batch returned by the browser's directory reader, including nested folders.
export async function droppedFiles(transfer) {
  const fallback=Array.from(transfer.files);
  const roots=Array.from(transfer.items||[],i=>i.webkitGetAsEntry?.()).filter(Boolean);
  if(!roots.length) return fallback;
  const files=[];
  async function visit(node) {
    if(node.isFile) files.push(await new Promise((resolve,reject)=>node.file(resolve,reject)));
    else if(node.isDirectory) {
      const reader=node.createReader();
      while(true) {
        const batch=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));
        if(!batch.length) break;
        for(const entry of batch) await visit(entry);
      }
    }
  }
  for(const node of roots) await visit(node);
  return files;
}
