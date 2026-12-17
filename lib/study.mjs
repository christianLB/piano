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
      if (item.rhythm) current.rhythm = (current.rhythm || 0) + item.rhythm;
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

export const handProfile = { comfortable:9, maximum:12, style:'comfort', level:'middle', fourth:'normal' };

// Search chronological hand positions. Notes in a chord (including held voices)
// must be ordered in the hand, but the result retains the original note order.
export function suggestFingers(notes, hand, fixed, profile={}) {
  if (notes.length<2 || notes.length>64 || !['left','right'].includes(hand)) return [];
  const {comfortable,maximum,style,level,fourth}={...handProfile,...profile};
  const direction=hand==='right'?1:-1;
  let paths=[{cost:0,digits:[],held:[]}];
  for (let i=0;i<notes.length;i++) {
    const n=notes[i], prev=notes[i-1];
    if (prev && n.time<prev.time-1e-6) return [];
    const next=new Map();
    const pin=Number(fixed.get(n.id));
    for (const path of paths) {
      const held=path.held.filter(j=>notes[j].time===n.time || notes[j].endTime>n.time+1e-6);
      for (let f=1;f<=5;f++) {
        if (pin && pin!==f) continue;
        let cost=path.cost+(black(n.pitch) && (f===1 || f===5)?2:0);
        if (f===4 && fourth==='light') cost+=1.2;
        let possible=true;
        for (const j of held) {
          const interval=(n.pitch-notes[j].pitch)*direction;
          const d=path.digits[j];
          const reach=span[f-1]-span[d-1];
          const width=Math.abs(interval);
          if (interval*reach<=0 || width>maximum || width>Math.abs(reach)+(Math.min(d,f)===1?5:3)) {
            possible=false; break;
          }
          cost+=Math.abs(interval-reach)*.65+Math.max(0,width-comfortable)*2;
        }
        if (!possible) continue;
        if (prev && !held.includes(i-1)) {
          const before=path.digits.at(-1), motion=(n.pitch-prev.pitch)*direction;
          const rest=n.time-(prev.endTime??n.time)>.12;
          const reach=span[f-1]-span[before-1];
          if (rest) cost+=.1*Math.abs(reach-motion);
          else if (!motion) cost+=(before===f)===(style==='fast')?1:0;
          else if (Math.abs(motion)>maximum) cost+=style==='legato'?6:3;
          else if (!reach) continue;
          else if (motion*reach<0) {
            if (![before,f].includes(1) || [before,f].includes(5) || Math.abs(motion)>5) continue;
            cost+=(level==='beginner'?5:2)+Math.abs(motion)+(Math.max(f,before)===3?0:1);
          } else {
            cost+=Math.abs(motion-reach)*(style==='legato'?1.5:1);
            if (style==='fast' && [before,f].every(d=>d>=4)) cost+=2;
          }
        }
        const digits=[...path.digits,f];
        const indices=[...held,i];
        const key=indices.map(j=>digits[j]).join('');
        const candidates=next.get(key)||[];
        candidates.push({cost,digits,held:indices});
        next.set(key,candidates.sort((a,b)=>a.cost-b.cost).slice(0,2));
      }
    }
    paths=[...next.values()].flat();
    if (!paths.length) return [];
  }
  return paths.sort((a,b)=>a.cost-b.cost).slice(0,2).map(p=>p.digits);
}

export function describePath(notes,digits,hand) {
  let crossings=0, jumps=0, chords=0, repeats=0;
  for (let i=1;i<digits.length;i++) {
    const a=notes[i-1],b=notes[i];
    if (a.time===b.time) { if (notes[i-2]?.time!==a.time) chords++; continue; }
    if (a.pitch===b.pitch && digits[i]!==digits[i-1]) repeats++;
    else if (b.time-a.endTime>.12 || Math.abs(a.pitch-b.pitch)>7) jumps++;
    else if ((b.pitch-a.pitch)*(digits[i]-digits[i-1])*(hand==='right'?1:-1)<0) crossings++;
  }
  return [chords && 'Acordes · '+chords, crossings && 'Cruces · '+crossings,
    jumps && 'Reposiciones · '+jumps, repeats && 'Alternancias · '+repeats].filter(Boolean).join(' · ') || 'Posición continua, sin cruces';
}
