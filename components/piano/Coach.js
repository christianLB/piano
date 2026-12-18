import {useState,useMemo} from 'react';
import {handLabel} from '../../lib/practice-progress.mjs';
import {digest,nextReview,ruleVersion} from '../../lib/learning.mjs';
import {measureRange,passage} from '../../lib/study.mjs';

function describe(r){
  const count=(n,one,many)=>n && n+' '+(n===1?one:many);
  return [count(r.errors,'tecla incorrecta','teclas incorrectas'),count(r.skipped,'omisión','omisiones'),
    count(r.early,'anticipada','anticipadas'),count(r.late,'tardía','tardías'),
    r.excluded && r.excluded+' sin evaluar'].filter(Boolean).join(' · ') || 'Sin dificultades';
}
function exercise(bar){
  const sum=k=>bar.recent.reduce((s,r)=>s+r[k],0);
  const rhythm=sum('early')+sum('late');
  if(rhythm>0 && rhythm>=sum('skipped')+sum('errors'))return sum('early')>sum('late')
    ? 'Estás entrando antes. Marcá el pulso una vuelta y tocá en la siguiente.'
    : sum('early')<sum('late')?'Estás entrando tarde. Cantá el ritmo antes de tocarlo.'
    : 'Alterná una vuelta con metrónomo y otra tocando sobre el pulso.';
  if(sum('skipped')>sum('errors'))return 'Hay omisiones. Recorré el compás a tu ritmo antes de volver al metrónomo.';
  if(sum('errors'))return 'Aislá las notas difíciles. Buscá dos vueltas sin teclas incorrectas.';
  return 'Consolidá el compás con otra vuelta.';
}
function tone(r){
  if(!r?.positions) return 'empty';
  if(r.clean===r.positions) return 'clean';
  return r.clean*2<=r.positions?'hot':'warm';
}

function Evidence({bar,goal}){
  return <section className="bar-history" aria-label="Evidencia del compás">
    <strong>Compás {bar.measure+1} · {bar.clean} de {bar.positions} posiciones limpias</strong>
    <p>{describe(bar)}</p>
    <ol>{bar.history.map(r=><li key={JSON.stringify([r.timed,r.record.id,r.pass])}>
      <div><strong>{r.timed?'A tempo · '+r.record.bpm+' BPM':'A mi ritmo'}</strong>
        <span> · {r.record.context.region?.label || 'Obra completa'} · Pasada {r.pass}</span>
        <small>{new Date(r.at).toLocaleString('es',{dateStyle:'short',timeStyle:'short'})}</small></div>
      <span>{r.clean}/{r.positions} limpias · {describe(r)}</span>
    </li>)}</ol>
    <p>Regla local v{ruleVersion} · Un acorde cuenta como una posición. Las omisiones a tempo cuentan notas y a tu ritmo, posiciones. Una posición incierta o sin vínculo único se excluye.</p>
    {goal && <p>Para elegir el repaso se compara la proporción de posiciones con dificultades en las últimas tres visitas evaluables a cada compás. La más reciente pesa tres veces, la anterior dos y la tercera una. A igual resultado se prioriza la más reciente y luego el primer compás.</p>}
  </section>;
}

