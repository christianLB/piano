import { allowedKey,ideas,favorites,lists,studyKey,categories,isHash } from './study-keys.mjs';
import { bytes,check,json,empty,inventory,personal,portableName,validateValue,legacyJSON } from './study-data.mjs';
import { hashXml,MAX_XML_BYTES } from './library.mjs';

const MB=1024*1024, MAX=256*MB, MAX_FILES=5000, META=4*MB;
const format='piano-lab-backup';
const schema={library:1,annotations:1,attempts:1,takes:1,resume:1,preferences:1,unresolved:1};
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pathFor=k=>{
  if(k===ideas)return 'library/ideas.json';
  if(k===favorites)return 'library/favorites.json';
  if(k===lists)return 'library/collections.json';
  const info=studyKey(k);
  return info?'study/'+info.hash+'/'+info.type+'.json':null;
};
const kindOf=path=>path.split('/')[0].replace('.json','');
const studyPath=/^study\/([a-f0-9]{64})\/(annotations|attempts|takes|resume)\.json$/;
const scorePath=/^scores\/([a-f0-9]{64})\.musicxml$/;
const allowed=path=>['preferences.json','library/entries.json','library/collections.json','library/favorites.json','library/ideas.json'].includes(path)||
  studyPath.test(path)||scorePath.test(path)||/^unresolved\/[0-9]+\.json$/.test(path);

function payloads(data,catalog){
  const files=new Map(),preferences={};
  const entries=data.scores.map(s=>{
    const ref=catalog.find(c=>c.id===s.id);
    // Remote sample files, facsimiles and built-in exercises travel by reference.
    if(s.local||ref?.edition)files.set('scores/'+s.hash+'.musicxml',s.xml);
    return {id:s.id,hash:s.hash,title:s.title,fileName:s.local?portableName(s.fileName):undefined,openedAt:s.openedAt,license:ref?.license,
      source:ref?.edition||ref?.id,local:!!s.local};
  });
  files.set('library/entries.json',JSON.stringify(entries));
  for(const [k,v] of Object.entries(data.values)){
    const path=pathFor(k);
    if(path)files.set(path,v);
    else preferences[k]=v;
  }
  files.set('preferences.json',JSON.stringify(preferences));
  data.unresolved.forEach((v,i)=>files.set('unresolved/'+i+'.json',JSON.stringify(v)));
  return files;
}

// Only the uncompressed ZIP profile written below is accepted. Check both
// directories before decoding. JSZip alone normalizes paths and duplicate names.
function readZip(buffer){
  const view=new DataView(buffer);
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  const end=buffer.byteLength-22;
  check(end>=0&&u32(end)===0x06054b50&&!u16(end+20)&&!u32(end+4),'Archivo incompleto o ZIP incompatible.');
  const count=u16(end+10);
  let pos=u32(end+16),offset=0;
  check(count===u16(end+8)&&count<=MAX_FILES&&pos+u32(end+12)===end);
  const files=new Map();
  for(let i=0;i<count;i++){
    check(u32(pos)===0x02014b50 && !u16(pos+8) && !u16(pos+10)&&u32(pos+42)===offset);
    const size=u32(pos+24),len=u16(pos+28);
    check(len>0&&len<=150 && u32(pos+20)===size && !u16(pos+30)&&!u16(pos+32)&&!u16(pos+34));
    const name=decoder.decode(new Uint8Array(buffer,pos+46,len));
    check((allowed(name)||name==='manifest.json')&&!files.has(name),'Ruta de respaldo repetida o desconocida.');
    check(u32(offset)===0x04034b50&&!u16(offset+6)&&!u16(offset+8)&&u16(offset+26)===len&&!u16(offset+28)&&
      u32(offset+18)===size&&u32(offset+22)===size&&u32(offset+14)===u32(pos+16)&&
      name===decoder.decode(new Uint8Array(buffer,offset+30,len)));
    offset+=30+len;
    check(offset+size<=u32(end+16)&&size<=(name==='manifest.json'?META:scorePath.test(name)?MAX_XML_BYTES:MAX));
    files.set(name,new Uint8Array(buffer,offset,size));
    offset+=size;
    pos+=46+len;
  }
  check(offset===u32(end+16)&&pos===end&&files.has('manifest.json'),'Falta el manifiesto.');
  return files;
}
const digest=async data=>{
  const hash=await crypto.subtle.digest('SHA-256',data);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
};
async function readPart(file){
  check(file.size>0 && file.size<=MAX,'Volumen vacío o mayor de 256 MiB.');
  const raw=readZip(await file.arrayBuffer());
  const manifest=json(decoder.decode(raw.get('manifest.json')));
  check(manifest.format===format&&manifest.version===1&&(same(manifest.schema,schema)||same(manifest.schema,{...schema,ideas:1})),'Formato o versión incompatible.');
  check(typeof manifest.id==='string'&&Number.isInteger(manifest.parts)&&Number.isInteger(manifest.part)&&
    manifest.part>=1&&manifest.part<=manifest.parts&&manifest.parts<=64&&
    Array.isArray(manifest.files)&&manifest.files.length===raw.size-1);
  raw.delete('manifest.json');
  const contents=new Map();
  for(const item of manifest.files){
    const value=raw.get(item.path);
    check(value&&item.kind===kindOf(item.path)&&item.length===value.length&&await digest(value)===item.sha256,
      'El contenido no coincide con el manifiesto. No se modificó tu biblioteca.');
    contents.set(item.path,decoder.decode(value));
    raw.delete(item.path);
  }
  check(!raw.size);
  const {part,files,...common}=manifest;
  return {common,part,contents};
}

