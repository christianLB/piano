import {useEffect,useMemo,useRef,useState} from 'react';
import {excerpt,musicSession,routeNote} from '../../lib/music-session.mjs';
import {pitchName} from '../../lib/practice-session.mjs';
import {WebAudioTransport} from '../../lib/playback';
import StudioDialog from './StudioDialog';
import VirtualKeyboard from './VirtualKeyboard';

const voices=[[65,71],[64,72]];
const chords=[[43,62,65,71],[48,60,64,72]];
function example(full){
  return (full?chords:voices).flatMap((notes,i)=>notes.map(pitch=>({pitch,startBeat:i*2,durationBeats:1.9})));
}

function EarLab({session,score,close}) {
  const [free,setFree]=useState(false);
  const [answer,setAnswer]=useState('');
  const [heard,setHeard]=useState([]);
  const [playing,setPlaying]=useState('');
  const [error,setError]=useState('');
  const player=useRef(null);
  const material=useMemo(()=>free?musicSession():session,[free,session]);
  const part=useMemo(()=>excerpt(score,material),[score,material]);
  function silence(){
    const old=player.current;
    player.current=null;
    old?.dispose();
  }
  useEffect(()=>{
    const hide=()=>{if(document.hidden){silence();setPlaying('');}};
    document.addEventListener('visibilitychange',hide);
    return ()=>{silence();document.removeEventListener('visibilitychange',hide);};
  },[]);
  async function listen(kind){
    silence();setError('');
    if(kind===playing){setPlaying('');return;}
    const current=new WebAudioTransport(()=>{},()=>{if(player.current===current)setPlaying('');});
    player.current=current;
    setPlaying(kind);
    try {
      if(kind==='excerpt') await current.play(part.notes,part.end,session.bpm,part.start,{tempos:score.written.tempos});
      else await current.play(example(kind==='full'),4,84,0);
    } catch {
      if(player.current===current){silence();setPlaying('');setError('No se pudo iniciar el audio. Probá de nuevo.');}
    }
  }
  const receive=event=>routeNote(event,{activity:'learn',source:'virtual',observe:note=>{
    if(note.type==='noteon')setHeard(prev=>[...prev.slice(-5),pitchName(note.pitch)]);
  }});
  const label=part && (part.first===part.last?'Compás '+(part.first+1):'Compases '+(part.first+1)+'–'+(part.last+1));
  return <section className="ear-lab">
    <div className="lab-line">
      <strong>{part ? label+' · '+session.bpm+' BPM' : 'Teclado libre'}</strong>
      {part && <button disabled={!part.notes.length} onClick={()=>listen('excerpt')}>{playing==='excerpt'?'Detener pasaje':'Escuchar pasaje'}</button>}
      {session.material && <button onClick={()=>{silence();setPlaying('');setFree(!free);setHeard([]);}}>{free?'Recuperar pasaje':'Sin partitura'}</button>}
    </div>
    {!free && <div className="coach-card">
      <span className="coach-kicker">Ejemplo guiado · Do mayor</span>
      <h3>¿Dónde descansan las dos voces?</h3>
      <p>En Sol7, escuchá el Si y el Fa. Probá cantar esas notas y elegí hacia dónde se mueven al llegar a Do mayor.</p>
      <div className="lab-line">
        <button className="coach-go" onClick={()=>listen('pair')}>{playing==='pair'?'Detener voces':'Oír las dos voces'}</button>
        <button onClick={()=>listen('full')}>{playing==='full'?'Detener acordes':'Oír con el bajo'}</button>
      </div>
      <div className="lab-line">
        {['Si sube y Fa baja','Si baja y Fa sube'].map((v,i)=><button key={v} aria-pressed={answer===i} onClick={()=>setAnswer(i)}>{v}</button>)}
      </div>
      <p role="status">{answer===0?'Exacto. Si4 sube a Do5 y Fa4 baja a Mi4. Tocá J → K y F → D.':answer===1?'Escuchá de nuevo la voz más aguda. El Si está a un semitono de Do.':'Este ejemplo es independiente de tu partitura.'}</p>
    </div>}
    <div className="lab-keys">
      <VirtualKeyboard inLesson onClose={close} onNote={receive} pendingPitches={free?[]:answer===0?voices[1]:voices[0]} />
      <div className="lab-line"><span aria-live="polite">{heard.join('  ·  ')||'Probá una frase'}</span><small>Sin puntaje ni grabación</small></div>
    </div>
    {error && <p role="alert">{error}</p>}
    <button className="back-study" onClick={close}>Volver al atril</button>
  </section>;
}

export default function Lesson({session,score,onClose}){
  return <StudioDialog wide open={!!session} title="Aprender · Armonía" onClose={onClose}>
    {session && <EarLab session={session} score={score} close={onClose}/>}
  </StudioDialog>;
}
