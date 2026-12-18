import {practicePlan} from './music-session.mjs';
import {scopeKey} from './practice-progress.mjs';

export const ruleVersion=1;
const difficulty=row=>row.errors+row.skipped+row.early+row.late;
const counts=()=>({errors:0,skipped:0,early:0,late:0,positions:0,clean:0,excluded:0});
const add=(a,b)=>{ for(const k of Object.keys(counts())) a[k]+=b[k]; };
const matched=(group,locations)=>group.notes.every(n=>n.locations.length &&
  n.locations.every(loc=>locations.get(loc)===1));
const same=(a,b)=>a.length===b.length && a.every((v,i)=>v===b[i]);

// Each target describes one pitch, but each chord is one opportunity.
// Keep wrong attacks separate from the fraction of clean positions.
function timedResults(take,groups) {
  const values=groups.map(counts);
  let cursor=0;
  for (const [index,group] of groups.entries()) {
    for(const pitch of new Set(group.notes.map(n=>n.pitch))) {
      const t=take.targets[cursor++];
      const expected=group.notes.filter(n=>n.pitch===pitch).flatMap(n=>n.locations);
      if(!t || t.index!==index || t.pitch!==pitch || !same(expected,t.locations)) return null;
      const row=values[index];
      if(t.status==='miss') row.skipped++;
      else if(t.status==='early'||t.status==='late') row[t.status]++;
      else if(t.status!=='ok') row.excluded=1;
    }
  }
  if(cursor!==take.targets.length) return null;
  for(const attack of take.played) {
    if(!Number.isInteger(attack?.index)||!values[attack.index]) return null;
    if(attack.status==='wrong') values[attack.index].errors++;
    if(attack.status==='uncertain') values[attack.index].excluded=1;
  }
  return values;
}

function freeResults(record,groups) {
  if(record.summary.total!==groups.length) return null;
  return record.outcomes.map((item,index)=>{
    if(!item) return null;
    const pitches=new Set(groups[index].notes.map(n=>n.pitch));
    if(item.pitches.some(p=>!pitches.has(p)) ||
      (item.status==='solved' && [...pitches].some(p=>!item.pitches.includes(p)))) return {...counts(),excluded:1};
    // An unfinished chord without an error is not evidence of success or failure.
    if(item.status==='pending' && !item.errors) return null;
    return {...counts(),errors:item.errors,skipped:Number(item.status==='skipped')};
  });
}

export function evidence(score,records,locations,{plans=new Map(),cursorBeats}={}) {
  const rows=[],seen=new Set();
  let unresolved=0;
  for(const record of records) {
    const timed=Array.isArray(record.targets), key=(timed?'t':'f')+record.id;
    if(seen.has(key)) continue;
    seen.add(key);
    const ctx=record.context;
    if(!ctx?.mapping || !['left','right','both'].includes(ctx.mode) ||
      (ctx.region && !(ctx.region.start>=0 && ctx.region.end>ctx.region.start && ctx.region.end<=score.written.totalBeats+1e-6))){
      unresolved++;continue;
    }
    const scope=scopeKey(ctx);
    if(!plans.has(scope)){
      if(plans.size>=24) plans.delete(plans.keys().next().value);
      plans.set(scope,practicePlan(score,ctx).groups);
    }
    const groups=plans.get(scope);
    const values=timed ? timedResults(record,groups) : freeResults(record,groups);
    if(!values){unresolved++;continue;}
    const entries=new Map();
    values.forEach((v,i)=>{
      if(!v) return;
      const g=groups[i], head=g.notes[0], measure=Number(head.locations[0].split('/')[0]);
      const pass=head.pass||1;
      const id=measure+'/'+pass;
      if(!entries.has(id)) entries.set(id,{...counts(),measure,pass,record,timed,
        at:timed?record.date:record.updatedAt, mode:ctx.mode, beat:head.sourceBeat, points:[]});
      const row=entries.get(id);
      // Match the precision of the edition inspector, in written beats even on repeats.
      const missingBeat=cursorBeats && !cursorBeats.has(head.sourceBeat.toFixed(5));
      const point=v.excluded || missingBeat || !matched(g,locations) ? {...counts(),excluded:1} :
        {...v,positions:1,clean:Number(!difficulty(v))};
      row.points.push({...point,beat:head.sourceBeat});
      add(row,point);
    });
    rows.push(...entries.values());
  }
  rows.sort((a,b)=>b.at-a.at || b.pass-a.pass || String(a.record.id).localeCompare(String(b.record.id)));
  return {rows,unresolved};
}

export function digest(data,mode,region=null,kind='all',mapping=null) {
  const bars=new Map(),total=counts();
  for(const row of data.rows) {
    if(mode!==row.mode || (kind!=='all' && row.timed!==(kind==='timed'))) continue;
    if(mapping && scopeKey({mode,mapping})!==scopeKey({...row.record.context,region:null})) continue;
    let entry=row;
    if(region){
      const points=row.points.filter(p=>p.beat>=region.start && p.beat<region.end);
      if(!points.length) continue;
      entry={...row,...counts(),points};
      points.forEach(p=>add(entry,p));
    }
    const bar=bars.get(row.measure)||{measure:row.measure,...counts(),history:[]};
    bar.history.push(entry);
    add(bar,entry);add(total,entry);
    bars.set(row.measure,bar);
  }
  const trouble=new Map();
  for(const [m,bar] of bars) {
    bar.rhythm=bar.early+bar.late;
    if(difficulty(bar)) trouble.set(m,bar);
    // Compare the three latest visits. Older attempts stay in the evidence.
    const recent=bar.history.filter(r=>r.positions).slice(0,3);
    bar.recent=recent;
    bar.priority=recent.reduce((s,r,i)=>s+(3-i)*(r.positions-r.clean)/r.positions,0);
  }
  return {bars,total,trouble,unresolved:data.unresolved};
}

export function nextReview(report,bpm) {
  const choices=[...report.bars.values()].filter(b=>b.recent.length)
    .sort((a,b)=>b.priority-a.priority || b.recent[0].at-a.recent[0].at || a.measure-b.measure);
  const bar=choices[0];
  if(!bar) return null;
  const timed=bar.recent.find(r=>r.timed);
  const base=timed?.record.bpm ?? bpm;
  const progress=bar.recent.length===3 && bar.recent.every(r=>r.clean===r.positions && !r.excluded
    && r.timed && r.record.bpm===base && r.record.id!==undefined)
    && new Set(bar.recent.map(r=>r.record.id)).size===3;
  const delta=progress ? 4 : bar.priority>0 ? -4 : 0;
  const speed=Math.min(220,Math.max(30,Math.round(base+delta)));
  return {measure:bar.measure,base,speed,timed:!!timed,delta:speed-base,priority:bar.priority,version:ruleVersion,
    id:JSON.stringify([ruleVersion,bar.measure,bar.recent.map(r=>[r.record.id,r.at,r.pass])])};
}
