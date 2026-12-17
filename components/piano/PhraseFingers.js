import { studyStorage } from '../../lib/workspace.mjs';
import { useState } from 'react';
import { suggestFingers, handProfile, describePath } from '../../lib/study.mjs';
import StudioDialog from './StudioDialog';

export default function PhraseFingers({ line, staffHands, records, save, close, error }) {
  const available = ['right','left'].filter(mode => line.some(note => staffHands[note.staffIndex] === mode));
  const [hand, setHand] = useState(available[0]);
  const notes = line.filter(note => hand && staffHands[note.staffIndex] === hand);
  const personal = new Map(records.filter(item => item.kind === 'finger').map(item => [item.start, item.label]));
  const [pins, setPins] = useState(new Map());
  const [profiles,setProfiles]=useState(()=>{
    try { return JSON.parse(studyStorage.getItem('finger-profiles:v2')) || {}; } catch { return {}; }
  });
  const profile={...handProfile,...profiles[hand]};
  const change=opts=>{
    const next={...profiles,[hand]:{...profile,...opts}};
    setProfiles(next);
    try { studyStorage.setItem('finger-profiles:v2',JSON.stringify(next)); } catch {}
  };
  const editor=new Map(notes.filter(n=>/^[1-5]$/.test(n.editorial)).map(n=>[n.id,n.editorial]));
  const fixed = new Map([...pins, ...editor, ...personal]);
  const choices = suggestFingers(notes, hand, fixed,profile);
  const apply = async digits => {
    const additions = notes.flatMap((note, i) => (personal.has(note.id) || editor.has(note.id)) ? [] : [{
      id: 'finger:' + note.id, kind: 'finger', label: String(digits[i]), start: note.id, end: note.id,
    }]);
    if (await save([...records, ...additions])) close();
  };
  return <StudioDialog open title="Digitación sugerida" onClose={close}>
    <p>Seleccioná de 2 a 64 notas de una mano, incluidos acordes. Se respetan los dedos personales y los de la edición.</p>
    {available.length > 1 && <div className="passage-hands">
      {available.map(mode => <button key={mode} aria-pressed={mode === hand} onClick={() => setHand(mode)}>
        {mode === 'right' ? 'Derecha' : 'Izquierda'}</button>)}
    </div>}
    {hand && <div className="finger-settings">
      <label>Alcance cómodo<select value={profile.comfortable} onChange={e=>change({comfortable:+e.target.value,maximum:Math.max(profile.maximum,+e.target.value)})}>
        {[5,7,8,9,10,12,14].map(n=><option key={n} value={n}>{n} semitonos</option>)}</select></label>
      <label>Alcance máximo<select value={profile.maximum} onChange={e=>change({maximum:+e.target.value,comfortable:Math.min(profile.comfortable,+e.target.value)})}>
        {[7,8,9,10,12,14,16].map(n=><option key={n} value={n}>{n} semitonos</option>)}</select></label>
      <label>Prioridad<select value={profile.style} onChange={e=>change({style:e.target.value})}>
        <option value="comfort">Comodidad</option><option value="legato">Legato</option><option value="fast">Velocidad</option></select></label>
      <label>Experiencia<select value={profile.level} onChange={e=>change({level:e.target.value})}>
        <option value="middle">Con cruces</option><option value="beginner">Pocos cruces</option></select></label>
      <label><input type="checkbox" checked={profile.fourth==='light'} onChange={e=>change({fourth:e.target.checked?'light':'normal'})}/> Aliviar el anular</label>
    </div>}
    {notes.length > 1 && notes.length <= 64 && hand && <div className="pin-row">
      {notes.map(note => <label key={note.id}>{note.elements[0].dataset.noteName}
        <select aria-label={'Fijar dedo en ' + note.elements[0].dataset.noteName} value={fixed.get(note.id) || ''}
          disabled={personal.has(note.id)||editor.has(note.id)} onChange={event => {
            const next = new Map(pins);
            if (event.target.value) next.set(note.id, event.target.value);
            else next.delete(note.id);
            setPins(next);
          }}>
          <option value="">·</option>{[1, 2, 3, 4, 5].map(n => <option key={n}>{n}</option>)}
        </select>
      </label>)}
    </div>}
    {!choices.length && <p className="finger-warning">Sin recorrido compatible. Probá seleccionar una frase más corta con el modo Nota o cambiar los dedos fijados.</p>}
    {choices.map((digits, i) => <button key={i} className="digit-path" onClick={() => apply(digits)}>
      <strong>Usar opción {i + 1}</strong><span>{digits.join(' · ')}</span><small>{describePath(notes,digits,hand)}</small>
    </button>)}
    <p className="hint">Propuestas orientativas según intervalos y cruces del pulgar. Comprobá la comodidad al piano.</p>
    {error && <p role="alert">{error}</p>}
  </StudioDialog>;
}
