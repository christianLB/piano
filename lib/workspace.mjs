// The original stores remain untouched after switching to a new workspace.
// Readers use a synchronous view. Every v2 write is also tracked until committed.
import { scoreCache as legacyScores } from './library.mjs';
import { allowedKey } from './study-keys.mjs';
import {readProgress} from './practice-progress.mjs';

const LEGACY='legacy';
let db, current, opening, channel, frozen=false, invalid=false;
let cache=new Map(), failures=new Map();
const pending=new Set();
export const isLegacy=()=>current===LEGACY;
export const workspaceId=()=>current;
const stale=()=>new Error('La biblioteca cambió en otra pestaña. Volvé a abrir el respaldo para revisar los cambios.');
const notify=message=>window.dispatchEvent(new CustomEvent('piano-write-error',{detail:message}));
const range=(id,kind)=>{
  const prefix=kind?[id,kind]:[id];
  return IDBKeyRange.bound(prefix,[...prefix,[]]);
};
const track=promise=>{
  pending.add(promise);
  const done=()=>pending.delete(promise);
  promise.then(done,done);
  return promise;
};

// Keep request callbacks synchronous inside the IDB transaction, including the
// guard on the active generation and the final pointer swap.
function transact(mode,run) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['meta','rows'],mode);
    let value,reason;
    const fail=err=>{reason=err;tx.abort();};
    tx.oncomplete=()=>resolve(value);
    tx.onabort=()=>reject(reason||tx.error||new Error('No se pudo completar la escritura.'));
    run(tx.objectStore('meta'),tx.objectStore('rows'),result=>{value=result;},fail);
  });
}
function request(req,callback) { req.onsuccess=()=>callback(req.result); }
const head=()=>transact('readonly',(meta,rows,done)=>request(meta.get('active'),done));
const records=(id,kind)=>transact('readonly',(_,rows,done)=>request(rows.getAll(range(id,kind)),done));
function readLegacy(){
  const values={};
  for(const key of Object.keys(localStorage)) if(allowedKey(key)) values[key]=localStorage.getItem(key);
  return values;
}
function invalidate(){
  invalid=true;
  notify('Cambió el espacio de estudio. Recargá esta pestaña antes de seguir.');
}
export function readyWorkspace(){
  if(!opening) opening=(async()=>{
    db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('piano-study-v2',1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('meta');
        req.result.createObjectStore('rows',{keyPath:['space','kind','id']});
      };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
      req.onblocked=()=>reject(new Error('Cerrá las otras pestañas de Piano para abrir los datos.'));
    });
    db.onversionchange=()=>{db.close();invalidate();};
    if(typeof BroadcastChannel!=='undefined'){
      channel=new BroadcastChannel('piano-study-v2');
      channel.onmessage=({data})=>{
        if(data.type==='check') channel.postMessage({type:'present',id:data.id});
        if(data.type==='switch') invalidate();
        if(data.type==='write' && data.space===current && !frozen){
          // An out-of-order notification must not replace a more recent edit.
          if(data.key && !pending.size) transact('readonly',(_,rows,done)=>
            request(rows.get([current,'value',data.key]),done)).then(row=>{
              if(row && !pending.size && !failures.has(data.key) && row.space===current){
                cache.set(data.key,row.value);
                window.dispatchEvent(new StorageEvent('storage',{key:data.key}));
              }
            }).catch(()=>notify('No se pudo actualizar la otra pestaña.'));
        }
      };
    }
    let h=await head();
    if(!h){
      const older=Object.keys(readLegacy()).length || (await legacyScores('all')).length;
      const initial={id:older?LEGACY:crypto.randomUUID(),revision:0,previous:null};
      h=await transact('readwrite',(meta,rows,done)=>request(meta.get('active'),old=>{
        if(!old)meta.add(initial,'active');
        done(old||initial);
      }));
    }
    current=h.id;
    if(!isLegacy()) cache=new Map((await records(current,'value')).map(row=>[row.id,row.value]));
    if((await head()).id!==current) throw stale();
    if(!isLegacy())await recoverEdits();
  })();
  return opening;
}

