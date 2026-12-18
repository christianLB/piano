import {useState} from 'react';
import {chordName,describe,keyName,latin,pc} from '../../lib/harmony.mjs';
import {motion} from '../../lib/improv.mjs';

export default function Teacher({c,next,level,setLevel,hidden,toggle,listenChord,playing}){
  const [picked,setPicked]=useState(null);
  const blind=hidden&&picked==null;
  const root=c.root;
  const moves=motion(c,next);
  const targets=root==null?[]:[root,pc(root+5),pc(root+7)].sort((a,b)=>a-b);
  return <section className="teacher">
    <div className="lab-line">
      <strong>Profesor de armonía</strong>
      <select aria-label="Nivel de explicación" value={level} onChange={e=>setLevel(+e.target.value)}>
        <option value="0">Inicial</option><option value="1">Intermedio</option><option value="2">Avanzado</option>
      </select>
      <button aria-pressed={hidden} onClick={()=>{setPicked(null);toggle();}}>{hidden?'Mostrar análisis':'Desafío auditivo'}</button>
    </div>
    {hidden&&root!=null&&<div className="lab-line">
      <b>¿Cuál es la fundamental?</b>
      {targets.map(t=><button key={t} aria-pressed={picked===t} onClick={()=>setPicked(t)}>{latin(t,c.key)}</button>)}
      {picked!=null&&<span role="status">{picked===root?'Coincide con la reducción.':'En esta lectura la fundamental es '+latin(root,c.key)+'. Comparala con el bajo.'}</span>}
    </div>}
    <div className="lesson-focus">
      <div>
        <span className="coach-kicker">Compás {c.measure+1} · {blind?'Escucha':c.role}</span>
        <h3>{blind?'¿?':chordName(c)} {!blind&&level>0&&<em>{c.roman}</em>}</h3>
        <button disabled={root==null} onClick={listenChord}>{playing==='chord'?'Detener acorde':'Oír acorde'}</button>
      </div>
      {blind&&root!=null?<p>Escuchá el acorde reducido. Cantá su fundamental y buscala en el teclado.</p>:<div>
        <p>{describe(c,level)}</p>
        <p>{c.cadence} {c.modulation?'Posible cambio de centro tonal a '+keyName(c.key)+'.':''}</p>
        {level>0&&!!moves.length&&<p>Hacia {chordName(next)} · {moves.map(m=>
          latin(m.from,c.key)+(m.distance?' → '+latin(m.to,next.key):' se mantiene')).join(' · ')}</p>}
        {level===2&&!!c.ornaments.length&&<p>{c.ornaments.map(o=>o.kind+' · '+latin(o.pitch,c.key)+' → '+latin(o.to,c.key)).join(' / ')}</p>}
        <small>Confianza {c.confidence.toLowerCase()}{c.options.length?' · También posible '+c.options.map(x=>chordName(x,0,c.key)).join(' o '):''}</small>
        {level===2&&<p>Notas presentes · {c.pcs.map(n=>latin(n,c.key)).join(' · ')||'—'}. {moves.length?'Movimientos sugeridos por cercanía.':''}</p>}
      </div>}
    </div>
  </section>;
}
