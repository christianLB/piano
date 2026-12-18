import { studyStorage, libraryStore as scoreCache, flush } from '../../lib/workspace.mjs';
import { useEffect, useRef, useState, useMemo } from 'react';
import { hashXml, MAX_XML_BYTES, readSession } from '../../lib/library.mjs';
import {lazy,Suspense} from 'react';
const Backup=lazy(()=>import('./Backup'));
import {accept,collectionsKey,updateCollection,directScore,droppedFiles,describeXml,decodeScore,obtainScore} from '../../lib/repertoire.mjs';
import catalog from '../../lib/shelf.json';
import StudioDialog from './StudioDialog';
import Facsimile from './Facsimile';
import Shelf from './Shelf';
import {useOffline} from './Offline';
import {inspectEdition} from './ScoreCheck';

export default function Library({ onOpen, busy, current, onFailure, beforeBackup, switched }) {
  const offline=useOffline();
  const [backup,setBackup]=useState(false);
  const [locked,setLocked]=useState(false);
  const [expanded, setExpanded] = useState(false);
  const [scope,setScope]=useState('all');
  const [reading, setReading] = useState(null);
  const [collections,setCollections]=useState([]);
  const [results,setResults]=useState(null);
  const [adding,setAdding]=useState(false);
  const [link,setLink]=useState('');
  const [drag,setDrag]=useState(false);
  const [processing,setProcessing]=useState(false);
  const active=useRef(false);
  const stop=useRef(false);
  const [favorites, setFavorites] = useState([]);
  const [cached, setCached] = useState([]);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [success,setSuccess]=useState(switched);
  const opening = useRef(false);
  const initialized = useRef(false);
  const refresh = async () => setCached(await scoreCache('all'));

  const read=async entry=>{
    let saved;
    try {saved=await scoreCache('get',entry.id);} catch {}
    if(saved?.xml && (!entry.volume||saved.hash===entry.hash))return saved.xml;
    if(entry.local) throw Error('No se pudo recuperar el archivo guardado.');
    return obtainScore(entry);
  };
  const open = async (entry, suppliedXml, collapse = true, remember = true) => {
    if (opening.current) return;
    opening.current = true;
    setPending(entry.id); setError(''); setNotice('');
    try {
      const xml=suppliedXml||await read(entry);
      const hash = await hashXml(xml);
      const item = { ...entry, title: entry.practiceTitle || entry.title, hash, xml, openedAt: Date.now() };
      let session = {};
      try { session = readSession(studyStorage, hash); } catch { /* Session recovery is optional. */ }
      if (!await onOpen(xml, item, session)) {setExpanded(false);return;}
      try {
        await scoreCache('put', item);
        if(remember)studyStorage.setItem('piano-library:last', item.id);
        await flush();
        await refresh();
      } catch { setNotice('La obra se abrió, pero no pudo guardarse en este navegador. Exportá el cuaderno para conservar tu trabajo.'); }
      if (collapse) { setExpanded(false); setReading(null); setScope('all'); setResults(null); }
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
        const stored = JSON.parse(studyStorage.getItem('piano-library:favorites') || '[]');
        setFavorites(Array.isArray(stored) ? stored.filter(id => typeof id === 'string') : []);
        last = studyStorage.getItem('piano-library:last');
      } catch { /* Keep library usable when persistence is blocked. */ }
      try { entries = await scoreCache('all'); setCached(entries); } catch { /* Open without cache. */ }
      try {
        const lists=JSON.parse(studyStorage.getItem(collectionsKey)||'[]');
        if(Array.isArray(lists)&&lists.every(c=>c?.name&&c?.id&&Array.isArray(c.items)))setCollections(lists);
      } catch {}
      const entry = catalog.find(item => item.id === last) || entries.find(item => item.id === last) || catalog[0];
      // A reference in an imported backup is not consent to contact a third party.
      const needsDownload=entry.file && !entries.some(s=>s.id===entry.id&&s.xml);
      await open(needsDownload?catalog[0]:entry, undefined, false, !needsDownload);
      if(needsDownload)setNotice('Abrí '+entry.title+' en la biblioteca para descargar la edición que falta.');
    })();
  }, []);

  const toggleFavorite = id => {
    const next = favorites.includes(id) ? favorites.filter(item => item !== id) : [...favorites, id];
    try { studyStorage.setItem('piano-library:favorites', JSON.stringify(next)); setFavorites(next); }
    catch { setError('No se pudo guardar el favorito. El almacenamiento del navegador está bloqueado o lleno.'); }
  };

  const items=useMemo(()=>{
    const saved=new Map(cached.map(e=>[e.id,e]));
    return [...catalog.map(item=>({...item,cached:!!saved.get(item.id)?.xml,openedAt:saved.get(item.id)?.openedAt})),
      ...cached.filter(item=>item.local)];
  },[cached]);

  const edit=(id,change)=>{
    try{
      const next=updateCollection(collections,id,change);
      studyStorage.setItem(collectionsKey,JSON.stringify(next));setCollections(next);setError('');
      if(change.remove&&scope===id)setScope('all');
      return true;
    } catch(e){setError(e.message);return false;}
  };
  const disabled=busy||!!pending||processing;
  function dismiss(){
    if(locked)return;
    setBackup(false);
    stop.current=true;setExpanded(false);setAdding(false);setReading(null);setDrag(false);setResults(null);setError('');setScope('all');
  }
  async function importFiles(input,batch=false) {
    if(active.current||busy||opening.current)return;
    const files=Array.from(input);
    if(!files.length)return;
    const many=batch||files.length>1;
    active.current=true;stop.current=false;setProcessing(true);setError('');setNotice('');
    const known=new Map(cached.filter(e=>e.local).map(e=>[e.hash,e]));
    const lines=[];
    if(many){setExpanded(true);setAdding(true);setReading(null);setResults({total:files.length,lines:[]});}
    try {
      for(const file of files) {
        if(stop.current)break;
        let name=file.webkitRelativePath||file.name;
        try {
          if(file.size>MAX_XML_BYTES)throw Error('El archivo supera el límite de 5 MB.');
          if(!file.direct && !/\.(musicxml|mxl|xml)$/i.test(file.name))throw Error('Formato no admitido.');
          const source=file.direct?await directScore(file.direct):{data:await file.arrayBuffer(),name:file.name};
          if(file.direct)name=source.name;
          const xml=await decodeScore(source.data,source.name);
          const hash=await hashXml(xml);
          if(stop.current)break;
          if(known.has(hash)) {
            if(!many){setAdding(false);await open(known.get(hash),xml);return;}
            lines.push({name,kind:'Duplicada',item:known.get(hash)});
          } else {
            const analysis=describeXml(xml);
            const {report,composer,title,keySignature}=analysis.metadata;
            const entry={id:'local-'+hash,hash,local:true,composer,keySignature,report,
              title:title==='Partitura importada'?source.name.replace(/\.(musicxml|xml|mxl)$/i,''):title,
              fileName:source.name,detail:report.measures+' compases · Archivo personal'};
            if(!many) {setAdding(false);setResults(null);await open(entry,xml);return;}
            entry.report=await inspectEdition(xml,analysis);
            if(stop.current)break;
            await scoreCache('put',{...entry,xml});
            known.set(hash,entry);
            lines.push({name,kind:'Importada',item:entry,note:entry.report.warnings.join(' ')});
          }
        } catch(e) {
          if(!many){setError(e.message||'No se pudo leer la partitura.');return;}
          lines.push({name,kind:'Rechazada',note:e.message||'No se pudo leer la partitura.'});
        }
        setResults({total:files.length,lines:[...lines]});
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(many){
        await refresh();
        if(stop.current) setNotice('Importación interrumpida. Las obras ya guardadas se conservan.');
      }
    } catch(e){setError('No se pudo actualizar la biblioteca. Revisá el espacio disponible.');}
    finally{active.current=false;setProcessing(false);}
  }
  function upload(event) {
    const files=Array.from(event.target.files||[]),folder=event.target.hasAttribute('webkitdirectory');
    event.target.value='';
    importFiles(files,folder);
  }
  const drop=async event=>{
    event.preventDefault();setDrag(false);
    try {await importFiles(await droppedFiles(event.dataTransfer),true);}
    catch{setError('No se pudo leer la carpeta. Probá seleccionarla con el botón Carpeta.');}
  };
  const back=()=>{setResults(null);setAdding(false);setLink('');setError('');};
  const imports=<div className="import-shortcuts">
    <label className="library-import">＋ Añadir mi MusicXML<input aria-label="Importar MusicXML en biblioteca" type="file" accept={accept} multiple disabled={disabled} onChange={upload}/></label>
    <button className="backup-trigger" disabled={disabled} onClick={()=>{beforeBackup();setBackup(true);}}>Respaldo</button>
    <button className="lib-primary" disabled={disabled} onClick={()=>{setAdding(true);setResults(null);setError('');}}>Importar lote</button>
  </div>;
  return <div className="library-access">
    <button className="library-trigger" aria-expanded={expanded} onClick={()=>{setExpanded(true);setError('');}}><span aria-hidden="true">▤</span> Biblioteca</button>
    <label className="upload-score" title="Abrir uno o varios archivos">Abrir MusicXML<input aria-label="Abrir MusicXML" type="file" multiple accept={accept} disabled={disabled} onChange={upload}/></label>
    {pending && <span className="loading-message" role="status">Abriendo partitura…</span>}
    {!expanded && !offline.online && <span className="offline-signal" role="status">Sin conexión</span>}
    {!expanded && error && <p role="alert" className="library-message">{error}</p>}
    {success && <div className="backup-success" role="status">Espacio de estudio activado. <button onClick={()=>setSuccess(false)}>Entendido</button></div>}
    {!expanded && notice && <p role="status" className="library-message">{notice}</p>}
    <StudioDialog open={expanded} onClose={dismiss} title={backup?'Respaldo y restauración':reading?'20 ans':adding?'Importar partituras':'Biblioteca'} wide>
      {expanded && (backup?<Suspense fallback={<p role="status">Abriendo respaldo…</p>}><Backup current={current} setLocked={setLocked} back={()=>setBackup(false)}/></Suspense>:reading?<Facsimile entry={reading} onBack={()=>setReading(null)} busy={disabled} onPractice={()=>open(reading)}/>:
      <section className={'library repertoire'+(drag?' dragging':'')} aria-label="Biblioteca de partituras" onDrop={drop} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))setDrag(false);}}>
        {error && <p role="alert" className="library-error">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {adding?<div className="batch-add">
          <button disabled={processing} onClick={back}>‹ Volver a la biblioteca</button>
          <div className="file-target">
            <h3>Arrastrá archivos o una carpeta</h3>
            <p>MusicXML, XML y MXL · Hasta 5 MB por partitura</p>
            <div className="shelf-actions">
              <label className="library-import">Elegir archivos<input aria-label="Elegir archivos" type="file" accept={accept} multiple disabled={disabled} onChange={e=>{const files=Array.from(e.target.files);e.target.value='';importFiles(files,true);}}/></label>
              <label className="library-import">Carpeta<input aria-label="Elegir carpeta" type="file" webkitdirectory="" multiple disabled={disabled} onChange={upload}/></label>
            </div>
          </div>
          <form onSubmit={e=>{e.preventDefault();importFiles([{direct:link,name:'Enlace'}],true);}}>
            <input type="url" aria-label="Enlace MusicXML" placeholder="https://…/partitura.mxl" required value={link} onChange={e=>setLink(e.target.value)}/>
            <button disabled={disabled}>Importar enlace</button>
          </form>
          <p>Usá un enlace directo que acepte descargas desde otras webs. Los archivos se procesan y guardan en este navegador.</p>
          {results && <>
            <div role="status" className="batch-status">
              <strong>{results.lines.length} / {results.total}</strong>
              {['Importada','Duplicada','Rechazada'].map(k=><span key={k}>{results.lines.filter(l=>l.kind===k).length} {k.toLowerCase()}s</span>)}
              {processing?<button onClick={()=>{stop.current=true;}}>Cancelar lote</button>:<button className="lib-primary" onClick={()=>{setScope('mine');back();}}>Ver mis archivos</button>}
            </div>
            <progress max={results.total} value={results.lines.length}/>
            <ul className="import-log">{results.lines.map((line,i)=><li key={i} data-state={line.kind}>
              <b>{line.kind}</b><div>{line.name}<small>{line.note}</small></div>
              {line.item&&<button disabled={disabled} onClick={()=>{back();open(line.item);}}>Abrir</button>}
            </li>)}</ul>
          </>}
        </div>:<Shelf offline={offline} items={items} current={current} favorites={favorites} toggleFavorite={toggleFavorite}
          collections={collections} edit={edit} read={read} open={open} busy={disabled} showBook={setReading}
          imports={imports} initialScope={scope} onScope={setScope}/>}
      </section>)}
    </StudioDialog>
  </div>;
}
