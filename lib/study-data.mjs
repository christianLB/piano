import { allowedKey,ideas,favorites,lists,last,isHash,studyKey } from './study-keys.mjs';
import { parseNotebookBackup } from './score-practice.mjs';
import { readProgress } from './practice-progress.mjs';
import { defaults } from './tempo.mjs';
import { hashXml,MAX_XML_BYTES } from './library.mjs';
import { describeXml } from './repertoire.mjs';

export const bytes=text=>new TextEncoder().encode(text).length;
export function check(ok,message='La copia contiene datos inválidos.'){if(!ok)throw Error(message);}
export function json(text){
  return JSON.parse(text,(key,value)=>{
    check(!['__proto__','constructor','prototype'].includes(key));
    return value;
  });
}
const plain=o=>o && typeof o==='object' && !Array.isArray(o);
const only=(o,keys)=>plain(o)&&Object.keys(o).every(k=>keys.includes(k));
const number=(n,min=0,max=1e9)=>Number.isFinite(n)&&n>=min&&n<=max;
const label=(s,n=250)=>typeof s==='string' && s.length<=n;
const identifier=s=>label(s,180)&&s.length>0;
const unique=(arr,fn=x=>x)=>Array.isArray(arr)&&new Set(arr.map(fn)).size===arr.length;
const keyed=arr=>unique(arr,v=>v.id)&&arr.every(v=>identifier(v.id));
const validId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(s);
const mapping=m=>plain(m)&&Object.values(m).every(x=>['right','left','other'].includes(x));
const hand=v=>['left','right','both'].includes(v);
const region=r=>r==null||(only(r,['start','end','label'])&&number(r.start)&&number(r.end)&&r.end>r.start&&label(r.label??''));
const context=c=>only(c,['mapping','mode','region'])&&hand(c.mode)&&mapping(c.mapping)&&region(c.region);
const target=t=>only(t,['pitch','index','measure','at','status','delta','locations','length'])&&
  number(t.pitch,0,127)&&number(t.index)&&number(t.measure)&&number(t.at,-10000)&&
  ['ok','early','late','miss','wrong','uncertain','pending'].includes(t.status)&&
  (t.locations===undefined||Array.isArray(t.locations)&&t.locations.every(identifier))&&
  (t.length==null||number(t.length))&&(t.delta==null||number(t.delta,-10000,10000));
