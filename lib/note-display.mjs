const noteNames = { 0: 'Do', 2: 'Re', 4: 'Mi', 5: 'Fa', 7: 'Sol', 9: 'La', 11: 'Si' };
const accidentals = { '-3': '♭♭♭', '-2': '♭♭', '-1': '♭', 0: '', 1: '♯', 2: '𝄪', 3: '♯♯♯' };

export function writtenNoteName(step, accidental, octave) {
  const symbol = accidentals[accidental] ?? ` (${accidental > 0 ? '+' : ''}${accidental})`;
  return `${noteNames[step]}${symbol}${octave}`;
}

export function noteLocation(measureIndex, staffIndex, offset, pitch) {
  return [measureIndex, staffIndex, offset.toFixed(6).replace(/^-0\.000000$/, '0.000000'), pitch].join('/');
}

export function playbackMarks(notes, channels) {
  const staffIndices = new Map(channels.map(channel => [channel.id, channel.visualIndex]));
  const byMeasure = new Map();
  for (const note of notes) {
    const staff = staffIndices.get(`${note.part}/${note.staff}`);
    if (staff === undefined) continue;
    for (const segment of note.segments) {
      const { measureIndex, offset } = segment;
      if (!byMeasure.has(measureIndex)) byMeasure.set(measureIndex, []);
      byMeasure.get(measureIndex).push({ ...segment, key: noteLocation(measureIndex, staff, offset, note.pitch) });
    }
  }
  return byMeasure;
}
