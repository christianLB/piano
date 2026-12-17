import { useEffect, useRef, useState } from 'react';
import { pitchName } from '../../lib/practice-session.mjs';
import { handLabel, scopeKey } from '../../lib/practice-progress.mjs';
import { passage } from '../../lib/study.mjs';
import { inspectSamples } from '../../public/piano-detector.mjs';
import StudioDialog from './StudioDialog';

const percent=n=>n==null?'—':n+'%';
const delta=n=>n==null?'—':(n>0?'+':'')+n+' ms';
const labels={early:'Antes',late:'Después',ok:'A tiempo',miss:'Omitida',wrong:'Otra nota',uncertain:'Dudosa'};

function LatencyCheck({t}) {
  const [values,setValues]=useState([]);
  const [active,setActive]=useState(false);
  const player=useRef(null);
  const clear=()=>{
    if(!player.current) return;
    clearTimeout(player.current.end);
    player.current.audio.close();
    player.current=null;
  };
  useEffect(()=>clear,[]);
  function begin() {
    clear();
    setValues([]);
    const audio=new AudioContext();
    audio.resume();
    const origin=audio.currentTime+.4;
    for(let i=0;i<8;i++) {
      const osc=audio.createOscillator(),gain=audio.createGain();
      const when=origin+i*.65;
      osc.frequency.value=i<2?660:880;
      gain.gain.setValueAtTime(.12,when);
      gain.gain.exponentialRampToValueAtTime(.001,when+.07);
      osc.connect(gain).connect(audio.destination);
      osc.start(when);
      osc.stop(when+.08);
    }
    player.current={audio,origin,seen:new Set(),end:setTimeout(()=>{clear();setActive(false);},5400)};
    setActive(true);
  }
  function tap(){
    const run=player.current;
    if(!run) return;
    const stamp=run.audio.getOutputTimestamp?.();
    const time=stamp?.performanceTime ? stamp.contextTime+(performance.now()-stamp.performanceTime)/1000 : run.audio.currentTime;
    const seconds=time-run.origin;
    const i=Math.round(seconds/.65);
    if(i<2 || i>=8 || run.seen.has(i)) return;
    run.seen.add(i);
    setValues(old=>[...old,Math.round((seconds-i*.65)*1000)]);
  }
  const sorted=[...values].sort((a,b)=>a-b);
  const delay=Math.max(-150,Math.min(350,Math.round(sorted[Math.floor(sorted.length/2)]/5)*5));
  return <div className="tap-test">
    <p>Escuchá dos clics de entrada. Marcá los seis siguientes al pulso. La estimación incluye tu reacción al tocar.</p>
    {active?<button onPointerDown={tap} onKeyDown={e=>{if (!e.repeat && e.key===' ') tap();}}>Marcar pulso · {values.length}/6</button>:
      <button onClick={begin}>Medir con pulsaciones</button>}
    {!active && values.length>=3 && <button onClick={()=>t.change({offset:delay})}>Usar {delta(delay)}</button>}
  </div>;
}

function Listening({t}) {
  const {mic,devices,device,config,tune,calibrate}=t;
  const [result,setResult]=useState('');
  async function inspect(file) {
    if (!file) return;
    if (file.size>15000000) { setResult('Elegí un archivo de hasta 15 MB.'); return; }
    const audio=new OfflineAudioContext(1,1,48000);
    try {
      const buffer=await audio.decodeAudioData(await file.arrayBuffer());
      const events=inspectSamples(buffer.getChannelData(0).subarray(0,48000*15),48000,config);
      setResult(events.map(e=>e.time.toFixed(2)+' s · '+pitchName(e.pitch)+(e.uncertain?' (?)':'')).join('  /  ') || 'Sin notas detectadas.');
    } catch { setResult('No se pudo leer el audio. Probá un archivo WAV.'); }
  }
  return <section className="take-input">
    <h3>Entrada</h3>
    <div className="take-buttons"><button aria-pressed={!mic} onClick={t.disconnect}>Teclado virtual</button>
      <button aria-pressed={!!mic} onClick={()=>t.connect()}>Micrófono</button></div>
    {mic ? <>
      <label>Dispositivo<select value={device} onChange={e=>t.choose(e.target.value)}>
        <option value="">Predeterminado</option>{devices.filter(d=>d.deviceId!=='default').map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label || 'Entrada '+(i+1)}</option>)}
      </select></label>
      <div className="meter"><meter min="0" max=".3" value={mic.rms}/><output aria-label="Notas detectadas">{mic.peaks.map(p=>pitchName(p.pitch)+' '+p.cents+' ¢').join(' · ') || 'Escuchando…'}</output></div>
      <div className="take-buttons"><button onClick={()=>calibrate('noise')}>Medir silencio</button><button onClick={()=>calibrate('tune')}>Afinar con La4</button></div>
      <small>La4 = {config.tuning} Hz · Umbral {Math.round(20*Math.log10(config.floor))} dB</small>
      <p>{config.poly?"Acordes experimentales activos.":"Una nota a la vez. En A tempo, las voces sin verificar de un acorde detectado quedan sin puntuar."} Usá auriculares para que el clic y la otra mano no entren por el micrófono. Empezá con notas sueltas.</p>
    </> : <p>A–K para tocar, Z y X para cambiar de octava. También podés usar el mouse o la pantalla táctil.</p>}
    <details><summary>Laboratorio de audio</summary>
      <label><input type="checkbox" checked={config.poly} onChange={e=>tune({poly:e.target.checked})}/> Acordes experimentales</label>
      <label>Umbral de ruido<input type="range" min="-70" max="-14" value={Math.round(20*Math.log10(config.floor))} onChange={e=>tune({floor:10**(e.target.value/20)})}/></label>
      <label>Probar una grabación<input type="file" accept="audio/*" onChange={e=>inspect(e.target.files[0])}/></label>
      <p>Primeros 15 segundos · Las dudas aparecen con (?)</p>
      <output>{result}</output>
    </details>
    <small>El audio se procesa en este dispositivo. El historial guarda notas y tiempos, sin grabaciones.</small>
  </section>;
}

