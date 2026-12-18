const {test,expect}=require('@playwright/test');
const {readFileSync}=require('node:fs');
const {persisted}=require('./study-storage.cjs');
const JSZip=require('jszip');
const catalog=require('../lib/shelf.json');
const demo=catalog.find(c=>c.id==='demo');
const book='piano-practice:v1:'+demo.hash;
const btn=(page,name)=>page.getByRole('button',{name,exact:true});
const ready=async(page,url='/')=>{
  await page.goto(url);
  await expect(page.locator('[data-note-id]')).toHaveCount(22,{timeout:60000});
  await expect(page.getByText('Abriendo partitura…')).toHaveCount(0);
};
async function backup(page){
  await btn(page,'Biblioteca').click();
  await btn(page,'Respaldo').click();
  await expect(btn(page,'Exportar todo')).toBeVisible();
}
const download=async(page,button)=>{
  const pending=page.waitForEvent('download');
  await button.click();
  const file=await pending;
  return {name:file.suggestedFilename(),mimeType:'application/zip',buffer:readFileSync(await file.path())};
};
async function exportAll(page){
  await btn(page,'Exportar todo').click();
  await expect(page.getByText(/Copia verificada/)).toBeVisible({timeout:30000});
  return download(page,page.getByRole('button',{name:/Descargar Piano-/}));
}
const review=(page,file)=>page.getByLabel('Revisar copia',{exact:true}).setInputFiles(file);
async function activate(page,name='Activar restauración'){
  await btn(page,name).click();
  await expect(btn(page,'Entendido')).toBeVisible({timeout:40000});
  await btn(page,'Entendido').click();
  await expect(page.getByText('Abriendo partitura…')).toHaveCount(0);
}
const marker=async(page,label)=>{
  await page.locator('[data-note-id]').first().click();
  await page.getByLabel('Nombre de marcador o región').fill(label);
  await btn(page,'Crear marcador').click();
  await expect(btn(page,'◆ '+label)).toBeVisible();
};
const fileJSON=data=>({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
const mark={id:'a',kind:'marker',start:'m/1',end:'m/1',label:'Cantar'};
const notebook=label=>fileJSON({format:'piano-notebook',version:1,scoreKey:book,records:[{...mark,label}]});
test.setTimeout(110000);

test('legacy migration preserves original values and stale notes, reversible after later edits',async({page})=>{
  await page.addInitScript(({key,mark})=>{
    if(!localStorage.getItem('seed')){
      localStorage.setItem('seed','private');
      localStorage.setItem(key,JSON.stringify([mark,{...mark,id:'unplaced',start:'m/44',end:'m/44'}]));
      localStorage.setItem('piano-library:favorites','["demo","bach"]');
      localStorage.setItem('piano-library:collections:v1',JSON.stringify([{id:'recital',name:'Recital',items:['demo','bach']}]));
      localStorage.setItem('finger-profiles:v2',JSON.stringify({right:{comfortable:9,maximum:12,style:'legato',level:'middle',fourth:'light'}}));
      localStorage.setItem('piano-ui:notebook','open');
    }
  },{key:book,mark});
  await ready(page);
  await expect(btn(page,'◆ Cantar')).toBeVisible();
  const before=await page.evaluate(key=>localStorage.getItem(key),book);
  await backup(page);
  await expect(page.locator('[data-count=markers]')).toHaveText('2');
  await btn(page,'Revisar migración').click();
  await expect(page.getByText(/1 marca sin destino/)).toBeVisible();
  await activate(page,'Activar migración');
  await marker(page,'Tras migrar');
  expect(JSON.parse((await persisted(page,book))[book])).toHaveLength(3);
  expect(await page.evaluate(key=>localStorage.getItem(key),book)).toBe(before);
  await page.reload();
  await expect(btn(page,'◆ Tras migrar')).toBeVisible();
  await backup(page);
  await btn(page,'Revisar vuelta atrás').click();
  await expect(btn(page,'Volver al espacio anterior')).toBeDisabled();
  await btn(page,'Exportar cambios actuales').click();
  await expect(page.locator('.backup-download')).toContainText('Copia parcial');
  const safe=await download(page,page.getByRole('button',{name:/Descargar Piano-/}));
  expect(safe.buffer.includes('Tras migrar')).toBeTruthy();
  await page.getByLabel(/Guardé la copia/).check();
  await activate(page,'Volver al espacio anterior');
  await expect(btn(page,'◆ Cantar')).toBeVisible();
  await expect(btn(page,'◆ Tras migrar')).toHaveCount(0);
  await backup(page);
  await review(page,safe);
  await expect(btn(page,'Activar restauración')).toBeVisible();
  if(await btn(page,'Usar todas las de la copia').count())await btn(page,'Usar todas las de la copia').click();
  await activate(page);
  await expect(btn(page,'◆ Tras migrar')).toBeVisible();
});
test('portable Bach across two origins, marker, region, finger, right hand, progress and round trip',async({page,browser})=>{
  await ready(page);
  await page.getByLabel('Abrir MusicXML',{exact:true}).setInputFiles('tests/fixtures/real/JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml');
  await expect(page.getByTestId('score-info')).toContainText('35 compases');
  await btn(page,'Mano derecha').click();
  await page.locator('[data-note-name="Sol4"]').first().click({button:'right'});
  await page.getByRole('menu').getByRole('button',{name:'Digitación',exact:true}).click();
  await btn(page,'Dedo 1, Pulgar').click();
  await expect(page.locator('.personal-finger')).toHaveCount(1);
  await marker(page,'Entrada');
  await page.getByText('Crear región por compases',{exact:true}).click();
  await page.getByLabel('Compás inicial',{exact:true}).fill('2');
  await page.getByLabel('Compás final',{exact:true}).fill('3');
  await page.getByLabel('Nombre de región por compases').fill('Pasaje');
  await btn(page,'Guardar región').click();
  await page.getByLabel('Estado de Pasaje').selectOption('working');
  await btn(page,'Objetivo y notas de Pasaje').click();
  await page.getByLabel('Tempo objetivo de Pasaje').fill('72');
  await page.getByLabel('Notas de Pasaje',{exact:true}).fill('Sin tensión');
  await btn(page,'Guardar objetivo').click();
  await btn(page,'Practicar Pasaje').click();
  await page.getByLabel('Repetir en bucle').check();
  await btn(page,'Practicar a mi ritmo').click();
  const expected=await page.getByLabel('Estado de práctica').textContent();
  await btn(page,'Omitir posición').click();
  await btn(page,'Terminar práctica').click();
  await backup(page);
  await expect(page.locator('[data-count=pending]')).toHaveText('0');
  await page.locator('dialog[open]').screenshot({path:'test-results/backup-desktop.png'});
  const file=await exportAll(page);
  const target=await browser.newPage();
  try{
    const otherOrigin=new URL('/',page.url());
    otherOrigin.hostname='127.0.0.1';
    await ready(target,otherOrigin.href);
    await backup(target);
    await review(target,file);
    await expect(btn(target,'Activar restauración')).toBeVisible({timeout:30000});
    await btn(target,'Usar todas las de la copia').click();
    await activate(target);
    await expect(target.getByTestId('score-info')).toContainText('35 compases');
    await expect(target.getByLabel('Tempo',{exact:true})).toHaveValue('72');
    await expect(target.getByLabel('Repetir en bucle')).toBeChecked();
    await expect(target.locator('.personal-finger')).toHaveCount(1);
    await expect(btn(target,'◆ Entrada')).toBeVisible();
    await expect(target.getByLabel('Estado de Pasaje')).toHaveValue('working');
    await btn(target,'Practicar a mi ritmo').click();
    await expect(target.getByLabel('Estado de práctica')).toHaveText(expected);
    await btn(target,'Terminar práctica').click();
    await backup(target);
    const copy=await exportAll(target);
    const contents=await JSZip.loadAsync(copy.buffer);
    const meta=JSON.parse(await contents.file('manifest.json').async('text'));
    expect(meta.counts).toMatchObject({personal:1,markers:1,regions:1,fingers:1,attempts:2,pending:0});
    const names=Object.keys(contents.files);
    const s=names.find(n=>n.endsWith('/annotations.json'));
    expect(JSON.parse(await contents.file(s).async('text')).find(r=>r.kind==='region')).toMatchObject({notes:'Sin tensión',targetBpm:72});
    await review(target,copy);
    await expect(target.locator('.backup-totals')).toContainText('0 nuevos');
    await expect(target.locator('.backup-totals')).toContainText('0 conflictos');
  }finally{await target.close();}
});
test('damaged ZIP and mismatched JSON leave the current space intact, conflict choices are explicit',async({page})=>{
  await ready(page);
  await backup(page);
  const file=await exportAll(page);
  await review(page,{...file,buffer:file.buffer.subarray(0,-10)});
  await expect(page.locator('.backup [role=alert]')).toBeVisible();
  await review(page,fileJSON({format:'piano-progress',version:1,scoreHash:'0'.repeat(64),timed:[],attempts:[]}));
  await expect(page.locator('.backup [role=alert]')).toContainText('misma edición');
  await review(page,notebook('Lento'));
  await activate(page);
  await backup(page);
  await review(page,notebook('Cantando'));
  await expect(btn(page,'Activar restauración')).toBeDisabled();
  expect(JSON.parse((await persisted(page,book))[book])[0].label).toBe('Lento');
  await btn(page,'Usar todas las de la copia').click();
  await activate(page);
  expect(JSON.parse((await persisted(page,book))[book])[0].label).toBe('Cantando');
  await page.reload();
  await backup(page);
  await review(page,notebook('Cantando'));
  await expect(page.locator('.backup-totals')).toContainText('0 nuevos');
  await expect(page.locator('.backup-totals')).toContainText('0 conflictos');
});
test('mobile backup and v1 free practice progress restore in an independent profile',async({page,browser})=>{
  await ready(page);
  await btn(page,'Practicar a mi ritmo').click();
  await btn(page,'Omitir posición').click();
  await btn(page,'Terminar práctica').click();
  await btn(page,'Mi progreso').click();
  const file=await download(page,btn(page,'Exportar progreso'));
  const target=await browser.newPage({viewport:{width:390,height:844}});
  try{
    await ready(target);
    await backup(target);
    await target.locator('dialog[open]').screenshot({path:'test-results/backup-mobile.png'});
    await review(target,file);
    await expect(target.locator('[data-count=attempts]')).toHaveText('1');
    expect(await target.locator('.dialog-body').first().evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThan(3);
    await activate(target);
    await btn(target,'Mi progreso').click();
    await expect(target.getByLabel('Intentos de práctica').locator(':scope > li')).toHaveCount(1);
  }finally{await target.close();}
});
test('a concurrent tab blocks activation and a failed draft never replaces live data',async({page,context})=>{
  await ready(page);
  await marker(page,'Vigente');
  const other=await context.newPage();
  await ready(other);
  await backup(page);
  await review(page,notebook('De la copia'));
  const accept=btn(page,'Activar restauración');
  await accept.click();
  await expect(page.locator('.backup [role=alert]')).toContainText('otras pestañas');
  await other.close();
  await page.evaluate(()=>{
    // Fail exactly the pointer swap, after the draft has been written.
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(value,key){
      if(this.name==='meta'&&key==='active'&&value.previous){
        IDBObjectStore.prototype.put=put;
        this.transaction.abort();
        return;
      }
      return put.apply(this,arguments);
    };
  });
  await accept.click();
  await expect(btn(page,'Descartar preparación')).toBeVisible();
  expect(JSON.parse((await persisted(page,book))[book]).map(x=>x.label)).toEqual(['Vigente']);
  await accept.click();
  await expect(btn(page,'Entendido')).toBeVisible();
  await expect(btn(page,'◆ Vigente')).toBeVisible();
  await expect(btn(page,'◆ De la copia')).toBeVisible();
});
test('failed durable writes are recoverable in the emergency export',async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(value){
      if(this.name==='rows'&&value.id.startsWith('piano-attempts:')){
        const request=put.apply(this,arguments);
        request.onsuccess=()=>this.transaction.abort();
        return request;
      }
      return put.apply(this,arguments);
    };
  });
  await btn(page,'Practicar a mi ritmo').click();
  await btn(page,'Omitir posición').click();
  await expect(page.getByRole('alert').filter({hasText:'Escritura pendiente'})).toBeVisible();
  await btn(page,'Terminar práctica').click();
  await backup(page);
  await expect(page.getByText(/Hay cambios sólo en memoria/)).toBeVisible();
  const file=await exportAll(page);
  const zip=await JSZip.loadAsync(file.buffer);
  expect(JSON.parse(await zip.file('study/'+demo.hash+'/attempts.json').async('text')).attempts[0].index).toBe(1);
});
test('real timed take exports, validates, restores and replays on a fresh device',async({page,browser})=>{
  await ready(page);
  await btn(page,'Mano derecha').click();
  await page.locator('.map-track button').first().click();
  await btn(page,'A tempo').click();
  await page.getByLabel('Preparación').selectOption('0');
  await btn(page,'Empezar a tempo').click();
  await expect(page.locator('.tempo-bar')).toBeVisible();
  await page.keyboard.press('a');
  await expect(page.getByRole('dialog',{name:'Tu interpretación'})).toBeVisible();
  await btn(page,'Cerrar tu interpretación').click();
  await btn(page,'Mi progreso').click();
  const file=await download(page,btn(page,'Exportar progreso'));
  const recorded=JSON.parse(file.buffer).timed[0];
  expect(recorded.played[0].pitch).toBe(60);
  const target=await browser.newPage();
  try{
    await ready(target);
    await backup(target);
    await review(target,file);
    await expect(target.locator('[data-count=takes]')).toHaveText('1');
    await activate(target);
    await target.reload();
    await expect(target.locator('[data-note-id]')).toHaveCount(22);
    await btn(target,'A tempo').click();
    await target.locator('.take-history').first().click();
    await btn(target,'Escuchar mi toma').click();
    await expect(target.locator('.tempo-bar')).toContainText('Escuchando tu toma');
    const restored=JSON.parse(Object.values(await persisted(target,'piano-tempo:'))[0]);
    expect(restored).toEqual([recorded]);
  }finally{await target.close();}
});

