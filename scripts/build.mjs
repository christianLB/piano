import {build} from 'esbuild-wasm';
import {existsSync,readFileSync as read,writeFileSync,mkdirSync,readdirSync,renameSync,mkdtempSync} from 'node:fs';
import {resolve,dirname,relative} from 'node:path';
import assert from 'node:assert/strict';
import {hash,collectCatalog,notices} from './catalog.mjs';
import {rightsManifest} from './release-policy.mjs';
import {icon} from './icons.mjs';

const check=process.argv.includes('--check');
const privateEdition=!process.argv.includes('--local-lf');
const files=new Map();
const put=(key,value)=>files.set(key,Buffer.from(value));
const shelf=await collectCatalog(files,privateEdition);
assert.ok(!existsSync('node_modules/gl')&&!existsSync('node_modules/node-gyp'),'Instalá sin dependencias opcionales.');
for(const file of ['20-ans.pdf','incipit.png',...Array.from({length:13},(_,i)=>'page-'+String(i+1).padStart(2,'0')+'.png')]){
  put('/alkan/'+file,read('public/alkan/'+file));
}
put('/piano-detector.mjs',read('public/piano-detector.mjs','utf8').replace(/\r\n/g,'\n'));
const icons=[192,512].map(size=>{
  const src='/piano-'+size+'.png';
  put(src,icon(size));
  return {src,sizes:size+'x'+size,type:'image/png',purpose:size===512?'any maskable':'any'};
});
put('/manifest.webmanifest',JSON.stringify({name:'Piano Playback Lab',short_name:'Piano',id:'/',lang:'es',
  description:'Estudiá tu repertorio al piano, con o sin conexión.',start_url:'/',scope:'/',display:'standalone',
  background_color:'#f6f7f1',theme_color:'#164f42',icons}));
const gps=(await build({entryPoints:['lib/gps-worker.mjs'],bundle:true,target:'es2022',write:false,minify:true})).outputFiles[0].contents;
const gpsPath='/assets/gps-'+hash(gps).slice(0,20)+'.js';
put(gpsPath,gps);
const result=await build({entryPoints:['pages/atril.jsx'],outdir:'out/assets',jsx:'automatic',loader:{'.js':'jsx'},target:'es2022',
  platform:'browser',external:['/alkan/incipit.png'],format:'esm',splitting:true,bundle:true,write:false,metafile:true,minify:true,legalComments:'inline',
  define:{'process.env.NODE_ENV':'"production"',GPS_WORKER_URL:JSON.stringify(gpsPath)},entryNames:'[name]-[hash]',chunkNames:'part-[hash]',
  plugins:[{name:'verified-catalog',setup(b){
    b.onLoad({filter:/[\\/]lib[\\/]shelf\.json$/},()=>({contents:JSON.stringify(shelf),loader:'json'}));
  }}]});
const inputs=Object.keys(result.metafile.inputs);
assert.ok(!inputs.some(path=>/^(pages\/(piano|api)|hooks\/|node_modules\/(next|gl|node-gyp|tar)\/)/.test(path)));
put('/avisos.txt',notices(inputs));
const rights=rightsManifest(files,shelf);
const pending=rights.filter(row=>row.review==='pending');
if(process.argv.includes('--restricted')&&pending.length){
  throw Error('Publicación bloqueada. Pendientes de revisión por huella: '+pending.length+'. No se generó una distribución comercial.');
}
put('/inventario.json',JSON.stringify(rights,null,2));
for(const file of result.outputFiles)put('/'+relative('out',file.path).replaceAll('\\','/'),file.contents);
const entry=ext=>[...files.keys()].find(p=>p.startsWith('/assets/atril-')&&p.endsWith(ext));
assert.ok(entry('.js')&&entry('.css'));
const html='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'+
  '<meta name="theme-color" content="#164f42"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/piano-192.png"><link rel="apple-touch-icon" href="/piano-192.png">'+
  '<title>Piano · Playback Lab</title><link rel="stylesheet" href="'+entry('.css')+'"></head><body><div id="atril"></div><script type="module" src="'+entry('.js')+'"></script></body></html>';
for(const url of ['/index.html','/lab.html'])put(url,html);
const index=()=>[...files.keys()].sort().map(path=>({path,sha:hash(files.get(path)),bytes:files.get(path).length}));
const worker=read('scripts/offline-worker.js','utf8').replace(/\r\n/g,'\n');
const manifest=index().filter(f=>!f.path.endsWith('.html'));
const version=hash(JSON.stringify([manifest,html,worker])).slice(0,20);
put('/sw.js','const RELEASE='+JSON.stringify({version,manifest,html})+';\n'+worker);
const report=index();
const fingerprint=hash(JSON.stringify(report));
if(check){
  const existing=readdirSync('out',{recursive:true,withFileTypes:true}).filter(f=>!f.isDirectory()).map(f=>'/'+relative('out',resolve(f.parentPath,f.name)).replaceAll('\\','/')).sort();
  assert.deepEqual(existing,report.map(e=>e.path));
  for(const e of report)assert.equal(hash(read('out'+e.path)),e.sha,e.path);
}else{
  mkdirSync('.next',{recursive:true});
  const stage=mkdtempSync(resolve('.next/piano-'));
  for(const [path,data] of files){
    assert.match(path,/^\/[\w./-]+$/);assert.ok(!path.includes('..'));
    mkdirSync(dirname(stage+path),{recursive:true});
    writeFileSync(stage+path,data);
  }
  if(existsSync('out'))renameSync('out',stage+'-previous');
  try{renameSync(stage,'out');}
  catch(e){if(existsSync(stage+'-previous'))renameSync(stage+'-previous','out');throw e;}
}
console.log(check?'Reproducción verificada':'Paquete privado',report.length,'archivos',fingerprint);
console.log('Ediciones',shelf.length,'· sin red',shelf.filter(s=>!s.file).length,'· versión',version);
