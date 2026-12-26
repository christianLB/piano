import {chromium} from 'playwright';
import {build} from 'esbuild-wasm';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {cases,stats} from './cases.mjs';

const bundle=async entry=>(await build({entryPoints:[entry],bundle:true,format:'iife',platform:'browser',write:false,minify:true})).outputFiles[0].text;
const script=await bundle('./worker.mjs');
const browser=await chromium.launch({channel:'msedge'});
try{
  const page=await browser.newPage();
  const exceptions=[];
  page.on('pageerror',e=>exceptions.push(String(e)));
  await page.context().setOffline(true);
  const input=cases[1].requests.map((q,i)=>({...q,target:[60,69,67,72][i%4]}));
  const result=await page.evaluate(async({script,input})=>{
    const t=performance.now();
    const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
    const worker=new Worker(url);
    let id=0;
    function ask(q,mode='explore'){
      return new Promise((ok,fail)=>{
        const timeout=setTimeout(()=>fail(Error('worker timeout')),5000);
        worker.onerror=e=>fail(Error(e.message));
        worker.onmessage=e=>{clearTimeout(timeout);ok(e.data)};
        worker.postMessage({...q,id:++id,mode});
      });
    }
    await ask(input[0]);
    const cold=performance.now()-t;
    const times=[],out=[];
    for(const mode of ['strict','explore']){
      for(const q of input){
        const before=performance.now();
        const response=await ask(q,mode);
        times.push(performance.now()-before);
        out.push(response.id===id&&response.phrase?.at(-1)===q.target&&response.backing.length>0&&
          response.backing.every(n=>n.durationBeats>0&&n.startBeat+n.durationBeats<=8));
      }
    }
    const unknown=await ask({prefix:[66],target:60});
    const invalid=await ask({prefix:[60],target:99});
    const burst=await new Promise((ok,fail)=>{
      const timer=setTimeout(()=>fail(Error('burst timeout')),5000);
      let stale=0;
      worker.onmessage=({data})=>{
        if(data.id!==id){stale++;return}
        clearTimeout(timer);ok({stale,last:data.phrase.at(-1)});
      };
      for(const q of input)worker.postMessage({...q,id:++id,mode:'explore'});
    });
    worker.terminate();URL.revokeObjectURL(url);
    return {cold,times,valid:out.filter(Boolean).length,burst,
      fallback:unknown.phrase===null&&unknown.backing.length>0,
      silence:invalid.phrase===null&&invalid.backing.length===0};
  },{script,input});
  assert.equal(result.valid,128);
  assert.deepEqual(result.burst,{stale:63,last:72});
  assert.ok(result.fallback&&result.silence);
  assert.deepEqual(exceptions,[]);
  result.roundtrip=stats(result.times);delete result.times;
  result.browser=browser.version();
  result.bytes=Buffer.byteLength(script);
  mkdirSync('raw',{recursive:true});
  writeFileSync('raw/browser.json',JSON.stringify(result,null,2));
  console.log(result);
}finally{await browser.close()}