test('thirteen full Joplin takes exceed legacy quota and survive restore, reload and a second verified ZIP',async({page})=>{
  const joplin=catalog.find(c=>c.id==='joplin-the-entertainer');
  const timed=JSON.parse(require('node:child_process').execFileSync(process.execPath,['tests/fixtures/joplin-takes.mjs'],{maxBuffer:10*1024*1024}));
  const file=fileJSON({format:'piano-progress',version:1,scoreHash:joplin.hash,attempts:[],timed});
  expect(file.buffer.length).toBeGreaterThan(6*1024*1024);
  await ready(page);
  await btn(page,'Biblioteca').click();
  await btn(page.getByTestId('score-'+joplin.id),'Abrir partitura').click();
  await expect(page.getByTestId('score-info')).toContainText(joplin.report.measures+' compases',{timeout:30000});
  await backup(page);
  await review(page,file);
  await expect(btn(page,'Activar restauración')).toBeVisible({timeout:30000});
  await activate(page);
  await page.reload();
  await expect(page.getByTestId('score-info')).toContainText(joplin.report.measures+' compases',{timeout:30000});
  await backup(page);
  await expect(page.locator('[data-count=takes]')).toHaveText('13');
  const portable=await exportAll(page);
  const archive=await JSZip.loadAsync(portable.buffer);
  expect(await archive.file('study/'+joplin.hash+'/takes.json').async('text')).toBe(JSON.stringify(timed));
  expect(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('piano-tempo:')))).toBe(false);
});

