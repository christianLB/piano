import {Explorer} from './explorer.mjs';
import {pc} from './harmony.mjs';
import {nearest} from './gps.mjs';

// Learn short, original movements in the chord's local pitch space.
// Only the player's intervals and attack spacing influence the response.
export function phrase({current,next,bar,motif,bpm,density,adventure,tension}){
  const strong=current.tones.slice(0,3);
  const common=strong.filter(n=>next.tones.includes(n));
  const palette=new Set([...current.tones,...(tension>=32?current.key.scale:[])]);
  const pitches=Array.from({length:20},(_,i)=>60+i).filter(n=>palette.has(pc(n)));
  const rows=[];
  for(let i=0;i<pitches.length;i++){
    const p=pitches[i];
    for(const step of [-2,-1,1,2,0,...(adventure>=60?[-3,3]:[])]){
      const q=pitches[i+step];
      if(q!=null)rows.push([p,q]);
    }
  }
  const last=motif.at(-1)?.pitch;
  const start=nearest(strong,last==null?64+(bar%3)*3:60+pc(last));
  let target=nearest(common.length?common:strong,start+(bar%2?-3:3));
  const echo=[start];
  const slots=[0];
  for(let i=1;i<motif.length;i++){
    const delta=motif[i].pitch-motif[i-1].pitch;
    echo.push(nearest([...palette],echo.at(-1)+Math.max(-7,Math.min(7,delta))));
    const gap=Math.round((motif[i].time-motif[i-1].time)*bpm/30000);
    if(slots.at(-1)+Math.max(1,gap)<7)slots.push(slots.at(-1)+Math.max(1,gap));
  }
  for(const slot of [4,2,6,3,7,1,5]){
    if(slots.length>=2+Math.floor(density*6/100))break;
    if(!slots.includes(slot))slots.push(slot);
  }
  slots.sort((a,b)=>a-b);
  let seed=1+bar*7919+current.root*13+adventure*17+tension;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const model=new Explorer([...rows,echo,echo,echo],random);
  let rest=model.generate({prefix:[start],target},slots.length-1);
  // A sparse bar can be too short to reach a distant common tone.
  // Keep the rhythm and choose the closest reachable chord tone.
  if(!rest){
    const alternatives=pitches.filter(n=>strong.includes(pc(n)))
      .sort((a,b)=>Math.abs(a-target)-Math.abs(b-target));
    for(const n of alternatives){
      rest=model.generate({prefix:[start],target:n},slots.length-1);
      if(rest){target=n;break;}
    }
  }
  if(!rest)return [];
  const sequence=[start,...rest];
  return slots.map((slot,i)=>{
    const anchor=i===slots.length-1;
    let pitch=anchor?target:echo[i]??sequence[i];
    if(slot%4===0)pitch=nearest(strong,pitch);
    return {hand:'right',pitch,slot,span:Math.min(3,(slots[i+1]??8)-slot)*.86};
  });
}
