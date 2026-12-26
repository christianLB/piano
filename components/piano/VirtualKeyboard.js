import { useEffect, useRef, useState } from 'react';
import { pitchName } from '../../lib/practice-session.mjs';
import { midiToHz } from '../../lib/playback';

const keys = [
  ['KeyA', 'A', 0], ['KeyW', 'W', 0, 1], ['KeyS', 'S', 2], ['KeyE', 'E', 2, 1],
  ['KeyD', 'D', 4], ['KeyF', 'F', 5], ['KeyT', 'T', 5, 1], ['KeyG', 'G', 7],
  ['KeyY', 'Y', 7, 1], ['KeyH', 'H', 9], ['KeyU', 'U', 9, 1], ['KeyJ', 'J', 11], ['KeyK', 'K', 12],
];

export default function VirtualKeyboard({ guidance, hints={}, attacks, onClose, onNote, folded = false, practicing = false, pendingPitches = [], inLesson=false, suspended=false }) {
  const [octave, setOctave] = useState(4);
  const [range,setRange]=useState('octave');
  const [held, setHeld] = useState([]);
  const [audioError, setAudioError] = useState('');
  const context = useRef(null);
  const sources = useRef(new Map());
  const voices = useRef(new Map());
  const receiver = useRef(onNote);
  useEffect(() => { receiver.current = onNote; }, [onNote]);

  function release(pitch) {
    const voice = voices.current.get(pitch);
    if (!voice) return;
    voices.current.delete(pitch);
    const now = context.current.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, 0.012);
    voice.oscillator.stop(now + 0.07);
  }

  function press(source, pitch) {
    if (sources.current.has(source)) return;
    const alreadyHeld = [...sources.current.values()].includes(pitch);
    sources.current.set(source, pitch);
    if (alreadyHeld) return;
    setHeld([...sources.current.values()]);
    receiver.current?.({ type: 'noteon', pitch, time: performance.now(), source: 'virtual' });
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error();
      const audio = context.current ||= new Audio();
      audio.resume().catch(() => setAudioError('No se pudo activar el sonido del teclado.'));
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      const now = audio.currentTime;
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(midiToHz(pitch), now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.01);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      voices.current.set(pitch, { oscillator, gain });
      oscillator.start(now);
    } catch {
      setAudioError('No se pudo activar el sonido del teclado.');
    }
  }

  function lift(source) {
    const pitch = sources.current.get(source);
    if (pitch === undefined) return;
    sources.current.delete(source);
    if ([...sources.current.values()].includes(pitch)) return;
    setHeld([...sources.current.values()]);
    receiver.current?.({ type: 'noteoff', pitch, time: performance.now(), source: 'virtual' });
    release(pitch);
  }

  const liftAll = () => {
    for (const source of sources.current.keys()) lift(source);
  };
  useEffect(()=>{ if(suspended) liftAll(); },[suspended]);
  const changeOctave = next => { liftAll(); setOctave(Math.max(0, Math.min(7, next))); };
  const base=(octave+1)*12;
  const low=Math.min(...pendingPitches), high=Math.max(...pendingPitches);
  const from=range==='full'?21:range==='auto'?Math.min(base,Math.max(21,Math.min(base,Math.floor(low/12)*12)-12)):base;
  const to=range==='full'?108:range==='auto'?Math.min(108,Math.max(base+12,Math.ceil(high/12)*12)+12):base+12;
  const pitches=Array.from({length:to-from+1},(_,i)=>from+i);
  const black=p=>[1,3,6,8,10].includes(p%12);
  const whiteCount=pitches.filter(p=>!black(p)).length;
  let left=0;
  const outside = pendingPitches.find(pitch => pitch < (octave + 1) * 12 || pitch > (octave + 2) * 12);

  useEffect(() => {
    const down = event => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing ||
        suspended || (!inLesson && document.querySelector('dialog[open]')) ||
        event.target.closest?.('input, textarea, select, [contenteditable]')) return;
      if (['z', 'x'].includes(event.key.toLowerCase())) {
        event.preventDefault(); changeOctave(octave + (event.key.toLowerCase() === 'z' ? -1 : 1)); return;
      }
      const key = keys.find(([, shortcut]) => shortcut === event.key.toUpperCase());
      if (!key) return;
      event.preventDefault();
      press(event.code, (octave + 1) * 12 + key[2] + (key[3] || 0));
    };
    const up = event => lift(event.code);
    const hidden = () => { if (document.hidden) liftAll(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', liftAll);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', liftAll);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [octave,suspended,inLesson]);

  useEffect(() => () => {
    for (const pitch of new Set(sources.current.values())) {
      receiver.current?.({ type: 'noteoff', pitch, time: performance.now(), source: 'virtual' });
      release(pitch);
    }
    sources.current.clear();
    context.current?.close();
    context.current = null;
  }, []);

  return <>{folded && <p className="folded-keyboard">Teclado plegado · A–K siguen activos · Z / X cambian de octava</p>}
  <section className="virtual-keyboard" data-range={range} aria-label="Piano virtual" hidden={folded}>
    <div className="virtual-keyboard-header">
      <span>Teclado virtual <small>{pitchName(from)}–{pitchName(to)}</small></span>
      <select aria-label="Extensión del teclado" value={range} onChange={e=>{liftAll();setRange(e.target.value);}}>
        <option value="octave">Octava</option><option value="auto">Automático</option><option value="full">88 teclas</option>
      </select>
      <div className="octave-control">
        <button aria-label="Bajar octava" title="Bajar octava · Z" disabled={octave <= 0} onClick={() => changeOctave(octave - 1)}>−</button>
        <output aria-label="Octava">{octave}</output>
        <button aria-label="Subir octava" title="Subir octava · X" disabled={octave >= 7} onClick={() => changeOctave(octave + 1)}>+</button>
      </div>
      {outside !== undefined && <button className="expected-octave" onClick={() => changeOctave(Math.floor(outside / 12) - 1)}>Octava pendiente</button>}
      <button aria-label="Plegar teclado" onClick={() => { liftAll(); onClose(); }}>⌄</button>
    </div>
    <div className="virtual-keys">
      {pitches.map(pitch => {
        const accidental=black(pitch);
        if (!accidental) left++;
        const shortcut=keys.find(([, ,step,alt=0])=>step+alt===pitch-base)?.[1];
        const code='pitch'+pitch;
        const name=pitchName(pitch);
        return <button key={code} type="button" aria-label={name} aria-keyshortcuts={shortcut}
          data-attack={attacks?.find(n=>n.pitch===pitch)?.hand}
          className={accidental ? 'black-key' : 'white-key'} data-tone={guidance?.(pitch)} data-held={held.includes(pitch)} data-pending={pendingPitches.includes(pitch)}
          style={accidental ? { left: (100*left/whiteCount)+"%",width:(64/whiteCount)+"%" } : undefined}
          onPointerDown={event => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            press(event.pointerId, pitch);
          }}
          onLostPointerCapture={event => lift(event.pointerId)}
          onPointerUp={event => lift(event.pointerId)}
          onPointerCancel={event => lift(event.pointerId)}
          onClick={event => {
            if (event.detail !== 0) return;
            press(code + ':click', pitch);
            window.setTimeout(() => lift(code + ':click'), 140);
          }}>{hints[pitch] && <b className="key-digit">{hints[pitch]}</b>}<span>{range!=='full'||pitch%12===0?name:''}</span><kbd>{shortcut}</kbd></button>;
      })}
    </div>
    <p className="keyboard-hint">{practicing ? 'Alturas a tu ritmo · podés completar acordes por partes.' : 'A–K: notas · varias teclas a la vez: acorde.'} <span>Z / X: octava</span></p>
    {audioError && <p role="alert">{audioError}</p>}
  </section></>;
}