test('a remote edition survives offline as a reference and recovers its marker on explicit download',async({page,browser})=>{
  const bach=catalog.find(c=>c.id==='bach');
  const source='https://raw.githubusercontent.com/**';
  const provide=route=>route.fulfill({body:readFileSync('tests/fixtures/real/'+bach.file),contentType:'application/xml'});
  await page.route(source,provide);
  await ready(page);
  await btn(page,'Biblioteca').click();
  await btn(page.getByTestId('score-bach'),'Abrir partitura').click();
  await expect(page.getByTestId('score-info')).toContainText('35 compases');
  await marker(page,'Primera frase');
  await backup(page);
  const file=await exportAll(page);
  const zip=await JSZip.loadAsync(file.buffer);
  expect(zip.file('scores/'+bach.hash+'.musicxml')).toBeNull();
  const target=await browser.newPage();
  let requests=0;
  try{
    await target.route(source,route=>{requests++;return route.abort();});
    await ready(target);
    await backup(target);
    await review(target,file);
    await expect(target.locator('.backup-warning')).toContainText('Falta el archivo');
    await btn(target,'Usar todas las de la copia').click();
    await activate(target);
    await expect(target.getByText(/para descargar la edición que falta/)).toBeVisible();
    await target.reload();
    await expect(target.getByText(/para descargar la edición que falta/)).toBeVisible();
    expect(requests).toBe(0);
    await target.route(source,provide);
    await btn(target,'Biblioteca').click();
    await btn(target.getByTestId('score-bach'),'Abrir partitura').click();
    await expect(target.getByTestId('score-info')).toContainText('35 compases');
    await expect(btn(target,'◆ Primera frase')).toBeVisible();
  }finally{await target.close();}
});

