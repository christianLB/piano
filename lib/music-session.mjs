import { practiceGroups } from './practice-session.mjs';

// The edition is optional. Only the practice adapter needs the v1 hand/region shape.
export function musicSession({hash, selection=[], region=null, hands, position=0, pass=1, bpm, zoom}={}) {
  const anchors = selection.map(({id,measureIndex,time,endTime})=>({id,measureIndex,time,endTime}));
  return {
    material:hash ? {kind:'edition',revision:hash} : null,
    selection:anchors, region:region && {...region}, position, pass, bpm, zoom,
    hands:hands ? {mode:hands.mode,mapping:{...hands.mapping}} : null,
  };
}

export function practiceScope(session) {
  if (!session.material || !session.hands) return null;
  return {...session.hands, region:session.region};
}

export function practicePlan(score, {region,mapping,mode}) {
  const timeline=region ? score.written : score.performance;
  const start=region?.start ?? 0, end=region?.end ?? timeline.totalBeats;
  const groups=practiceGroups(timeline,score.staffChannels,mapping,mode,start,end);
  return {timeline,start,end,groups};
}

// Give an input to exactly one consumer. Timed practice needs uncertain
// events to invalidate a target instead of recording a missed attack.
export function routeNote(event, {activity,source,observe,timed,practice}) {
  if (!['noteon','noteoff'].includes(event.type) || !Number.isInteger(event.pitch)
    || event.pitch<0 || event.pitch>127 || event.source!==source) return;
  if (activity!=='practice') return observe?.(event);
  if (timed) return timed(event);
  if (!event.uncertain || event.type==='noteoff') return practice?.(event);
}

// A listening excerpt keeps the original polyphony. It does not infer a key.
export function excerpt(score,session) {
  if (!score || !session.material) return null;
  const {selection,region,position}=session;
  const current=score.measures.findLastIndex(m=>m.startBeat<=position+1e-7);
  const bar=score.measures[Math.max(0,current)];
  const start=selection.length ? Math.min(...selection.map(x=>x.time)) : region?.start ?? bar.startBeat;
  const end=selection.length ? Math.max(...selection.map(x=>x.endTime)) : region?.end ?? bar.startBeat+bar.length;
  const notes=score.written.notes.filter(n=>n.startBeat<end && n.startBeat+n.durationBeats>start);
  const first=score.measures.findLastIndex(m=>m.startBeat<=start+1e-7);
  const last=score.measures.findLastIndex(m=>m.startBeat<end-1e-7);
  return {notes,start,end,first,last};
}
