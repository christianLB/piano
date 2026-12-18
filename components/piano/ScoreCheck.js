import {useEffect,useRef,useState} from 'react';
import {cursorBeat} from '../../lib/musicxml';
import {scoreTargets} from '../../lib/osmd-practice';
import {describeXml} from '../../lib/repertoire.mjs';

// A separate surface keeps import failures and preview layout away from the live atril.
export async function inspectEdition(xml,analysis,host,onTargets) {
  const {OpenSheetMusicDisplay}=(await import('opensheetmusicdisplay')).default;
  const box=host || document.createElement('div');
  if(!host) {
    box.style.cssText='position:fixed;left:-5000px;width:940px;top:0;visibility:hidden;pointer-events:none';
    document.body.append(box);
  }
  try {
    const osmd=new OpenSheetMusicDisplay(box,{backend:'svg',autoResize:false,drawTitle:false,drawComposer:false,drawFingerings:true});
    await osmd.load(xml);
    const broken=Object.values(osmd.Sheet.SheetErrors?.measureErrors||{}).some(errors=>errors.some(e=>e!=="Given Notes don't correspond to measure duration."));
    if(broken) throw Error('El lector no pudo representar todos los símbolos de esta edición.');
    osmd.render();
    const targets=scoreTargets(osmd);
    onTargets?.(targets);
    const locations=new Set([...targets.values()].filter(n=>n.kind==='nota').map(n=>n.elements[0]?.dataset.noteLocation).filter(Boolean));
    if(!locations.size) throw Error('No se pudieron localizar las notas en el pentagrama.');
    const cursor=osmd.cursor;
    cursor.reset();
    let steps=0;
    const beats=new Set();
    while(!cursor.iterator.EndReached && steps<10000) {
      const current=cursor.iterator;
      const beat=cursorBeat(current,analysis.score.measures);
      beats.add(beat.toFixed(5)); steps++;cursor.next();
    }
    cursor.hide();
    if(!cursor.iterator.EndReached) throw Error('El cursor no llegó al final de la edición.');
    const missing=analysis.grouped.filter(g=>!beats.has(g.beat.toFixed(5)) || g.notes.some(n=>!locations.has(n.locations[0]))).length;
    const report=analysis.metadata.report;
    return {...report,missing,steps,warnings:[...report.warnings,...(missing?[missing+' posiciones sin correspondencia exacta.']:[])]};
  } finally {if(!host)box.remove();}
}

export default function ScoreCheck({item,read,back,open,busy}) {
  const paper=useRef(null);
  const [detail,setDetail]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    let live=true;
    const stage=document.createElement('div');
    paper.current.append(stage);
    (async()=>{
      try {
        const xml=await read(item);
        if(!live)return;
        const report=await inspectEdition(xml,describeXml(xml),stage);
        if(live)setDetail(report);
      } catch(e) {if(live)setError(e.message);}
    })();
    return ()=>{live=false;stage.remove();};
  },[item.id]);
  return <section className="edition-sheet">
    <div className="shelf-actions"><button onClick={back}>‹ Volver a la biblioteca</button>
      <button className="lib-primary" disabled={busy||!detail} onClick={()=>open(item)}>Abrir en el atril</button></div>
    <h3>{item.title}</h3><p>{item.composer} · {item.keySignature} {item.difficulty && ' · Nivel '+item.difficulty+'/10'}</p>
    {!detail && !error && <p role="status">Comprobando lectura, notas y recorrido del cursor…</p>}
    {error && <p role="alert">{error}</p>}
    <div className="edition-paper" ref={paper}/>
    {detail && <div className="edition-results">
      <h4>Control de la edición</h4>
      <dl>{[
        ['Lectura',detail.measures+' compases · '+detail.notes+' ataques'],
        ['Manos',detail.hands?'Derecha e izquierda':'Revisá la asignación'],
        ['Cursor',detail.steps+' pasos hasta el final'],
        ['Partitura',detail.positions-detail.missing+' de '+detail.positions+' posiciones vinculadas'],
        ['Repeticiones',detail.repeats?'Recorrido desplegado':'Sin repeticiones desplegadas'],
        ['Ligaduras de prolongación',detail.ties+' notas enlazadas'],
        ['Digitación editorial',detail.fingers?detail.fingers+' indicaciones':'Sin indicar'],
      ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {detail.warnings.map(w=><p className="lib-warning" key={w}>{w}</p>)}
    </div>}
    <div className="edition-source">{item.credit && <p>{item.credit}</p>}
      {item.edition && <a href={item.edition} target="_blank" rel="noreferrer">Edición en Noctave ↗</a>}
      {item.file && <a href={item.url} target="_blank" rel="noreferrer">Fuente MusicXML · OSMD ↗</a>}
      {item.licenseUrl && <a href={item.licenseUrl} target="_blank" rel="noreferrer">{item.license} ↗</a>}
    </div>
  </section>;
}
