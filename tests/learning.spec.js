const {test,expect}=require('@playwright/test');
const {persisted}=require('./study-storage.cjs');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const ready=async page=>{
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
};
const learn=page=>button(page,'Aprender · Armonía').click();
const lesson=page=>page.getByRole('dialog',{name:'Aprender · Armonía'});
const state=page=>page.getByLabel('Estado de práctica');
const openProgress=page=>button(page,'Mi progreso').click();
const start=page=>button(page,'Practicar a mi ritmo').click();
const byHand=page=>page.getByLabel('Mano del historial');
const coach=page=>page.getByLabel('Plan de estudio');

// Use the three actual editions with known layout discrepancies. Mark each
// written position as skipped in a disposable legacy profile, then reconcile
// the count reported by the reader with the practice map after rendering.
for(const id of ['chopin-nocturne-b108','debussy-clair-de-lune','schumann-presque-trop-serieux-op15-10']){
  test('uncertain score locations stay outside the diagnosis · '+id,async({page})=>{
    const item=require('../lib/shelf.json').find(s=>s.id===id);
    const zip=await require('jszip').loadAsync(require('node:fs').readFileSync('public'+item.volume));
    globalThis.DOMParser=require('linkedom').DOMParser;
    const {parseMusicXML}=await import('../lib/musicxml.js');
    const {inferHands}=await import('../lib/hands.mjs');
    const score=parseMusicXML(await zip.file(item.path).async('string'));
    const total=item.report.positions;
    const context={mapping:inferHands(score.staffChannels),mode:'both',
      region:{start:0,end:score.totalBeats,label:'Todas las posiciones escritas'}};
    const record={id:'written',context,startedAt:1,updatedAt:2,status:'completed',accepted:[],index:total,
      outcomes:Array.from({length:total},()=>({status:'skipped',pitches:[],errors:0})),
      summary:{total,reached:total,solved:0,clean:0,errors:0,skipped:total,trouble:[]}};
    await page.addInitScript(({key,record})=>localStorage.setItem(key,JSON.stringify({version:1,attempts:[record]})),
      {key:'piano-attempts:v1:'+item.hash,record});
    await ready(page);await button(page,'Biblioteca').click();
    await page.getByTestId('score-'+id).getByRole('button',{name:/^Detalles de /}).click();
    await expect(page.locator('.edition-results')).toContainText('posiciones vinculadas');
    const counts=(await page.locator('.edition-results').innerText()).match(/(\d+) de (\d+) posiciones vinculadas/);
    expect(+counts[2]).toBe(total);
    await button(page,'Abrir en el atril').click();
    await expect(page.locator('.work-title h1')).toHaveText(item.title);
    await expect(page.getByRole('dialog',{name:'Biblioteca',exact:true})).toBeHidden();
    await openProgress(page);
    await expect(coach(page)).toContainText('por incertidumbre o falta de vínculo único');
    const excluded=Number((await coach(page).innerText()).match(/vínculo único · (\d+)/)[1]);
    console.log(id,'excluded',excluded,'reader warnings',total-Number(counts[1]));
    expect(excluded).toBeGreaterThanOrEqual(total-Number(counts[1]));
    expect(excluded).toBeLessThan(total/2);
    await expect(coach(page)).toContainText('0 de '+(total-excluded)+' posiciones limpias');
  });
}

test('interrupted practice write restores one partial chord on reload',async({page})=>{
  await ready(page);
  await button(page,'Mano derecha').click();
  await start(page);
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(value){
      const req=put.apply(this,arguments);
      if(this.name==='rows' && value.id?.startsWith('piano-attempts:'))req.onsuccess=()=>this.transaction.abort();
      return req;
    };
  });
  await page.keyboard.press('a');
  await expect(page.getByRole('alert').filter({hasText:'Escritura pendiente'})).toBeVisible();
  await page.reload();
  await button(page,'Retomar práctica').click();
  await expect(state(page)).toContainText('Esperado: Mi4 · Sol4');
  await page.reload();
  await button(page,'Retomar práctica').click();
  await expect(state(page)).toContainText('Esperado: Mi4 · Sol4');
  const raw=Object.values(await persisted(page,'piano-attempts:'));
  expect(JSON.parse(raw[0]).attempts).toHaveLength(1);
});

