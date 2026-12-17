// Separate from piano-practice:v1 (the existing notebook) and the source XML.
export const progressKey = hash => `piano-attempts:v1:${hash}`;
export const handLabel = mode => ({ both: 'Ambas manos', right: 'Mano derecha', left: 'Mano izquierda' }[mode]);
export const scopeKey = context => JSON.stringify([context.mode,
  Object.entries(context.mapping).sort(([a], [b]) => a.localeCompare(b)),
  context.region ? [context.region.start, context.region.end] : null]);

export function practiceSummary(state) {
  const measures = new Map();
  let errors = 0, solved = 0, clean = 0;
  state.outcomes.forEach((outcome, index) => {
    if (!outcome) return;
    const group = state.groups[index];
    const measure = Number(group.notes[0].locations[0].split('/')[0]);
    if (!measures.has(measure)) measures.set(measure, { measure, errors: 0, skipped: 0, solved: 0 });
    const item = measures.get(measure);
    errors += outcome.errors;
    item.errors += outcome.errors;
    if (outcome.status === 'solved') {
      solved += 1; item.solved += 1;
      if (!outcome.errors) clean += 1;
    }
    if (outcome.status === 'skipped') item.skipped += 1;
  });
  return { total: state.groups.length, reached: state.index, solved, clean, errors, skipped: state.skipped,
    trouble: [...measures.values()].filter(item => item.errors || item.skipped)
      .sort((a, b) => b.errors + b.skipped - a.errors - a.skipped || a.measure - b.measure) };
}

export function practiceRecord(state, context, status = 'paused') {
  return { id: state.id, startedAt: state.startedAt, updatedAt: Date.now(), context,
    status: state.index >= state.groups.length ? 'completed' : status,
    index: state.index, accepted: state.accepted, outcomes: state.outcomes,
    summary: practiceSummary(state) };
}

const count = value => Number.isInteger(value) && value >= 0;
const validContext = context => context && ['both', 'right', 'left'].includes(context.mode)
  && context.mapping && typeof context.mapping === 'object' && !Array.isArray(context.mapping)
  && Object.values(context.mapping).every(value => ['right', 'left', 'other'].includes(value))
  && (!context.region || (Number.isFinite(context.region.start) && context.region.start >= 0
    && Number.isFinite(context.region.end) && context.region.end > context.region.start
    && (context.region.label === undefined || typeof context.region.label === 'string')));

function validRecord(record) {
  return record && typeof record.id === 'string' && validContext(record.context)
    && Number.isFinite(record.startedAt) && Number.isFinite(record.updatedAt)
    && ['paused', 'ended', 'completed'].includes(record.status)
    && count(record.index) && record.summary && count(record.summary.total) && record.index <= record.summary.total
    && ['reached', 'solved', 'clean', 'errors', 'skipped'].every(key => count(record.summary[key]))
    && Array.isArray(record.summary.trouble) && record.summary.trouble.every(item =>
      item && ['measure', 'errors', 'skipped', 'solved'].every(key => count(item[key])))
    && Array.isArray(record.accepted) && record.accepted.every(pitch => count(pitch) && pitch <= 127)
    && Array.isArray(record.outcomes) && record.outcomes.length <= record.summary.total
    && record.outcomes.every(item => !item || (count(item.errors)
      && ['pending', 'solved', 'skipped'].includes(item.status)
      && Array.isArray(item.pitches) && item.pitches.every(pitch => count(pitch) && pitch <= 127)));
}

export function readProgress(storage, hash) {
  const raw = storage.getItem(progressKey(hash));
  if (!raw) return [];
  const data = JSON.parse(raw);
  if (data.version !== 1 || !Array.isArray(data.attempts) || !data.attempts.every(validRecord))
    throw new Error('No se pudo leer el progreso guardado. Tus datos se conservaron sin cambios.');
  return data.attempts;
}

export function saveProgress(storage, hash, record) {
  // Read immediately before writing, merging by attempt ID rather than replacing other attempts.
  const attempts = [record, ...readProgress(storage, hash).filter(item => item.id !== record.id)]
    .sort((a, b) => b.updatedAt - a.updatedAt).slice(0, storage.durable ? undefined : 50);
  storage.setItem(progressKey(hash), JSON.stringify({ version: 1, attempts }));
  return attempts;
}

export function restorePractice(groups, record) {
  if (!validRecord(record) || record.status !== 'paused' || record.summary.total !== groups.length
    || record.index >= groups.length) return null;
  const { index, outcomes, accepted } = record;
  if (outcomes.slice(0, index).length !== index || outcomes.slice(0, index).some(item => !item || item.status === 'pending')) return null;
  if (!accepted.every(pitch => groups[index].notes.some(note => note.pitch === pitch))) return null;
  let correct = [];
  for (let i = 0; i <= index; i += 1) {
    const outcome = outcomes[i];
    if (outcome && !outcome.pitches.every(pitch => groups[i].notes.some(note => note.pitch === pitch))) return null;
    if (i && groups[i].notes[0].sourceBeat <= groups[i - 1].notes[0].sourceBeat) correct = [];
    if (outcome) correct.push(...groups[i].notes.filter(note => outcome.pitches.includes(note.pitch)).flatMap(note => note.locations));
  }
  return { groups, index, accepted, outcomes, correct: [...new Set(correct)], held: [], wrong: null,
    skipped: outcomes.filter(item => item?.status === 'skipped').length, id: record.id, startedAt: record.startedAt };
}
