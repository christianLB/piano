import {useEffect,useMemo,useRef,useState} from 'react';
import {snapshot,activate,previousSnapshot,unfinished,discardDraft,isLegacy} from '../../lib/workspace.mjs';
import {collect,inventory,reconcile,notebookKey,json} from '../../lib/study-data.mjs';
import {readArchive,makeArchive} from '../../lib/study-archive.mjs';
import {describeXml,obtainScore} from '../../lib/repertoire.mjs';
import {hashXml} from '../../lib/library.mjs';
import catalog from '../../lib/shelf.json';
import {inspectEdition} from './ScoreCheck';

const titles={entries:'Obras abiertas o importadas',personal:'Archivos personales',regions:'Regiones',markers:'Marcadores',fingers:'Digitaciones',
  attempts:'Intentos libres',ideas:'Ideas musicales',takes:'Tomas a tempo',collections:'Colecciones',favorites:'Favoritos',sessions:'Sesiones',preferences:'Ajustes',pending:'Por revisar'};
const size=n=>n>=1073741824?(n/1073741824).toFixed(1)+' GiB':n<1048576?Math.ceil(n/1024)+' kB':(n/1048576).toFixed(1)+' MiB';
const editionName=(hash,data)=>data.scores.find(s=>s.hash===hash)?.title||catalog.find(s=>s.hash===hash)?.title||hash.slice(0,12);
function Counts({info}){
  return <dl className="backup-counts">{Object.entries(titles).map(([k,label])=>
    <div key={k}><dt>{label}</dt><dd data-count={k}>{info.counts[k]??0}</dd></div>)}</dl>;
}
function Details({data,info}){
  return <details className="backup-detail"><summary>Ver ediciones y archivos necesarios ({info.editions.length})</summary>
    {info.editions.map(e=><div key={e.hash}>
      <strong>{editionName(e.hash,data)}</strong>
      <span>{e.kind==='embedded'?'XML incluido':e.kind==='missing'?'Falta el XML':catalog.find(c=>c.hash===e.hash)?.file?'Requiere descarga':'Incluida en la app'}</span>
      <small>{e.annotations} marcas · {e.attempts} intentos · {e.takes} tomas · {e.hash.slice(0,10)}</small>
    </div>)}
    {data.unresolved.map((u,i)=><p key={i}>{u.reason} · {u.key.slice(0,32)}</p>)}
    {info.missingIds.map(id=><p key={id}>Ficha ausente · {id.slice(0,22)}</p>)}
  </details>;
}
function Download({part}){
  return <button className="lib-primary" onClick={()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(part.blob);a.download=part.name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }}>Descargar {part.name}</button>;
}
function Conflict({item,choose,selected}){
  const show=v=>typeof v==='string'?(catalog.find(s=>s.id===v)?.title||v):JSON.stringify(v,null,2);
  return <fieldset><legend>{item.name} · {item.old?.label||item.old?.name||item.key.split(':').at(-1).slice(0,10)}</legend>
    {['local','incoming'].map(k=><label key={k}><input type="radio" name={item.key} checked={selected===k} onChange={()=>choose(k)}/>
      {k==='local'?'Conservar actual':'Usar copia'}<pre>{show(k==='local'?item.old:item.next)}</pre></label>)}
  </fieldset>;
}