function checkWritable(){
  if(invalid || frozen || !current) throw stale();
}
function write(kind,id,value,prior){
  const space=current;
  return track(transact('readwrite',(meta,rows,done,fail)=>{
    request(meta.get('active'),h=>{
      if(h.id!==space) return fail(stale());
      request(rows.get([space,kind,id]),old=>{
        if(kind==='value' && (old?.value??null)!==prior) return fail(stale());
        rows.put({space,kind,id,value});
        meta.put({...h,revision:h.revision+1},'active');
        done(id);
      });
    });
  }).then(result=>{
    if(kind==='value') channel?.postMessage({type:'write',space,key:id});
    return result;
  }));
}
// A reload can cancel an IndexedDB transaction between the guard and put.
// Keep pending notebook and practice edits in this tab, bound to their workspace.
// A different committed value always wins over a stale retry.
const journalPrefix=space=>'piano-pending:'+space+':';
const journalKey=key=>/^piano-(practice|attempts):v1:/.test(key);
function stageEdit(key,prior,value){
  if(!journalKey(key))return ()=>{};
  const id=journalPrefix(current)+key;
  try{
    const previous=JSON.parse(sessionStorage.getItem(id)||'null');
    const ancestors=previous?.value===prior?[...previous.ancestors,prior]:[prior];
    const raw=JSON.stringify({ancestors,value});
    sessionStorage.setItem(id,raw);
    return ()=>{try{if(sessionStorage.getItem(id)===raw)sessionStorage.removeItem(id);}catch{}};
  }catch{return ()=>{};}
}
async function recoverEdits(){
  const prefix=journalPrefix(current);
  let keys;
  try{keys=Object.keys(sessionStorage).filter(k=>k.startsWith(prefix));}catch{return;}
  for(const id of keys){
    const key=id.slice(prefix.length);
    if(!allowedKey(key)||!journalKey(key))continue;
    try{
      const {ancestors,value}=JSON.parse(sessionStorage.getItem(id));
      const prior=cache.get(key)??null;
      if(typeof value!=='string'||!Array.isArray(ancestors))continue;
      if(key.startsWith('piano-attempts:')){
        if(!value)continue;
        readProgress({getItem:()=>value},key.split(':').at(-1));
      }else if(!Array.isArray(JSON.parse(value)))continue;
      if(prior!==value&&ancestors.includes(prior)){
        await write('value',key,value,prior);
        cache.set(key,value);
      }else if(prior!==value){
        // Keep the draft recoverable in the emergency export without applying
        // it over the newer notebook from another tab.
        recovery.push({key,raw:value,reason:'Edición interrumpida en otra versión del cuaderno'});
        continue;
      }
      sessionStorage.removeItem(id);
    }catch{
      const raw=sessionStorage.getItem(id);
      if(raw)recovery.push({key,raw,reason:'No se pudo reanudar el guardado del cuaderno'});
    }
  }
}
let recovery=[];
export const hasPendingEdits=()=>recovery.length>0;
export const studyStorage={
  get durable(){return !isLegacy();},
  getItem(key){
    if(failures.has(key)) return failures.get(key);
    return isLegacy()?localStorage.getItem(key):cache.get(key)??null;
  },
  setItem(key,value){
    checkWritable();
    if(!allowedKey(key)||typeof value!=='string') throw Error('Dato de estudio desconocido.');
    const prior=this.getItem(key);
    if(value===prior && !failures.has(key))return;
    if(isLegacy()){
      try {localStorage.setItem(key,value);failures.delete(key);}
      catch(error){failures.set(key,value);notify('Hay cambios sólo en memoria. Exportá todo en Biblioteca · Respaldo antes de cerrar.');throw error;}
      return;
    }
    cache.set(key,value);
    const complete=stageEdit(key,prior,value);
    write('value',key,value,prior).then(complete).catch(()=>{
      failures.set(key,cache.get(key));
      notify('Escritura pendiente por falta de espacio o edición simultánea. Exportá el respaldo antes de cerrar.');
    });
  }
};
export async function flush(){
  while(pending.size) await Promise.allSettled([...pending]);
  if(failures.size) throw Error('Hay cambios en memoria. Guardá una copia antes de continuar.');
}
export function libraryStore(op,value){
  if(op==='put') checkWritable();
  if(isLegacy()) return track(legacyScores(op,value));
  if(op==='put')return write('score',value.id,value);
  return transact('readonly',(_,rows,done)=>{
    if(op==='all')request(rows.getAll(range(current,'score')),items=>done(items.map(x=>x.value)));
    else request(rows.get([current,'score',value]),item=>done(item?.value));
  });
}
async function rawSnapshot(id){
  if(id===LEGACY)return {values:readLegacy(),scores:await legacyScores('all'),unresolved:[]};
  const data={values:{},scores:[],unresolved:[]};
  for(const row of await records(id)){
    if(row.kind==='value')data.values[row.id]=row.value;
    else if(row.kind==='score')data.scores.push(row.value);
    else data.unresolved.push(row.value);
  }
  return data;
}
async function digest(data){
  const s=JSON.stringify([Object.entries(data.values).sort(([a],[b])=>a<b?-1:a>b?1:0),
    [...data.scores].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),data.unresolved]);
  const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
  return [...new Uint8Array(raw)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
async function ensureAlone(){
  if(!channel)return;
  const id=crypto.randomUUID();
  let present=false;
  const receive=({data})=>{if(data.type==='present'&&data.id===id)present=true;};
  channel.addEventListener('message',receive);
  await new Promise(resolve=>{channel.postMessage({type:'check',id});setTimeout(resolve,220);});
  channel.removeEventListener('message',receive);
  if(present)throw Error('Cerrá las otras pestañas de Piano antes de cambiar de espacio.');
}
async function exclusive(fn){
  if(frozen||invalid)throw stale();
  frozen=true;
  try {
    while(pending.size)await Promise.allSettled([...pending]);
    return await fn();
  } finally {frozen=false;}
}
async function capture(){
  const before=await head();
  if(before.id!==current)throw stale();
  const raw=await rawSnapshot(current);
  raw.unresolved.push(...recovery);
  for(const [key,value] of failures)raw.values[key]=value;
  const signature=await digest(raw);
  if(isLegacy()){
    const second=await rawSnapshot(current);
    for(const [key,value] of failures)second.values[key]=value;
    if(signature!==await digest(second))throw stale();
  }
  if((await head()).revision!==before.revision)throw stale();
  return {raw,signature,head:before,volatile:failures.size};
}
export const snapshot=()=>exclusive(capture);
export async function previousSnapshot(){
  const h=await head();
  if(!h.previous)throw Error('No hay un espacio anterior.');
  return rawSnapshot(h.previous);
}
function dataRows(data,space){
  return [...Object.entries(data.values).map(([id,value])=>({space,kind:'value',id,value})),
    ...data.scores.map(value=>({space,kind:'score',id:value.id,value})),
    ...data.unresolved.map((value,i)=>({space,kind:'pending',id:String(i).padStart(8,'0'),value}))];
}
export const unfinished=()=>transact('readonly', (meta,rows,done)=>request(meta.get('draft'),done));
export async function discardDraft(){
  return transact('readwrite',(meta,rows,done,fail)=>request(meta.get('draft'),draft=>{
    if(!draft)return;
    request(meta.get('active'),h=>{
      if([h.id,h.previous].includes(draft.id))return fail(stale());
      rows.delete(range(draft.id));meta.delete('draft');
    });
  }));
}

// A draft is invisible to readers until all batches have survived a read-back.
// A complete previous workspace remains available even after a rollback.
export async function activate(expected,data,{rollback=false,onProgress=()=>{}}={}){
  return exclusive(async()=>{
    await ensureAlone();
    const check=async()=>{
      const now=await capture();
      if(now.volatile || now.signature!==expected.signature || now.head.revision!==expected.head.revision)throw stale();
    };
    await check();
    let id=expected.head.previous;
    if(!rollback){
      const signature=await digest(data);
      let draft=await unfinished();
      if(draft && (draft.signature!==signature||draft.from!==expected.signature))
        throw Error('Hay una preparación pendiente. Descartala antes de iniciar otra.');
      if(!draft){
        draft={id:crypto.randomUUID(),signature,from:expected.signature,offset:0};
        await transact('readwrite',meta=>meta.add(draft,'draft'));
      }
      id=draft.id;
      const all=dataRows(data,id);
      for(let i=draft.offset;i<all.length;i+=16){
        await transact('readwrite',(meta,rows,done,fail)=>request(meta.get('draft'),d=>{
          if(d?.id!==id || d.offset!==i)return fail(stale());
          for(const row of all.slice(i,i+16))rows.put(row);
          meta.put({...d,offset:Math.min(i+16,all.length)},'draft');
        }));
        onProgress(Math.min(i+16,all.length),all.length);
      }
      if(await digest(await rawSnapshot(id))!==signature)throw Error('La copia preparada no coincide. Se conservó tu espacio.');
    } else if(!id || await digest(await rawSnapshot(id))!==await digest(data))throw stale();
    await check();
    await transact('readwrite',(meta,rows,done,fail)=>request(meta.get('active'),h=>{
      if(h.id!==current||h.revision!==expected.head.revision)return fail(stale());
      request(meta.get('draft'),d=>{
        if(!rollback && d?.id!==id)return fail(stale());
        if(!rollback)meta.delete('draft');
        meta.put({id,revision:h.revision+1,previous:current},'active');
      });
    }));
    current=id;
    cache=new Map(Object.entries(data.values));
    recovery=[];
    failures.clear();
    channel?.postMessage({type:'switch'});
    window.dispatchEvent(new Event('piano-space-changed'));
  });
}
