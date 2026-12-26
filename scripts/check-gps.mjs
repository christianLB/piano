import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {build} from 'esbuild-wasm';
import {scenes,route,home,frames} from '../lib/gps.mjs';
import {tonality} from '../lib/harmony.mjs';
import {phrase} from '../lib/gps-phrase.mjs';

const file=readdirSync('out/assets').find(n=>/^gps-.*\.js$/.test(n));
const worker=readFileSync('out/assets/'+file,'utf8');
const lib=(await build({entryPoints:['lib/gps-clock.mjs'],bundle:true,format:'iife',globalName:'GPS',write:false})).outputFiles[0].text;
const cases=Array.from({length:240},(_,i)=>{
  const scene=scenes[i%3];
  const goal=tonality(i,i%24>=12);
  const path=route(home(goal),goal,scene,i%5===0?i%12:null);
  const heard=Array.from({length:i%5},(_,j)=>({pitch:60+(i+j*3)%12,time:j*190}));
  return frames({...scene,path,heard,bar:i,goal,density:i%101});
});

const browser=await chromium.launch({channel:'msedge'});
try{
  const page=await browser.newPage();
  await page.context().setOffline(true);
  await page.addScriptTag({content:lib});
  const result=await page.evaluate(async({worker,cases})=>{
    const url=URL.createObjectURL(new Blob([worker],{type:'text/javascript'}));
    const thread=new Worker(url);
    const times=[],plans=[];
    for(const [id,frame] of cases.entries()){
      const start=performance.now();
      const notes=await new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(Error('worker timeout')),5000);
        thread.onerror=e=>reject(Error(e.message));
        thread.onmessage=({data})=>{
          clearTimeout(timeout);
          if(data.id!==id)reject(Error('stale result'));
          else resolve(data.notes);
        };
        thread.postMessage({id,frame});
      });
      times.push(performance.now()-start);
      plans.push(notes);
    }
    thread.terminate();URL.revokeObjectURL(url);
    async function render(delay){
      const ctx=new OfflineAudioContext(1,48000,48000);
      const clock=new GPS.GpsClock();
      clock.audio=ctx;
      clock.play({pitch:60,span:3,hand:'right'},.032,.25);
      clock.play({pitch:48,span:3,hand:'left'},.032,.25);
      if(delay===0)clock.role('listen');
      else ctx.suspend(delay).then(()=>{clock.role('listen');ctx.resume();});
      const data=(await ctx.startRendering()).getChannelData(0);
      const peak=(a,b)=>data.slice(a*48000,b*48000).reduce((max,x)=>Math.max(max,Math.abs(x)),0);
      return {during:peak(0,.3),tail:peak(.4,1)};
    }
    return {plans,times,held:await render(.3),cancel:await render(0),early:await render(.02)};
  },{worker,cases});
  const {plans,times,held,cancel,early}=result;
  const cold=times.shift();
  times.sort((a,b)=>a-b);
  console.log({plans:plans.length,cold,p95:times[Math.floor(.95*times.length)],max:times.at(-1),held,cancel});
  assert.deepEqual(plans,cases.map(phrase));
  assert.ok(plans.every(p=>p.length>0));
  assert.ok(held.during>.01&&held.during<.2);
  assert.equal(held.tail,0);
  assert.equal(cancel.during,0);
  assert.equal(cancel.tail,0);
  assert.equal(early.during,0);
}finally{await browser.close();}