async function inspect(data,report,fetchExternal,annotationsOnly=false){
  const issues=[];
  const started=Date.now();
  const markers=inventory(data,catalog).editions;
  for(const [i,e] of markers.entries()){
    if(Date.now()-started>180000)throw Error('La comprobación tardó demasiado. Tu espacio sigue intacto.');
    const ref=catalog.find(c=>c.hash===e.hash);
    const item=data.scores.find(c=>c.hash===e.hash);
    const notes=json(data.values[notebookKey(e.hash)]||'[]');
    if(annotationsOnly&&!notes.length)continue;
    if(!item&&!notes.length&&!e.attempts&&!e.takes&&!e.resume)continue;
    const name=editionName(e.hash,data);
    report('Comprobando '+(i+1)+' de '+markers.length+' · '+name);
    let xml=item?.xml;
    if(!xml && ref && (!ref.file||fetchExternal)){
      try {xml=await obtainScore(ref);}catch{}
      if(xml&&await hashXml(xml)!==e.hash)throw Error('Cambió la edición de '+name+'.');
      if(xml&&item)item.xml=xml;
    }
    if(!xml){issues.push(name+' · Falta el archivo. Las marcas se conservan por su huella.');continue;}
    const analysis=describeXml(xml);
    await inspectEdition(xml,analysis,null,targets=>{
      const missing=notes.filter(r=>!targets.has(r.start)||!targets.has(r.end)||
        (r.kind==='finger'&&targets.get(r.start)?.kind!=='nota')||targets.get(r.start)?.time>targets.get(r.end)?.time);
      if(missing.length)issues.push(name+' · '+(missing.length===1?'1 marca sin destino. Se conserva sin reasignar.':missing.length+' marcas sin destino. Se conservan sin reasignar.'));
    });
  }
  return issues;
}

