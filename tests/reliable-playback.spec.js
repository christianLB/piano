const {test,expect}=require('@playwright/test');

test('repeat pass rewinds the displayed cursor and retains tied attacks', async ({page}) => {
  await page.addInitScript(() => {
    window.audioStarts=[];
    const create=AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator=function(...args){
      const oscillator=create.apply(this,args);
      const start=oscillator.start.bind(oscillator);
      oscillator.start=time=>{window.audioStarts.push(time);return start(time);};
      return oscillator;
    };
  });
  await page.goto('/');
  await expect(page.locator('[data-note-id]').first()).toBeVisible({timeout:60000});
  await page.getByLabel('Abrir MusicXML', {exact:true}).setInputFiles('tests/fixtures/repeat-tempo.musicxml');
  await expect(page.getByText(/4 compases · 3 notas/)).toBeVisible();
  await expect(page.locator('[data-note-id]')).toHaveCount(4);
  // Read pass, attack and cursor in the same frame. A later boundingBox call
  // can land in the second ending when another page is rendering concurrently.
  await page.evaluate(() => {
    const observe = () => {
      const pass = document.querySelector('[aria-label="Pasada"]');
      const repeated = document.querySelector('[data-note-id^="m/1/"][data-sounding]');
      if (pass?.textContent === 'Pasada 2' && repeated) {
        const cursor = document.querySelector('#score-display img');
        window.repeatDistance = Math.abs(cursor.getBoundingClientRect().x - repeated.getBoundingClientRect().x);
      } else requestAnimationFrame(observe);
    };
    requestAnimationFrame(observe);
  });
  await page.getByRole('button',{name:'▶ Reproducir'}).click();
  await page.waitForFunction(() => Number.isFinite(window.repeatDistance), null, {timeout:8000});
  expect(await page.evaluate(() => window.repeatDistance)).toBeLessThan(20);
  await expect(page.getByRole('button',{name:'▶ Reproducir'})).toBeVisible({timeout:8000});
  expect(await page.evaluate(()=>window.audioStarts.length)).toBe(3);
  await expect(page.getByLabel('Posición de reproducción')).toHaveText('3.5 / 3.5 pulsos');
});

test('loop boundaries use contiguous audio times', async ({page}) => {
  await page.addInitScript(() => {
    window.audioStarts=[];
    const create=AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator=function(...args){
      const oscillator=create.apply(this,args);
      const start=oscillator.start.bind(oscillator);
      oscillator.start=time=>{window.audioStarts.push(time);return start(time);};
      return oscillator;
    };
  });
  await page.goto('/');
  await expect(page.locator('[data-note-id]').first()).toBeVisible({timeout:60000});
  await page.getByLabel('Abrir MusicXML', {exact:true}).setInputFiles('tests/fixtures/repeat-tempo.musicxml');
  await expect(page.getByText(/4 compases · 3 notas/)).toBeVisible();
  await page.locator('[data-note-id]').first().click();
  await page.getByRole('button',{name:'Crear región',exact:true}).click();
  await page.getByRole('button',{name:'Practicar Región 1'}).click();
  await page.getByLabel('Repetir en bucle').check();
  await page.getByRole('button',{name:'▶ Reproducir'}).click();
  await expect.poll(()=>page.evaluate(()=>window.audioStarts.length)).toBeGreaterThanOrEqual(4);
  await page.getByRole('button',{name:'Pausar',exact:true}).click();
  const starts=await page.evaluate(()=>window.audioStarts);
  for(let i=1;i<4;i++) expect(starts[i]-starts[i-1]).toBeCloseTo(0.25,4);
});

for (const [file, measures] of [
  ['MuzioClementi_SonatinaOpus36No1_Part1.xml',38],
  ['JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml',35],
  ['Saltarello.xml',22],
  ['Dichterliebe01.xml',27],
]) {
  test('real score renders, plays and resumes: ' + file, async ({page}) => {
    test.setTimeout(90000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('[data-note-id]').first()).toBeVisible({timeout:60000});
    await page.getByLabel('Abrir MusicXML', {exact:true}).setInputFiles('tests/fixtures/real/' + file);
    await expect(page.getByTestId('score-info')).toContainText(measures + ' compases', {timeout:30000});
    await page.getByRole('button',{name:'▶ Reproducir'}).click();
    await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
    await page.waitForTimeout(400);
    await page.getByRole('button',{name:'Pausar',exact:true}).click();
    const paused=parseFloat(await page.getByLabel('Posición de reproducción').textContent());
    expect(paused).toBeGreaterThan(0);
    await page.getByRole('button',{name:'▶ Reproducir'}).click();
    await page.waitForTimeout(200);
    await page.getByRole('button',{name:'Pausar',exact:true}).click();
    expect(parseFloat(await page.getByLabel('Posición de reproducción').textContent())).toBeGreaterThanOrEqual(paused);
    expect(errors).toEqual([]);
  });
}