export async function makeArchive(data,catalog,generation,options={}){
  const {default:JSZip}=await import('jszip');
  const files=payloads(data,catalog);
  const groups=[[]],info=inventory(data,catalog);
  const limit=options.partBytes||MAX-META-2*MB;
  let length=0;
  for(const [path,value] of files){
    check(typeof value==='string'&&allowed(path),'Falta una partitura para crear la copia.');
    const n=bytes(value);
    check(n<=limit,'Un historial individual supera el tamaño de un volumen.');
    if(length+n>limit||groups.at(-1).length>=MAX_FILES-1){groups.push([]);length=0;}
    groups.at(-1).push([path,value]);
    length+=n;
  }
  check(groups.length<=64,'Demasiados volúmenes para una sola copia.');
  const common={format,version:1,schema:data.values[ideas]?{...schema,ideas:1}:schema,app:'11',id:crypto.randomUUID(),createdAt:new Date().toISOString(),
    generation,parts:groups.length,counts:info.counts,editions:info.editions};
  const result=[];
  for(const [index,entries] of groups.entries()){
    const zip=new JSZip(),items=[];
    for(const [path,text] of entries){
      const value=encoder.encode(text);
      items.push({path,kind:kindOf(path),length:value.length,sha256:await digest(value)});
      zip.file(path,value,{createFolders:false});
    }
    const manifest=JSON.stringify({...common,part:index+1,files:items});
    check(bytes(manifest)<=META,'El manifiesto es demasiado grande.');
    zip.file('manifest.json',manifest,{createFolders:false});
    const blob=new Blob([await zip.generateAsync({type:'uint8array',compression:'STORE'})],{type:'application/zip'});
    const verified=await readPart(blob);
    check(same(verified.common,common)&&entries.every(([k,v])=>verified.contents.get(k)===v),'Falló la verificación de la copia.');
    const suffix=groups.length>1?'-'+(index+1)+'-de-'+groups.length:'';
    result.push({name:'Piano-'+common.createdAt.slice(0,10)+'-'+common.id.slice(0,6)+suffix+'.pianolab.zip',blob});
  }
  return result;
}

export async function readArchive(files,catalog,activeHash){
  check(files.length>0&&files.length<=64,'Seleccioná todas las partes de una copia.');
  if(files.length===1 && /\.json$/i.test(files[0].name)){
    check(files[0].size<=32*MB,'El JSON supera 32 MiB.');
    return legacyJSON(decoder.decode(await files[0].arrayBuffer()),activeHash);
  }
  const payload=new Map(),parts=new Set();
  let meta;
  const start=Date.now();
  for(const file of files){
    const {common,part,contents}=await readPart(file);
    meta??=common;
    check(same(meta,common)&&!parts.has(part),'Las partes son de distintas copias o están repetidas.');
    parts.add(part);
    for(const [name,value] of contents){
      check(!payload.has(name),'Hay rutas duplicadas en los volúmenes.');
      payload.set(name,value);
    }
    check(Date.now()-start<180000,'Se agotó el tiempo de lectura de la copia.');
  }
  check(meta.parts===parts.size,'Faltan partes de la copia. Elegí todos sus volúmenes juntos.');
  const data=empty();
  check(payload.has('library/ideas.json')===(meta.schema.ideas===1));
  const entries=json(payload.get('library/entries.json'));
  check(Array.isArray(entries)&&entries.length<=10000&&new Set(entries.map(e=>e.id)).size===entries.length);
  const prefs=json(payload.get('preferences.json'));
  check(prefs&&typeof prefs==='object'&&!Array.isArray(prefs));
  for(const [key,value] of Object.entries(prefs)){
    check(allowedKey(key)&&!pathFor(key));
    data.values[key]=value;
  }
  const xmls=new Map();
  for(const [path,value] of payload){
    const match=studyPath.exec(path);
    if(match){
      const prefix=Object.keys(categories).find(k=>categories[k]===match[2]);
      data.values[prefix+':v1:'+match[1]]=value;
    }else if(path==='library/collections.json')data.values[lists]=value;
    else if(path==='library/ideas.json')data.values[ideas]=value;
    else if(path==='library/favorites.json')data.values[favorites]=value;
    else if(scorePath.test(path)){
      const hash=scorePath.exec(path)[1];
      check(await hashXml(value)===hash,'La huella MusicXML no coincide.');
      xmls.set(hash,value);
    }else if(path.startsWith('unresolved/')){
      const row=json(value);
      check((allowedKey(row.key)||row.key==='score')&&typeof row.raw==='string'&&typeof row.reason==='string');
      data.unresolved.push({key:row.key,raw:row.raw,reason:row.reason});
    }
  }
  for(const [key,value] of Object.entries(data.values))validateValue(key,value);
  const used=new Set();
  for(const e of entries){
    check(isHash(e.hash)&&typeof e.local==='boolean'&&(e.openedAt===undefined||Number.isFinite(e.openedAt)));
    const ref=catalog.find(c=>c.id===e.id);
    const xml=xmls.get(e.hash);
    if(e.local){
      check(!ref&&xml,'Falta el archivo de una partitura personal.');
      data.scores.push(personal(e,xml));
    }else{
      check(ref&&ref.hash===e.hash&&(!ref.edition||xml),'La edición del catálogo no coincide. Se conservó tu biblioteca.');
      data.scores.push({...ref,xml,openedAt:e.openedAt});
    }
    if(xml)used.add(e.hash);
  }
  check(used.size===xmls.size,'Hay archivos de partitura sin ficha.');
  const inventoryRead=inventory(data,catalog);
  check(same(inventoryRead.counts,meta.counts)&&same(inventoryRead.editions,meta.editions),'Los recuentos del manifiesto no coinciden.');
  return data;
}
