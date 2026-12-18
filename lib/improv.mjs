import {pc,tonality,spell,qualities,symbols,latin} from './harmony.mjs';

export const patterns={block:'Acordes',bass:'Solo bajo',voices:'Voces superiores',arp:'Arpegio',rhythm:'Contratiempo',left:'Izquierda original',original:'Original'};
export function tone(c,pitch){
  if(!c||c.root==null)return;
  const n=pc(pitch);
  if(c.tones.includes(n))return 'chord';
  if(!c.key.scale.includes(n))return 'outside';
  return [2,5,9].includes(pc(n-c.root))?'color':'scale';
}
export const guides={chord:'Acorde',color:'Tensión',scale:'Escala',outside:'Cromática'};
export function voicing(c){
  if(c.bass==null)return [];
  return [36+pc(c.bass),...c.tones.map(n=>55+pc(n-55)).sort((a,b)=>a-b)];
}
export function motion(a,b){
  if(!a?.tones.length||!b?.tones.length)return [];
  return a.tones.map(n=>{
    const distance=b.tones.map(t=>pc(t-n+6)-6).sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
    return {from:n,to:pc(n+distance),distance};
  });
}
export function suggestion(a,b){
  const pair=motion(a,b).find(x=>Math.abs(x.distance)===1);
  if(pair)return 'Probá '+latin(pair.from,a.key)+' y resolvé en '+latin(pair.to,b.key)+' cuando cambie el acorde.';
  if(a?.tones.length)return 'Improvisá con '+a.tones.slice(0,3).map(n=>latin(n,a.key)).join(' · ')+'. Repetí el motivo cambiando el ritmo.';
  return 'Escuchá el bajo. Contestá su ritmo y dejá espacio entre frases.';
}
export function transpose(events,steps){
  if(!steps)return events;
  const move=k=>tonality(k.root+steps,k.minor);
  return events.map(c=>({...c,key:move(c.key),global:move(c.global),root:c.root==null?null:pc(c.root+steps),
    bass:c.bass==null?null:c.bass+steps,tones:c.tones.map(n=>pc(n+steps)),pcs:c.pcs.map(n=>pc(n+steps)),
    missing:c.missing?.map(n=>pc(n+steps)),ornaments:c.ornaments.map(o=>({...o,pitch:o.pitch+steps,to:o.to+steps})),
    options:c.options.map(o=>({...o,root:pc(o.root+steps),bass:o.bass+steps}))}));
}
export function backing(events,style,part,mapping,shift=0){
  if(!events.length)return [];
  const start=events[0].start,end=events.at(-1).end;
  if(style==='left'||style==='original'){
    return (part?.notes||[]).flatMap(n=>{
      if(style==='left'&&mapping?.[n.part+'/'+n.staff]!=='left')return [];
      const a=Math.max(start,n.startBeat),b=Math.min(end,n.startBeat+n.durationBeats),pitch=n.pitch+shift;
      return b>a && pitch>=0 && pitch<=127?[{pitch,startBeat:a-start,durationBeats:b-a}]:[];
    });
  }
  const out=[];
  for(const c of events){
    const len=c.end-c.start,[bass,...upper]=voicing(c);
    if(bass==null)continue;
    const play=(pitch,t=0,d=len)=>out.push({pitch,startBeat:c.start-start+t,durationBeats:Math.min(d,len-t)*.96});
    if(style!=='voices')play(bass,0,style==='arp'?1:len);
    if(style==='arp'&&upper.length){
      for(let i=1;i*.5<len;i++)play(upper[(i-1)%upper.length],i*.5,.5);
    }else if(style==='rhythm'){
      const pulse=c.meter==='6/8'?1.5:1;
      for(let i=.5;i<len;i+=pulse)upper.forEach(n=>play(n,i,.4));
    }else if(style!=='bass')upper.forEach(n=>play(n));
  }
  return out;
}
export function preset(name,key){
  const route=name==='blues'?['07','07','07','07','57','57','07','07','77','57','07','77']:
    key.minor?['2ø7','77','0m','0m']:['2m7','77','0maj7','0maj7'];
  return route.map(s=>spell(key.root+Number(s[0]),key)+s.slice(1)).join(' ');
}
const roots={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const readRoot=(letter,alt)=>pc(roots[letter]+(alt==='#'?1:alt==='b'?-1:0));
export function progression(text,key,meter){
  const length={'3/4':3,'4/4':4,'6/8':3}[meter];
  const parts=text.trim().replaceAll('♯','#').replaceAll('♭','b').split(/[\s|,]+/);
  if(!length||parts.length>64)return [];
  const events=[];
  for(const [measure,name] of parts.entries()){
    const parsed=/^([A-G])([b#]?)([^/]*)(?:\/([A-G])([b#]?))?$/.exec(name);
    if(!parsed||!Object.hasOwn(qualities,parsed[3]))return [];
    const root=readRoot(parsed[1],parsed[2]),quality=parsed[3];
    const tones=qualities[quality].map(s=>pc(root+s));
    events.push({start:measure*length,end:(measure+1)*length,measure,global:key,key,root,quality,
      bass:36+(parsed[4]?readRoot(parsed[4],parsed[5]):root),tones,pcs:tones,confidence:'Escrito',
      options:[],ornaments:[],support:1,missing:[],meter});
  }
  events.forEach((c,i)=>Object.assign(c,symbols(c,key,events[i+1])));
  return events;
}

// Keep note timing only. Closing the recorder also releases sustained keys.
export function recorder(bpm){
  const notes=[],held=new Map();
  let first;
  function release(pitch,time){
    const n=held.get(pitch);
    if(!n)return;
    n.durationBeats=Math.max(.02,Math.min(20000,(time-first)*bpm/60000)-n.startBeat);
    held.delete(pitch);
  }
  return {
    add({pitch,time,type}){
      if(type==='noteoff')release(pitch,time);
      else if(type==='noteon'&&!held.has(pitch)){
        first??=time;
        const startBeat=(time-first)*bpm/60000;
        if(notes.length>=4096||startBeat>19999)return false;
        const n={pitch,startBeat};
        notes.push(n);held.set(pitch,n);
      }
      return true;
    },
    finish(time){
      for(const pitch of held.keys())release(pitch,time);
      return notes;
    }
  };
}
