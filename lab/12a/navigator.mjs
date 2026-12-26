// Experimental local navigator. Keep only observed transitions. Look ahead
// by reachability, then sample the longest matching viable suffix.
export class Navigator {
  constructor(rows, random=Math.random, explore=false) {
    this.explore=explore;
    this.random=random;
    this.memory=new Map();
    this.notes=new Set();
    this.reach=new Map();
    for(const row of rows)this.learn(row);
  }
  learn(row){
    if(!row.every(n=>Number.isInteger(n)&&n>=0&&n<=127))throw RangeError('pitch');
    this.reach.clear();
    row.forEach((note,i)=>{
      this.notes.add(note);
      for(let k=1;k<=Math.min(i,4);k++){
        const key=row.slice(i-k,i).join();
        if(!this.memory.has(key))this.memory.set(key,new Map());
        const edges=this.memory.get(key);
        edges.set(note,(edges.get(note)||0)+1);
      }
    });
  }
  generate({prefix,target},length=8){
    if(!Number.isInteger(length)||length<1||length>64)throw RangeError('horizon');
    if(!this.notes.has(target)||!this.notes.has(prefix.at(-1)))return null;
    if(!this.reach.has(target))this.reach.set(target,[new Set([target])]);
    const levels=this.reach.get(target);
    while(levels.length<length){
      const prev=levels.at(-1), next=new Set();
      for(const pitch of this.notes){
        const edges=this.memory.get(String(pitch));
        if(edges&&[...edges.keys()].some(n=>prev.has(n)))next.add(pitch);
      }
      levels.push(next);
    }
    const route=prefix.slice(-4);
    for(let i=length-1;i>=0;i--){
      let choices=[];
      for(let k=Math.min(4,route.length);k>0&&!choices.length;k--){
        const candidates=this.memory.get(route.slice(-k).join());
        if(candidates)choices=[...candidates].filter(([p])=>levels[i].has(p));
        // A unique successor often copies the input. Look for an earlier
        // branch while still requiring an observed path to the endpoint.
        if(this.explore&&choices.length===1&&k>1)choices=[];
      }
      if(!choices.length)return null;
      let draw=this.random()*choices.reduce((sum,[,count])=>sum+count,0);
      route.push(choices.find(([,count])=>(draw-=count)<0)[0]);
    }
    return route.slice(-length);
  }
}

export class Explorer extends Navigator{
  constructor(rows,random=Math.random){super(rows,random,true)}
}

// Keep input independent from output. On uncertainty, continue only the
// approved harmony. A suggestion is silent until the role permits a hand.
export function dispatch({id,epoch,role,phrase,backing,now,deadline}){
  if(id!==epoch || role==='listen')return {left:[],right:[]};
  const left=['left','auto'].includes(role)?backing:[];
  const right=['right','auto'].includes(role)&&now<=deadline&&phrase?phrase:[];
  return {left,right};
}
