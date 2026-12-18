import {useEffect,useRef,useState} from 'react';
import {ideas} from '../../lib/study-keys.mjs';
import {validateValue} from '../../lib/study-data.mjs';
import {studyStorage,flush} from '../../lib/workspace.mjs';
import {recorder} from '../../lib/improv.mjs';

function read(){
  return validateValue(ideas,studyStorage.getItem(ideas)??'[]');
}
export default function Ideas({bpm,origin,context,listen,playing,capture,dirty,setLocked}){
  const [list,setList]=useState(()=>{try{return read();}catch{return null;}});
  const [draft,setDraft]=useState(null);
  const [name,setName]=useState('');
  const [saving,setSaving]=useState(false);
  const [status,setStatus]=useState('');
  const [recording,setRecording]=useState(false);
  const busy=useRef(false);
  function finish(limit=false){
    const notes=capture.current.finish(performance.now());
    capture.current=null;
    setRecording(false);setLocked(false);
    dirty.current=Boolean(notes.length);
    setStatus(limit?'Límite alcanzado. Revisá la idea antes de guardar.':notes.length?'':'Tocá alguna nota para crear una idea.');
    if(notes.length)setDraft({id:crypto.randomUUID(),date:Date.now(),origin,bpm,context,notes});
  }
  useEffect(()=>{
    const hide=()=>{if(document.hidden&&capture.current)finish();};
    const warn=e=>{if(dirty.current){e.preventDefault();e.returnValue='';}};
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('beforeunload',warn);
    return ()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('beforeunload',warn);};
  },[bpm,origin,context]);
  function start(){
    const take=recorder(bpm);
    capture.current={finish:take.finish,add(event){if(!take.add(event))finish(true);}};
    dirty.current=true;setLocked(true);setRecording(true);setStatus('');
  }
  function clear(){
    dirty.current=false;setName('');setDraft(null);
  }
  async function save(){
    if(!name.trim()||busy.current)return;
    busy.current=true;setSaving(true);
    try{
      const data=read();
      const entry={...draft,name:name.trim()};
      const previous=data.find(r=>r.id===draft.id);
      if(previous&&JSON.stringify(previous)!==JSON.stringify(entry))throw Error('Esta idea cambió. Revisá el respaldo.');
      const raw=JSON.stringify(previous?data:[entry,...data]);
      validateValue(ideas,raw);
      studyStorage.setItem(ideas,raw);
      await flush();
      setList(read());clear();setStatus('Idea guardada en este dispositivo.');
    }catch{setStatus('No se pudo confirmar el guardado. Conservá la toma y revisá el respaldo.');}
    finally{setSaving(false);busy.current=false;}
  }
  const play=r=>listen(r.id,r.notes,r.notes.reduce((end,n)=>Math.max(end,n.startBeat+n.durationBeats),0),r.bpm);
  return <section className="ideas">
    <div className="lab-line">
      {!draft?<button className="record" aria-label={recording?'Finalizar idea':'Grabar idea'} aria-pressed={recording} onClick={recording?()=>finish():start}>
        {recording?'Finalizar idea':'Grabar idea'}</button>:<>
        <button onClick={()=>play(draft)}>{playing===draft.id?'Detener idea':'Oír idea'}</button>
        <input aria-label="Nombre de la idea" maxLength={60} placeholder="Nombre de la idea" value={name} onChange={e=>setName(e.target.value)}/>
        <button disabled={saving||!name.trim()} onClick={save}>Guardar idea</button>
        <button disabled={saving} onClick={()=>{if(window.confirm('¿Descartar esta toma?'))clear();}}>Descartar</button>
      </>}
      <small>{recording?'Grabando tus teclas · tocá con A–K':draft?draft.notes.length+' notas':'Solo las teclas que tocás · sin audio del micrófono'}</small>
    </div>
    {status&&<p role="status">{status}</p>}
    {list===null?<p role="alert">No se pudieron leer las ideas. Revisá el respaldo.</p>:
      !!list.length&&<details><summary>Mis ideas · {list.length}</summary>
        {list.map(r=><div key={r.id} className="lab-line">
          <button disabled={recording} onClick={()=>play(r)}>{playing===r.id?'Detener':r.name}</button>
          <small>{r.context} · {r.bpm} BPM · {r.notes.length} notas</small>
        </div>)}
      </details>}
  </section>;
}
