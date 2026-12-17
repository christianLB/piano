// Run against the static production export with Playwright, serving files
// in memory so no remote edition or dev server can mask a missing asset.
import {chromium,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
const root=resolve(process.argv[2]||'out');
const pending=JSON.parse(readFileSync('lib/shelf.json','utf8')).filter(e=>e.volume && (process.argv.length<4||process.argv.slice(3).includes(e.id)));
const browser=await chromium.launch({channel:'msedge'});
const failed=[],passed=[],warnings=[];
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.zip':'application/zip'};
const btn=(page,name)=>page.getByRole('button',{name,exact:true});
async function run(){
 const page=await browser.newPage({viewport:{width:1250,height:840}});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('**/*',async route=>{
   const uri=new URL(route.request().url());
   if(uri.origin!=='http://localhost') return route.abort();
   const path=resolve(root,'.'+(uri.pathname==='/'?'/index.html':uri.pathname));
   if(!path.startsWith(root+sep)) return route.abort();
   try{await route.fulfill({body:readFileSync(path),contentType:mime[extname(path)]||'application/octet-stream'});}
   catch {await route.abort();}
 });
 page.setDefaultTimeout(20000);
 await page.goto('http://localhost/');
 await page.locator('[data-note-id]').first().waitFor();
 while(pending.length) {
   const item=pending.shift();
   errors.length=0;
   try {
     await btn(page,'Biblioteca').click();
     const card=page.getByTestId('score-'+item.id);
     await card.getByRole('button',{name:/^Detalles de /}).click();
     await page.locator('.edition-results').waitFor();
     const text=await page.locator('.edition-results').innerText();
     const match=text.match(/(\d+) de (\d+) posiciones vinculadas/);
     if(!match) throw Error('Sin informe de edición');
     if(match[1]!==match[2]) warnings.push([item.id,Number(match[2])-Number(match[1]),Number(match[2])]);
     await btn(page,'Abrir en el atril').click();
     await expect(page.locator('.work-title h1')).toHaveText(item.title,{timeout:25000});
     await expect(page.getByTestId('score-info')).toContainText(item.report.measures+' compases');
     await expect(page.getByRole('dialog',{name:'Biblioteca',exact:true})).toBeHidden({timeout:15000});
     const count=await page.locator('#score-display [data-note-location]').count();
     if(!count)throw Error('Sin cabezas de nota');
     const unique=await page.locator('#score-display [data-note-id]').evaluateAll(nodes=>new Set(nodes.map(n=>n.dataset.noteId)).size===nodes.length);
     if(!unique)throw Error('IDs duplicados');
     await btn(page,'▶ Reproducir').click();
     await expect.poll(async()=>parseFloat(await page.getByLabel('Posición de reproducción').textContent()),{timeout:8000}).toBeGreaterThan(0);
     await btn(page,'Pausar').click();
     await btn(page,'Practicar a mi ritmo').click();
     await expect(page.locator('[data-expected]').first()).toBeAttached();
     await btn(page,'Terminar práctica').click();
     if(errors.length) throw Error(errors.join(' '));
     passed.push(item.id);
     console.log('OK',item.id,count);
   }catch(e){failed.push([item.id,e.message.slice(0,200)]);console.log('FAIL',item.id,e.message.slice(0,100));await page.reload();}
 }
 await page.close();
}
try {await Promise.all([run(),run()]);}
finally {await browser.close();}
console.log('Desvíos de posición',JSON.stringify(warnings));
console.log('Verificadas',passed.length,'Fallos',JSON.stringify(failed));
if(failed.length) process.exitCode=1;
