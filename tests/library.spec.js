const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');

const external = [
  ['clementi', 38], ['bach', 35], ['mozart', 18], ['schumann', 27], ['saltarello', 22], ['clementi-3', 64, 1047],
];
const bundled = [
  ['mozart-k545', 73, 1271], ['moonlight', 69, 1183], ['chopin', 26, 600],
  ['melodie', 20, 256], ['arabesque', 33, 285], ['satie', 47, 289],
];
const ready = async page => {
  await page.goto('/');
  await expect(page.locator('[data-note-id]').first()).toBeVisible({timeout:60000});
  await expect(page.getByText('Abriendo partitura…')).toHaveCount(0);
};
const expand = async page => {
  const button = page.getByRole('button',{name:/^Biblioteca/});
  if (await button.getAttribute('aria-expanded') === 'false') await button.click();
};
test.beforeEach(async({page})=>{
  if (!process.env.LIVE_CATALOG) await page.route('https://raw.githubusercontent.com/**',async route=>{
    const file=route.request().url().split('/').at(-1);
    await route.fulfill({body:fs.readFileSync(path.join('tests/fixtures/real',file)),contentType:'application/xml'});
  });
});

for (const [collection, fixtures] of [['OSMD', external], ['Noctave', bundled]]) {
  test(`${collection} scores open from the visible library and play`, async ({page}) => {
    test.setTimeout(180000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await ready(page);
    for (const [id, count, heads] of fixtures) {
      await expand(page);
      const card = page.getByTestId('score-' + id);
      await card.getByRole('button', {name:'Abrir partitura', exact:true}).click();
      await expect(page.getByTestId('score-info')).toContainText(`${count} compases`, {timeout:30000});
      if (heads) await expect(page.locator('[data-note-location]')).toHaveCount(heads);
      await page.getByRole('button', {name:'▶ Reproducir'}).click();
      await expect.poll(async () => parseFloat(await page.getByLabel('Posición de reproducción').textContent())).toBeGreaterThan(0);
      await page.getByRole('button', {name:'Pausar', exact:true}).click();
    }
    expect(errors).toEqual([]);
  });
}

test('search, favorites, cached reopening and exact work resume',async({page,context})=>{
  await ready(page);
  await expand(page);
  await page.getByLabel('Buscar partituras').fill('clementi');
  await expect(page.locator('.score-catalog li')).toHaveCount(4);
  for(const id of ['clementi','clementi-3','clementi-sonatine-op36-1-2','clementi-sonatine-op36-1-3'])
    await expect(page.getByTestId('score-'+id)).toBeAttached();
  await page.getByLabel('Favorito Sonatina Op. 36 n.º 1 · I',{exact:true}).click();
  await page.getByTestId('score-clementi').getByRole('button',{name:'Abrir partitura'}).click();
  await expect(page.getByTestId('score-info')).toContainText('38 compases');
  await page.getByLabel('Ir al compás',{exact:true}).fill('8');
  await page.getByRole('button',{name:'Ir',exact:true}).click();
  await page.getByLabel('Tempo',{exact:true}).fill('65');
  await page.getByLabel('Zoom',{exact:true}).selectOption('85');
  await page.getByRole('button',{name:'Sonido y manos'}).click();
  await page.getByText('Escuchar un pentagrama concreto',{exact:true}).click();
  await page.getByLabel('Escuchar pentagrama').selectOption({index:1});
  await page.getByRole('button',{name:'Cerrar sonido y manos'}).click();
  const position=await page.getByLabel('Posición de reproducción').textContent();
  const channel=await page.getByLabel('Escuchar pentagrama').inputValue();
  await page.reload();
  await expect(page.getByTestId('score-info')).toContainText('38 compases',{timeout:60000});
  await expect(page.getByLabel('Tempo',{exact:true})).toHaveValue('65');
  await expect(page.getByLabel('Zoom',{exact:true})).toHaveValue('85');
  await expect(page.getByLabel('Escuchar pentagrama')).toHaveValue(channel);
  await expect(page.getByLabel('Posición de reproducción')).toHaveText(position);
  await expand(page);
  await page.getByRole('button',{name:'★ Favoritos',exact:true}).click();
  await expect(page.locator('.score-catalog li')).toHaveCount(1);
  await context.setOffline(true);
  await page.getByTestId('score-clementi').getByRole('button',{name:'Volver a abrir'}).click();
  await expect(page.getByTestId('score-info')).toContainText('38 compases');
  await expect(page.locator('main [role=alert]')).toHaveCount(0);
});

test('personal files survive reload and remain separate from other notebooks',async({page})=>{
  await ready(page);
  await page.getByLabel('Abrir MusicXML',{exact:true}).setInputFiles('tests/fixtures/repeat-tempo.musicxml');
  await expect(page.getByTestId('score-info')).toContainText('4 compases · 3 notas');
  await page.locator('[data-note-id]').first().click();
  await page.getByLabel('Nombre de marcador o región').fill('Personal');
  await page.getByRole('button',{name:'Crear marcador',exact:true}).click();
  await page.reload();
  await expect(page.getByRole('button',{name:'◆ Personal'})).toBeVisible({timeout:60000});
  await expand(page);
  await page.getByTestId('score-demo').getByRole('button',{name:'Abrir partitura'}).click();
  await expect(page.getByTestId('score-info')).toContainText('22 notas');
  await expect(page.getByRole('button',{name:'◆ Personal'})).toHaveCount(0);
});

test('practice plan, target tempo, status and backup round-trip',async({page})=>{
  await ready(page);
  await page.getByRole('button',{name:'Cuaderno',exact:true}).click();
  await page.getByText('Crear región por compases',{exact:true}).click();
  await page.getByLabel('Compás inicial',{exact:true}).fill('2');
  await page.getByLabel('Compás final',{exact:true}).fill('3');
  await page.getByLabel('Nombre de región por compases').fill('Frase central');
  await page.getByRole('button',{name:'Guardar región',exact:true}).click();
  await page.getByLabel('Estado de Frase central').selectOption('working');
  await page.getByRole('button',{name:'Objetivo y notas de Frase central'}).click();
  await page.getByLabel('Tempo objetivo de Frase central').fill('72');
  await page.getByLabel('Notas de Frase central',{exact:true}).fill('Equilibrar el bajo');
  await page.getByRole('button',{name:'Guardar objetivo'}).click();
  await page.getByRole('button',{name:'Practicar Frase central'}).click();
  await expect(page.getByText('Frase central · 4–12 pulsos')).toBeVisible();
  await expect(page.getByLabel('Tempo',{exact:true})).toHaveValue('72');
  await page.getByLabel('Repetir en bucle').check();
  await page.reload();
  await expect(page.getByLabel('Estado de Frase central')).toHaveValue('working',{timeout:60000});
  await expect(page.getByLabel('Repetir en bucle')).toBeChecked();
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Exportar cuaderno'}).click();
  const download=await downloadPromise;
  const bytes=fs.readFileSync(await download.path());
  expect(JSON.parse(bytes).records[0].notes).toBe('Equilibrar el bajo');
  await page.getByLabel('Eliminar Frase central').click();
  await page.getByLabel('Importar cuaderno',{exact:true}).setInputFiles({name:'cuaderno.json',mimeType:'application/json',buffer:bytes});
  await expect(page.getByLabel('Estado de Frase central')).toHaveValue('working');
  await page.getByLabel('Importar cuaderno',{exact:true}).setInputFiles({name:'cuaderno.json',mimeType:'application/json',buffer:bytes});
  await expect(page.getByRole('button',{name:'Practicar Frase central'})).toHaveCount(1);
  await page.getByLabel('Estado de Frase central').selectOption('ready');
  await expect(page.getByText('1 / 1 regiones listas',{exact:true})).toBeVisible();
  const wrong={...JSON.parse(bytes),scoreKey:'wrong'};
  await page.getByLabel('Importar cuaderno',{exact:true}).setInputFiles({name:'cuaderno.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(wrong))});
  await expect(page.locator('main [role=alert]')).toContainText('otra partitura');
  await expect(page.getByLabel('Estado de Frase central')).toHaveValue('ready');
});

test('a staff solo produces only its own oscillator attacks',async({page})=>{
  await page.addInitScript(()=>{
    window.pitches=[];
    const create=AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator=function(...args){
      const osc=create.apply(this,args), schedule=osc.frequency.setValueAtTime.bind(osc.frequency);
      osc.frequency.setValueAtTime=(value,time)=>{window.pitches.push(value);return schedule(value,time);};return osc;
    };
  });
  await ready(page);
  await page.getByRole('button',{name:'Sonido y manos'}).click();
  await page.getByText('Escuchar un pentagrama concreto',{exact:true}).click();
  await page.getByLabel('Escuchar pentagrama').selectOption('P1/2');
  await page.getByRole('button',{name:'Cerrar sonido y manos'}).click();
  await page.getByLabel('Tempo',{exact:true}).fill('220');
  await page.getByRole('button',{name:'▶ Reproducir'}).click();
  await expect(page.getByRole('button',{name:'▶ Reproducir'})).toBeVisible({timeout:10000});
  const pitches=await page.evaluate(()=>window.pitches);
  expect(pitches.length).toBe(6);
  expect(Math.max(...pitches)).toBeLessThan(262);
});

test('failed source request leaves current work usable and mobile layout fits',async({page})=>{
  await ready(page);
  await expand(page);
  await page.route('**/Saltarello.xml',route=>route.abort());
  await page.getByTestId('score-saltarello').getByRole('button',{name:'Abrir partitura'}).click();
  await expect(page.locator('main [role=alert]')).toContainText('No pude abrir Saltarello');
  await expect(page.getByTestId('score-info')).toContainText('22 notas');
  await page.getByRole('button',{name:'Cerrar biblioteca'}).click();
  await page.getByRole('button',{name:'▶ Reproducir'}).click();
  await page.getByRole('button',{name:'Pausar',exact:true}).click();
  await page.setViewportSize({width:390,height:844});
  await expand(page);
  await expect(page.getByTestId('score-demo')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({path:'test-results/library-mobile.png',fullPage:true});
});

test('changed remote content is rejected before it can replace the current score',async({page})=>{
  await ready(page);
  await expand(page);
  await page.route('**/Saltarello.xml',route=>route.fulfill({body:fs.readFileSync('public/demo.musicxml'),contentType:'application/xml'}));
  await page.getByTestId('score-saltarello').getByRole('button',{name:'Abrir partitura'}).click();
  await expect(page.locator('main [role=alert]')).toContainText('La fuente cambió');
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
});

test('unrenderable XML reports the problem and the library recovers',async({page})=>{
  await ready(page);
  const invalid=fs.readFileSync('tests/fixtures/repeat-tempo.musicxml','utf8').replace(/<direction-type>[\s\S]*?<\/direction-type>/g,'');
  await page.getByLabel('Abrir MusicXML',{exact:true}).setInputFiles({name:'incompleto.xml',mimeType:'application/xml',buffer:Buffer.from(invalid)});
  await expect(page.locator('main [role=alert]')).toContainText('El lector no pudo representar');
  await expect(page.getByRole('button',{name:'▶ Reproducir'})).toBeDisabled();
  await expand(page);
  await page.getByTestId('score-demo').getByRole('button',{name:'Abrir partitura'}).click();
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
  await expect(page.locator('main [role=alert]')).toHaveCount(0);
});

test('library visual baseline on desktop and mobile',async({page})=>{
  await ready(page);
  await expand(page);
  await page.evaluate(()=>window.scrollTo(0,0));
  await expect(page).toHaveScreenshot('library-desktop.png',{maxDiffPixelRatio:0.002});
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole('region',{name:'Biblioteca de partituras'})).toHaveScreenshot('library-mobile.png',{maxDiffPixelRatio:0.002});
});
