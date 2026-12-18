const {test,expect,chromium}=require('@playwright/test');
const {readFileSync}=require('node:fs');
const {persisted}=require('./study-storage.cjs');
const btn=(page,name)=>page.getByRole('button',{name,exact:true});
const library=async page=>btn(page,'Biblioteca').click();
const open=async(page,id)=>btn(page.getByTestId('score-'+id),'Abrir partitura').click();
const ready=async page=>{
  await page.goto('/');
  await expect(page.locator('[data-note-id]').first()).toBeVisible();
  await expect(page.getByText('Abriendo partitura…')).toHaveCount(0);
};
const prepare=async page=>{
  await library(page);
  await btn(page,'Sin conexión').click();
  await btn(page,'Preparar este equipo').click();
  await expect(page.getByRole('heading',{name:'Tu atril está listo'})).toBeVisible({timeout:40000});
};
test.setTimeout(120000);
test('a fresh browser process boots offline, plays a volume, saves study and backs up without a network',async({baseURL})=>{
  test.setTimeout(240000);
  // Nested per-test paths can exceed Windows' IndexedDB path budget.
  const path=require('node:path');
  const root=path.resolve('test-results');
  require('node:fs').mkdirSync(root,{recursive:true});
  const dir=require('node:fs').mkdtempSync(path.join(root,'edge-'));
  const start=()=>chromium.launchPersistentContext(dir,{channel:'msedge',baseURL,acceptDownloads:true,viewport:{width:1180,height:840}});
  let ctx=await start();
  try{
    let page=await ctx.newPage();
    await ready(page);
    await prepare(page);
    await expect(btn(page,'Ver disponibles (88)')).toBeVisible();
    await page.locator('dialog[open]').screenshot({path:'test-results/viaje.png'});
    await page.close();
    await ctx.close();
    ctx=await start();
    await ctx.setOffline(true);
    page=await ctx.newPage();
    await ready(page);
    await library(page);
    await btn(page,'Atril preparado').click();
    await btn(page,'Ver disponibles (88)').click();
    await expect(page.locator('.score-catalog li')).toHaveCount(88);
    await expect(page.getByTestId('score-bach')).toHaveCount(0);
    await open(page,'chopin-nocturne-op9-2');
    await expect(page.locator('.work-title h1')).toContainText('Nocturno');
    await btn(page,'▶ Reproducir').click();
    await expect.poll(async()=>parseFloat(await page.getByLabel('Posición de reproducción').textContent())).toBeGreaterThan(0);
    await btn(page,'Pausar').click();
    await btn(page,'Mano derecha').click();
    await page.locator('[data-note-id]').first().click();
    await page.getByLabel('Nombre de marcador o región').fill('Vuelo');
    await btn(page,'Crear marcador').click();
    await expect(btn(page,'◆ Vuelo')).toBeVisible();
    await btn(page,'Practicar a mi ritmo').click();
    await btn(page,'Omitir posición').click();
    await btn(page,'Terminar práctica').click();
    await page.reload();
    await expect(btn(page,'◆ Vuelo')).toBeVisible();
    await expect(btn(page,'Mano derecha')).toHaveAttribute('aria-pressed','true');
    await library(page);
    await btn(page,'Respaldo').click();
    await expect(page.locator('[data-count=attempts]')).toHaveText('1');
    await btn(page,'Exportar todo').click();
    await expect(page.getByText(/Copia verificada/)).toBeVisible();
    const pending=page.waitForEvent('download');
    await page.getByRole('button',{name:/Descargar Piano-/}).click();
    expect(readFileSync(await (await pending).path()).includes('Vuelo')).toBeTruthy();
    await page.bringToFront();
    await ctx.setOffline(false);
    await page.reload();
    await expect(btn(page,'◆ Vuelo')).toBeVisible();
    await library(page);
    await btn(page,'Atril preparado').click();
    await btn(page,'Quitar descarga').click();
    await btn(page,'Confirmar quitar descarga').click();
    await expect(btn(page,'Preparar este equipo')).toBeVisible();
    expect(await page.evaluate(()=>caches.keys())).toEqual([]);
    await expect(btn(page,'Preparar este equipo')).toBeEnabled({timeout:95000});
    expect(await page.evaluate(()=>navigator.serviceWorker.getRegistrations().then(rs=>rs.length))).toBe(0);
    await page.reload();
    await expect(btn(page,'◆ Vuelo')).toBeVisible();
    expect(await page.evaluate(()=>caches.keys())).toEqual([]);
  }finally{
    await ctx.close();
    if(path.dirname(dir)===root&&path.basename(dir).startsWith('edge-')){
      require('node:fs').rmSync(dir,{recursive:true,force:true,maxRetries:4});
    }
  }
});
test('opt-in only, cached external score and private XML stay outside the service worker cache',async({page,context,baseURL})=>{
  await ready(page);
  expect(await page.evaluate(()=>navigator.serviceWorker.getRegistrations().then(rs=>rs.length))).toBe(0);
  await page.route('https://raw.githubusercontent.com/**',r=>r.fulfill({body:readFileSync('tests/fixtures/real/JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml'),contentType:'application/xml'}));
  await library(page);
  await open(page,'bach');
  await expect(page.getByTestId('score-info')).toContainText('35 compases');
  await expect(page.getByText('Abriendo partitura…')).toHaveCount(0);
  await expect(page.getByLabel('Abrir MusicXML',{exact:true})).toBeEnabled();
  const xml=readFileSync('public/demo.musicxml','utf8').replaceAll('Ejemplo original','Edición privada');
  await page.getByLabel('Abrir MusicXML',{exact:true}).setInputFiles({name:'personal.musicxml',mimeType:'application/xml',buffer:Buffer.from(xml)});
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
  await prepare(page);
  await expect(btn(page,'Ver disponibles (90)')).toBeVisible();
  const urls=await page.evaluate(async()=>Promise.all((await caches.keys()).map(async key=>(await (await caches.open(key)).keys()).map(r=>r.url))));
  expect(urls.flat().every(u=>u.startsWith(baseURL+'/')&&!u.includes('?')&&!u.includes('personal'))).toBeTruthy();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
  await library(page);
  await open(page,'bach');
  await expect(page.getByTestId('score-info')).toContainText('35 compases');
  await expect(page.locator('[data-note-id]').first()).toBeVisible();
  expect((await persisted(page,'piano-library:last'))['piano-library:last']).toBe('bach');
});
test('a missing offline file is reported and removal protects unrelated caches',async({page})=>{
  await ready(page);
  await page.evaluate(()=>caches.open('otra-app'));
  await prepare(page);
  await page.evaluate(async()=>{
    const name=(await caches.keys()).find(n=>n.startsWith('piano-atril-v1-'));
    await (await caches.open(name)).delete('/piano-detector.mjs');
    window.dispatchEvent(new Event('focus'));
  });
  await expect(page.getByText(/descarga está incompleta/)).toBeVisible();
  await btn(page,'Quitar descarga').click();
  await btn(page,'Confirmar quitar descarga').click();
  await expect(btn(page,'Preparar este equipo')).toBeEnabled();
  expect(await page.evaluate(()=>caches.keys())).toEqual(['otra-app']);
});
for(const [width,height] of [[390,844],[768,1024],[1024,768]]){
  test('travel controls fit touch screen '+width,async({page})=>{
    await page.setViewportSize({width,height});
    await ready(page);
    await library(page);
    await btn(page,'Sin conexión').click();
    await expect(btn(page,'Preparar este equipo')).toBeVisible();
    expect(await page.locator('.dialog-body').first().evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThan(3);
    await page.locator('dialog[open]').screenshot({path:'test-results/viaje-'+width+'.png'});
    await page.keyboard.press('Escape');
    await expect(btn(page,'Biblioteca')).toBeFocused();
  });
}