export default function Coach({hash,data,context,bpm,measures,onApply}){
  const [hand,setHand]=useState(context.mode);
  const [kind,setKind]=useState('all');
  const [local,setLocal]=useState(!!context.region);
  const [picked,setPicked]=useState(null);
  const [dismissed,setDismissed]=useState(new Set());
  const region=local?context.region:null;
  const report=useMemo(()=>digest(data,hand,region,kind,context.mapping),[data,hand,kind,region,context.mapping]);
  const {bars,total}=report;
  const goal=nextReview(report,bpm);
  const token=goal && JSON.stringify([hash,hand,region,kind,goal.id]);
  const hidden=dismissed.has(token);
  const selected=bars.get(picked);
  const [first,last]=region?measureRange(measures,region):[0,measures.length-1];
  function prepare(i,speed){
    const range=passage(measures,i,i);
    if(region){range.start=Math.max(range.start,region.start);range.end=Math.min(range.end,region.end);}
    onApply(range,hand,speed);
  }
  const both=['both','right','left'].filter(h=>h==='both'||Object.values(context.mapping).includes(h));
  function toggle(){
    const next=new Set(dismissed);
    if(hidden)next.delete(token);else next.add(token);
    setDismissed(next);setPicked(null);
  }
  return <section className="coach" aria-label="Plan de estudio">
    <div className="lab-line coach-filters">
      <select aria-label="Mano del historial" value={hand} onChange={e=>{setHand(e.target.value);setPicked(null);}}>
        {both.map(h=><option key={h} value={h}>{handLabel(h)}</option>)}
      </select>
      <select aria-label="Tipo de práctica" value={kind} onChange={e=>{setKind(e.target.value);setPicked(null);}}>
        <option value="all">Todos los intentos</option><option value="free">A mi ritmo</option><option value="timed">A tempo</option>
      </select>
      {context.region && <label><input type="checkbox" checked={local} onChange={e=>{setLocal(e.target.checked);setPicked(null);}}/> Sólo el pasaje activo</label>}
    </div>
    {goal && !hidden ? <div className="coach-card">
      <span className="coach-kicker">Próximo repaso · {handLabel(hand)}</span>
      <h3>Compás {goal.measure+1} <span>· {goal.speed} BPM</span></h3>
      <p>{exercise(bars.get(goal.measure))} {goal.delta>0?'Tres tomas limpias al mismo tempo. ':''}
        {goal.timed?'Última referencia a tempo':'Tempo de guía del atril'} de {goal.base} BPM. {goal.delta===0?'Mantenelo.':goal.delta<0?'Bajá '+(-goal.delta)+' BPM.':'Subí '+goal.delta+' BPM.'}</p>
      <div className="lab-line">
        <button className="coach-go" onClick={()=>prepare(goal.measure,goal.speed)}>Preparar repaso</button>
        <button aria-expanded={picked===goal.measure} onClick={()=>setPicked(picked===goal.measure?null:goal.measure)}>Ver evidencia</button>
        <button onClick={toggle}>Descartar</button>
      </div>
    </div> : hidden && goal ? <button onClick={toggle}>Recuperar sugerencia</button> :
      <p>Sin posiciones evaluables para este filtro. Probá otra mano o practicá un pasaje.</p>}
    {!!bars.size && <>
      <div className="lab-line coach-stats"><strong>Mapa de práctica</strong><span>{total.clean} de {total.positions} posiciones limpias</span></div>
      <div role="group" aria-label="Mapa de práctica" className="coach-map">
        {measures.slice(first,last+1).map((_,j)=>{
          const i=j+first,r=bars.get(i),name='Detalle del compás '+(i+1)+' · '+(r?describe(r):'Sin datos');
          return <button key={i} title={name} aria-label={name} disabled={!r} aria-pressed={i===picked}
            data-level={tone(r)} onClick={()=>setPicked(i===picked?null:i)}>{i+1}<small>{r?.positions?r.clean+'/'+r.positions:'—'}</small></button>;
        })}
      </div>
      <p className="coach-legend">Limpias / evaluadas · Verde, todas limpias · Ámbar, más de la mitad · Coral, la mitad o menos · — sin evaluar</p>
      {selected && <><Evidence bar={selected} goal={picked===goal?.measure}/>
        {picked!==goal?.measure && selected.positions>0 && <button onClick={()=>prepare(picked,bpm)}>Preparar compás {picked+1}</button>}</>}
    </>}
    {!!total.excluded && <p>Posiciones sin evaluar por incertidumbre o falta de vínculo único · {total.excluded}</p>}
    {!!report.unresolved && <p>Registros conservados sin vínculo verificable con esta edición · {report.unresolved}</p>}
  </section>;
}
