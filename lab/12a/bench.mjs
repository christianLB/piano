import {writeFileSync,mkdirSync,readFileSync,readdirSync} from 'node:fs';
import {cpus} from 'node:os';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild-wasm';
import {cases,stats} from './cases.mjs';
import {trial} from './trial.mjs';
import {Navigator,Explorer} from './navigator.mjs';
import {Fixed} from './markov.mjs';
import {chords,local,tonal,voices} from './theory.mjs';
import MusicTempo from 'music-tempo';

mkdirSync('raw',{recursive:true});
const result={node:process.version,platform:process.platform,cpu:cpus()[0]?.model};
for(const [name,engine] of Object.entries({local:Navigator,explore:Explorer,fixed:Fixed})){
  result[name]=cases.map(c=>trial(engine,c));
}
function measure(count,fn){
  const times=[];
  let value;
  for(let i=0;i<count;i++){
    const t=performance.now();value=fn(i);times.push(performance.now()-t);
  }
  return {...stats(times),value};
}
const suite=chords();
result.theory={};
for(const [name,fn] of Object.entries({tonal,local})){
  const failures=[],alternatives=[];
  for(const {notes,expected} of suite){
    const labels=fn(notes);
    if(labels[0]!==expected)failures.push([expected,labels[0]]);
    if(!labels.includes(expected))alternatives.push(expected);
  }
  const {value,...speed}=measure(840,i=>fn(suite[i%suite.length].notes));
  result.theory[name]={n:suite.length,failures,alternatives,speed,voices:measure(32,()=>voices(name==='tonal'))};
}
// Synthetic impulses only, no recordings. Include silence and half/double-time ambiguity.
result.tempo=[];
for(const [bpm,duration] of [[60,12],[90,12],[120,12],[150,12],[120,2],[0,2]]){
  const data=new Float32Array(44100*duration);
  if(bpm)for(let t=.25;t<duration;t+=60/bpm){
    const at=Math.round(t*44100);
    for(let i=0;i<600;i++)data[at+i]=Math.sin(i*.17)*Math.exp(-i/90);
  }
  const report=measure(10,()=>{
    try{return +new MusicTempo(data).tempo}
    catch(e){if(!/Tempo extraction failed|Fail to find peaks/.test(String(e)))throw e;return String(e)}
  });
  result.tempo.push({bpm,duration,...report});
}
result.bundles={};
for(const entry of ['@tonaljs/chord-detect','@tonaljs/voicing','markov-chains','music-tempo','./navigator.mjs']){
  const artifacts=await build({entryPoints:[entry],write:false,bundle:true,platform:'browser',format:'esm',minify:true});
  const data=artifacts.outputFiles[0].contents;
  result.bundles[entry]={bytes:data.length,gzip:gzipSync(data).length};
}
const lock=JSON.parse(readFileSync('package-lock.json','utf8'));
result.licenses=Object.entries(lock.packages).filter(([k])=>k).map(([k,v])=>{
  const name=readdirSync(k).find(n=>/^licen[cs]e/i.test(n));
  const license=name&&readFileSync(k+'/'+name,'utf8');
  if(v.license!=='MIT'||!license?.includes('Permission is hereby granted'))throw Error(k+' review license');
  return [k.split('node_modules/').pop(),v.version,v.license,license.split(/\r?\n/).find(s=>/copyright/i.test(s))];
});
writeFileSync('raw/js.json',JSON.stringify(result,null,2));
console.log(JSON.stringify(result));
