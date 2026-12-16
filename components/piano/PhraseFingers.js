import { useState } from 'react';
import { suggestFingers } from '../../lib/study.mjs';
import StudioDialog from './StudioDialog';

export default function PhraseFingers({ line, staffHands, records, save, close, error }) {
  const available = ['right','left'].filter(mode => line.some(note => staffHands[note.staffIndex] === mode));
  const [hand, setHand] = useState(available[0]);
  const notes = line.filter(note => hand && staffHands[note.staffIndex] === hand);
  const personal = new Map(records.filter(item => item.kind === 'finger').map(item => [item.start, item.label]));
  const [pins, setPins] = useState(new Map());
  const fixed = new Map([...pins, ...personal]);
  const choices = suggestFingers(notes, hand, fixed);
  const apply = async digits => {
    const additions = notes.flatMap((note, i) => personal.has(note.id) ? [] : [{
      id: 'finger:' + note.id, kind: 'finger', label: String(digits[i]), start: note.id, end: note.id,
    }]);
    if (await save([...records, ...additions])) close();
  };
  return <StudioDialog open title="Digitación sugerida" onClose={close}>
    <p>Elegí una línea de 2 a 32 notas de una mano, sin acordes simultáneos. Podés fijar un dedo para recalcular. Tus digitaciones guardadas se respetan.</p>
    {available.length > 1 && <div className="passage-hands">
      {available.map(mode => <button key={mode} aria-pressed={mode === hand} onClick={() => setHand(mode)}>
        {mode === 'right' ? 'Derecha' : 'Izquierda'}</button>)}
    </div>}
    {notes.length > 1 && notes.length <= 32 && hand && <div className="pin-row">
      {notes.map(note => <label key={note.id}>{note.elements[0].dataset.noteName}
        <select aria-label={'Fijar dedo en ' + note.elements[0].dataset.noteName} value={fixed.get(note.id) || ''}
          disabled={personal.has(note.id)} onChange={event => {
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
      <strong>Usar opción {i + 1}</strong><span>{digits.join(' · ')}</span>
    </button>)}
    <p className="hint">Propuestas orientativas según intervalos y cruces del pulgar. Comprobá la comodidad al piano.</p>
    {error && <p role="alert">{error}</p>}
  </StudioDialog>;
}
