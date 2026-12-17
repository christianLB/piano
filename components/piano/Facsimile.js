import { studyStorage } from '../../lib/workspace.mjs';
import { useEffect, useRef, useState } from 'react';

export default function Facsimile({ entry, busy, onPractice, onBack }) {
  const pageKey = 'piano-reading:v1:' + entry.id;
  const [page, setPage] = useState(() => {
    try {
      const saved = Number(studyStorage.getItem(pageKey));
      return Number.isInteger(saved) && saved >= 1 && saved <= entry.pages ? saved : 1;
    } catch { return 1; }
  });
  const [large, setLarge] = useState(false);
  const viewport = useRef(null);
  useEffect(() => {
    viewport.current?.scrollTo(0, 0);
    try { studyStorage.setItem(pageKey, String(page)); } catch {}
  }, [page, pageKey]);
  return <section className="facsimile" aria-label="Lectura de 20 ans">
    <div className="reading-intro"><button onClick={onBack}>‹ Biblioteca</button><span>Alkan · Les quatre âges, Op. 33</span></div>
    <div className="reading-controls">
      <button aria-label="Página anterior" disabled={page === 1} onClick={() => setPage(page - 1)}>‹</button>
      <label>Página <select aria-label="Página del facsímil" value={page} onChange={e => setPage(Number(e.target.value))}>
        {Array.from({ length: entry.pages }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select> de {entry.pages}</label>
      <button aria-label="Página siguiente" disabled={page === entry.pages} onClick={() => setPage(page + 1)}>›</button>
      <button aria-pressed={large} onClick={() => setLarge(!large)}>{large ? 'Ajustar al ancho' : 'Ampliar'}</button>
      <a href={entry.pdf} download>Descargar PDF</a>
    </div>
    <div className="reading-paper" ref={viewport} tabIndex={0} aria-label="Página escaneada" onKeyDown={e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); setPage(p => Math.max(1, Math.min(entry.pages, p + (e.key === 'ArrowRight' ? 1 : -1))));
      }
    }}><img style={{width:large ? 'max(160%, 850px)' : '100%'}} src={`/alkan/page-${String(page).padStart(2, '0')}.png`} alt={`20 ans, página ${page} de ${entry.pages}`} /></div>
    <div className="reading-foot"><span>Transcripción de estudio · primer sistema</span><button disabled={busy} onClick={onPractice}>Practicar el inicio</button></div>
    <a className="reading-source" href="https://imslp.org/wiki/Special:ImagefromIndex/309093" target="_blank" rel="noreferrer">Ver edición en IMSLP ↗</a>
  </section>;
}
