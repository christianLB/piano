import { readTakes } from '../../lib/tempo.mjs';
function RecentTake({hash}) {
  if (!hash || typeof window==='undefined') return null;
  try {
    const take=readTakes(localStorage,hash)[0];
    return take ? <small className="last-take">Última toma · {take.bpm} BPM · Notas {take.summary.pitch??'—'}% · Ritmo {take.summary.rhythm??'—'}%</small> : null;
  } catch { return null; }
}
import { useEffect, useRef, useState } from 'react';
import { catalog, fetchScore, hashXml, MAX_XML_BYTES, readSession, scoreCache } from '../../lib/library.mjs';
import StudioDialog from './StudioDialog';
import Facsimile from './Facsimile';

export default function Library({ onOpen, busy, current, onFailure }) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [reading, setReading] = useState(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [cached, setCached] = useState([]);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const opening = useRef(false);
  const initialized = useRef(false);
  const refresh = async () => setCached(await scoreCache('all'));

  const open = async (entry, suppliedXml, collapse = true) => {
    if (opening.current) return;
    opening.current = true;
    setPending(entry.id); setError(''); setNotice('');
    try {
      let saved;
      try { saved = await scoreCache('get', entry.id); } catch { /* Allow playback if browser storage is unavailable. */ }
      const xml = suppliedXml || saved?.xml || await fetchScore(entry);
      const hash = await hashXml(xml);
      const item = { ...entry, title: entry.practiceTitle || entry.title, hash, xml, openedAt: Date.now() };
      let session = {};
      try { session = readSession(localStorage, hash); } catch { /* Session recovery is optional. */ }
      if (!await onOpen(xml, item, session)) return;
      try {
        await scoreCache('put', item);
        localStorage.setItem('piano-library:last', item.id);
        await refresh();
      } catch { setNotice('La obra se abrió, pero no pudo guardarse en este navegador. Exportá el cuaderno para conservar tu trabajo.'); }
      if (collapse) { setExpanded(false); setReading(null); }
    } catch (cause) {
      setError(`No pude abrir ${entry.title}. ${cause.message || 'Comprobá la conexión e intentá de nuevo.'}`);
      onFailure?.();
    } finally { setPending(''); opening.current = false; }
  };

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    (async () => {
      let entries = [], last;
      try {
        const stored = JSON.parse(localStorage.getItem('piano-library:favorites') || '[]');
        setFavorites(Array.isArray(stored) ? stored.filter(id => typeof id === 'string') : []);
        last = localStorage.getItem('piano-library:last');
      } catch { /* Keep library usable when persistence is blocked. */ }
      try { entries = await scoreCache('all'); setCached(entries); } catch { /* Open without cache. */ }
      const entry = catalog.find(item => item.id === last) || entries.find(item => item.id === last) || catalog[0];
      await open(entry, undefined, false);
    })();
  }, []);

  const toggleFavorite = id => {
    const next = favorites.includes(id) ? favorites.filter(item => item !== id) : [...favorites, id];
    try { localStorage.setItem('piano-library:favorites', JSON.stringify(next)); setFavorites(next); }
    catch { setError('No se pudo guardar el favorito. El almacenamiento del navegador está bloqueado o lleno.'); }
  };
  const upload = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_XML_BYTES) { setError('El archivo supera el límite de 5 MB.'); return; }
    try {
      const xml = await file.text();
      const hash = await hashXml(xml);
      await open({ id: `local-${hash}`, title: file.name.replace(/\.(musicxml|xml)$/i, ''), composer: 'Mi partitura', detail: 'Archivo personal · guardado en este navegador', local: true }, xml);
    } catch (cause) { setError(cause.message); }
  };
  const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const entries = [...catalog, ...cached.filter(entry => entry.local)]
    .filter(entry => (!favoritesOnly || favorites.includes(entry.id)) && normalize([entry.title, entry.composer, entry.detail].join(' ')).includes(normalize(query)))
    .sort((a, b) => Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)));
  return <div className="library-access">
    <button className="library-trigger" aria-expanded={expanded} onClick={() => setExpanded(true)}><span aria-hidden="true">▤</span> Biblioteca</button>
    <label className="upload-score" title="Abrir un archivo propio">Abrir MusicXML<input aria-label="Abrir MusicXML" type="file" accept=".xml,.musicxml,text/xml" disabled={busy || !!pending} onChange={upload} /></label>
    {pending && <span className="loading-message" role="status">Abriendo partitura…</span>}
    {!expanded && error && <p role="alert" className="library-message">{error}</p>}
    {!expanded && notice && <p role="status" className="library-message">{notice}</p>}
    <StudioDialog open={expanded} onClose={() => { setExpanded(false); setReading(null); }} title={reading ? '20 ans' : 'Biblioteca'} wide>
    {reading ? <><Facsimile entry={reading} onBack={() => setReading(null)} busy={busy || !!pending} onPractice={() => open(reading)} />
      {error && <p role="alert">{error}</p>}</> : <section className="library" aria-label="Biblioteca de partituras">
      <label className="library-import">＋ Añadir mi MusicXML<input aria-label="Importar MusicXML en biblioteca" type="file" accept=".xml,.musicxml,text/xml" disabled={busy || !!pending} onChange={upload} /></label>
      {error && <p role="alert" className="library-error">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <div className="library-filters"><input type="search" aria-label="Buscar partituras" placeholder="Buscar obra o compositor…" value={query} onChange={event => setQuery(event.target.value)} />
        <button aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly(!favoritesOnly)}>★ Favoritos</button>
        <span>{entries.length} partituras</span></div>
      <ul className="score-catalog">{entries.map(entry => <li key={entry.id} data-testid={`score-${entry.id}`} className={`${current?.id === entry.id ? 'current-score' : ''} ${entry.pdf ? 'facsimile-card' : ''}`}>
        <div className="card-top"><span>{entry.composer}</span><button className="favorite" aria-label={`Favorito ${entry.title}`} aria-pressed={favorites.includes(entry.id)} onClick={() => toggleFavorite(entry.id)}>{favorites.includes(entry.id) ? '★' : '☆'}</button></div>
        <h3>{entry.title}</h3><p>{entry.detail}</p>
        {expanded && <RecentTake hash={cached.find(item=>item.id===entry.id)?.hash}/>}
        {entry.pdf ? <div className="edition-links"><button onClick={() => setReading(entry)}>Leer las 13 páginas</button><button disabled={busy || !!pending} onClick={() => open(entry)}>Practicar el inicio</button>
          <small>Primer sistema interactivo · dos manos</small></div> : <div className="card-bottom"><button disabled={busy || !!pending} onClick={() => open(entry)}>{current?.id === entry.id ? 'Volver a abrir' : 'Abrir partitura'}</button>
          <span>{cached.some(item => item.id === entry.id) ? '✓ Sin conexión' : entry.local ? 'Personal' : 'Disponible'}</span></div>}
        {entry.edition && <small className="edition-credit">{entry.credit} · <a href={entry.edition} target="_blank" rel="noreferrer">Noctave · {entry.license} ↗</a></small>}
        {entry.file && <a href={entry.url} target="_blank" rel="noreferrer">Fuente MusicXML · OSMD ↗</a>}
      </li>)}</ul>
      {!entries.length && <p>No hay partituras con ese filtro.</p>}
      <p className="library-caption">Las obras externas se descargan al abrirlas y conservan los créditos de su edición. Tus archivos y cuadernos se guardan en este navegador, sin sincronización entre dispositivos.</p>
    </section>}</StudioDialog>
  </div>;
}