test('a mid-batch interruption can be discarded after reload without changing the original',async({page})=>{
  await page.addInitScript(()=>{
    for(let i=0;i<35;i++)localStorage.setItem('piano-reading:v1:edition-'+i,String(i+1));
  });
  await ready(page);
  await marker(page,'Original');
  await backup(page);
  await btn(page,'Revisar migración').click();
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(value,key){
      const request=put.apply(this,arguments);
      if(this.name==='meta'&&key==='draft'&&value.offset===32){
        request.onsuccess=()=>this.transaction.abort();
      }
      return request;
    };
  });
  await btn(page,'Activar migración').click();
  await expect(page.getByText(/16 registros guardados/)).toBeVisible();
  await page.reload();
  await expect(btn(page,'◆ Original')).toBeVisible();
  await backup(page);
  await btn(page,'Descartar preparación').click();
  await expect(btn(page,'Descartar preparación')).toHaveCount(0);
  await btn(page,'Revisar migración').click();
  await activate(page,'Activar migración');
  await expect(btn(page,'◆ Original')).toBeVisible();
  expect(Object.keys(await persisted(page,'piano-reading:v1:edition-'))).toHaveLength(35);
});

test('legacy IndexedDB and localStorage migrate two same-title editions without mixing their notebooks',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('piano-ui:notebook','open'));
  await ready(page);
  const a=readFileSync('public/demo.musicxml','utf8').replaceAll('Playback Lab — Ejemplo original','Edición de prueba');
  const b=a.replace('<part-list>',' <part-list>');
  const upload=async(xml,name)=>{
    const hash=require('node:crypto').createHash('sha256').update(xml).digest('hex');
    await page.getByLabel('Abrir MusicXML',{exact:true}).setInputFiles({name,mimeType:'application/xml',buffer:Buffer.from(xml)});
    await expect.poll(async()=>Object.values(await persisted(page,'piano-library:last'))[0]).toBe('local-'+hash);
    return 'piano-practice:v1:'+hash;
  };
  const old=()=>page.evaluate(async()=>new Promise((resolve,reject)=>{
    const req=indexedDB.open('piano-library-v1');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      const all=db.transaction('scores').objectStore('scores').getAll();
      all.onsuccess=()=>{db.close();resolve(all.result.filter(s=>s.local));};
      all.onerror=()=>reject(all.error);
    };
  }));
  const first=await upload(a,'primera.musicxml');
  await marker(page,'Ligado');
  const second=await upload(b,'segunda.musicxml');
  await expect(btn(page,'◆ Ligado')).toHaveCount(0);
  await marker(page,'Suelto');
  const legacy=await old();
  expect(legacy).toHaveLength(2);
  expect(new Set(legacy.map(e=>e.title)).size).toBe(1);
  await backup(page);
  await btn(page,'Revisar migración').click();
  await expect(page.locator('[data-count=personal]')).toHaveText('2');
  await activate(page,'Activar migración');
  await expect(btn(page,'◆ Suelto')).toBeVisible();
  await marker(page,'Nuevo en v2');
  await page.reload();
  await expect(btn(page,'◆ Nuevo en v2')).toBeVisible();
  await upload(a,'primera.musicxml');
  await expect(btn(page,'◆ Ligado')).toBeVisible();
  await expect(btn(page,'◆ Nuevo en v2')).toHaveCount(0);
  const rows=await persisted(page,'piano-practice:');
  expect(JSON.parse(rows[first]).map(m=>m.label)).toEqual(['Ligado']);
  expect(JSON.parse(rows[second]).map(m=>m.label)).toEqual(['Suelto','Nuevo en v2']);
  expect(await old()).toEqual(legacy);
  expect(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),second))).toHaveLength(1);
});
