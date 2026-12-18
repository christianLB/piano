import { studyStorage } from '../../lib/workspace.mjs';
import {useMemo,useState} from 'react';
import {readTakes} from '../../lib/tempo.mjs';
import {readProgress} from '../../lib/practice-progress.mjs';
import {readSession} from '../../lib/library.mjs';
import {levelFor,matches,searchLibrary} from '../../lib/repertoire.mjs';
import directory from '../../lib/noctave-index.json';
import ScoreCheck from './ScoreCheck';
import {Travel,available} from './Offline';

const colors=['sage','clay','blue','plum','ochre'];
function Cover({item,inspect}) {
  const pattern=item.report?.pattern||[];
  const mid=(Math.max(...pattern)+Math.min(...pattern))/2;
  const tone=colors[[...item.composer].reduce((n,c)=>n+c.charCodeAt(0),0)%colors.length];
  return <button className={'study-cover '+tone} onClick={inspect} aria-label={'Vista previa de '+item.title}>
    <span>{item.era|| (item.local?'Mi archivo':'Estudio')} {item.difficulty && ' · '+item.difficulty+'/10'}</span>
    <svg viewBox="0 0 280 60" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {[16,23,30,37,44].map(y=><path key={y} d={'M0 '+y+'h280'} stroke="currentColor" opacity=".42" strokeWidth=".8"/>)}
      {pattern.map((pitch,i)=>{
        const x=18+18*i,y=30-Math.max(-5,Math.min(5,Math.round((pitch-mid)*.6)))*3.5;
        const up=y>=30;
        return <g key={i} fill="currentColor" transform={'translate('+x+' '+y+')'}>
          <ellipse rx="4.7" ry="3.3" transform="rotate(-20)"/>
          <path d={up?'M4 0v-21':'M-4 0v21'} stroke="currentColor"/>
        </g>;
      })}
    </svg>
  </button>;
}

function Progress({item}) {
  const result=useMemo(()=>{
    if(!item.hash || typeof window==='undefined')return null;
    try {
      const t=readTakes(studyStorage,item.hash)[0];
      const p=readProgress(studyStorage,item.hash)[0];
      if(t && (!p || t.date>=p.updatedAt)) return 'A tempo · '+t.bpm+' BPM · Notas '+(t.summary.pitch??'—')+'% · Ritmo '+(t.summary.rhythm??'—')+'%';
      if(p) return 'A mi ritmo · '+p.index+' de '+p.summary.total+' posiciones';
      const last=readSession(studyStorage,item.hash);
      if(last.position>0) return 'Continuar · Pulso '+(Math.floor(last.position)+1)+(last.bpm?' · '+last.bpm+' BPM':'');
    }catch{}
    return null;
  },[item.hash,item.openedAt]);
  return result?<p className="shelf-progress">{result}</p>:null;
}

function Collections({lists,edit,item,back,select}) {
  const [name,setName]=useState('');
  const [renaming,rename]=useState(null);
  const [deleting,del]=useState(null);
  return <section className="collection-view">
    <button onClick={back}>‹ Volver a la biblioteca</button>
    <h3>{item?'Guardar en colección':'Mis colecciones'}</h3>
    <p>{item?item.title:'Organizá las ediciones sin cambiar la partitura ni el cuaderno.'}</p>
    <form onSubmit={e=>{e.preventDefault();if(edit(renaming||crypto.randomUUID(),{name,item:renaming?undefined:item?.id})) {setName('');rename(null);}}}>
      <input placeholder="Ej. Recital de primavera" aria-label="Nombre de la colección" maxLength="60" required value={name} onChange={e=>setName(e.target.value)}/>
      <button className="lib-primary">{renaming?'Guardar nombre':'Crear colección'}</button>
      {renaming && <button type="button" onClick={()=>{rename(null);setName('');}}>Cancelar</button>}
    </form>
    {lists.map(list=><div key={list.id} className="collection-row">
      {item?<button className="membership" aria-pressed={list.items.includes(item.id)} onClick={()=>edit(list.id,{item:item.id})}>
        {list.items.includes(item.id)?'✓ ':'＋ '}{list.name} · {list.items.length}</button>:
        <><button onClick={()=>select(list.id)}>{list.name} · {list.items.length}</button>
          <button onClick={()=>{rename(list.id);setName(list.name);}}>Renombrar</button>
          {deleting===list.id?<><button onClick={()=>{edit(list.id,{remove:true});del(null);}}>Confirmar eliminación</button>
            <button onClick={()=>del(null)}>Cancelar</button></>:<button onClick={()=>del(list.id)}>Eliminar</button>}</>}
    </div>)}
    {item && <button onClick={back}>Listo</button>}
  </section>;
}

