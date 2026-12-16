import { useEffect, useRef, useState } from 'react';
import { writtenNoteName } from '../../lib/note-display.mjs';
import { midiToHz } from '../../lib/playback';

const keys = [
  ['KeyA', 'A', 0], ['KeyW', 'W', 0, 1], ['KeyS', 'S', 2], ['KeyE', 'E', 2, 1],
  ['KeyD', 'D', 4], ['KeyF', 'F', 5], ['KeyT', 'T', 5, 1], ['KeyG', 'G', 7],
  ['KeyY', 'Y', 7, 1], ['KeyH', 'H', 9], ['KeyU', 'U', 9, 1], ['KeyJ', 'J', 11], ['KeyK', 'K', 12],
];

export default function VirtualKeyboard({ onClose, onNote, folded = false, practicing = false, pendingPitches = [] }) {
  const [octave, setOctave] = useState(4);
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
  const changeOctave = next => { liftAll(); setOctave(Math.max(0, Math.min(7, next))); };
  const outside = pendingPitches.find(pitch => pitch < (octave + 1) * 12 || pitch > (octave + 2) * 12);

  useEffect(() => {
    const down = event => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing ||
        document.querySelector('dialog[open]') ||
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
  }, [octave]);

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
  <section className="virtual-keyboard" aria-label="Piano virtual" hidden={folded}>
    <div className="virtual-keyboard-header">
      <span>Teclado virtual <small>Do{octave}–Do{octave + 1}</small></span>
      <div className="octave-control">
        <button aria-label="Bajar octava" title="Bajar octava · Z" disabled={octave <= 0} onClick={() => changeOctave(octave - 1)}>−</button>
        <output aria-label="Octava">{octave}</output>
        <button aria-label="Subir octava" title="Subir octava · X" disabled={octave >= 7} onClick={() => changeOctave(octave + 1)}>+</button>
      </div>
      {outside !== undefined && <button className="expected-octave" onClick={() => changeOctave(Math.floor(outside / 12) - 1)}>Octava pendiente</button>}
      <button aria-label="Plegar teclado" onClick={() => { liftAll(); onClose(); }}>⌄</button>
    </div>
    <div className="virtual-keys">
      {keys.map(([code, shortcut, step, accidental = 0]) => {
        const pitch = (octave + 1) * 12 + step + accidental;
        const name = writtenNoteName(step % 12, accidental, octave + Math.floor(step / 12));
        const left = {0: 1, 2: 2, 5: 4, 7: 5, 9: 6}[step];
        return <button key={code} type="button" aria-label={name} aria-keyshortcuts={shortcut}
          className={accidental ? 'black-key' : 'white-key'} data-held={held.includes(pitch)} data-pending={pendingPitches.includes(pitch)}
          style={accidental ? { left: `${left * 12.5}%` } : undefined}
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
          }}><span>{name}</span><kbd>{shortcut}</kbd></button>;
      })}
    </div>
    <p className="keyboard-hint">{practicing ? 'Alturas a tu ritmo · podés completar acordes por partes.' : 'A–K: notas · varias teclas a la vez: acorde.'} <span>Z / X: octava</span></p>
    {audioError && <p role="alert">{audioError}</p>}
  </section></>;
}
