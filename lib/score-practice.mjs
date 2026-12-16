export const measureId = (index) => `m/${index}`
export const chordId = (measure, staff, onset, voice, entry) =>
  `${measureId(measure)}/s/${staff}/t/${onset}/v/${voice}/e/${entry}`
export const noteId = (chord, pitch, index) => `${chord}/n/${pitch}/${index}`

export function intersects(a, b) {
  return a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top
}

export function rectangle(x, y, endX, endY) {
  return { left: Math.min(x, endX), right: Math.max(x, endX),
    top: Math.min(y, endY), bottom: Math.max(y, endY) }
}

export function toggleSelection(previous, ids, extend) {
  if (!extend) return new Set(ids)
  const next = new Set(previous)
  for (const id of ids) {
    if (next.has(id)) next.delete(id)
    else next.add(id)
  }
  return next
}

export function readAnnotations(storage, key, targets) {
  try {
    const records = JSON.parse(storage.getItem(key) || '[]')
    if (!Array.isArray(records)) return []
    return records.filter(record => record && typeof record.id === 'string'
      && typeof record.label === 'string' && targets.has(record.start)
      && (record.kind === 'marker' || (record.kind === 'region' && targets.has(record.end)) || validFinger(record, targets)))
  } catch {
    return []
  }
}

function validFinger(record, targets) {
  return record.kind === 'finger' && /^[1-5]$/.test(record.label)
    && record.id === 'finger:' + record.start && record.start === record.end
    && targets.get(record.start)?.kind === 'nota';
}

export async function storageKey(xml) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(xml))
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  return `piano-practice:v1:${hash}`
}

export function parseNotebookBackup(text, key, targets) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('El archivo no es un cuaderno JSON válido.'); }
  if (data?.format !== 'piano-notebook' || data.version !== 1) throw new Error('Formato de cuaderno no compatible.');
  if (data.scoreKey !== key) throw new Error('Este cuaderno corresponde a otra partitura. Abrí el MusicXML original antes de importarlo.');
  if (!Array.isArray(data.records) || data.records.length > 2000) throw new Error('El cuaderno contiene demasiadas entradas o está dañado.');
  const ids = new Set();
  return data.records.map(record => {
    if (!record || typeof record.id !== 'string' || !record.id || record.id.length > 150 || ids.has(record.id)
      || typeof record.label !== 'string' || !record.label.trim() || record.label.length > 120
      || (!['marker', 'region'].includes(record.kind) && !validFinger(record, targets)) || !targets.has(record.start) || !targets.has(record.end)
      || targets.get(record.end).time < targets.get(record.start).time
      || (record.hand !== undefined && !['both', 'left', 'right'].includes(record.hand))
      || (record.symbol !== undefined && !['circle', 'arrow', 'reminder'].includes(record.symbol))
      || (record.color !== undefined && !['teal', 'amber', 'rose'].includes(record.color))
      || (record.status !== undefined && !['pending', 'working', 'ready'].includes(record.status))
      || (record.notes !== undefined && (typeof record.notes !== 'string' || record.notes.length > 2000))
      || (record.targetBpm !== undefined && (!Number.isFinite(record.targetBpm) || record.targetBpm < 30 || record.targetBpm > 220)))
      throw new Error('El cuaderno contiene una entrada inválida. No se importó ningún cambio.');
    ids.add(record.id);
    return { id: record.id, kind: record.kind, label: record.label.trim(), start: record.start, end: record.end,
      ...(record.hand ? { hand: record.hand } : {}),
      ...(record.symbol ? { symbol: record.symbol, color: record.color || 'teal' } : {}),
      status: record.status || 'pending', notes: record.notes || '', ...(record.targetBpm ? { targetBpm: record.targetBpm } : {}) };
  });
}