function validTake(t){
  const s=t.summary;
  return only(t,['id','date','bpm','context','source','duration','tolerance','targets','played','summary','monophonic'])&&
    context(t.context)&&number(t.bpm,30,220)&&number(t.duration,0,86400)&&Number.isFinite(t.date)&&
    ['mic','virtual'].includes(t.source)&&number(t.tolerance,1,1000)&&
    (t.monophonic===undefined||typeof t.monophonic==='boolean')&&
    Array.isArray(t.targets)&&t.targets.length>0&&t.targets.every(v=>target(v)&&Array.isArray(v.locations)&&v.locations.length&&v.locations.every(identifier))&&
    Array.isArray(t.played)&&t.played.every(target)&&
    only(s,['pitch','rhythm','mean','spread','uncertain','missed','incomplete','wrong','trouble','clean'])&&
    ['pitch','rhythm','mean','spread'].every(k=>s[k]===null||Number.isFinite(s[k]))&&
    ['uncertain','missed','incomplete','wrong'].every(k=>number(s[k]))&&typeof s.clean==='boolean'&&
    Array.isArray(s.trouble)&&s.trouble.every(b=>only(b,['measure','rhythm','errors','skipped'])&&['measure','rhythm','errors','skipped'].every(k=>number(b[k])));
}
export const notebookKey=h=>'piano-practice:v1:'+h;
export function validateValue(key,raw){
  check(allowedKey(key)&&typeof raw==='string');
  if(key===last){check(validId(raw));return raw;}
  if(key==='piano-ui:notebook'){check(['open','closed'].includes(raw));return raw;}
  const value=json(raw);
  if(key.startsWith('piano-reading:'))check(Number.isInteger(value)&&number(value,1,100000));
  if(key===favorites)check(unique(value)&&value.every(validId));
  if(key===ideas)check(keyed(value)&&value.every(r=>
    only(r,['name','id','date','origin','bpm','notes','context'])&&label(r.name,60)&&r.name.trim()&&
    number(r.date,0,9e15)&&(r.origin===null||isHash(r.origin))&&number(r.bpm,20,400)&&label(r.context,500)&&
    Array.isArray(r.notes)&&r.notes.length>0&&r.notes.length<=4096&&r.notes.every(n=>
      only(n,['pitch','startBeat','durationBeats'])&&Number.isInteger(n.pitch)&&number(n.pitch,0,127)&&
      number(n.startBeat,0,20000)&&number(n.durationBeats,.001,20000))));
  if(key===lists)check(keyed(value)&&value.every(l=>only(l,['name','id','items'])&&label(l.name,60)&&l.name.trim()&&unique(l.items)&&l.items.every(validId)));
  if(key==='tempo-options:v1'){
    const v={...defaults,...value};
    check(only(value,Object.keys(defaults))&&[0,2,4,8].includes(v.count)&&[1,2,3,4].includes(v.subdivision)&&
      ['p','b','n'].includes(v.shortcut)&&['q','v','l'].includes(v.stopKey)&&number(v.backing,0,100)&&
      number(v.tolerance,1,1000)&&number(v.offset,-1000,1000)&&['click','adaptive','focus'].every(k=>typeof v[k]==='boolean'));
  }
  if(key==='finger-profiles:v2')check(only(value,['left','right'])&&Object.values(value).every(p=>
    only(p,['comfortable','maximum','style','level','fourth'])&&number(p.comfortable,1,24)&&number(p.maximum,p.comfortable,24)&&
    ['comfort','legato','fast'].includes(p.style)&&['middle','beginner','expert','advanced'].includes(p.level)&&['normal','light'].includes(p.fourth)));
  const type=studyKey(key)?.type;
  if(type==='resume'){
    const h=value.hands;
    check(only(value,['position','performanceBeat','bpm','zoom','region','channel','loop','hands'])&&
      number(value.position)&&number(value.performanceBeat??0)&&number(value.bpm,30,220)&&
      [70,85,100,115,130].includes(value.zoom)&&region(value.region)&&label(value.channel)&&typeof value.loop==='boolean'&&
      (!h||(only(h,['guide','accompaniment','other','dim','mapping','mode'])&&hand(h.mode)&&mapping(h.mapping)&&
        ['guide','accompaniment','other'].every(k=>number(h[k],0,100))&&typeof h.dim==='boolean')));
  }
  if(type==='takes')check(keyed(value)&&value.every(validTake),'El historial a tempo no es válido.');
  if(type==='attempts'){
    const rows=readProgress({getItem:()=>raw},'');
    check(only(value,['version','attempts'])&&keyed(rows)&&rows.every(r=>context(r.context)&&
      only(r.summary,['total','reached','solved','clean','errors','skipped','trouble'])&&
      r.summary.trouble.every(v=>only(v,['measure','errors','skipped','solved']))&&
      r.outcomes.every(v=>v===null||only(v,['errors','pitches','status']))&&
      only(r,['id','context','startedAt','updatedAt','status','index','summary','accepted','outcomes'])));
  }
  if(type==='annotations'){
    check(keyed(value)&&value.every(r=>only(r,['id','kind','start','end','label','hand','color','symbol','notes','status','targetBpm'])&&
      identifier(r.start)&&identifier(r.end)));
    // Validate shape without dropping records that no longer resolve against OSMD.
    for(let i=0;i<value.length;i+=2000)parseNotebookBackup(JSON.stringify({format:'piano-notebook',version:1,
      scoreKey:key,records:value.slice(i,i+2000)}),key,{has:()=>true,get:()=>({time:0,kind:'nota'})});
  }
  return value;
}

