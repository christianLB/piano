import { studyStorage } from '../../lib/workspace.mjs';
import { useState, useRef, useEffect } from 'react';
import { sourcePosition } from '../../lib/musicxml';
import { WebAudioTransport } from '../../lib/playback';
import { createPlan, newTake, registerAttack, expireTargets, summarizeTake, readTakes, saveTake, replayEvents, nearestGroup, defaults } from '../../lib/tempo.mjs';
import { scopeKey } from '../../lib/practice-progress.mjs';

export default function useTempo({score,hash,bpm,context,container,prepare,move,setBpm,fail}) {
  const running=useRef(null);
  const [live,setLive]=useState(null);
  const [panel,setPanel]=useState(null);
  const [takes,setTakes]=useState([]);
  const [settings,setSettings]=useState(defaults);
  const [mic,setMic]=useState(null);
  const [devices,setDevices]=useState([]);
  const [device,setDevice]=useState('');
  const [message,setMessage]=useState('');
  const [config,setConfig]=useState({floor:.002,tuning:440,poly:false});
  const listener=useRef(null), request=useRef(0), receive=useRef(null);
  const calibration=useRef(null);

  useEffect(()=>{
    try { setSettings({...defaults,...JSON.parse(studyStorage.getItem('tempo-options:v1'))}); } catch {}
  },[]);
  const change=values=>{
    const next={...settings,...values};
    setSettings(next);
    try { studyStorage.setItem('tempo-options:v1',JSON.stringify(next)); } catch {}
  };
  useEffect(()=>{
    setPanel(null);
    if (!hash) return;
    try { setTakes(readTakes(studyStorage,hash)); }
    catch { setTakes([]); fail('No se pudo leer el historial a tempo. Se conservó la copia anterior.'); }
  },[hash]);

  const disconnect=()=>{
    request.current++;
    const input=listener.current;
    listener.current=null;
    if (input) {
      input.node.port.onmessage=null;
      input.stream.getTracks().forEach(track=>track.stop());
      input.node.disconnect();
      input.audio.close();
    }
    calibration.current=null;
    setMic(null);
    setMessage('');
  };
  function tune(options) {
    setConfig(prev=>({...prev,...options}));
    listener.current?.node.port.postMessage(options);
  }
  async function connect(id=device) {
    disconnect();
    const version=request.current;
    let audio,stream;
    setMessage('Esperando permiso de micrófono…');
    try {
      audio=new AudioContext();
      await audio.resume();
      await audio.audioWorklet.addModule('/piano-detector.mjs');
      if (version!==request.current) return;
      stream=await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:false,autoGainControl:false,
        noiseSuppression:false, ...(id ? {deviceId:{exact:id}} : {}) } });
      if (version!==request.current) return;
      const inputs=await navigator.mediaDevices.enumerateDevices();
      if (version!==request.current) return;
      setDevices(inputs.filter(item=>item.kind==='audioinput'));
      const node=new AudioWorkletNode(audio,'piano-listener',{processorOptions:config});
      audio.createMediaStreamSource(stream).connect(node).connect(audio.destination);
      listener.current={audio,stream,node};
      const broken=()=>{
        if (version!==request.current) return;
        stop();
        fail('Se interrumpió el micrófono. Volvé a conectarlo para practicar.');
      };
      stream.getAudioTracks()[0].onended=broken;
      node.onprocessorerror=broken;
      let refreshed=0;
      node.port.onmessage=({data})=>{
        if (version!==request.current) return;
        const {rms,peaks,notes,ended,now,clock}=data;
        const time=performance.now()+(clock-audio.currentTime)*1000;
        for (const pitch of ended) receive.current?.({type:'noteoff',pitch,time,source:'mic'});
        for (const note of notes) receive.current?.({...note,type:'noteon',source:'mic',time:time+(note.time-now)*1000});
        if (time-refreshed>85) { setMic({rms,peaks}); refreshed=time; }
        const test=calibration.current;
        if (test) {
          if (test.type==='noise') test.values.push(rms);
          else if (peaks[0]?.pitch===69) test.values.push(peaks[0].hz);
          if (performance.now()>test.end) {
            calibration.current=null;
            const list=test.values.sort((a,b)=>a-b);
            if (test.type==='noise') {
              tune({floor:Math.max(.0005,Math.min(.2,list[Math.floor(list.length*.9)]*3))});
              setMessage('Ruido medido. Probá una nota suave.');
            } else if (list.length>=6) {
              tune({tuning:Math.round(list[Math.floor(list.length/2)]*10)/10});
              setMessage('Afinación ajustada.');
            } else setMessage('No se oyó un La4 estable. Volvé a probar.');
          }
        }
      };
      setMessage('');
      setMic({rms:0,peaks:[]});
    } catch (e) {
      if (version===request.current) setMessage(e.name==='NotAllowedError' ? 'Permiso denegado. Habilitá el micrófono en el navegador o elegí el teclado.' : 'No se pudo abrir esa entrada de audio. Probá otro dispositivo o usá el teclado.');
    } finally {
      if (listener.current?.audio!==audio) {
        stream?.getTracks().forEach(track=>track.stop());
        audio?.close();
      }
    }
  }
  function calibrate(type) {
    calibration.current={type,values:[],end:performance.now()+2000};
    setMessage(type==='noise'?'Dos segundos en silencio…':'Tocá y sostené La4…');
  }
  function stop(keepInput=false) {
    const run=running.current;
    running.current=null;
    if (run) {
      run.player.cancelScheduledAudio();
      run.player.context?.close();
      run.restore();
    }
    if (!keepInput) disconnect();
    setLive(null);
  }
  useEffect(()=>{
    const hide=()=>{ if (document.hidden) stop(); };
    window.addEventListener('pagehide',stopAll);
    document.addEventListener('visibilitychange',hide);
    function stopAll(){ stop(); }
    return ()=>{ stop(); window.removeEventListener('pagehide',stopAll); document.removeEventListener('visibilitychange',hide); };
  },[]);

  const input=event=>{
    const run=running.current;
    if (!run || run.replay || run.take.source!==event.source || run.origin===undefined) return;
    const {plan,take,origin,held}=run;
    const audio=run.player.context;
    const stamp=audio.getOutputTimestamp?.();
    const at=stamp?.performanceTime ? stamp.contextTime+(event.time-stamp.performanceTime)/1000 :
      audio.currentTime+(event.time-performance.now())/1000;
    const ms=(at-origin)*1000-settings.offset;
    if (event.type==='noteoff') {
      const item=held.get(event.pitch);
      if (item) item.length=Math.max(50,Math.round(ms-item.at));
      held.delete(event.pitch);
      return;
    }
    const played=registerAttack(take,plan.groups,event,ms);
    if (!played) return;
    held.set(event.pitch,played);
    run.last=played;
    run.dirty=true;
  };

  async function start(ctx=context,speed=bpm,replay=null) {
    const plan=createPlan(score,ctx,speed,settings);
    if (!plan.groups.length) { setMessage('Este pasaje no tiene ataques para la mano elegida.'); return; }
    const source=listener.current ? 'mic' : 'virtual';
    if (!listener.current) disconnect();
    if (replay) {
      plan.countIn=.28;
      plan.events=replayEvents(replay);
      disconnect();
    }
    const take=replay || newTake(plan,ctx,speed,settings,source);
    if (!replay && source==='mic' && !config.poly) take.monophonic=true;
    const player=new WebAudioTransport();
    const run={player,plan,take,replay,held:new Map(),dirty:true,
      restore:prepare(ctx,speed,settings.focus,!replay && source==='virtual')};
    running.current=run;
    setPanel(null);
    calibration.current=null;
    setMessage('');
    setLive({take,replay,group:plan.groups[0],count:0});
    try {
      const audio=player.context=new AudioContext();
      await audio.resume();
      if (running.current!==run) return;
      run.origin=audio.currentTime+.09+plan.countIn;
      let eventIndex=0, lastBeat=-1, lastGroup=-1, lastCount=-1, lastPulse=-1;
      const step=()=>{
        if (running.current!==run) return;
        const elapsed=audio.currentTime-run.origin;
        while (plan.events[eventIndex]?.startSeconds<=elapsed+.2) player.scheduleNote(plan.events[eventIndex++],run.origin);
        const ms=elapsed*1000;
        const count=replay?0:Math.min(settings.count,Math.max(0,Math.ceil(-elapsed/plan.pulse)));
        const beat=Math.min(plan.end,plan.clock.beatAt(plan.clock.secondsAt(plan.start)+Math.max(0,elapsed)));
        const bar=plan.timeline.occurrences.find(item=>beat<item.startBeat+item.length-1e-6) || plan.timeline.occurrences.at(-1);
        const pulse=Math.floor(beat-bar.startBeat);
        const beats=Math.ceil(bar.length);
        const index=nearestGroup(plan.groups,ms);
        if (!replay && expireTargets(take,ms-(source==='mic'?120:0)-Math.max(0,settings.offset))) run.dirty=true;
        if (lastBeat<0 || beat-lastBeat>=.08 || index!==lastGroup) {
          lastBeat=beat;
          move(beat,sourcePosition(plan.timeline,beat));
        }
        if (run.dirty || index!==lastGroup || count!==lastCount || pulse!==lastPulse) {
          setLive({take,group:plan.groups[index],count,pulse,beats,last:run.last,replay,ms,
            ghost:run.last?.status==='wrong' && run.last.index===index ? {pitch:run.last.pitch, group:plan.groups[index]} : null});
          lastGroup=index; lastCount=count; lastPulse=pulse; run.dirty=false;
        }
        if (elapsed<plan.duration+.38+Math.max(0,settings.offset)/1000) return;
        if (!replay) for (const note of run.held.values()) note.length=Math.max(50,Math.round(plan.duration*1000-note.at));
        stop();
        if (!replay) {
          expireTargets(take,Infinity);
          take.summary=summarizeTake(take);
          if (settings.adaptive) {
            const recent=takes.filter(t=>scopeKey(t.context)===scopeKey(ctx) && t.bpm===speed);
            const clean=take.summary.clean && recent.length>=2 && recent.slice(0,2).every(t=>t.summary.clean);
            const slow=take.played.length && take.summary.wrong+take.summary.missed>=2;
            setBpm(Math.min(220,Math.max(30,speed+(clean?4:slow?-4:0))));
          }
          try { setTakes(saveTake(studyStorage,hash,take)); }
          catch { setTakes([take,...takes]); fail('El intento quedó en memoria. No hay espacio para guardar el historial a tempo.'); }
        }
        setPanel(take);
      };
      player.timer=setInterval(step,22);
      step();
    } catch {
      if (running.current===run) { stop(); fail('No se pudo iniciar el reloj de audio. Volvé a intentarlo.'); }
    }
  }
  useEffect(()=>{
    if (!container || !live) return;
    const paint=()=>{
      const expected=new Set(live.replay?[]:live.group.notes.map(n=>n.locations[0]));
      const states=new Map();
      for (const t of live.take.targets) {
        if (t.status==='pending' || (live.replay && t.at>live.ms)) continue;
        for (const loc of t.locations) states.set(loc,t.status);
      }
      for (const head of container.querySelectorAll('[data-note-location]')) {
        const status=states.get(head.dataset.noteLocation);
        head.toggleAttribute('data-tempo-target', expected.has(head.dataset.noteLocation) && !status);
        if (status) head.dataset.timing=status;
        else head.removeAttribute('data-timing');
      }
    };
    paint();
    const observer=new MutationObserver(paint);
    observer.observe(container,{subtree:true,childList:true});
    return ()=>observer.disconnect();
  },[live,container]);
  useEffect(()=>()=>{
    container?.querySelectorAll('[data-timing],[data-tempo-target]').forEach(n=>{
      n.removeAttribute('data-timing'); n.removeAttribute('data-tempo-target');
    });
  },[!!live,container]);
  return {settings,change,live,start,stop,panel,setPanel,takes,input,receive,mic,device,devices,connect,
    disconnect,config,tune,calibrate,message,choose:id=>{setDevice(id);connect(id);} };
}
