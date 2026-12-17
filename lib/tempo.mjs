import { practiceGroups } from './practice-session.mjs';
import { tempoClock, createPlaybackSchedule } from './playback.js';
import { mixHands } from './hands.mjs';

export const tempoKey = hash => 'piano-tempo:v1:' + hash;
export const defaults = {
  count: 4, subdivision: 1, click: true, tolerance: 80, offset: 0,
  adaptive: false, backing: 0, focus: true, shortcut: 'p', stopKey: 'q',
};

export function createPlan(score, context, bpm, settings) {
  const { region, mode, mapping } = context;
  const timeline = region ? score.written : score.performance;
  const start = region?.start ?? 0;
  const end = region?.end ?? timeline.totalBeats;
  const clock = tempoClock(timeline.tempos, bpm);
  const seconds = beat => clock.secondsAt(beat) - clock.secondsAt(start);
  const groups = practiceGroups(timeline, score.staffChannels, mapping, mode, start, end).map(group => ({
    ...group, at: Math.round(seconds(group.beat) * 1000),
    measure: Number(group.notes[0].locations[0].split('/')[0]),
  }));
  const pulse = (clock.secondsAt(start+.001)-clock.secondsAt(start))*1000;
  const countIn = pulse * settings.count;
  const duration = seconds(end);
  const backing = mixHands(timeline.notes, { mode, mapping, guide:0, accompaniment:settings.backing, other:0 });
  const events = createPlaybackSchedule(backing, bpm, start, end, timeline.tempos);
  const tick = (time, strong, sub = false) => events.push({
    pitch: strong ? 91 : sub ? 72 : 84, gain: sub ? .18 : .45,
    startSeconds: time, endSeconds: time + .045,
  });
  for (let i = settings.count; i > 0; i--) tick(-i * pulse, i === settings.count);
  if (settings.click) {
    for (const bar of timeline.occurrences) {
      for (let i = 0; i < bar.length * settings.subdivision - 1e-6; i++) {
        const beat = bar.startBeat + i / settings.subdivision;
        if (beat >= start && beat < end) tick(seconds(beat), i === 0, i % settings.subdivision !== 0);
      }
    }
  }
  events.sort((a,b) => a.startSeconds - b.startSeconds);
  return { timeline, clock, start, end, groups, duration, countIn, pulse, events };
}

export function newTake(plan, context, bpm, settings, source) {
  const targets = plan.groups.flatMap((group, index) => {
    const pitches = [...new Set(group.notes.map(n => n.pitch))];
    return pitches.map(pitch => ({
      index, pitch, at: group.at, measure: group.measure, status: 'pending',
      locations: group.notes.filter(n => n.pitch === pitch).flatMap(n => n.locations),
    }));
  });
  return { id: crypto.randomUUID(), date: Date.now(), bpm, context, source,
    duration: plan.duration, tolerance: settings.tolerance, targets, played: [] };
}

export function nearestGroup(groups, ms) {
  let lo = 0, hi = groups.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (groups[mid].at <= ms) lo = mid + 1;
    else hi = mid;
  }
  if (!lo) return 0;
  return lo === groups.length || ms - groups[lo - 1].at <= groups[lo].at - ms ? lo - 1 : lo;
}

// Use the original onset timestamp, even if acoustic analysis arrives later.
export function registerAttack(take, groups, event, ms) {
  const windowMs = Math.max(220, take.tolerance * 2);
  if (ms < -windowMs || ms > take.duration * 1000 + windowMs) return null;
  const groupIndex = nearestGroup(groups, ms);
  const group = groups[groupIndex];
  const pending = take.targets.filter(item => ['pending','uncertain','miss'].includes(item.status)
    && Math.abs(item.at - ms) <= windowMs);
  const intended = pending.filter(item => item.pitch === event.pitch)
    .sort((a,b) => Math.abs(a.at - ms) - Math.abs(b.at - ms))[0];
  const played = { at: Math.round(ms), pitch: event.pitch, index: groupIndex, measure: group.measure };
  if (event.uncertain) {
    const target = intended || pending.find(item => item.index === groupIndex && item.status !== 'uncertain');
    if (target) {
      target.status='uncertain';
      if (take.monophonic) for (const item of pending) if (item.index===target.index) item.status='uncertain';
    }
    played.status = 'uncertain';
  } else if (intended) {
    const delta = Math.round(ms - intended.at);
    const status = Math.abs(delta) <= take.tolerance ? 'ok' : delta < 0 ? 'early' : 'late';
    Object.assign(intended, { status, delta });
    Object.assign(played, { status, delta, index: intended.index, measure: intended.measure });
    // A single-pitch listener cannot validate the other voices of a chord.
    // Keep them available for later attacks without inventing omissions.
    if (take.monophonic) {
      for (const item of pending) if (item!==intended && item.index===intended.index) item.status='uncertain';
    }
  } else played.status = 'wrong';
  take.played.push(played);
  return played;
}