export const empty=()=>({values:{},scores:[],unresolved:[]});
export function legacyJSON(text,hash){
  const v=json(text),data=empty();
  check(v.version===1&&isHash(hash),'Versión incompatible o partitura ausente.');
  if(v.format==='piano-notebook'){
    check(v.scoreKey===notebookKey(hash),'Abrí la misma edición antes de importar el cuaderno.');
    data.values[v.scoreKey]=JSON.stringify(v.records);
  } else {
    check(v.format==='piano-progress'&&v.scoreHash===hash,'Abrí la misma edición antes de importar el progreso.');
    check(Array.isArray(v.attempts)&&Array.isArray(v.timed));
    data.values['piano-attempts:v1:'+hash]=JSON.stringify({version:1,attempts:v.attempts});
    data.values['piano-tempo:v1:'+hash]=JSON.stringify(v.timed);
  }
  for(const [k,v] of Object.entries(data.values))validateValue(k,v);
  return data;
}

// Keep unusable local rows separate and inert. Never send them through a UI
// parser or drop them just because the current reader cannot resolve a note.
export async function collect(raw,catalog){
  const data=empty();
  data.unresolved=[...raw.unresolved];
  for(const [key,value] of Object.entries(raw.values)){
    if(!allowedKey(key))continue;
    try{validateValue(key,value);data.values[key]=value;}
    catch{data.unresolved.push({key,raw:value,reason:'Registro local ilegible'});}
  }
  for(const s of raw.scores){
    try{
      if(s.xml==null && catalog.some(c=>c.id===s.id&&c.hash===s.hash&&!c.edition)){
        data.scores.push(s);continue;
      }
      check(typeof s.xml==='string' && bytes(s.xml)<=MAX_XML_BYTES);
      const hash=await hashXml(s.xml);
      check(!s.hash||hash===s.hash);
      const cat=catalog.find(c=>c.id===s.id);
      if(cat)check(cat.hash===hash);
      else check(s.local && s.id==='local-'+hash);
      data.scores.push(cat?{...cat,xml:s.xml,openedAt:s.openedAt}:{...s,hash});
    } catch{
      data.unresolved.push({key:'score',raw:JSON.stringify({id:s.id,hash:s.hash,xml:s.xml,title:s.title}),reason:'Edición local sin verificar'});
    }
  }
  return data;
}

export function inventory(data,catalog){
  const counts={entries:data.scores.length,personal:0,markers:0,regions:0,fingers:0,attempts:0,takes:0,
    sessions:0,collections:0,favorites:0,preferences:0,pending:data.unresolved.length};
  const byHash=new Map(),refs=new Set();
  const entry=h=>{
    if(!byHash.has(h))byHash.set(h,{hash:h,kind:'missing',annotations:0,attempts:0,takes:0,resume:0});
    return byHash.get(h);
  };
  let size=0;
  for(const s of data.scores){
    const row=entry(s.hash);
    if(s.local)counts.personal++;
    if(s.local||s.edition)row.kind='embedded';
    else if(row.kind!=='embedded')row.kind='catalog-reference';
    size+=bytes(s.xml||'');
  }
  for(const [k,v] of Object.entries(data.values)){
    size+=bytes(v);
    const info=studyKey(k);
    if(!info){
      if(k===ideas)counts.ideas=json(v).length;
      else if(k===favorites){const ids=json(v);counts.favorites=ids.length;ids.forEach(id=>refs.add(id));}
      else if(k===lists){const groups=json(v);counts.collections=groups.length;groups.forEach(g=>g.items.forEach(id=>refs.add(id)));}
      else{counts.preferences++;if(k===last)refs.add(v);}
      continue;
    }
    const e=entry(info.hash),value=json(v);
    if(info.type==='annotations'){
      e.annotations=value.length;
      for(const r of value)counts[r.kind+'s']++;
    }else if(info.type==='resume'){e.resume=1;counts.sessions++;}
    else{e[info.type]=(value.attempts||value).length;counts[info.type]+=e[info.type];}
  }
  for(const p of data.unresolved)size+=bytes(p.raw);
  const known=new Set(data.scores.map(s=>s.id));
  const missingIds=[];
  for(const id of refs)if(!known.has(id)){
    const c=catalog.find(s=>s.id===id);
    if(c)entry(c.hash);else missingIds.push(id);
  }
  const editions=[...byHash.values()].sort((a,b)=>a.hash.localeCompare(b.hash));
  for(const e of editions)if(e.kind==='missing'&&catalog.some(s=>s.hash===e.hash))e.kind='catalog-reference';
  return {counts,editions,size,missingIds};
}

