import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { measureRange, passage } from '../../lib/study.mjs';
import { handLabel } from '../../lib/practice-progress.mjs';

export function MeasureMap({ measures, current, region, trouble, saved, onSelect, onClear }) {
  const anchor = useRef(null);
  const [preview, setPreview] = useState(null);
  const strip = useRef(null);
  const [first, last] = preview || measureRange(measures, region, current);
  useEffect(() => {
    const row = strip.current;
    const active = row.children[current];
    if (!active || anchor.current != null) return;
    if (active.offsetLeft < row.scrollLeft || active.offsetLeft + active.offsetWidth > row.scrollLeft + row.clientWidth)
      row.scrollLeft = active.offsetLeft - row.clientWidth / 3;
  }, [current]);

  function drag(event) {
    if (anchor.current == null) return;
    const row = strip.current;
    const bounds = row.getBoundingClientRect();
    if (event.clientX > bounds.right - 12) row.scrollLeft += 10;
    if (event.clientX < bounds.left + 12) row.scrollLeft -= 10;
    const offset = event.clientX - bounds.left + row.scrollLeft;
    const end = Math.min(measures.length - 1, Math.max(0, Math.floor(offset * measures.length / row.scrollWidth)));
    const range = [Math.min(anchor.current, end), Math.max(anchor.current, end)];
    if (event.type === 'pointerup') {
      anchor.current = null;
      setPreview(null);
      onSelect(...range);
    } else setPreview(range);
  }

  return <div className="measure-map">
    <span className="section-label">COMPASES</span>
    <div ref={strip} className="map-track" role="group" aria-label="Mapa de compases"
      onPointerMove={drag} onPointerUp={drag} onPointerCancel={() => { anchor.current = null; setPreview(null); }}>
      {measures.map((_, index) => {
        const stats = trouble.get(index);
        const description = 'Elegir compás ' + (index + 1) + (stats ? ` · ${stats.errors} errores · ${stats.skipped} omisiones${stats.rhythm ? " · "+stats.rhythm+" de ritmo" : ""}` : '');
        return <button key={index} aria-label={description} title={description}
          aria-current={index === current ? 'step' : undefined}
          className={[index >= first && index <= last ? 'chosen' : '', stats ? (stats.rhythm?'trouble rhythm':'trouble') : '', saved.has(index) ? 'bookmarked' : ''].join(' ')}
          onPointerDown={event => {
            if (event.button !== 0) return;
            anchor.current = event.shiftKey ? first : index;
            strip.current.setPointerCapture(event.pointerId);
          }}
          onClick={event => { if (!event.detail) onSelect(event.shiftKey ? first : index, index); }}>{index + 1}</button>;
      })}
    </div>
    <button onClick={onClear} disabled={!region}>Toda la obra</button>
  </div>;
}

function RangeShade({ container, targets, first, last }) {
  const paper = container.closest('.score-paper');
  const [boxes, setBoxes] = useState([]);
  useEffect(() => {
    let frame;
    function draw() {
      const origin = paper.getBoundingClientRect();
      const next = [];
      for (let index = first; index <= last; index++) {
        const staves = targets.current.get('m/' + index)?.elements;
        if (!staves?.length) continue;
        const top = staves[0].getBoundingClientRect(), bottom = staves.at(-1).getBoundingClientRect();
        next.push({ left: top.left - origin.left - paper.clientLeft, top: top.top - origin.top - paper.clientTop - 12,
          width: top.right - top.left, height: bottom.bottom - top.top + 24 });
      }
      setBoxes(next);
    }
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); };
    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(container, { childList: true, subtree: true });
    const resize = new ResizeObserver(schedule);
    resize.observe(paper);
    return () => { observer.disconnect(); resize.disconnect(); cancelAnimationFrame(frame); };
  }, [paper, first, last, targets, container]);
  return createPortal(<div className="passage-shade" aria-hidden="true">
    {boxes.map((style, index) => <div key={index} style={style} />)}
  </div>, paper);
}

