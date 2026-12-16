export function inferHands(channels) {
  const mapping = {};
  for (const channel of channels) {
    const name = channel.name.toLowerCase();
    let hand = 'other';
    if (/\b(right|rh|derecha|droite)\b/.test(name)) hand = 'right';
    else if (/\b(left|lh|izquierda|gauche)\b/.test(name)) hand = 'left';
    else if (/piano|klavier|pianoforte/.test(name) && channel.staffCount === 2)
      hand = channel.staff === 1 ? 'right' : 'left';
    mapping[channel.id] = hand;
  }
  return mapping;
}

export function restoreHands(channels, saved) {
  const defaults = inferHands(channels);
  const mapping = Object.fromEntries(channels.map(channel => [channel.id,
    ['right', 'left', 'other'].includes(saved?.mapping?.[channel.id]) ? saved.mapping[channel.id] : defaults[channel.id]]));
  const mode = ['both','right','left'].includes(saved?.mode) ? saved.mode : 'both';
  const volume = (value, fallback) => Number.isFinite(value) && value >= 0 && value <= 100 ? value : fallback;
  return { mapping, mode: mode === 'both' || Object.values(mapping).includes(mode) ? mode : 'both',
    guide: volume(saved?.guide, 100), accompaniment: volume(saved?.accompaniment, 0),
    other: volume(saved?.other, 0), dim: saved?.dim !== false };
}

export function mixHands(notes, settings) {
  const hasHands = Object.values(settings.mapping).some(hand => hand !== 'other');
  return notes.flatMap(note => {
    const hand = settings.mapping[`${note.part}/${note.staff}`] || 'other';
    const selected = settings.mode === 'both' ? hand !== 'other' || !hasHands : hand === settings.mode;
    const volume = selected ? settings.guide : hand === 'other' ? settings.other : settings.accompaniment;
    return volume > 0 ? [{ ...note, gain: volume / 100 }] : [];
  });
}

export function handByStaff(channels, mapping) {
  return Object.fromEntries(channels.map(channel => [channel.visualIndex, mapping[channel.id] || 'other']));
}