export const portableName=name=>label(name,255)&&name&&!/[\/\\?#:\x00-\x1f]/.test(name)?name:undefined;
export function personal(entry,xml){
  const {metadata:{report,title,composer,keySignature}}=describeXml(xml);
  check(entry.id==='local-'+entry.hash && label(entry.title,4096));
  return {id:entry.id,local:true,hash:entry.hash,xml,openedAt:entry.openedAt,fileName:portableName(entry.fileName),
    title:entry.title||title,composer,keySignature,report,detail:report.measures+' compases · Archivo personal'};
}

const stable=v=>JSON.stringify(v,(_,item)=>plain(item)?Object.fromEntries(Object.keys(item).sort().map(k=>[k,item[k]])):item);
export function reconcile(base,incoming,choices={}){
  const result={values:{...base.values},scores:[...base.scores],unresolved:[...base.unresolved]};
  const conflicts=[];
  let added=0,duplicates=0;
  const choose=(key,old,next)=>{
    if(old===undefined){added++;return next;}
    if(stable(old)===stable(next)){duplicates++;return old;}
    const name=key.split(':')[0];
    conflicts.push({key,name,old,next});
    return choices[key]==='incoming'?next:old;
  };
  for(const item of incoming.scores){
    const index=result.scores.findIndex(s=>s.id===item.id);
    if(index===-1){result.scores.push(item);added++;}
    else {
      const old=result.scores[index];
      check(old.hash===item.hash,'Una edición ya guardada tiene otro contenido.');
      result.scores[index]={...old,xml:old.xml||item.xml,openedAt:Math.max(item.openedAt||0,old.openedAt||0)||undefined};
      duplicates++;
    }
  }
  for(const p of incoming.unresolved){
    if(!result.unresolved.some(x=>stable(x)===stable(p))){result.unresolved.push(p);added++;}
    else duplicates++;
  }
  for(const [k,v] of Object.entries(incoming.values)){
    const type=studyKey(k)?.type;
    const existing=result.values[k];
    if(k===favorites){
      const ids=new Set(json(existing||'[]'));
      for(const id of json(v)){if(ids.has(id))duplicates++;else {ids.add(id);added++;}}
      result.values[k]=JSON.stringify([...ids]);
    }else if(k===ideas||k===lists||['annotations','takes','attempts'].includes(type)){
      const rows=raw=>raw?(type==='attempts'?json(raw).attempts:json(raw)):[];
      const next=new Map(rows(existing).map(r=>[r.id,r]));
      for(const r of rows(v)){
        const name=k===ideas?'Idea':k===lists?'Colección':type==='annotations'?({finger:'Digitación',marker:'Marcador',region:'Región'})[r.kind]:
          type==='takes'?'Toma':'Intento';
        next.set(r.id,choose(name+':'+k+':'+r.id,next.get(r.id),r));
      }
      const merged=[...next.values()];
      if(type==='takes')merged.sort((a,b)=>b.date-a.date);
      if(type==='attempts')merged.sort((a,b)=>b.updatedAt-a.updatedAt);
      result.values[k]=JSON.stringify(type==='attempts'?{version:1,attempts:merged}:merged);
    }else{
      const names={[last]:'Última obra','piano-ui:notebook':'Cuaderno abierto','tempo-options:v1':'Práctica a tempo',
        'finger-profiles:v2':'Perfil de manos'};
      const key=(names[k]||(type==='resume'?'Sesión':'Página'))+':'+k;
      const val=raw=>raw===undefined?undefined:[last,'piano-ui:notebook'].includes(k)?raw:json(raw);
      const selected=choose(key,val(existing),val(v));
      result.values[k]=typeof selected==='string'?selected:JSON.stringify(selected);
    }
  }
  return {result,conflicts,added,duplicates};
}
