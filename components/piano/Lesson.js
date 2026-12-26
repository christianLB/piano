import {useEffect,useMemo,useRef,useState} from 'react';
import {excerpt,routeNote} from '../../lib/music-session.mjs';
import {pitchName} from '../../lib/practice-session.mjs';
import {WebAudioTransport} from '../../lib/playback';
import StudioDialog from './StudioDialog';
import VirtualKeyboard from './VirtualKeyboard';

const voices=[[65,71],[64,72]];
const chords=[[43,62,65,71],[48,60,64,72]];
function example(full){
  return (full?chords:voices).flatMap((notes,i)=>notes.map(pitch=>({pitch,startBeat:i*2,durationBeats:1.9})));
}

import {analyze,chordName,keyName,tonality,latin} from '../../lib/harmony.mjs';
import {tone,guides,suggestion,patterns,backing,preset,progression,transpose} from '../../lib/improv.mjs';
import Ideas from './Ideas';
import GuideStaff from './GuideStaff';
import Teacher from './Teacher';
import GpsRoom from './GpsRoom';

function EarLab({session,score,close,dirty,changeTitle,initial,openGps}){
  const [improv,setImprov]=useState(initial);
  const [free,setFree]=useState(!session.material);
  const [index,setIndex]=useState(session.index||0);
  const [level,setLevel]=useState(1);
  const [hidden,setHidden]=useState(false);
  const [answer,setAnswer]=useState('');
  const [heard,setHeard]=useState([]);
  const [playing,setPlaying]=useState('');
  const [error,setError]=useState('');
  const [shift,setShift]=useState(0);
  const [style,setStyle]=useState(session.improv?'arp':'block');
  const [bpm,setBpm]=useState(session.bpm||84);
  const [locked,setLocked]=useState(false);
  const [root,setRoot]=useState(0);
  const [minor,setMinor]=useState(false);
  const [meter,setMeter]=useState('4/4');
  const [form,setForm]=useState('turn');
  const [custom,setCustom]=useState('Dm7 G7 Cmaj7 Cmaj7');
  const [expanded,setExpanded]=useState(false);
  const [guide,setGuide]=useState(true);
  const player=useRef(null),capture=useRef(null),strip=useRef(null);
  const part=useMemo(()=>{
    if(free)return null;
    const source=excerpt(score,session);
    if(!expanded||!source)return source;
    const end=score.measures[source.last];
    return excerpt(score,{...session,selection:[],region:{start:score.measures[source.first].startBeat,end:end.startBeat+end.length}});
  },[score,session,expanded,free]);
  const key=useMemo(()=>tonality(root,minor),[root,minor]);
  const text=form==='custom'?custom:preset(form,key);
  const raw=useMemo(()=>part?analyze(score,part):progression(text,key,meter),[part,score,text,key,meter]);
  const events=useMemo(()=>transpose(raw,shift),[raw,shift]);
  const c=events[index],next=events[index+1];
  const label=part?(part.first===part.last?'Compás '+(part.first+1):'Compases '+(part.first+1)+'–'+(part.last+1)):'Teclado libre';
  const tempo=Math.max(30,Math.min(240,Number(bpm)||84));
  const hasLeft=part?.notes.some(n=>session.hands?.mapping[n.part+'/'+n.staff]==='left');
  const options=Object.entries(patterns).filter(([id])=>id==='left'?hasLeft:id!=='original'||part);
  useEffect(()=>{
    const row=strip.current,item=row?.children[index];
    if(item&&(item.offsetLeft<row.scrollLeft||item.offsetLeft+item.offsetWidth>row.scrollLeft+row.clientWidth))
      row.scrollLeft=item.offsetLeft-row.clientWidth/3;
  },[index,events]);
  function silence(){
    const old=player.current;
    player.current=null;
    old?.dispose();
  }
  function stop(){silence();setPlaying('');}
  function reset(){
    stop();setError('');setIndex(0);setHidden(false);
  }
  function switchMode(value){
    if(dirty.current&&!window.confirm('¿Salir de improvisación y descartar la idea sin guardar?'))return;
    dirty.current=false;capture.current=null;setLocked(false);setHidden(false);stop();setImprov(value);changeTitle(value);
  }
  useEffect(()=>{
    const hide=()=>{if(document.hidden)stop();};
    document.addEventListener('visibilitychange',hide);
    return ()=>{silence();document.removeEventListener('visibilitychange',hide);};
  },[]);
  async function listen(kind,notes,length,speed,follow=false,loop=false){
    stop();setError('');
    if(kind===playing)return;
    if(kind==='full'||kind==='pair'){
      notes=example(kind==='full');length=4;speed=84;
    }
    if(!notes.length){setError('No hay notas para esta base. Probá otra o ampliá la selección.');return;}
    let currentIndex=0;
    if(follow)setIndex(0);
    const t=new WebAudioTransport(beat=>{
      if(!follow||player.current!==t)return;
      const pos=(kind==='excerpt'?0:events[0].start)+beat;
      if(pos<events[currentIndex].start||pos>=events[currentIndex].end){
        currentIndex=Math.max(0,events.findLastIndex(e=>e.start<=pos));setIndex(currentIndex);
      }
    },()=>{if(player.current===t)stop();});
    player.current=t;
    setPlaying(kind);
    try{
      const tempos=kind==='excerpt'&&part?score.written.tempos:undefined;
      if(tempos)await t.play(part.notes,part.end,speed,part.start,{tempos});
      else await t.play(notes,length,speed,0,loop?{loopStart:0}:{});
    }catch{if(player.current===t){stop();setError('No se pudo iniciar el audio. Probá de nuevo.');}}
  }
  function audition(pattern,kind=pattern,loop=false){
    const sequence=kind==='chord'?[c]:events;
    const notes=backing(sequence,pattern,part,session.hands?.mapping,shift);
    listen(kind,notes,sequence.at(-1).end-sequence[0].start,tempo,kind!=='chord',loop);
  }
  const receive=event=>routeNote(event,{activity:improv?'improvise':'learn',source:'virtual',observe:note=>{
    capture.current?.add(note);
    if(note.type==='noteon')setHeard(prev=>[...prev.slice(-5),pitchName(note.pitch)]);
  }});
  return <section className="ear-lab harmony-room">
    <div className="lab-line">
      <strong>{label} · {tempo} BPM</strong>
      <div className="duo">
        <button aria-pressed={!improv} onClick={()=>improv&&switchMode(false)}>Armonía</button>
        <button aria-pressed={improv} onClick={()=>!improv&&switchMode(true)}>Improvisar</button>
        <button onClick={openGps}>GPS de improvisación</button>
      </div>
      {session.material&&<button disabled={locked} onClick={()=>{reset();setStyle(improv?'arp':'block');setFree(!free);setShift(0);setHeard([]);}}>{free?'Recuperar pasaje':'Sin partitura'}</button>}
    </div>
    {free?<fieldset className="lab-line controls" disabled={locked}>
      <select aria-label="Centro tonal" value={root} onChange={e=>{reset();setRoot(+e.target.value);}}>
        {Array.from({length:12},(_,i)=><option key={i} value={i}>{latin(i,tonality(i,minor))}</option>)}
      </select>
      <select aria-label="Modo tonal" value={+minor} onChange={e=>{reset();setMinor(!!+e.target.value);}}>
        <option value="0">Mayor</option><option value="1">Menor</option>
      </select>
      <select aria-label="Compás libre" value={meter} onChange={e=>{reset();setMeter(e.target.value);}}>
        {['4/4','3/4','6/8'].map(s=><option key={s}>{s}</option>)}
      </select>
      <select aria-label="Progresión" value={form} onChange={e=>{reset();setForm(e.target.value);}}>
        <option value="turn">{minor?'iiø – V – i':'ii – V – I'}</option>
        <option value="blues">Blues · 12 compases</option><option value="custom">Personalizada</option>
      </select>
      {form==='custom'&&<input aria-label="Acordes libres" maxLength={380} value={custom} onChange={e=>{reset();setCustom(e.target.value);}}/>}
      {form==='custom'&&<small>Un acorde por compás · Ej. Dm7 G7 Cmaj7/E · hasta 64</small>}
    </fieldset>:<div className="lab-line">
      <button disabled={!part.notes.length} onClick={()=>listen('excerpt',part.notes,0,session.bpm,true)}>{playing==='excerpt'?'Detener pasaje':'Escuchar pasaje'}</button>
      {!!session.selection.length&&<button disabled={locked} onClick={()=>{reset();setStyle('arp');setExpanded(!expanded);}}>{expanded?'Solo selección':'Compases completos'}</button>}
      {c&&<small>Obra · {keyName(raw[0].global)} {raw[0].global.margin<.07?'(incierta)':''}</small>}
      <label>Transportar <select aria-label="Transportar" disabled={locked} value={shift} onChange={e=>{reset();setShift(+e.target.value);}}>
        {Array.from({length:25},(_,i)=>i-12).map(n=><option key={n} value={n}>{n>0?'+':''}{n||'Original'}</option>)}
      </select></label>
    </div>}
    {!c?<p role="alert">{free?'Revisá el cifrado. Usá letras de A a G y espacios entre acordes.':'Sin duración escrita para analizar.'}</p>:<>
      <div className="harmonic-strip" ref={strip} role="group" aria-label="Mapa armónico">
        {events.map((item,i)=><button key={i} aria-pressed={index===i} onClick={()=>{stop();setIndex(i);}}>
          <small>c. {item.measure+1}</small>
          <strong>{hidden?'?':chordName(item)}</strong>
          <span>{hidden?'···':item.roman}{!hidden&&item.root!=null&&item.confidence==='Baja'?' ?':''}</span>
        </button>)}
      </div>
      {improv?<div className="improv-focus">
        <strong>{chordName(c)}</strong><div><b>{keyName(c.key)} · {next?'Sigue '+chordName(next):'Fin de vuelta'}</b>
          <p>{suggestion(c,next)}</p></div>
        <button onClick={()=>setGuide(!guide)} aria-pressed={guide}>Guía de teclas</button>
      </div>:<Teacher key={index+'/'+shift+'/'+text} {...{c,next,level,setLevel,hidden,playing}} toggle={()=>setHidden(!hidden)} listenChord={()=>audition('block','chord')}/>}
      {improv&&guide&&c.tones.length>0&&<GuideStaff chord={c}/>}
      <div className="lab-line transport11">
        <button className="go" onClick={()=>audition(style,'backing',improv)}>{playing==='backing'?'Detener base':improv?'▶ Iniciar bucle':'▶ Oír reducción'}</button>
        <select aria-label="Acompañamiento" value={style} onChange={e=>{stop();setStyle(e.target.value);}}>
          {options.map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
        <label><input disabled={locked} type="number" aria-label="Tempo de la base" min={30} max={240} value={bpm}
          onBlur={()=>setBpm(tempo)} onChange={e=>{stop();setBpm(e.target.value);}}/> BPM</label>
        <small>{improv?'Bucle continuo · sin puntaje':'Una vuelta · pulso regular'}</small>
      </div>
    </>}
    {error&&<p role="alert">{error}</p>}
    <div className="lab-keys">
      {improv&&guide&&c?.tones.length>0&&<div className="guide-line">{Object.entries(guides).map(([v,name])=><span key={v} data-tone={v}>{name}</span>)}</div>}
      <VirtualKeyboard inLesson onClose={close} onNote={receive}
        guidance={improv&&guide?p=>tone(c,p):undefined} pendingPitches={improv||hidden||!c?[]:answer===0?voices[1]:c.tones.map(n=>60+n)}/>
      <div className="lab-line"><span aria-live="polite">{heard.join('  ·  ')||'Probá una frase'}</span><small>{improv?'Explorá libremente':'Sin puntaje ni grabación'}</small></div>
    </div>
    {improv&&<Ideas {...{listen,playing,capture,dirty,setLocked}} bpm={tempo} origin={free?null:session.material.revision}
      context={(label+' · '+(free?text:events.slice(0,12).map(e=>chordName(e)).join(' '))).slice(0,500)}/>}
    {!improv && !free && <div className="coach-card">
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
    <button className="back-study" onClick={close}>Volver al atril</button>
  </section>;
}

export default function Lesson({session,score,onClose}){
  const dirty=useRef(false);
  const [mode,setMode]=useState(null);
  function close(){
    if(dirty.current&&!window.confirm('¿Volver al atril y descartar esta idea sin guardar?'))return;
    dirty.current=false;setMode(null);onClose();
  }
  const screen=mode??(session?.gps?'gps':!!session?.improv);
  function change(next){
    if(dirty.current&&!window.confirm('¿Cambiar de sala y descartar esta idea sin guardar?'))return;
    dirty.current=false;setMode(next);
  }
  return <StudioDialog wide open={!!session} title={screen==='gps'?'GPS de improvisación':screen?'Improvisar':'Aprender · Armonía'} onClose={close}>
    {session&&(screen==='gps'?<GpsRoom {...{score,session,close,dirty}} back={()=>change(true)}/>:
      <EarLab changeTitle={setMode} initial={screen} openGps={()=>change('gps')} session={session} score={score} close={close} dirty={dirty}/>)}
  </StudioDialog>;
}