const defaults={query:'',scope:'all',era:'',key:'',level:'',composer:'',order:'featured'};
export default function Shelf({offline,items,current,favorites,toggleFavorite,collections,edit,read,open,busy,showBook,imports,initialScope,onScope}) {
  const [filters,setFilters]=useState({...defaults,scope:initialScope});
  const [view,setView]=useState(null);
  const update=props=>setFilters(old=>({...old,...props}));
  const choose=scope=>{onScope(scope);setFilters({...defaults,scope});setView(null);};
  const shown=useMemo(()=>searchLibrary(filters.scope==='offline'?items.filter(i=>available(i,offline.ready)):items,{...filters,favorites,collections}),[items,filters,favorites,collections,offline.ready]);
  const external=filters.scope==='external';
  const elsewhere=useMemo(()=>{
    if(!external)return [];
    const inApp=new Set(items.map(i=>i.edition));
    return directory.filter(d=>!inApp.has(d.edition) && matches(d,filters.query) && (!filters.level||levelFor(d.difficulty)===filters.level));
  },[external,items,filters.query,filters.level]);
  if(view?.travel)return <Travel offline={offline} items={items} choose={choose} back={()=>setView(null)} open={open} busy={busy}/>;
  if(view?.edition)return <ScoreCheck item={view.edition} back={()=>setView(null)} read={read} open={open} busy={busy}/>;
  if(view?.lists)return <Collections lists={collections} edit={edit} item={view.item} back={()=>setView(null)} select={choose}/>;
  const distinct=key=>[...new Set(items.map(i=>i[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
  const select=(key,label,options)=><select aria-label={label} value={filters[key]} onChange={e=>update({[key]:e.target.value})}>
    <option value="">{label}</option>{options.map(v=><option key={v}>{v}</option>)}</select>;
  return <>
    <div className="shelf-controls">
      <div className="shelf-actions">
        <label className="repertoire-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
          <input type="search" aria-label="Buscar partituras" placeholder="Obra, compositor, opus o catálogo…" value={filters.query} onChange={e=>update({query:e.target.value})}/></label>
        {imports}
      </div>
      <nav aria-label="Explorar la biblioteca" className="shelf-tabs">
        {[['all','Repertorio'],['recent','Recientes'],['favorites','★ Favoritos'],['mine','Mis archivos'],['external','Más ediciones']].map(([value,label])=>
          <button key={value} aria-pressed={filters.scope===value} onClick={()=>{const scope=filters.scope===value?'all':value;choose(scope);if(scope==='external'||external)update({query:filters.query});}}>{label}</button>)}
        <button onClick={()=>setView({lists:true})}>Colecciones</button>
        {!!collections.length && <select aria-label="Ver colección" value={collections.some(c=>c.id===filters.scope)?filters.scope:''} onChange={e=>choose(e.target.value||'all')}>
          <option value="">Elegir colección</option>{collections.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}
        <button className="trip-link" onClick={()=>setView({travel:true})}>
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d={offline.ready?'M3 10l5 5L17 5':'M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4'}/>
          </svg>{offline.ready?'Atril preparado':'Sin conexión'}</button>
      </nav>
      <div className="shelf-filters">
        {filters.scope==='offline'&&<button className="trip-tag" onClick={()=>choose('all')}>Disponibles sin conexión ×</button>}
        {!external && select('composer','Compositor',distinct('composer'))}
        {!external && select('era','Época',distinct('era'))}
        {select('level','Nivel',['Inicial','Intermedio','Avanzado','Experto'])}
        {!external && select('key','Tonalidad',distinct('keySignature'))}
        {!external && <select aria-label="Ordenar por" value={filters.order} onChange={e=>update({order:e.target.value})}>
          <option value="featured">Destacadas</option><option value="recent">Última apertura</option><option value="level">Dificultad</option><option value="composer">Compositor</option><option value="title">Título</option>
        </select>}
        {Object.keys(defaults).some(k=>k!=='scope'&&defaults[k]!==filters[k]) && <button onClick={()=>choose(filters.scope)}>Limpiar</button>}
        <output>{external?elsewhere.length:shown.length} {external?'ediciones':'partituras'}</output>
      </div>
    </div>
    {external?<section className="external-editions">
      <p>Otras ediciones del catálogo de <a href="https://noctavepiano.com/partitions/" target="_blank" rel="noreferrer">Noctave ↗</a>. Descargá el MusicXML en la fuente e importalo acá para comprobar su compatibilidad.</p>
      {elsewhere.map(e=><a key={e.edition} href={e.edition} target="_blank" rel="noreferrer"><b>{e.title}</b><span>{e.composer} · {e.difficulty}/10 ↗</span></a>)}
      {!elsewhere.length && <p>No hay ediciones externas con ese filtro.</p>}
    </section>:<>
    <ul className="score-catalog shelf-cards">{shown.map(entry=>{
      const active=entry.id===current?.id;
      const inspect=()=>setView({edition:entry});
      const favorite=favorites.includes(entry.id);
      return <li key={entry.id} data-testid={'score-'+entry.id} className={(active?'current-score ':'')+(entry.pdf?'facsimile-card':'')}>
        {!entry.pdf && <Cover item={entry} inspect={inspect}/>}
        <div className="card-top"><span>{entry.composer}</span>
          <button className="favorite" aria-label={'Favorito '+entry.title} aria-pressed={favorite} onClick={()=>toggleFavorite(entry.id)}>{favorite?'★':'☆'}</button></div>
        <h3>{entry.title}</h3>
        <p>{entry.pdf?entry.detail:[entry.report?.measures && entry.report.measures+' compases',entry.keySignature,entry.report?.hands?'Dos manos':null].filter(Boolean).join(' · ')||entry.detail}</p>
        <Progress item={entry}/>
        {entry.pdf?<div className="edition-links"><button onClick={()=>showBook(entry)}>Leer las 13 páginas</button><button disabled={busy} onClick={()=>open(entry)}>Practicar el inicio</button>
          <small>Primer sistema interactivo · dos manos</small></div>:
        <div className="card-bottom"><button className="lib-primary" disabled={busy||(!offline.online&&!available(entry,offline.ready))} onClick={()=>open(entry)}>{!offline.online&&!available(entry,offline.ready)?'Requiere internet':active?'Volver a abrir':'Abrir partitura'}</button>
          <button onClick={inspect} aria-label={'Detalles de '+entry.title}>Ficha</button>
          <button onClick={()=>setView({lists:true,item:entry})} aria-label={'Colecciones de '+entry.title} title="Guardar en colección">＋</button></div>}
        {entry.pdf && <button className="book-add" onClick={()=>setView({lists:true,item:entry})}>＋ Colección</button>}
        {!entry.pdf && <small className="shelf-credit">{offline.ready&&available(entry,true)?'✓ Sin conexión':entry.cached?'✓ Guardada':entry.file?'OSMD · En línea':entry.local?'Personal':'Incluida'}
          {entry.edition && <a href={entry.edition} target="_blank" rel="noreferrer">Noctave · {entry.license} ↗</a>}
          {entry.file && <a href={entry.url} target="_blank" rel="noreferrer">Fuente MusicXML · OSMD ↗</a>}</small>}
      </li>;
    })}</ul>
    {!shown.length && <div className="empty-shelf"><h3>No hay partituras con ese filtro.</h3>
      <button onClick={()=>choose('all')}>Ver todo el repertorio</button>
      <button onClick={()=>{choose('external');update({query:filters.query});}}>Buscar en más ediciones</button></div>}
    </>}
    <p className="library-caption">Las portadas representan el contorno inicial de la melodía. Abrí la ficha para ver la notación real y los créditos. Tu biblioteca personal se guarda en este navegador.</p>
  </>;
}
