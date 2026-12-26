import {pc,qualities,tonality} from './harmony.mjs';

export const scenes=[
  {name:'Claro',root:0,minor:false,bpm:92,adventure:35,tension:40,density:48},
  {name:'Nocturno',root:9,minor:true,bpm:72,adventure:20,tension:25,density:18},
  {name:'Impulso',root:7,minor:false,bpm:116,adventure:80,tension:76,density:82}
];
export const roles=[
  ['listen','Escuchar','Vos tocás todo'],
  ['left','Acompañar','GPS · izquierda'],
  ['right','Melodía','GPS · derecha'],
  ['auto','Automático','GPS · ambas']
];
export function permits(role,hand){return role==='auto'||role===hand;}
export function chord(key,root,quality){
  return {key,root:pc(root),bass:pc(root),quality,tones:qualities[quality].map(n=>pc(root+n))};
}
export function home(key){return chord(key,key.root,key.minor?'m':'');}
export function nearest(notes,to,low=60,high=79){
  let best,dist=Infinity;
  for(let n=low;n<=high;n++)if(notes.includes(pc(n))&&Math.abs(n-to)<dist){
    best=n;dist=Math.abs(n-to);
  }
  return best;
}

// Current bar is committed. A detour may only change subsequent harmony.
export function route(current,key,{adventure,tension},via=null){
  const at=(d,q)=>chord(key,key.root+d,q);
  const dominant=at(7,tension>=70?'9':'7');
  const lead=at(2,key.minor?'ø7':tension<30?'m':'m7');
  const bridge=via?.tones?[via]:via!=null?[chord(key,via,tension>=70?'9':'7')]:
    adventure>=70?[at(9,'7'),lead]:[adventure<25?at(5,key.minor?'m':''):lead];
  if(bridge.at(-1).root===dominant.root&&bridge.at(-1).quality!=='m')bridge.pop();
  return [current,...bridge,dominant,home(key)];
}

function heldTriad(held,key){
  const notes=[...new Set(Array.from(held,pc))];
  if(notes.length!==3)return;
  for(const root of notes)for(const quality of ['','m']){
    const candidate=chord(key,root,quality);
    if(candidate.tones.every(n=>notes.includes(n)))return candidate;
  }
}

export function hear(state,note,bpm,held=[]){
  const {pitch,time}=note, prev=state.heard.at(-1);
  const recent=prev&&time-prev.time<120000/bpm;
  const heard=[...(recent?state.heard.slice(-7):[]),{pitch,time}];
  const n=pc(pitch),current=state.path[0];
  const foreign=!current.tones.includes(n)&&!current.key.scale.includes(n);
  // An isolated chromatic passing tone only changes the suggested resolution.
  const repeated=foreign&&recent&&pc(prev.pitch)===n&&time-prev.time>=55;
  const triad=heldTriad(held,state.goal);
  const via=triad||pc(n-4); // the repeated tone becomes the third of a dominant
  const redirect=triad?!state.path.slice(0,2).some(c=>c.root===triad.root&&triad.tones.every(t=>c.tones.includes(t))):
    !!repeated&&!state.path[1]?.tones.includes(n);
  return {...state,heard,lastInput:state.bar,foreign,redirect,via:redirect?via:null};
}

export function guidance(current,next,pitch){
  const first=nearest(current.tones,pitch??64,60,72);
  const aim=nearest(next.tones,first,60,72);
  const middle=nearest(current.tones.filter(n=>n!==pc(first)),first+(aim>first?4:-4),60,72);
  return [first,middle,aim];
}

export function bassLine({current,density,quiet}){
  const [r,t,f,s]=current.tones;
  const low=36+r, third=nearest([t],53,48,59),fifth=nearest([f],51,48,59);
  const color=s==null?fifth:nearest([s],54,48,59);
  const note=(slot,pitch,span)=>({slot,pitch,span,hand:'left'});
  const events=[note(0,low,3.8),note(2,third,1.8),note(2,color,1.8),note(4,fifth,2.7)];
  if(density>=35&&!quiet)events.push(note(6,third,1.6));
  if(density>=70&&!quiet)events.push(note(1,fifth,.8),note(5,color,.8));
  return events;
}

// One immutable request per bar. The clock never waits for a response.
export function frames(state){
  const [current,next]=state.path;
  const age=state.bar-(state.lastInput??state.bar);
  const motif=state.pin||(age<2?state.heard.slice(-4):[]);
  return {current,next:next||current,bar:state.bar,motif,bpm:state.bpm,
    density:state.density,adventure:state.adventure,tension:state.tension,quiet:age===0&&state.heard.length>=5};
}
export function advance(state){
  const bar=state.bar+1;
  let path=state.path.slice(1);
  const arrived=path.length===1;
  if(arrived)path=route(path[0],state.goal,state);
  return {...state,bar,path,arrived,foreign:false,redirect:false,via:null};
}
