import {stats,seeded} from './cases.mjs';
function timed(fn){
  const t=performance.now(), value=fn();
  return [value,performance.now()-t];
}
export function trial(Engine,{rows,requests}){
  const saved=Math.random;
  // The third-party generator only supports Math.random. Restore even on error.
  Math.random=seeded(12);
  try{
    const [model,train]=timed(()=>new Engine(rows));
    const first=timed(()=>model.generate(requests[0]))[1];
    function run(queries,engine=model,uncached=false){
      const times=[],outputs=new Set();
      let hit=0,copies=0;
      for(const q of queries){
        if(uncached)engine.reach?.clear();
        const [out,ms]=timed(()=>engine.generate(q));
        times.push(ms);
        if(!out)continue;
        if(out.length!==8||out.at(-1)!==q.target||!out.every(n=>n>=60&&n<=72))
          throw Error('invalid continuation');
        hit++;outputs.add(out.join());
        if(rows.some(row=>row.some((_,i)=>out.every((n,j)=>n===row[i+j]))))copies++;
      }
      return {...stats(times),hit,distinct:outputs.size,copies};
    }
    const changing=run(requests);
    const repeated=run(Array(64).fill(requests[0]));
    const uncached=model.reach?run(requests,new Engine(rows),true):null;
    const update=stats(Array.from({length:10},()=>timed(()=>{
      model.learn(rows[0]);return model.generate(requests[1]);
    })[1]));
    const unknown=!!model.generate({prefix:[61,63,66,68],target:60});
    const rejected=!model.generate({prefix:rows[0].slice(0,4),target:99});
    return {tokens:rows.length*16,train,first,changing,repeated,uncached,update,unknown,rejected};
  }finally{Math.random=saved}
}