export default function Passage({ container, targets, records, measures, onRegion, activeHand, save, ready, study, onSuggest }) {
  const { panel, map, region, current, bpm, trouble, options, setOptions, busy, onClose, onClear, onReview } = study;
  const [first, last] = measureRange(measures, region, current);
  const regions = useMemo(() => records.filter(item => item.kind === 'region'), [records]);
  const saved = useMemo(() => new Set(regions.map(item => targets.current.get(item.start)?.measureIndex)), [regions, targets]);
  const select = (a, b) => {
    const range = passage(measures, a, b);
    onRegion(range.start, range.end, null, range.label);
  };
  const full = passage(measures, first, last);
  const duplicate = regions.some(item => item.start === 'm/' + first && item.end === 'm/' + last &&
    item.targetBpm === bpm && item.hand === activeHand);
  const remember = () => save([...records, { id: crypto.randomUUID(), kind: 'region', label: full.label,
    start: 'm/' + first, end: 'm/' + last, targetBpm: bpm, hand: activeHand, status: 'working', notes: '' }]);
  const option = (key, title, disabled = false) => <label className="check-line">
    <input type="checkbox" checked={options[key]} disabled={busy || disabled}
      onChange={event => setOptions(previous => ({ ...previous, [key]: event.target.checked }))} />{title}</label>;
  const mostDifficult = [...trouble.entries()].sort(([, a], [, b]) => b.errors + b.skipped + (b.rhythm||0) - a.errors - a.skipped - (a.rhythm||0))[0];
  return <>
    {region && <RangeShade container={container} targets={targets} first={first} last={last} />}
    {map && createPortal(<MeasureMap measures={measures} current={current} region={region} trouble={trouble}
      saved={saved} onSelect={select} onClear={onClear} />, map)}
    {panel && createPortal(<div className="passage-panel">
      <div className="notebook-heading"><span className="section-label">{region ? 'PASAJE ACTIVO' : 'EN EL ATRIL'}</span>
        <button className="icon-button" aria-label="Cerrar pasaje" onClick={onClose}>×</button></div>
      <h2>{region ? full.label : 'Toda la obra'}</h2>
      {region ? <div className="range-buttons">
        <button disabled={!first} onClick={() => select(first - 1, last)}>+1 antes</button>
        <button disabled={last === measures.length - 1} onClick={() => select(first, last + 1)}>+1 después</button>
      </div> : <button className="wide-action" onClick={() => select(current, current)}>Aislar compás {current + 1}</button>}
      <p>Arrastrá en el mapa o elegí «Pasaje» en el selector para marcar compases en el pentagrama.</p>
      <button className="wide-action" disabled={!study.canLearn} onClick={()=>study.learn([])}>Aprender · Armonía</button>
      {!study.canLearn && <p>Terminá la toma o desconectá el micrófono para explorar.</p>}
      {region && <>
      <h3>Escucha</h3>
      <div className="passage-hands" role="group" aria-label="Mano del pasaje">
        {['both','left','right'].map(mode => <button key={mode} aria-pressed={mode === activeHand}
          disabled={!study.hands.includes(mode) && mode !== 'both'} onClick={() => study.onHand(mode)}>
          {{ both: 'Ambas', left: 'Izquierda', right: 'Derecha' }[mode]}</button>)}
      </div>
      {option('lead', 'Entrar un compás antes', !first)}
      {option('echo', 'Eco · guía y turno en silencio')}
      {options.echo && <p>En tu turno solo avanza el cursor. Activá el bucle para repetir ambos turnos.</p>}
      <h3>Práctica a mi ritmo</h3>
      {option('adaptive', 'Ajustar tempo de escucha')}
      {option('expand', 'Sumar el siguiente compás')}
      {(options.adaptive || options.expand) && <p>El pasaje se repite automáticamente. Tras 3 vueltas limpias {options.adaptive ? 'el tempo sube 4 BPM' : ''}{options.adaptive && options.expand ? ' y ' : ''}{options.expand ? 'se agrega un compás' : ''}. {options.adaptive && 'Dos fallos en una vuelta bajan 4 BPM.'} Solo se evalúan las notas.</p>}
      <button className="wide-action" disabled={!ready || duplicate} onClick={remember}>{duplicate ? 'Pasaje guardado' : 'Guardar pasaje'} · {bpm} BPM</button>
      </>}
      <button className="wide-action" disabled={!ready} onClick={() => onSuggest(first, last)}>{region ? 'Sugerir digitación' : 'Digitar compás ' + (current + 1)}</button>
      {mostDifficult && <><h3>Para repasar</h3><button className="review-bar" onClick={() => onReview(mostDifficult[0])}>
        Compás {mostDifficult[0] + 1} · {mostDifficult[1].errors} errores · {mostDifficult[1].skipped} omisiones{mostDifficult[1].rhythm ? " · "+mostDifficult[1].rhythm+" de ritmo" : ""}</button>
        <p>Las marcas ámbar muestran dificultades de esta mano en el historial guardado.</p></>}
      {!region && <><h3>Estudiar por partes</h3><p>Al aislar un pasaje podés alternar escucha y silencio, ajustar el tempo y ampliar la frase con cada avance.</p></>}
      <h3>Mis pasajes</h3>
      {!regions.length && <p>Guardá un pasaje para recuperar su mano y tempo desde el cuaderno.</p>}
      {regions.map(record => <button className="saved-passage" key={record.id} onClick={() => {
        const start = targets.current.get(record.start), end = targets.current.get(record.end);
        onRegion(start.time, end.endTime, record.targetBpm, record.label, record.hand);
      }}>{record.label}<small>{[record.hand && handLabel(record.hand), record.targetBpm && record.targetBpm + ' BPM'].filter(Boolean).join(' · ')}</small></button>)}
    </div>, panel)}
  </>;
}