export default function Backup({current,setLocked,back}){
  const [base,setBase]=useState(null), [draft,setDraft]=useState(null);
  const [busy,setBusy]=useState('Leyendo inventario…'), [error,setError]=useState('');
  const [preview,setPreview]=useState(null), [choices,setChoices]=useState({});
  const [parts,setParts]=useState([]), [saved,setSaved]=useState(false);
  const [warnings,setWarnings]=useState([]);
  const [external,setExternal]=useState(false);
  const started=useRef(false),screen=useRef(null);
  const run=async (message,fn)=>{
    setBusy(message);setLocked(true);setError('');
    try {await fn();}
    catch(e){
      setError(e.name==='QuotaExceededError'?'No hay espacio suficiente. Se conserva tu biblioteca. Descargá una copia.':
        e.name==='SyntaxError'||e.name==='RangeError'?'Archivo incompleto o ilegible. Tu estudio sigue intacto.':e.message);
      try{setDraft(await unfinished());}catch{}
    } finally {setBusy('');setLocked(false);screen.current?.closest('.dialog-body')?.scrollTo(0,0);}
  };
  const load=async()=>{
    setDraft(await unfinished());
    const state=await snapshot();
    const data=await collect(state.raw,catalog);
    // Quota reporting can lag behind IndexedDB, particularly just after a restart.
    const info=inventory(data,catalog);
    setBase({state,data,info,free:null});
    navigator.storage?.estimate?.().then(estimate=>{
      setBase(old=>old?.state===state?{...old,free:estimate.quota-estimate.usage}:old);
    }).catch(()=>{});
  };
  useEffect(()=>{
    if(started.current)return;
    started.current=true;
    run('Leyendo inventario…',load);
  },[]);
  const prepare=(mode,files)=>run('Revisando el contenido…',async()=>{
    setChoices({});setParts([]);setSaved(false);
    const {data}=base;
    if(mode==='restore'){
      const incoming=await readArchive(files,catalog,current?.hash);
      const review=reconcile(data,incoming);
      const issues=await inspect(review.result,setBusy,external);
      setPreview({mode,incoming,issues});
    }else if(mode==='rollback'){
      const original=await previousSnapshot();
      const prior=await collect(original,catalog);
      const issues=await inspect(prior,setBusy,false);
      setPreview({mode,original,prior,issues});
    }else{
      const issues=await inspect(data,setBusy,false);
      setPreview({mode,issues});
    }
  });
  const merge=useMemo(()=>!preview?null:preview.mode==='restore'?reconcile(base.data,preview.incoming,choices):
    {result:preview.prior||base.data,conflicts:[]},[preview,base,choices]);
  const finalInfo=merge&&inventory(merge.result,catalog);
  const unresolved=merge?.conflicts.filter(c=>!choices[c.key]).length;
  const rollback=preview?.mode==='rollback', migration=preview?.mode==='migration';
  const save=()=>run('Creando y verificando la copia…',async()=>{
    const now=await snapshot();
    if(now.signature!==base.state.signature)throw Error('Tus datos cambiaron. Volvé a abrir Respaldo.');
    setParts([]);
    try { setWarnings(await inspect(base.data,setBusy,false,true)); }
    catch { setWarnings(['No se pudieron comprobar todos los destinos musicales. Se conservan los datos originales.']); }
    setBusy('Verificando los archivos…');
    const files=await makeArchive(base.data,catalog,base.state.head.revision);
    if((await snapshot()).signature!==now.signature)throw Error('Los datos cambiaron durante la copia. Volvé a abrir Respaldo.');
    setParts(files);setSaved(false);
  });
  const apply=()=>run('Verificando el nuevo espacio…',async()=>{
    const target=rollback?preview.original:merge.result;
    if(!rollback){
      const issues=await inspect(target,setBusy,external);
      if(issues.some(issue=>!preview.issues.includes(issue))){
        setPreview({...preview,issues});
        return;
      }
    }
    await activate(base.state,target,{rollback,onProgress:(i,n)=>setBusy('Preparando registros · '+i+' de '+n)});
  });
  const reset=()=>{setPreview(null);setParts([]);setChoices({});setSaved(false);setError('');};
  const info=base?.info;
  const partial=info&&(info.missingIds.length||info.counts.pending||info.editions.some(e=>e.kind==='missing'));
  const downloads=parts.length>0&&<div className="backup-download" role="status">
    <strong>{partial||warnings.length?'Copia parcial':'Copia verificada'} · {parts.length===1?size(parts[0].blob.size):parts.length+' partes'}</strong>
    {warnings.map((message,i)=><p key={i}>{message}</p>)}
    <p>Guardá {parts.length===1?'el archivo':'todas las partes juntas'} en un lugar privado. La copia no está cifrada.</p>
    {parts.map(p=><Download key={p.name} part={p}/>)}
    <small>Para comprobar la descarga, elegí el archivo en Revisar copia.</small>
  </div>;
  return <section ref={screen} className="backup repertoire" aria-busy={!!busy}>
    <div className="backup-toolbar"><button disabled={!!busy} onClick={preview?reset:back}>{preview?'Cancelar revisión':'Volver a la biblioteca'}</button>
      {base&&<span>{isLegacy()?'Almacenamiento anterior':'Espacio local'} · {base.free!=null?size(base.free)+' libres aprox.':'En este dispositivo'}</span>}</div>
    {busy&&<div className="backup-working" role="status"><progress/>{busy}</div>}
    {error&&<p className="backup-warning" role="alert">{error}</p>}
    {draft&&!busy&&<div className="backup-warning">Preparación interrumpida · {draft.offset} registros guardados. Repetí la misma operación para continuar.
      <button onClick={()=>run('Descartando borrador…',async()=>{await discardDraft();setDraft(null);})}>Descartar preparación</button></div>}
    {base&&!busy&&!preview&&<>
      <div className="backup-banner">
        <div><h3>Tu estudio, en un archivo</h3>
          <p>Guardá tus partituras, anotaciones, progreso y preferencias para retomar en otro equipo.</p>
          <small>Archivo .pianolab.zip sin cifrar · Sin audio del micrófono</small></div>
        <button onClick={save}>Exportar todo</button>
      </div>
      {downloads}
      {!!base.state.volatile&&<p role="alert" className="backup-warning">Hay cambios sólo en memoria. Exportá todo ahora, antes de cerrar.</p>}
      <div className="backup-grid">
        <article><h3>En este navegador</h3>
          <Counts info={info}/>
          <p>{size(info.size)} de datos estimados. Sólo se incluyen los intentos que todavía existen.</p>
          {!!partial&&<p className="backup-warning">Copia parcial. Hay registros para revisar o archivos ausentes.</p>}
          <Details info={info} data={base.data}/>
        </article>
        <div>
          <article><h3>Restaurar una copia</h3>
            <p>Elegí un respaldo o un JSON de cuaderno o progreso de la obra abierta. Podés revisar todo antes de activar.</p>
            <label className="backup-option"><input type="checkbox" checked={external} onChange={e=>setExternal(e.target.checked)}/> Descargar muestras externas verificadas si faltan</label>
            <label className="backup-import">Revisar copia<input type="file" multiple accept=".zip,.json" aria-label="Revisar copia" onChange={e=>{
              const files=Array.from(e.target.files);e.target.value='';if(files.length)prepare('restore',files);
            }}/></label>
          </article>
          {isLegacy()&&<article><h3>Migrar este navegador</h3>
            <p>Pasá al nuevo espacio local para guardar tomas largas. Conservamos los datos anteriores.</p>
            <button onClick={()=>prepare('migration')}>Revisar migración</button></article>}
          {base.state.head.previous&&<article><h3>Recuperar el espacio anterior</h3>
            <p>Volvé a la biblioteca que usabas antes del último cambio.</p>
            <button onClick={()=>prepare('rollback')}>Revisar vuelta atrás</button></article>}
        </div>
      </div>
      <p className="backup-foot">Todo se procesa en este dispositivo. Las obras del catálogo pueden requerir una nueva descarga. La copia conserva el MusicXML extraído de cada MXL personal.</p>
    </>}
    {preview&&!busy&&<>
      <div className="backup-banner"><div><h3>{rollback?'Volver al espacio anterior':migration?'Migrar este navegador':'Revisá los cambios'}</h3>
        <p>{rollback?'Conservamos ambos espacios. Guardá primero una copia con tus cambios más recientes.':
          'Tu biblioteca actual sigue intacta. Cerrá las otras pestañas de Piano antes de activar.'}</p>
      </div></div>
      {rollback&&<><button onClick={save}>Exportar cambios actuales</button>{downloads}
        {!!parts.length&&<label className="backup-option"><input type="checkbox" checked={saved} onChange={e=>setSaved(e.target.checked)}/> Guardé la copia completa con mis cambios</label>}</>}
      {merge.added!==undefined&&<p className="backup-totals">{merge.added} nuevos · {merge.duplicates} duplicados · {merge.conflicts.length} conflictos</p>}
      <article><h3>Así quedaría tu estudio</h3>
        <Counts info={finalInfo}/>
        <p>{rollback?'Se reactivará el espacio guardado.':'Espacio adicional estimado · '+size(finalInfo.size)}</p>
        <Details info={finalInfo} data={merge.result}/>
      </article>
      {!!(preview.issues.length||finalInfo.counts.pending||finalInfo.missingIds.length)&&<div className="backup-warning">
        <strong>Restauración parcial · Hay datos para revisar</strong>
        {preview.issues.map((s,i)=><p key={i}>{s}</p>)}
        <p>Los registros pendientes se conservan en la copia. Revisá las ediciones antes de seguir.</p></div>}
      {merge.conflicts.length>0&&<article><h3>Elegí qué versión usar</h3>
        <p>Las dos versiones se muestran juntas. Tu espacio anterior seguirá disponible.</p>
        <div className="shelf-actions">{['local','incoming'].map(k=><button key={k} onClick={()=>setChoices(Object.fromEntries(merge.conflicts.map(c=>[c.key,k])))}>
          {k==='local'?'Conservar todas las actuales':'Usar todas las de la copia'}</button>)}</div>
        {merge.conflicts.map(c=><Conflict key={c.key} item={c} selected={choices[c.key]} choose={v=>setChoices({...choices,[c.key]:v})}/>)}
      </article>}
      <div className="backup-confirm">
        <span>{unresolved?unresolved+' decisiones pendientes':'El cambio se puede revertir.'}</span>
        <button className="lib-primary" disabled={!!unresolved||rollback&&!saved||!!base.state.volatile} onClick={apply}>
          {rollback?'Volver al espacio anterior':migration?'Activar migración':'Activar restauración'}</button>
      </div>
    </>}
  </section>;
}
