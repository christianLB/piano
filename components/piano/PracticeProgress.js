import StudioDialog from './StudioDialog';
import Coach from './Coach';
import { handLabel } from '../../lib/practice-progress.mjs';

export default function PracticeProgress({ open, onClose, records, title, onResume, onRepeat, onReview, onExport, timed, onTimed, insight }) {
  return <StudioDialog open={open} onClose={onClose} title="Mi progreso" wide>
    {insight.measures && (records.length>0 || timed.length>0) && <Coach key={insight.hash} {...insight}/>}
    {!!timed.length && <div className="tempo-panel"><h3>A tempo · {timed.length} tomas</h3>
      {timed.map(item=><button key={item.id} className="take-history" onClick={()=>onTimed(item)}>
        {item.context.region?.label || 'Obra completa'} · {handLabel(item.context.mode)} · {item.bpm} BPM · Notas {item.summary.pitch??'—'}% · Ritmo {item.summary.rhythm??'—'}%
      </button>)}</div>}
    <p className="panel-intro">{title} · A mi ritmo</p>
    <p className="progress-caption">Estudiamos alturas. El ritmo, la duración y la técnica todavía no se evalúan. Los acordes se pueden completar por partes.</p>
    <div className="progress-heading"><span>{records.length} {records.length===1?'intento':'intentos'} · en este navegador</span>
      <button disabled={!records.length && !timed.length} onClick={onExport}>Exportar progreso</button></div>
    {!records.length && <p className="empty-notebook">Tu primer intento aparecerá acá. Elegí una mano y pulsá «Practicar a mi ritmo».</p>}
    <ol className="attempt-list" aria-label="Intentos de práctica">
      {records.map(record => <li key={record.id}>
        <div className="attempt-heading"><div><h3>{record.context.region ? record.context.region.label || 'Pasaje seleccionado' : 'Obra completa'}</h3>
          <p>{handLabel(record.context.mode)} · {new Date(record.updatedAt).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' })}</p></div>
          <span className={`attempt-state ${record.status}`}>{record.status === 'completed' ? 'Completado' : record.status === 'paused' ? 'Para retomar' : 'Finalizado antes del fin'}</span></div>
        <dl className="attempt-stats">
          <div><dt>Resueltas</dt><dd>{record.summary.solved} / {record.summary.total}</dd></div>
          <div><dt>Sin errores</dt><dd>{record.summary.clean}</dd></div>
          <div><dt>Teclas incorrectas</dt><dd>{record.summary.errors}</dd></div>
          <div><dt>Posiciones omitidas</dt><dd>{record.summary.skipped}</dd></div>
        </dl>
        <div className="attempt-actions">
          {record.status === 'paused' && <button onClick={() => onResume(record)}>Retomar intento</button>}
          <button onClick={() => onRepeat(record)}>Repetir pasaje</button>
        </div>
        {!!record.summary.trouble.length && <details className="trouble-measures" open={records[0].id === record.id}>
          <summary>Compases para repasar · {record.summary.trouble.length}</summary>
          <ul>{record.summary.trouble.map(item => <li key={item.measure}>
            <span>Compás {item.measure + 1}<small>{item.errors} teclas incorrectas · {item.skipped} omisiones</small></span>
            <button onClick={() => onReview(record, item.measure)}>Repasar compás {item.measure + 1}</button>
          </li>)}</ul>
        </details>}
      </li>)}
    </ol>
  </StudioDialog>;
}