export function TempoBar({t,measure,folded,unfold}) {
  const {take,last,pulse,count,group,replay}=t.live;
  return <div className="tempo-bar" role="status" aria-label="Interpretación">
    <strong>{replay?'Escuchando tu toma':count?'Preparación':'A tempo'} · {take.bpm} BPM</strong>
    <div className="beat-lights" aria-hidden>{Array.from({length:t.live.beats || 1},(_,i)=><i key={i} className={i===pulse?'lit':''}/>)}</div>
    <span>Compás {measure+1}</span>
    {!replay && <span>{count?'Entrada':'Objetivo'} · {group.notes.map(n=>pitchName(n.pitch)).join(' ')}</span>}
    {last && <b data-result={last.status}>{pitchName(last.pitch)} · {labels[last.status]} {last.delta!=null && delta(last.delta)}</b>}
    {t.mic && <span>● Micrófono · {t.mic.peaks.map(p=>pitchName(p.pitch)).join(' ')}</span>}
    {folded && take.source==='virtual' && !replay && <button onClick={unfold}>Desplegar teclado</button>}
    <button onClick={()=>t.stop()}>{replay?'Detener escucha':'Salir de la toma'} · {t.settings.stopKey.toUpperCase()}</button>
  </div>;
}

function Result({t,take,measures,bpm}) {
  const s=take.summary;
  const previous=t.takes.find(item=>item.date<take.date && scopeKey(item.context)===scopeKey(take.context));
  const [filter,setFilter]=useState(true);
  const items=[...take.targets,...take.played.filter(n=>n.status==='wrong')].filter(n=>!filter || n.status!=='ok').sort((a,b)=>a.at-b.at);
  return <>
    <p>{handLabel(take.context.mode)} · {take.context.region?.label || 'Obra completa'} · {take.bpm} BPM · {take.source==='mic'?'Micrófono':'Teclado'} · ±{take.tolerance} ms</p>
    <div className="take-stats">{[['Notas',percent(s.pitch)],['Ritmo',percent(s.rhythm)],['Desfase medio',delta(s.mean)],['Dispersión',s.spread==null?'—':s.spread+' ms']].map(([label,n])=>
      <div key={label}>{label}<strong>{n}</strong></div>)}</div>
    <p>{s.wrong} extras · {s.missed} omitidas · {s.incomplete} acordes incompletos · {s.uncertain} dudosas sin puntuar</p>
    {previous && <p>Intento anterior a {previous.bpm} BPM · Notas {percent(previous.summary.pitch)} · Ritmo {percent(previous.summary.rhythm)} · {delta(previous.summary.mean)}</p>}
    <div className="take-buttons">
      <button className="go-take" onClick={()=>t.start(take.context,bpm)}>Repetir a {bpm} BPM · teclado</button>
      <button disabled={!take.played.some(n=>n.status!=='uncertain')} onClick={()=>t.start(take.context,take.bpm,take)}>Escuchar mi toma</button>
      <button onClick={()=>t.setPanel('setup')}>Configurar entrada</button>
    </div>
    {!!s.trouble.length && <><h3>Volver a trabajar</h3><div className="take-buttons">
      {[...s.trouble].sort((a,b)=>b.errors+b.rhythm+b.skipped-a.errors-a.rhythm-a.skipped).slice(0,5).map(bar=>
        <button key={bar.measure} onClick={()=>t.start({...take.context,region:passage(measures,bar.measure,bar.measure)},bpm)}>
          Compás {bar.measure+1} · {bar.rhythm} de ritmo · {bar.errors+bar.skipped} de nota</button>)}</div></>}
    <label><input type="checkbox" checked={filter} onChange={e=>setFilter(e.target.checked)}/> Mostrar solo desvíos</label>
    <div className="take-details">{items.map((n,i)=><div key={i} data-result={n.status}>
      <span>C. {n.measure+1}</span><b>{pitchName(n.pitch)}</b><span>{labels[n.status]}</span><span>{delta(n.delta)}</span>
    </div>)}</div>
  </>;
}

