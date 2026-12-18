import { noteLocation } from './note-display.mjs';

export function practiceGroups(timeline, channels, mapping, mode, start, end) {
  const hasHands = Object.values(mapping).some(hand => hand !== 'other');
  const staves = new Map(channels.map(channel => [channel.id, channel.visualIndex]));
  const groups = new Map();
  for (const note of timeline.notes) {
    const channel = `${note.part}/${note.staff}`;
    const hand = mapping[channel] || 'other';
    if (mode === 'both' ? hasHands && hand === 'other' : hand !== mode) continue;
    // A region beginning in a tie asks for a fresh attack at its boundary.
    const beat = Math.max(start, note.startBeat);
    if (beat >= end || note.startBeat + note.durationBeats <= start) continue;
    const segments = note.segments.filter(segment => segment.endBeat > beat && segment.startBeat < end);
    if (!segments.length) continue;
    const staff = staves.get(channel);
    const occurrence = timeline.occurrences.find(item => item.startBeat <= beat && beat < item.startBeat + item.length);
    const item = { pitch: note.pitch, staff, pass:occurrence.pass, sourceBeat: occurrence.sourceBeat + beat - occurrence.startBeat,
      locations: segments.map(segment => noteLocation(segment.measureIndex, staff, segment.offset, note.pitch)) };
    const key = beat.toFixed(6);
    if (!groups.has(key)) groups.set(key, { beat, notes: [] });
    groups.get(key).notes.push(item);
  }
  return [...groups.values()].sort((a, b) => a.beat - b.beat);
}

export function pitchName(pitch) {
  return ['Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si'][pitch % 12] + (Math.floor(pitch / 12) - 1);
}

export function startPractice(groups) {
  return { groups, index: 0, accepted: [], correct: [], held: [], wrong: null, skipped: 0,
    outcomes: [], id: globalThis.crypto.randomUUID(), startedAt: Date.now() };
}

function outcomeAt(state, update) {
  const outcomes = [...state.outcomes];
  outcomes[state.index] = { errors: 0, pitches: [], status: 'pending', ...outcomes[state.index], ...update };
  return outcomes;
}

export function practiceInput(state, event) {
  if (event.type === 'noteoff') return { ...state, held: state.held.filter(pitch => pitch !== event.pitch) };
  const group = state.groups[state.index];
  if (!group || state.held.includes(event.pitch)) return state;
  const held = [...state.held, event.pitch];
  const matches = group.notes.filter(note => note.pitch === event.pitch);
  if (!matches.length) return { ...state, held, wrong: { pitch: event.pitch, group },
    outcomes: outcomeAt(state, { errors: (state.outcomes[state.index]?.errors || 0) + 1 }) };
  const accepted = [...new Set([...state.accepted, event.pitch])];
  const correct = [...new Set([...state.correct, ...matches.flatMap(note => note.locations)])];
  const complete = group.notes.every(note => accepted.includes(note.pitch));
  const next = state.groups[state.index + 1];
  const repeated = complete && next && next.notes[0].sourceBeat <= group.notes[0].sourceBeat;
  return { ...state, held, correct: repeated ? [] : correct, wrong: null, accepted: complete ? [] : accepted,
    outcomes: outcomeAt(state, { pitches: accepted, status: complete ? 'solved' : 'pending' }),
    index: state.index + (complete ? 1 : 0) };
}

export function skipPractice(state) {
  if (state.index >= state.groups.length) return state;
  const next = state.groups[state.index + 1];
  const repeated = next && next.notes[0].sourceBeat <= state.groups[state.index].notes[0].sourceBeat;
  return { ...state, index: state.index + 1, accepted: [], correct: repeated ? [] : state.correct,
    outcomes: outcomeAt(state, { status: 'skipped', pitches: state.accepted }),
    wrong: null, skipped: state.skipped + 1 };
}
