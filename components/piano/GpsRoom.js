import {useEffect,useMemo,useRef,useState} from 'react';
import {analyze,chordName,keyName,tonality} from '../../lib/harmony.mjs';
import {scenes,roles,route,home,hear,guidance} from '../../lib/gps.mjs';
import {GpsClock,Planner} from '../../lib/gps-clock.mjs';
import {tone} from '../../lib/improv.mjs';
import {pitchName} from '../../lib/practice-session.mjs';
import {excerpt,routeNote} from '../../lib/music-session.mjs';
import {WebAudioTransport} from '../../lib/playback';
import VirtualKeyboard from './VirtualKeyboard';
import Ideas from './Ideas';

const keys=Array.from({length:24},(_,i)=>tonality(i%12,i>=12));
const title=c=>chordName(c);
const names=notes=>notes.map(n=>pitchName(n.pitch)).join(' · ');
function seed(scene,role='listen'){
  const goal=tonality(scene.root,scene.minor);
  const path=route(scene.start||home(goal),goal,scene);
  return {...scene,bar:0,path,goal,heard:[],role,changes:0};
}

export default function GpsRoom({session,score,close,back,dirty}){
  const starts=useMemo(()=>{
    const part=excerpt(score,session);
    if(!part)return scenes;
    const events=analyze(score,part);
    const start=events[session.index||0]?.root!=null?events[session.index||0]:events.find(c=>c.root!=null);
    if(!start)return scenes;
    return [...scenes,{...scenes[0],root:start.key.root,minor:start.key.minor,start,
      name:'Pasaje · '+title(start),bpm:Math.max(48,Math.min(168,Math.round(session.bpm)||92))}];
  },[score,session]);
  const [s,show]=useState(()=>seed(starts[0]));
  const [slot,setSlot]=useState(0),[running,run]=useState(false),[active,setActive]=useState(null);
  const [engine,report]=useState('loading'),[error,fail]=useState('');
  const [attacks,setAttacks]=useState([]);
  const [fold,setFold]=useState(false),[playing,setPlaying]=useState(''),[locked,setLocked]=useState(false);
  const clock=useRef(null),player=useRef(null),capture=useRef(null);
  function set(state){
    clock.current.set(state);show(state);
  }
  function stop(){
    clock.current.stop();run(false);setSlot(0);setActive(null);setAttacks([]);
    player.current?.dispose();player.current=null;setPlaying('');
  }
  function role(value){
    const c=clock.current;
    c.role(value);show(c.state);setAttacks([]);
    if(value==='listen')setActive(value);
  }
  useEffect(()=>{
    const planner=new Planner(()=>new Worker(GPS_WORKER_URL),report);
    const c=clock.current=new GpsClock(planner,(state,step,mode,notes)=>{
      setAttacks(notes);
      show(state);setSlot(step);setActive(mode);
    },()=>{run(false);fail('No se pudo iniciar el audio. Probá de nuevo.');});
    c.set(s);
    const hide=()=>{if(document.hidden)stop();};
    const shortcut=e=>{
      if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||
         e.target.closest?.('input:not([type=range]),textarea,select,[contenteditable]')||!/^[1-4]$/.test(e.key))return;
      e.preventDefault();role(roles[Number(e.key)-1][0]);
    };
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('keydown',shortcut);
    return ()=>{
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('keydown',shortcut);
      c.stop();planner.dispose();player.current?.dispose();
    };
  },[]);
  async function listen(id,notes,length,bpm){
    stop();fail('');
    if(id===playing)return;
    const p=new WebAudioTransport(()=>{},()=>{if(player.current===p)stop();});
    player.current=p;setPlaying(id);
    try{await p.play(notes,length,bpm,0);}
    catch{if(player.current===p){stop();fail('No se pudo escuchar la idea.');}}
  }
  function receive(event){
    routeNote(event,{activity:'improvise',source:'virtual',observe:n=>{
      capture.current?.add(n);
      const c=clock.current;
      c.key(n.pitch,n.type==='noteon');
      if(n.type!=='noteon')return;
      const next=hear(c.state,n,c.state.bpm,c.held);
      if(next.redirect){
        next.path=route(next.path[0],next.goal,next,next.via);
        next.changes++;
      }
      set(next);
    }});
  }
  function adjust(patch,reroute=false){
    const next={...clock.current.state,...patch};
    if(reroute){
      next.path=route(next.path[0],next.goal,next);
      next.redirect=false;next.arrived=false;
    }
    set(next);
  }
  const [current,next]=s.path;
  const guide=guidance(current,next,s.heard.at(-1)?.pitch);
  const motif=s.pin||s.heard.slice(-4);
  const origin=s.start?session.material.revision:null;
  return <section className="ear-lab harmony-room gps-room" data-engine={engine} data-mode={s.role}
    data-active={active||''} data-bar={s.bar} data-slot={slot} data-changes={s.changes}>
    <div className="gps-config">
      <label>Partida
        <select aria-label="Partida" disabled={locked} value={s.name} onChange={e=>{
          stop();set(seed(starts.find(x=>x.name===e.target.value),s.role));e.target.blur();
        }}>{starts.map(scene=><option key={scene.name}>{scene.name}</option>)}</select>
      </label>
      <label>Destino
        <select aria-label="Destino" value={s.goal.root+12*Number(s.goal.minor)}
          onChange={e=>{adjust({goal:keys[+e.target.value]},true);e.target.blur();}}>
          {keys.map((k,i)=><option key={i} value={i}>{keyName(k)}</option>)}
        </select>
      </label>
      <label className="gps-speed">{s.bpm} BPM
        <input aria-label="Tempo GPS" type="range" min="48" max="168" disabled={locked} value={s.bpm}
          onPointerUp={e=>e.currentTarget.blur()} onChange={e=>adjust({bpm:+e.target.value})}/>
      </label>
      <button className="gps-go" onClick={()=>{stop();fail('');if(!running){run(true);clock.current.start();}}}>
        {running?'■ Detener':'▶ Iniciar GPS'}
      </button>
    </div>
    <div className="gps-map">
      <div className="gps-heading">
        <b>COMPÁS {s.bar+1}</b>
        <span className="gps-meter" aria-label={'Pulso '+(1+(slot>>1))}>
          {[0,1,2,3].map(i=><i key={i} data-on={running&&i===(slot>>1)}/>)}
        </span>
        <span>{s.arrived?'Llegaste · nueva vuelta':s.changes?'Recálculos · '+s.changes:'4/4'}</span>
      </div>
      <ol aria-label="Ruta armónica">{s.path.map((c,i)=><li key={i} aria-current={i===0?'step':undefined}>
        <small>{!i?'Ahora':i===s.path.length-1?'Destino':i===1?'Después':'Puente'}</small>
        <strong>{title(c)}</strong></li>)}</ol>
      <div className="gps-tip" role="status">
        <span>{s.redirect?'Ruta recalculada por '+(s.via?.tones?title(s.via):pitchName(s.heard.at(-1).pitch))+' · seguí por '+title(next):
          s.foreign?'Probá resolver '+pitchName(s.heard.at(-1).pitch)+' en '+pitchName(guide[0]):
          !s.heard.length?'Probá esta idea': 'Apuntá a '+pitchName(guide[2])+' sobre '+title(next)}</span>
        <strong>{guide.map(n=>pitchName(n)).join('  →  ')}</strong>
      </div>
    </div>
    <div className="gps-modes" role="group" aria-label="Autonomía">
      {roles.map(([id,label,hint],i)=><button key={id} aria-label={label} aria-keyshortcuts={String(i+1)}
        aria-pressed={s.role===id} onClick={()=>role(id)}>
        <kbd>{i+1}</kbd>{label}<small>{s.role===id&&running&&active!==id?'Próximo pulso':hint}</small>
      </button>)}
    </div>
    <div className="gps-sliders">{[['adventure','Aventura'],['tension','Tensión'],['density','Densidad']].map(([key,label])=>
      <label key={key}>{label} <output>{s[key]}</output>
        <input type="range" aria-label={label} min="0" max="100" value={s[key]}
          onPointerUp={e=>e.currentTarget.blur()} onChange={e=>adjust({[key]:+e.target.value},key!=='density')}/></label>)}</div>
    <div className="gps-memory">
      <strong>{s.pin?'Motivo fijo':'Tu motivo'}</strong>
      <span>{names(motif)||'Tocá dos o más notas'}</span>
      <button disabled={motif.length<2} onClick={()=>adjust({pin:s.pin?null:motif})}>{s.pin?'Soltar motivo':'Fijar motivo'}</button>
      <button onClick={()=>adjust({goal:tonality(s.root,s.minor),heard:[],pin:null,changes:0,foreign:false},true)}>Volver a casa</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    <div className="lab-keys">
      {fold&&<button onClick={()=>setFold(false)}>Mostrar teclado</button>}
      <VirtualKeyboard inLesson folded={fold} onClose={()=>setFold(true)} onNote={receive}
        attacks={attacks}
        guidance={pitch=>tone(current,pitch)} pendingPitches={[guide[0]]}/>
    </div>
    <Ideas {...{listen,playing,capture,dirty,setLocked,origin}} bpm={s.bpm} context={'GPS · '+s.name+' → '+keyName(s.goal)}/>
    <details className="gps-how"><summary>Cómo navegar · {engine==='local'?'motor local de respaldo':'motor local'}</summary>
      <p>Elegí una partida y pulsá Iniciar GPS. Con 1 tocás vos. Con 2 el GPS pone la base, con 3 responde arriba y con 4 toma las dos manos. Cambiá en pleno vuelo. Las manos nuevas entran a partir del próximo pulso.</p>
      <p>El verde marca el acorde y la franja dorada sugiere una nota. Los destellos azules son ataques del GPS. Probá las 88 teclas para ver el bajo. Sostené un acorde mayor o menor distinto, o repetí una nota ajena a la tonalidad, para cambiar el camino. Cada acorde dura un compás.</p>
      <p>Aventura cambia el recorrido y los saltos, Tensión agrega colores y Densidad ajusta los ataques. Fijá las últimas cuatro notas para inspirar la respuesta. El motivo se pierde al salir. Grabar idea conserva tus propias notas.</p>
    </details>
    <div className="lab-line"><button onClick={back}>Improvisar con base</button><button onClick={close}>Volver al atril</button></div>
  </section>;
}