test('Bach selection, hand, zoom, scroll and stored state survive a local music lesson',async({page})=>{
  await ready(page);
  await page.getByLabel('Abrir MusicXML',{exact:true}).setInputFiles('tests/fixtures/real/JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml');
  await expect(page.getByTestId('score-info')).toContainText('35 compases');
  await button(page,'Mano derecha').click();
  await page.getByLabel('Zoom',{exact:true}).selectOption('115');
  await page.locator('.map-track button').nth(8).click();
  await expect(page.locator('.region-strip')).toContainText('Compás 9');
  const head=page.locator('[data-note-location^="8/"]').first();
  await head.click({button:'right'});
  const view=()=>page.getByLabel('Área de lectura').evaluate(el=>[el.scrollTop,el.scrollLeft]);
  const before=await view();
  const saved=await persisted(page,'piano-session:');
  await page.getByRole('menu').getByText('Explorar selección').click();
  await expect(lesson(page)).toContainText('Compás 9');
  await button(page,'Escuchar pasaje').click();
  await button(page,'Oír las dos voces').click();
  await button(page,'Si sube y Fa baja').click();
  await page.keyboard.press('j');await page.keyboard.press('k');
  await expect(lesson(page).locator('[aria-live="polite"]')).toContainText('Si4 · Do5');
  await lesson(page).screenshot({path:'../../outputs/armonia10.png'});
  await page.keyboard.press('Escape');
  await expect(lesson(page)).toBeHidden();
  await expect(head).toHaveAttribute('data-selected','');
  expect(await view()).toEqual(before);
  await expect(page.getByLabel('Zoom',{exact:true})).toHaveValue('115');
  expect(await persisted(page,'piano-session:')).toEqual(saved);
  expect(await persisted(page,'piano-attempts:')).toEqual({});
  await button(page,'▶ Reproducir').click();
  await expect(button(page,'Pausar')).toBeVisible();
});

test('practice is suspended while a free keyboard is open, including held keys',async({page})=>{
  await ready(page);
  await button(page,'Mano derecha').click();await start(page);
  await page.keyboard.down('a');
  await expect(state(page)).toContainText('Esperado: Mi4 · Sol4');
  await learn(page);await page.keyboard.up('a');
  await button(page,'Sin partitura').click();
  await page.keyboard.press('w');await page.keyboard.press('d');
  await expect(lesson(page)).toContainText('Teclado libre');
  await button(page,'Volver al atril').click();
  await expect(state(page)).toContainText('Esperado: Mi4 · Sol4');
  await page.keyboard.press('d');await page.keyboard.press('g');
  await expect(state(page)).toContainText('1 /');
  await button(page,'Terminar práctica').click();
  await openProgress(page);
  await expect(coach(page)).toContainText('1 de 1 posiciones limpias');
  await expect(page.getByLabel('Intentos de práctica').locator('li')).toHaveCount(1);
});

test('practice evidence, hand and type filters, dismiss, restore and prepare a review without autoplay',async({page})=>{
  await ready(page);
  await button(page,'Mano derecha').click();
  await page.getByLabel('Tempo',{exact:true}).fill('72');
  await start(page);await page.keyboard.press('w');
  await button(page,'Omitir posición').click();
  await button(page,'Terminar práctica').click();
  await page.reload();await expect(page.locator('[data-note-id]')).toHaveCount(22);
  await openProgress(page);
  await expect(coach(page)).toContainText('68 BPM');
  await byHand(page).selectOption('left');await expect(coach(page)).toContainText('Sin posiciones');
  await byHand(page).selectOption('right');
  await page.getByLabel('Tipo de práctica').selectOption('timed');
  await expect(coach(page)).toContainText('Sin posiciones');
  await page.getByLabel('Tipo de práctica').selectOption('free');
  await button(page,'Descartar').click();await expect(button(page,'Preparar repaso')).toHaveCount(0);
  await button(page,'Recuperar sugerencia').click();
  await button(page,'Ver evidencia').click();
  await expect(page.getByLabel('Evidencia del compás')).toContainText('1 tecla incorrecta · 1 omisión');
  await page.getByRole('dialog',{name:'Mi progreso'}).screenshot({path:'../../outputs/repaso10.png'});
  await button(page,'Preparar repaso').click();
  await expect(page.getByLabel('Tempo',{exact:true})).toHaveValue('68');
  await expect(page.locator('.region-strip')).toContainText('Compás 1');
  await expect(state(page)).toHaveCount(0);
  await expect(button(page,'▶ Reproducir')).toBeVisible();
});

test('timed omissions generate a traceable tempo goal and a bounded passage',async({page})=>{
  await ready(page);await button(page,'Mano derecha').click();
  await page.locator('.map-track button').first().click();
  await page.getByLabel('Tempo',{exact:true}).fill('120');
  await button(page,'A tempo').click();
  await button(page,'Empezar a tempo').click();
  await expect(page.locator('.take-stats')).toBeVisible();
  await page.keyboard.press('Escape');await openProgress(page);
  await expect(coach(page)).toContainText('116 BPM');
  await button(page,'Ver evidencia').click();
  await expect(page.getByLabel('Evidencia del compás')).toContainText('A tempo · 120 BPM');
  await button(page,'Preparar repaso').click();
  await expect(page.getByLabel('Tempo',{exact:true})).toHaveValue('116');
});

for(const width of [390,768,1024])test('lesson and progress fit the screen at '+width,async({page})=>{
  await page.setViewportSize({width,height:844});await ready(page);
  if(!await button(page,'Aprender · Armonía').isVisible()) await button(page,'Pasaje').click();
  await learn(page);
  const check=async()=>expect(await page.locator('dialog[open] .dialog-body').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThan(3);
  await check();
  if(width===390)await lesson(page).screenshot({path:'../../outputs/armonia390.png'});
  await button(page,'Volver al atril').click();
  if(await button(page,'Cerrar pasaje').isVisible())await button(page,'Cerrar pasaje').click();
  await start(page);await button(page,'Omitir posición').click();await button(page,'Terminar práctica').click();
  await openProgress(page);await button(page,'Ver evidencia').click();await check();
});
