export function measureRange(measures, region, current = 0) {
  if (!region) return [current, current];
  const first = measures.findLastIndex(m => m.startBeat <= region.start + 1e-7);
  const last = measures.findLastIndex(m => m.startBeat < region.end - 1e-7);
  return [Math.max(0, first), Math.max(0, last)];
}

export function passage(measures, first, last) {
  const from = Math.min(first, last), to = Math.max(first, last);
  const label = from === to ? 'Compás ' + (from + 1) : `Compases ${from + 1}–${to + 1}`;
  return { start: measures[from].startBeat, end: measures[to].startBeat + measures[to].length, label };
}

export function troubleMap(records, mode) {
  const totals = new Map();
  for (const record of records) {
    if (record.context.mode !== mode) continue;
    for (const item of record.summary.trouble) {
      const current = totals.get(item.measure) || { errors: 0, skipped: 0 };
      current.errors += item.errors;
      current.skipped += item.skipped;
      totals.set(item.measure, current);
    }
  }
  return totals;
}

// A mi ritmo evaluates completed attacks, never an elapsed-time threshold.
export function nextRound(summary, streak, bpm, expand, measures, region) {
  const clean = summary.total > 0 && summary.clean === summary.total;
  const count = clean ? streak + 1 : 0;
  const advance = count >= 3;
  const slow = summary.errors + summary.skipped >= 2;
  const tempo = Math.max(30, Math.min(220, bpm + (advance ? 4 : slow ? -4 : 0)));
  const [first, last] = measureRange(measures, region);
  const grow = advance && expand && region && last < measures.length - 1;
  return { bpm: tempo, streak: advance ? 0 : count,
    region: grow ? passage(measures, first, last + 1) : region };
}

const black = pitch => [1, 3, 6, 8, 10].includes(pitch % 12);
const span = [0, 2, 4, 5, 7];

// Search the two cheapest paths per final finger. A melodic line may cross
// over or under the thumb. A fixed personal fingering is a hard constraint.
export function suggestFingers(notes, hand, fixed) {
  if (notes.length < 2 || notes.length > 32 || !['left', 'right'].includes(hand)) return [];
  let paths = [{ digits: [], cost: 0 }];
  for (const [i, note] of notes.entries()) {
    if (i && note.time <= notes[i - 1].time + 1e-7) return [];
    const next = [];
    for (let finger = 1; finger <= 5; finger++) {
      if (fixed.has(note.id) && Number(fixed.get(note.id)) !== finger) continue;
      const candidates = [];
      for (const path of paths) {
        const previous = path.digits.at(-1);
        let cost = path.cost + (black(note.pitch + 12) && [1, 5].includes(finger) ? 2 : 0);
        if (previous) {
          const interval = (note.pitch - notes[i - 1].pitch) * (hand === 'right' ? 1 : -1);
          const reach = span[finger - 1] - span[previous - 1];
          if (interval && !reach) continue;
          if (interval * reach < 0) {
            if (![previous, finger].includes(1) || [previous, finger].includes(5) || Math.abs(interval) > 5) continue;
            cost += 2 + Math.abs(interval) + (Math.max(previous, finger) === 3 ? 0 : 1);
          } else {
            cost += Math.abs(interval - reach);
          }
        }
        candidates.push({ digits: [...path.digits, finger], cost });
      }
      next.push(...candidates.sort((a, b) => a.cost - b.cost).slice(0, 2));
    }
    paths = next;
  }
  return paths.sort((a, b) => a.cost - b.cost).slice(0, 2).map(path => path.digits);
}