export function expireTargets(take, ms) {
  let changed = false;
  const windowMs = Math.max(220, take.tolerance * 2);
  for (const target of take.targets) {
    if (target.at + windowMs >= ms) break;
    if (target.status === 'pending') {
      target.status = 'miss';
      changed = true;
    }
  }
  return changed;
}

const percentage = (n, d) => d ? Math.round(n * 100 / d) : null;

export function summarizeTake(take) {
  const hits = take.targets.filter(t => Number.isFinite(t.delta));
  const onTime = hits.filter(t => t.status === 'ok').length;
  const misses = take.targets.filter(t => t.status === 'miss');
  const uncertain = take.targets.filter(t => t.status === 'uncertain').length;
  const wrong = take.played.filter(t => t.status === 'wrong');
  const mean = hits.length ? hits.reduce((sum,t) => sum + t.delta, 0) / hits.length : null;
  const spread = hits.length > 1 ? Math.sqrt(hits.reduce((sum,t) => sum + (t.delta - mean) ** 2, 0) / hits.length) : null;
  const trouble = new Map(), chords = new Map();
  for (const item of [...take.targets, ...wrong]) {
    const { measure, index, status } = item;
    if (status !== 'wrong') {
      const chord = chords.get(index) || { total: 0, missing: 0 };
      chord.total++;
      if (status === 'miss') chord.missing++;
      chords.set(index, chord);
    }
    if (!['early','late','miss','wrong'].includes(status)) continue;
    const bar = trouble.get(measure) || { measure, rhythm:0, errors:0, skipped:0 };
    if (status === 'miss') bar.skipped++;
    else if (status === 'wrong') bar.errors++;
    else bar.rhythm++;
    trouble.set(measure, bar);
  }
  return { pitch: percentage(hits.length, hits.length + misses.length + wrong.length),
    rhythm: percentage(onTime, hits.length), mean: mean === null ? null : Math.round(mean),
    spread: spread === null ? null : Math.round(spread), uncertain, missed: misses.length,
    incomplete: [...chords.values()].filter(c => c.total > 1 && c.missing > 0 && c.missing < c.total).length,
    wrong: wrong.length, trouble: [...trouble.values()], clean: onTime === take.targets.length && !wrong.length };
}

export function readTakes(storage, hash) {
  const list = JSON.parse(storage.getItem(tempoKey(hash)) || '[]');
  if (!Array.isArray(list) || !list.every(t => t?.context?.mapping && t.summary && Array.isArray(t.summary.trouble)
    && Array.isArray(t.played) && Array.isArray(t.targets) && t.targets.every(n => Array.isArray(n.locations))
    && Number.isFinite(t.bpm) && Number.isFinite(t.duration))) throw Error('Historial de tempo ilegible');
  return list;
}

export function saveTake(storage, hash, take) {
  const list = [take, ...readTakes(storage, hash).filter(old => old.id !== take.id)].slice(0, storage.durable ? undefined : 12);
  storage.setItem(tempoKey(hash), JSON.stringify(list));
  return list;
}

export function replayEvents(take) {
  return take.played.filter(item => item.status !== 'uncertain').map(item => {
    const startSeconds = item.at / 1000;
    return { pitch: item.pitch, startSeconds, endSeconds: startSeconds + (item.length || 200) / 1000 };
  }).sort((a,b) => a.startSeconds - b.startSeconds);
}
