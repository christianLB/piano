const PITCH_CLASS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const children = (node, name) => Array.from(node?.children || []).filter(child => child.localName === name);
const first = (node, name) => children(node, name)[0];
const value = (node, name) => first(node, name)?.textContent?.trim();
const number = (node, name, fallback = 0) => {
  const text = value(node, name);
  const parsed = text === undefined ? NaN : Number(text);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const beatUnits = { whole: 4, half: 2, quarter: 1, eighth: 0.5, "16th": 0.25 };
const endingPasses = text => (text || "").split(",").flatMap(item => {
  const [start, end = start] = item.trim().split("-").map(Number);
  if (!Number.isInteger(start) || !Number.isInteger(end) || end - start > 20) return [];
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
});

function parsePart(part) {
  let divisions = 1, nominal = 4, activeEnding = [], signature=null;
  return children(part, "measure").map((measure, index) => {
    const result = { index, notes: [], tempos: [], length: 0, implicit: measure.getAttribute("implicit") === "yes",
      forward: false, backward: 0, endings: activeEnding };
    let position = 0, lastStart = 0;
    for (const item of Array.from(measure.children)) {
      if (item.localName === "attributes") {
        const key=first(item,'key');
        if(key && first(key,'fifths')) signature={fifths:number(key,'fifths'),mode:value(key,'mode')};
        divisions = number(item, "divisions", divisions);
        if (divisions <= 0) throw new Error("Divisiones musicales inválidas.");
        const time = first(item, "time");
        if (time) nominal = children(time, "beats").reduce((sum, beats, i) =>
          sum + beats.textContent.split("+").reduce((a, b) => a + Number(b), 0) * 4 /
          Number(children(time, "beat-type")[i]?.textContent || 4), 0);
      }
      if (item.localName === "backup") position -= number(item, "duration") / divisions;
      if (item.localName === "forward") position += number(item, "duration") / divisions;
      if (item.localName === "note") {
        const duration = first(item, "grace") ? 0 : number(item, "duration") / divisions;
        const chord = Boolean(first(item, "chord"));
        const start = chord ? lastStart : position;
        if (!chord) lastStart = start;
        const pitch = first(item, "pitch");
        if (pitch && duration > 0) {
          const midi = (number(pitch, "octave", NaN) + 1) * 12 +
            PITCH_CLASS[value(pitch, "step")] + number(pitch, "alter");
          if (Number.isFinite(midi) && midi >= 0 && midi <= 127) result.notes.push({
            pitch: midi, startBeat: start, durationBeats: duration,
            staff: number(item, "staff", 1), voice: value(item, "voice") || "1",
            part: part.getAttribute("id") || "", measure: index + 1,
            tieStart: children(item, "tie").some(tie => tie.getAttribute("type") === "start"),
            tieStop: children(item, "tie").some(tie => tie.getAttribute("type") === "stop"),
          });
        }
        if (!chord) position += duration;
        result.length = Math.max(result.length, start + duration);
      }
      if (item.localName === "direction" || item.localName === "sound") {
        const sound = item.localName === "sound" ? item : first(item, "sound");
        const metronome = first(first(item, "direction-type"), "metronome");
        let bpm = Number(sound?.getAttribute("tempo"));
        if (!(bpm > 0) && metronome) {
          bpm = number(metronome, "per-minute") * (beatUnits[value(metronome, "beat-unit")] || 1) *
            (2 - 2 ** -children(metronome, "beat-unit-dot").length);
        }
        if (bpm > 0) result.tempos.push({ beat: position + number(item, "offset") / divisions, bpm });
      }
      if (item.localName === "barline") {
        const repeat = first(item, "repeat");
        if (repeat?.getAttribute("direction") === "forward") result.forward = true;
        if (repeat?.getAttribute("direction") === "backward") {
          result.backward = Number(repeat.getAttribute("times") || 2);
          if (!Number.isInteger(result.backward) || result.backward < 1 || result.backward > 32)
            throw new Error("Cantidad de repeticiones fuera del rango admitido (1–32).");
        }
        const ending = first(item, "ending");
        if (ending?.getAttribute("type") === "start") {
          activeEnding = endingPasses(ending.getAttribute("number"));
          result.endings = activeEnding;
        } else if (ending) activeEnding = [];
      }
      result.length = Math.max(result.length, position);
    }
    result.length = result.implicit ? result.length : Math.max(result.length, nominal);
    if(signature) result.signature=signature;
    return result;
  });
}

export function repeatOrder(measures) {
  const stack = [];
  const order = [];
  let index = 0, lastPass = 1, steps = 0;
  while (index < measures.length) {
    if (++steps > 10000) throw new Error("La secuencia de repeticiones supera 10000 compases.");
    const measure = measures[index];
    if (measure.forward && stack.at(-1)?.start !== index) stack.push({ start: index, pass: 1 });
    if (measure.backward && !stack.length) stack.push({ start: 0, pass: 1 });
    const pass = stack.at(-1)?.pass ?? lastPass;
    if (!measure.endings.length || measure.endings.includes(pass)) order.push({ index, pass });
    if (measure.backward) {
      const repeat = stack.at(-1);
      if (repeat.pass < measure.backward) {
        repeat.pass += 1;
        index = repeat.start;
        continue;
      }
      lastPass = repeat.pass;
      stack.pop();
    }
    index += 1;
  }
  return order;
}

function mergeTies(notes) {
  const pending = new Map(), merged = [];
  for (const note of notes.sort((a, b) => a.startBeat - b.startBeat || a.pitch - b.pitch)) {
    const key = [note.part, note.voice, note.staff, note.pitch].join("/");
    const prior = pending.get(key);
    if (note.tieStop && prior && Math.abs(prior.startBeat + prior.durationBeats - note.startBeat) < 1e-7) {
      prior.durationBeats += note.durationBeats;
      prior.segments.push(...note.segments);
      if (!note.tieStart) pending.delete(key);
    } else {
      const copy = { ...note };
      merged.push(copy);
      if (note.tieStart) pending.set(key, copy);
      else pending.delete(key);
    }
  }
  return merged;
}

function makeTimeline(measures, order) {
  const notes = [], tempos = [], occurrences = [];
  let beat = 0;
  for (const { index, pass } of order) {
    const measure = measures[index];
    occurrences.push({ index, pass, startBeat: beat, sourceBeat: measure.startBeat, length: measure.length });
    tempos.push({ beat, bpm: measure.initialTempo });
    for (const tempo of measure.tempos) tempos.push({ beat: beat + tempo.beat, bpm: tempo.bpm });
    for (const note of measure.notes) {
      const startBeat = beat + note.startBeat;
      notes.push({ ...note, startBeat, segments: [{
        startBeat, endBeat: startBeat + note.durationBeats, measureIndex: index, offset: note.startBeat,
      }] });
    }
    beat += measure.length;
  }
  const byBeat = new Map(tempos.map(tempo => [tempo.beat, tempo]));
  return { notes: mergeTies(notes), tempos: [...byBeat.values()].sort((a,b) => a.beat-b.beat),
    occurrences, totalBeats: beat };
}

// The OSMD iterator's CurrentRelativeInMeasureTimestamp remains zero in
// this release. Voice entry timestamps are relative to the written bar.
export function cursorBeat(iterator, measures) {
  const start = measures[iterator.CurrentMeasureIndex]?.startBeat ?? 0;
  const offset = iterator.CurrentVoiceEntries?.[0]?.Timestamp?.RealValue;
  return start + (offset ?? iterator.CurrentRelativeInMeasureTimestamp.RealValue) * 4;
}

export function sourcePosition(timeline, beat) {
  const occurrence = timeline.occurrences.find(item => beat < item.startBeat + item.length - 1e-7)
    || timeline.occurrences.at(-1);
  if (!occurrence) return { beat: 0, pass: 1, measure: 0 };
  return { beat: occurrence.sourceBeat + Math.min(occurrence.length, Math.max(0, beat - occurrence.startBeat)),
    pass: occurrence.pass, measure: occurrence.index + 1 };
}

export function performancePosition(timeline, sourceBeat) {
  const occurrence = timeline.occurrences.find(item =>
    sourceBeat >= item.sourceBeat && sourceBeat < item.sourceBeat + item.length);
  return occurrence ? occurrence.startBeat + sourceBeat - occurrence.sourceBeat : 0;
}

export function parseMusicXML(xml) {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.querySelector("parsererror")) throw new Error("El archivo no contiene XML válido.");
  const root = document.documentElement;
  if (root.localName !== "score-partwise") throw new Error("Se requiere MusicXML score-partwise.");
  const parts = children(root, "part").map(parsePart);
  const partNames = Object.fromEntries(children(first(root, 'part-list'), 'score-part')
    .map(part => [part.getAttribute('id'), value(part, 'part-name') || part.getAttribute('id')]));
  let visualIndex = 0;
  const staffChannels = children(root, 'part').flatMap(part => {
    const id = part.getAttribute('id');
    const staffCount = Math.max(1, ...Array.from(part.querySelectorAll('staves, note > staff')).map(node => Number(node.textContent) || 1));
    return Array.from({length:staffCount}, (_, index) => ({ id:`${id}/${index+1}`, part:id, staff:index+1,
      staffCount, name:partNames[id] || id, visualIndex:visualIndex++ }));
  });
  const count = Math.max(0, ...parts.map(part => part.length));
  const measures = [];
  let sourceBeat = 0, bpm = 80;
  for (let index = 0; index < count; index++) {
    const combined = parts.map(part => part[index]).filter(Boolean);
    const primary = combined[0];
    const length = Math.max(...combined.map(measure => measure.length));
    const tempos = [...new Map(combined.flatMap(measure => measure.tempos).map(tempo => [tempo.beat, tempo])).values()]
      .sort((a,b) => a.beat-b.beat);
    const measure = { ...primary, length, tempos, startBeat: sourceBeat, initialTempo: bpm,
      forward: combined.some(item => item.forward), backward: Math.max(...combined.map(item => item.backward)),
      notes: combined.flatMap(item => item.notes) };
    measures.push(measure);
    for (const tempo of tempos) bpm = tempo.bpm;
    sourceBeat += length;
  }
  const written = makeTimeline(measures, measures.map((_,index) => ({ index, pass: 1 })));
  if (!written.notes.length) throw new Error("No encontré notas reproducibles en la partitura.");
  const performance = makeTimeline(measures, repeatOrder(measures));
  const warnings = [];
  if (document.querySelector("grace")) warnings.push("Las notas de adorno todavía no se reproducen.");
  if (document.querySelector('ornaments')) warnings.push('Los trinos, mordentes y otros ornamentos escritos todavía no se interpretan.');
  if (document.querySelector('pedal')) warnings.push('Las indicaciones de pedal todavía no se aplican al sonido.');
  if (document.querySelector("sound[dacapo], sound[dalsegno], sound[tocoda]"))
    warnings.push("Los saltos D.C., D.S. y Coda todavía no se interpretan.");
  if (document.querySelector("tie[time-only]")) warnings.push("Las ligaduras condicionadas por pasada todavía no se interpretan.");
  return { ...written, written, performance, measures, warnings, partNames, staffChannels, totalMeasures: count,
    initialBpm: written.tempos.find(tempo => tempo.beat === 0)?.bpm || 80,
    title: value(root, "movement-title") || value(first(root, "work"), "work-title") || "Partitura importada" };
}
