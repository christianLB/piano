import { studyStorage, flush } from '../../lib/workspace.mjs';
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { scoreTargets } from "../../lib/osmd-practice";
import StudioDialog from './StudioDialog';
import Passage from './Passage';
import PhraseFingers from './PhraseFingers';
import { passage } from '../../lib/study.mjs';
import Fingerings from './Fingerings';
import { intersects, rectangle, toggleSelection, readAnnotations, storageKey, parseNotebookBackup } from "../../lib/score-practice.mjs";

export default function Practice({ onFingers, study, notebook, osmd, container, xml, onNavigate, onRegion, measures = [], onNotebook, staffHands = {}, activeHand = 'both', dimHands = true, soundingMarks }) {
  const targets = useRef(new Map());
  const notesByLocation = useRef(new Map());
  const highlighted = useRef(new Set());
  const currentMarks = useRef(soundingMarks);
  const [noteTooltip, setNoteTooltip] = useState(null);
  const [selection, setSelection] = useState(new Set());
  const [records, setRecords] = useState([]);
  const [key, setKey] = useState("");
  const [menu, setMenu] = useState(null);
  const [dragBox, setDragBox] = useState(null);
  const [mode, setMode] = useState("nota");
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const regionHandler = useRef(onRegion);
  regionHandler.current = onRegion;
  const anchor = useRef(null);
  const menuRef = useRef(null);
  const [editing, setEditing] = useState(null);
  const [deleted, setDeleted] = useState(null);
  const [notice, setNotice] = useState('');
  const [details, setDetails] = useState(null);
  const [phrase, setPhrase] = useState(null);
  const [annotation, setAnnotation] = useState(null);
  const [fingerNote, setFingerNote] = useState(null);

  useEffect(()=>{
    const result={};
    for (const mark of records.filter(r=>r.kind==='finger')) {
      const loc=targets.current.get(mark.start)?.elements[0]?.dataset.noteLocation;
      if (loc) result[loc]=mark.label;
    }
    onFingers(result);
  },[records,onFingers]);

  const paintSoundingNotes = () => {
    const next = new Set(currentMarks.current.flatMap(mark => notesByLocation.current.get(mark.key) || []));
    for (const note of highlighted.current) if (!next.has(note)) delete note.dataset.sounding;
    for (const note of next) if (!highlighted.current.has(note)) note.dataset.sounding = 'true';
    highlighted.current = next;
  };

  useEffect(() => {
    currentMarks.current = soundingMarks;
    paintSoundingNotes();
  }, [soundingMarks]);

  useEffect(() => {
    let cancelled = false;
    const indexScore = () => {
      targets.current = scoreTargets(osmd);
      const byLocation = new Map();
      for (const element of container.querySelectorAll('[data-note-location]')) {
        const location = element.dataset.noteLocation;
        if (!byLocation.has(location)) byLocation.set(location, []);
        byLocation.get(location).push(element);
      }
      notesByLocation.current = byLocation;
      study.onIndex(new Map([...byLocation].map(([key,els])=>[key,els.length])));
      paintSoundingNotes();
      setNoteTooltip(previous => previous?.element.isConnected ? previous : null);
    };
    indexScore();
    setSelection(new Set());
    setMenu(null);
    setFingerNote(null);
    setRecords([]); setDeleted(null); setEditing(null); setDetails(null); setNotice(''); setError('');
    setKey("");
    storageKey(xml).then(value => {
      if (cancelled) return;
      setRecords(readAnnotations(studyStorage, value, targets.current));
      setKey(value);
    }).catch(() => setError("No se pudo abrir el almacenamiento local."));
    const observer = new MutationObserver(indexScore);
    observer.observe(container, { childList: true, subtree: true });
    return () => {
      cancelled = true;
      observer.disconnect();
      for (const note of highlighted.current) delete note.dataset.sounding;
      highlighted.current.clear();
    };
  }, [osmd, container, xml]);

  useEffect(() => {
    const paint = () => {
      container.querySelectorAll("[data-note-id]").forEach(element => {
        const target = targets.current.get(element.dataset.noteId);
        const selected = selection.has(target?.id) || selection.has(target?.chord) || selection.has("m/" + target?.measureIndex);
        const hand = staffHands[target?.staffIndex] || 'other';
        element.dataset.hand = hand;
        element.toggleAttribute('data-selected', selected);
        element.style.opacity = !selected && dimHands && activeHand !== 'both' && hand !== activeHand ? '0.22' : '1';
        element.querySelectorAll("path").forEach(path => { path.style.fill = selected ? "#0891b2" : ""; });
        element.style.fill = selected ? "#0891b2" : "";
        element.style.stroke = selected ? "#0891b2" : "";
      });
    };
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(container, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [container, selection, staffHands, activeHand, dimHands]);

  useEffect(() => {
    const hide = () => setNoteTooltip(null);
    const leave = event => { if (event.pointerType !== 'touch') hide(); };
    const show = event => {
      if (event.type === 'pointermove' && (event.pointerType === 'touch' || event.buttons)) return;
      if (event.type === 'pointerup' && event.pointerType !== 'touch') return;
      const note = event.target.closest?.('[data-note-name]');
      if (!note || !container.contains(note)) { hide(); return; }
      const box = note.getBoundingClientRect();
      setNoteTooltip({ element: note, name: note.dataset.noteName, x: Math.min(innerWidth - 42, Math.max(42, box.left + box.width / 2)),
        y: box.top < 36 ? box.bottom + 28 : box.top - 6 });
    };
    container.addEventListener('pointermove', show);
    container.addEventListener('pointerup', show);
    container.addEventListener('pointerleave', leave);
    window.addEventListener('pointerdown', hide);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      container.removeEventListener('pointermove', show);
      container.removeEventListener('pointerup', show);
      container.removeEventListener('pointerleave', leave);
      window.removeEventListener('pointerdown', hide);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [container]);

  useEffect(() => {
    const refresh = event => {
      if (event.key === key) setRecords(readAnnotations(studyStorage, key, targets.current));
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [key]);

  const save = async next => {
    const removed = new Set(records.filter(record => !next.some(item => item.id === record.id)).map(record => record.id));
    const changed = next.filter(record => records.find(item => item.id === record.id) !== record);
    const commit = async () => {
      // Preserve old destinations the current renderer cannot resolve.
      const all = JSON.parse(studyStorage.getItem(key) || '[]');
      if(!Array.isArray(all) || new Set(all.map(r=>r.id)).size!==all.length) throw Error('Cuaderno ilegible');
      const latest = all.filter(record => !removed.has(record.id));
      const merged = [...new Map([...latest, ...changed].map(record => [record.id, record])).values()];
      studyStorage.setItem(key, JSON.stringify(merged));
      await flush();
      setRecords(readAnnotations(studyStorage,key,targets.current));
      setError("");
    };
    try {
      if (!studyStorage.durable && navigator.locks) await navigator.locks.request(key, commit);
      else await commit();
      return true;
    } catch {
      setError("No se pudo guardar. El almacenamiento del navegador está lleno o bloqueado.");
      return false;
    }
  };

  const exportNotebook = () => {
    const blob = new Blob([JSON.stringify({ format: 'piano-notebook', version: 1, scoreKey: key,
      exportedAt: new Date().toISOString(), records }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'cuaderno-piano.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Cuaderno exportado. Para restaurarlo, abrí esta misma partitura e importá el archivo.');
  };
  const importNotebook = async event => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('El cuaderno supera el límite de 2 MB.');
      const imported = parseNotebookBackup(await file.text(), key, targets.current);
      // Merge new IDs only. Existing local work wins on conflict, and importing twice is harmless.
      const latest = readAnnotations(studyStorage, key, targets.current);
      const next = [...latest, ...imported.filter(record => !latest.some(item => item.id === record.id))];
      if (await save(next)) setNotice(`Cuaderno importado. ${next.length - latest.length} entradas añadidas; las existentes se conservaron.`);
    } catch (cause) { setError(cause.message); }
  };

  useEffect(() => {
    if (!menu) return;
    const previous = document.activeElement;
    menuRef.current?.querySelector("button")?.focus({ preventScroll: true });
    const outside = event => {
      if (!menuRef.current?.contains(event.target)) setMenu(null);
    };
    // Opening a menu can follow the browser's automatic scroll-to-note. Ignore
    // delayed scroll events that report the same position at which it opened.
    const positions = new Map();
    for (let node = container; node; node = node.parentElement) positions.set(node, [node.scrollLeft, node.scrollTop]);
    const close = event => {
      const node = event.target === document ? document.scrollingElement : event.target;
      const before = positions.get(node);
      if (!before || node.scrollLeft !== before[0] || node.scrollTop !== before[1]) setMenu(null);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", close, true);
      previous?.focus?.({ preventScroll: true });
    };
  }, [menu]);

  const ordered = ids => [...ids].map(id => targets.current.get(id)).filter(Boolean)
    .sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
  const choose = (id, event) => {
    let ids = [id];
    if (event.shiftKey && anchor.current) {
      const all = [...targets.current.values()].filter(t => t.kind === mode);
      const first = targets.current.get(anchor.current);
      const last = targets.current.get(id);
      if (first && last) ids = all.filter(t => t.time >= Math.min(first.time, last.time)
        && t.time <= Math.max(first.time, last.time)).map(t => t.id);
    } else anchor.current = id;
    setSelection(previous => toggleSelection(previous, ids, event.ctrlKey || event.metaKey));
  };
  useEffect(() => {
    let start = null;
    const barAt = event => {
      for (const target of targets.current.values()) {
        if (target.kind !== 'compás' || !target.elements.length) continue;
        const top = target.elements[0].getBoundingClientRect();
        const bottom = target.elements.at(-1).getBoundingClientRect();
        if (event.clientX >= top.left && event.clientX <= top.right &&
            event.clientY >= top.top - 18 && event.clientY <= bottom.bottom + 18) return target;
      }
    };
    const hit = event => mode === 'pasaje' ? barAt(event) : [...targets.current.values()].filter(t => t.kind === mode)
      .find(t => t.elements.some(element => intersects(element.getBoundingClientRect(),
        rectangle(event.clientX - 3, event.clientY - 3, event.clientX + 3, event.clientY + 3))));
    container.classList.toggle('selecting-passage', mode === 'pasaje');
    const down = event => {
      if (event.button !== 0) return;
      start = { x: event.clientX, y: event.clientY, target: hit(event), extend: event.ctrlKey || event.metaKey };
      setMenu(null);
    };
    const move = event => {
      if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5) return;
      setDragBox(rectangle(start.x, start.y, event.clientX, event.clientY));
    };
    const up = event => {
      if (!start) return;
      if (mode === 'pasaje' && start.target) {
        const end = barAt(event) || start.target;
        const range = passage(measures, start.target.measureIndex, end.measureIndex);
        regionHandler.current(range.start, range.end, null, range.label);
        setSelection(new Set());
      } else if (Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 5) {
        const box = rectangle(start.x, start.y, event.clientX, event.clientY);
        const ids = [...targets.current.values()].filter(t => t.kind === mode
          && t.elements.some(element => intersects(element.getBoundingClientRect(), box))).map(t => t.id);
        const extend = start.extend;
        setSelection(previous => new Set(extend ? [...previous, ...ids] : ids));
      } else if (start.target) choose(start.target.id, event);
      else setSelection(new Set());
      start = null;
      setDragBox(null);
    };
    const context = event => {
      event.preventDefault();
      if (mode === 'pasaje') return;
      const target = hit(event);
      if (!target) return;
      if (!selection.has(target.id)) { setSelection(new Set([target.id])); anchor.current = target.id; }
      setMenu({ x: Math.min(event.clientX, innerWidth - 240), y: Math.min(event.clientY, innerHeight - 330) });
    };
    container.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    const cancel = () => { start = null; setDragBox(null); };
    window.addEventListener("pointercancel", cancel);
    container.addEventListener("contextmenu", context);
    return () => {
      container.classList.remove('selecting-passage');
      container.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      container.removeEventListener("contextmenu", context);
    };
  }, [container, mode, selection]);

  const add = async kind => {
    const items = ordered(selection);
    if (!items.length || !key) return;
    const first = items[0], last = items[items.length - 1];
    onNotebook?.();
    await save([...records, { id: crypto.randomUUID(), kind, label: label.trim() || (kind === "marker" ? "Marcador" : "Región") + " " + (records.length + 1),
      start: first.id, end: last.id }]);
    setLabel("");
    setMenu(null);
  };
  const navigate = () => {
    const target = ordered(selection)[0];
    if (target) { onNavigate(target.time); target.elements[0]?.scrollIntoView?.({ block: "center", behavior: "smooth" }); }
    setMenu(null);
  };
  useEffect(() => {
    const keyboard = event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.target.isContentEditable) return;
      if (document.querySelector('dialog[open]')) return;
      if (["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(event.target.tagName)) return;
      if (event.key === "Escape") { setMenu(null); setSelection(new Set()); }
      if (event.key === "m") add("marker");
      if (event.key === "r") add("region");
      if (event.key === "Enter") { event.preventDefault(); navigate(); }
      if (mode === 'pasaje') return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const all = ordered([...targets.current.values()].filter(target => target.kind === mode).map(target => target.id));
        const current = all.findIndex(target => selection.has(target.id));
        const delta = event.key === "ArrowRight" ? 1 : -1;
        const next = all[Math.max(0, Math.min(all.length - 1, current + delta))];
        if (next) choose(next.id, event);
      }
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });
  const selectedNote = selection.size === 1 ? targets.current.get([...selection][0]) : null;
  const fingerId = fingerNote ? 'finger:' + fingerNote.id : null;
  const currentFinger = records.find(record => record.id === fingerId);
  const assignFinger = async digit => {
    const next = records.filter(record => record.id !== fingerId);
    if (digit) next.push({ id: fingerId, kind: 'finger', label: digit, start: fingerNote.id, end: fingerNote.id });
    if (await save(next)) setFingerNote(null);
  };
  const suggest = (first, last, selected = false) => {
    const notes = ordered(selected ? selection : targets.current.keys()).filter(note =>
      note.kind === 'nota' && note.measureIndex >= first && note.measureIndex <= last &&
      (selected || activeHand === 'both' || staffHands[note.staffIndex] === activeHand));
    setPhrase({ line: notes, staffHands });
    setMenu(null);
  };
  const actions = <><button onClick={navigate} disabled={!selection.size}>Ir a selección</button>
    <button onClick={() => add("marker")} disabled={!selection.size || !key}>Crear marcador</button>
    <button onClick={() => add("region")} disabled={!selection.size || !key}>Crear región</button>
    {selectedNote?.kind === 'nota' && <button disabled={!key} onClick={() => { setMenu(null); setFingerNote(selectedNote); }}>Digitación</button>}
    {selectedNote?.kind === 'nota' && <button disabled={!key} onClick={() => { setMenu(null); setAnnotation(selectedNote); }}>Anotar</button>}
    {selection.size > 1 && mode === 'nota' && <button onClick={() => suggest(0, measures.length - 1, true)}>Digitar frase</button>}
    <button disabled={!selection.size || !study.canLearn} onClick={()=>{
      setMenu(null); study.learn(ordered(selection));
    }}>Explorar selección</button></>;
  return <section className={`practice ${selection.size ? 'has-selection' : 'no-selection'}`} onKeyDown={event => { if (event.key === "Escape") setMenu(null); }}>
    <Passage container={container} targets={targets} records={records} measures={measures} onRegion={onRegion}
      activeHand={activeHand} save={save} ready={!!key} study={study} onSuggest={suggest} />
    {phrase && <PhraseFingers {...phrase} records={records} save={save} error={error} close={() => setPhrase(null)} />}
    {annotation && <StudioDialog open title="Anotar sobre la partitura" onClose={() => setAnnotation(null)}>
      <form className="annotation-form" onSubmit={async event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const symbol = form.get('symbol');
        const text = form.get('label').trim() || { circle: 'Círculo', arrow: 'Flecha', reminder: 'Recordatorio' }[symbol];
        const marker = { id: crypto.randomUUID(), kind: 'marker', start: annotation.id, end: annotation.id,
          label: text, color: form.get('color'), symbol };
        if (await save([...records, marker])) setAnnotation(null);
      }}>
        <label>Marca<select name="symbol"><option value="circle">Círculo</option><option value="arrow">Flecha</option><option value="reminder">Recordatorio</option></select></label>
        <label>Color<select name="color"><option value="teal">Verde</option><option value="amber">Ámbar</option><option value="rose">Carmín</option></select></label>
        <label>Nombre o recordatorio<input maxLength={40} name="label" placeholder="Relajar muñeca" /></label>
        <button>Guardar anotación</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </StudioDialog>}
    <Fingerings container={container} targets={targets} records={records} />
    {fingerNote && <StudioDialog open onClose={() => setFingerNote(null)} title="Mi digitación">
      <p>{fingerNote.elements[0]?.dataset.noteName} · Compás {fingerNote.measureIndex + 1}</p>
      <div className="finger-choices" role="group" aria-label="Elegir dedo">{['Pulgar','Índice','Medio','Anular','Meñique'].map((name, i) =>
        <button key={name} aria-label={`Dedo ${i + 1}, ${name}`} aria-pressed={currentFinger?.label === String(i + 1)}
          onClick={() => assignFinger(String(i + 1))}><strong>{i + 1}</strong>{name}</button>)}</div>
      {currentFinger && <button onClick={() => assignFinger(null)}>Quitar digitación</button>}
      {error && <p role="alert">{error}</p>}
    </StudioDialog>}
    {noteTooltip && createPortal(
      <div className="note-tooltip" role="tooltip" style={{left: noteTooltip.x, top: noteTooltip.y}}>{noteTooltip.name}</div>,
      document.body)}
    <div className="practice-toolbar" aria-label="Herramientas de selección">
      <label>Seleccionar <select aria-label="Seleccionar" value={mode} onChange={e => { setMode(e.target.value); setSelection(new Set()); anchor.current = null; }}>
        <option value="nota">Nota</option><option value="acorde">Acorde</option><option value="compás">Compás</option><option value="pasaje">Pasaje</option>
      </select></label>
      <output aria-label="Selección">{selection.size} seleccionados</output>
      <div className="selection-actions"><input aria-label="Nombre de marcador o región" maxLength={120} placeholder="Nombre del pasaje" value={label} onChange={e => setLabel(e.target.value)} />
      {actions}<button aria-label="Limpiar selección" onClick={() => setSelection(new Set())}>✕</button></div>
      {!selection.size && <span className="selection-hint">{mode === 'pasaje' ? 'Arrastrá entre compases' : 'Shift + clic para extender'}</span>}
    </div>
    <details className="practice-help"><summary>Gestos y atajos</summary><p>Clic para seleccionar · Shift + clic para un rango · Ctrl / ⌘ + clic para añadir o quitar · Arrastrar para seleccionar · Clic derecho para acciones · M marcador · R región · Enter ir · Esc limpiar · Flechas recorrer · Espacio reproducir / pausar</p></details>
    {error && <p role="alert">{error}</p>}
    {notebook && createPortal(<div className="practice-notebook">
      <h2>Cuaderno de práctica</h2>
      <p className="notebook-progress">{records.filter(record => record.kind === 'region' && record.status === 'ready').length} / {records.filter(record => record.kind === 'region').length} regiones listas</p>
      <details className="range-builder"><summary>Crear región por compases</summary>
        <form onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const start = Number(data.get('from')) - 1, end = Number(data.get('to')) - 1;
          if (start > end || !targets.current.has(`m/${start}`) || !targets.current.has(`m/${end}`)) { setError('Elegí un rango de compases válido, de menor a mayor.'); return; }
          save([...records, { id: crypto.randomUUID(), kind: 'region', label: String(data.get('name')).trim() || `Compases ${start+1}–${end+1}`,
            start: `m/${start}`, end: `m/${end}`, status: 'pending', notes: '' }]);
        }}>
          <label>Desde<input aria-label="Compás inicial" name="from" type="number" min="1" max={measures.length} defaultValue="1" required /></label>
          <label>Hasta<input aria-label="Compás final" name="to" type="number" min="1" max={measures.length} defaultValue={Math.min(4, measures.length)} required /></label>
          <input aria-label="Nombre de región por compases" name="name" placeholder="Nombre del pasaje" maxLength={120} />
          <button disabled={!key}>Guardar región</button>
        </form>
        <p>Los compases se cuentan desde 1, incluida la anacrusa.</p>
      </details>
      <div className="notebook-backup"><button onClick={exportNotebook} disabled={!key}>Exportar cuaderno</button>
        <label>Importar cuaderno<input aria-label="Importar cuaderno" type="file" accept=".json,application/json" disabled={!key} onChange={importNotebook} /></label></div>
      {notice && <p role="status">{notice}</p>}
      {!records.some(record => record.kind !== 'finger') && <p className="empty-notebook">Seleccioná un pasaje y guardá un marcador o una región para volver a practicarlo.</p>}
      {deleted && <div role="status">Se eliminó {deleted.label}. <button onClick={async () => { if (await save([...records, deleted])) setDeleted(null); }}>Deshacer</button></div>}
      <ul aria-label="Marcadores y regiones">{records.filter(record => record.kind !== 'finger').map(record => <li key={record.id}>
      <button onClick={() => {
        const first = targets.current.get(record.start);
        onNavigate(first.time);
        setSelection(new Set([record.start, record.end]));
      }}>{record.kind === "marker" ? "◆" : "↔"} {record.label}</button>
      {record.kind === "region" && <button onClick={() => {
        const first = targets.current.get(record.start), last = targets.current.get(record.end);
        onRegion(first.time, last.endTime, record.targetBpm, record.label, record.hand);
      }}>Practicar {record.label}</button>}
      <span className="record-location">Compás {(targets.current.get(record.start)?.measureIndex ?? 0) + 1}</span>
      {record.kind === 'region' && <>
        <label className="region-status">Estado <select aria-label={`Estado de ${record.label}`} value={record.status || 'pending'} onChange={event => save(records.map(item => item.id === record.id ? { ...item, status: event.target.value } : item))}>
          <option value="pending">Pendiente</option><option value="working">En práctica</option><option value="ready">Lista</option>
        </select></label>
        <button aria-expanded={details === record.id} onClick={() => setDetails(details === record.id ? null : record.id)}>Objetivo y notas de {record.label}</button>
        {record.targetBpm && <span className="record-location">Objetivo · {record.targetBpm} BPM</span>}
        {details === record.id && <form className="region-details" key={record.id} onSubmit={async event => {
          event.preventDefault(); const data = new FormData(event.currentTarget);
          const targetBpm = data.get('bpm') ? Number(data.get('bpm')) : undefined;
          if (await save(records.map(item => item.id === record.id ? { ...item, targetBpm, notes: data.get('notes') } : item))) setDetails(null);
        }}>
          <label>Tempo objetivo<input name="bpm" aria-label={`Tempo objetivo de ${record.label}`} type="number" min="30" max="220" defaultValue={record.targetBpm || ''} placeholder="Opcional" /></label>
          <label>Notas<textarea name="notes" aria-label={`Notas de ${record.label}`} defaultValue={record.notes || ''} maxLength={2000} placeholder="Digitación, dificultad, qué querés mejorar…" /></label>
          <button>Guardar objetivo</button><button type="button" onClick={() => setDetails(null)}>Cerrar</button>
        </form>}
      </>}
      {editing === record.id ? <form onSubmit={async event => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get("name").trim();
        if (name && await save(records.map(item => item.id === record.id ? { ...item, label: name } : item))) setEditing(null);
      }}><input autoFocus name="name" aria-label="Nuevo nombre" defaultValue={record.label} maxLength={120} required />
        <button type="submit">Guardar nombre</button><button type="button" onClick={() => setEditing(null)}>Cancelar</button></form>
        : <button aria-label={"Renombrar " + record.label} onClick={() => setEditing(record.id)}>Renombrar</button>}
      <button aria-label={"Eliminar " + record.label} onClick={async () => { if (await save(records.filter(item => item.id !== record.id))) setDeleted(record); }}>Eliminar</button>
    </li>)}</ul></div>, notebook)}
    {menu && <div ref={menuRef} role="menu" aria-label="Acciones de selección" className="practice-menu" onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setMenu(null); }
      if (["ArrowDown", "ArrowUp"].includes(event.key)) {
        event.preventDefault();
        const buttons = [...event.currentTarget.querySelectorAll("button:not(:disabled)")];
        const index = buttons.indexOf(document.activeElement);
        buttons[(index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
      }
    }} style={{ left: menu.x, top: menu.y }}>
      {actions}<button onClick={() => setMenu(null)}>Cerrar menú</button>
    </div>}
    {dragBox && <div className="selection-box" style={{ left: dragBox.left, top: dragBox.top, width: dragBox.right-dragBox.left, height: dragBox.bottom-dragBox.top }} />}
  </section>;
}