export function TempoDialog({t,bpm,setBpm,context,measures,free}) {
  const {panel,settings:s,change}=t;
  if (!panel) return null;
  const option=(key,label,choices)=><label>{label}<select aria-label={label} value={s[key]} onChange={e=>change({[key]:typeof s[key]==='number'?Number(e.target.value):e.target.value})}>
    {choices.map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label>;
  const check=(key,label)=><label><input type="checkbox" checked={s[key]} onChange={e=>change({[key]:e.target.checked})}/> {label}</label>;
  return <StudioDialog wide open title={panel==='setup'?'Práctica a tempo':'Tu interpretación'} onClose={()=>{t.disconnect();t.setPanel(null);}}>
    <div className="tempo-panel">
    {panel==='setup'?<>
      <div className="take-heading">
        <div><h3>{context.region?.label || 'Obra completa'}</h3><span>{handLabel(context.mode)} · El pulso sigue aunque te equivoques.</span></div>
        <button disabled={t.message.startsWith("Esperando permiso")} className="go-take" onClick={()=>t.start()}>Empezar a tempo</button>
      </div>
      <div className="take-grid">
        <section>
          <div className="speed-row"><strong>{bpm} BPM</strong><input aria-label="Velocidad de práctica" type="range" min="30" max="220" value={bpm} onChange={e=>setBpm(Number(e.target.value))}/></div>
          <div className="take-fields">
            {option('count','Preparación',[[0,'Sin cuenta'],[2,'2 pulsos'],[4,'4 pulsos'],[8,'8 pulsos']])}
            {option('tolerance','Tolerancia',[[130,'Amplia · ±130 ms'],[80,'Normal · ±80 ms'],[45,'Precisa · ±45 ms']])}
            {check('click','Metrónomo')}
            {option('subdivision','División',[[1,'Negra'],[2,'Corcheas'],[3,'Tresillos'],[4,'Semicorcheas']])}
          </div>
          {context.mode!=='both' && <label>Otra mano · {s.backing}%<input aria-label="Otra mano" type="range" value={s.backing} onChange={e=>change({backing:Number(e.target.value)})}/></label>}
          {check('focus','Despejar el atril')}
          {check('adaptive','Ajustar velocidad al repetir')}
          {s.adaptive && <small>+4 BPM tras tres tomas limpias a la misma velocidad. −4 con dos o más errores de nota.</small>}
          <details><summary>Latencia y atajos</summary>
            <label>Compensar retraso · {s.offset} ms<input aria-label="Compensar retraso" type="range" min="-150" max="350" step="5" value={s.offset} onChange={e=>change({offset:Number(e.target.value)})}/></label>
            <small>Si tocás con el clic y el desfase medio es estable, sumalo al ajuste.</small>
            <LatencyCheck t={t}/>
            <div className="take-fields">{option('shortcut','Preparar',['p','b','n'].map(k=>[k,k.toUpperCase()]))}{option('stopKey','Salir',['q','v','l'].map(k=>[k,k.toUpperCase()]))}</div>
          </details>
        </section>
        <Listening t={t}/>
      </div>
      {t.message && <p role="status">{t.message}</p>}
      {t.mic && <button onClick={free}>Practicar a mi ritmo con micrófono</button>}
      <div className="timing-key">{Object.entries(labels).map(([key,label])=><span key={key} data-result={key}>● {label}</span>)}</div>
      {!!t.takes.length && <><h3>Últimas tomas</h3>{t.takes.map(item=><button key={item.id} className="take-history" onClick={()=>{t.disconnect();t.setPanel(item);}}>
        {new Date(item.date).toLocaleString('es')} · {item.context.region?.label || 'Obra completa'} · {handLabel(item.context.mode)} · {item.bpm} BPM · Notas {percent(item.summary.pitch)} · Ritmo {percent(item.summary.rhythm)}</button>)}</>}
    </>:<Result t={t} take={panel} measures={measures} bpm={bpm}/>}
    </div>
  </StudioDialog>;
}
