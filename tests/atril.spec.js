const { test, expect } = require('@playwright/test');

const button = (page, name) => page.getByRole('button', { name, exact: true });
const bar = (page, n) => page.locator('.map-track button').nth(n - 1);
const start = page => button(page, 'Practicar a mi ritmo').click();
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
  await expect(page.locator('.passage-panel')).toBeVisible();
});

test('range drag, expansion, hand and tempo survive a trip to the library', async ({page}) => {
  await bar(page, 3).dragTo(bar(page, 2));
  await expect(page.locator('.region-strip')).toContainText('Compases 2–3');
  await expect(page.locator('.passage-shade div')).toHaveCount(2);
  await button(page, '+1 antes').click();
  await button(page, '+1 después').click();
  await button(page, 'Mano derecha').click();
  await page.getByLabel('Tempo', { exact: true }).fill('66');
  await page.getByRole('button', {name:/Guardar pasaje/}).click();
  await expect(page.locator('.saved-passage')).toContainText('Mano derecha · 66 BPM');
  await button(page, 'Toda la obra').click();
  await button(page, 'Mano izquierda').click();
  await page.getByLabel('Tempo', { exact: true }).fill('97');
  await page.reload();
  await page.locator('.saved-passage').click();
  await expect(button(page,'Mano derecha')).toHaveAttribute('aria-pressed','true');
  await expect(page.getByLabel('Tempo',{ exact: true })).toHaveValue('66');
  await expect(page.locator('.region-strip')).toContainText('Compases 1–4');
  await button(page, 'Biblioteca').click();
  await page.getByTestId('score-satie').getByRole('button',{name:'Abrir partitura'}).click();
  await expect(page.locator('.map-track button')).toHaveCount(47);
  await expect(page.locator('.saved-passage')).toHaveCount(0);
});

test('drag on staff, shade follows zoom, focus and a later system', async ({page}) => {
  await button(page, 'Biblioteca').click();
  await page.getByTestId('score-mozart-k545').getByRole('button',{name:'Abrir partitura'}).click();
  await expect(page.locator('.map-track button')).toHaveCount(73);
  await page.getByLabel('Seleccionar', {exact:true}).selectOption('pasaje');
  const head = n => page.locator('[data-note-location^="' + n + '/0/"]').first();
  await head(0).dragTo(head(1));
  await expect(page.locator('.region-strip')).toContainText('Compases 1–2');
  await page.getByLabel('Zoom').selectOption('115');
  await expect.poll(async () => {
    const box = await page.locator('.passage-shade div').first().boundingBox();
    const note = await head(0).boundingBox();
    return note.x > box.x && note.x < box.x + box.width && note.y > box.y && note.y < box.y + box.height;
  }).toBe(true);
  await button(page,'Modo enfoque').click();
  await expect(page.locator('.measure-map')).not.toBeVisible();
  await page.keyboard.press('Escape');
  await bar(page, 56).click();
  await expect(head(55)).toBeInViewport();
  await expect(page.locator('.region-strip')).toContainText('Compás 56');
  await button(page, 'Mano izquierda').click();
  await start(page);
  await expect(page.locator('[data-expected]').first()).toHaveAttribute('data-note-location',/^55\/1\//);
});

test('echo plays the lead and guide once and moves the cursor silently on the return', async ({page}) => {
  await bar(page, 2).click();
  await page.getByLabel('Entrar un compás antes').check();
  await page.getByLabel(/Eco ·/).check();
  await page.getByLabel('Tempo',{exact:true}).fill('220');
  await page.evaluate(() => {
    window.attacks = 0;
    const original = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function() { window.attacks++; return original.call(this); };
  });
  await button(page, '▶ Reproducir').click();
  await expect(page.locator('[data-sounding]').first()).toHaveAttribute('data-note-location', /^0\//);
  await expect(page.locator('.echo-state')).toHaveText('Tu turno');
  await expect(page.locator('[data-sounding]')).toHaveCount(0);
  await button(page, 'Pausar').click();
  await button(page, '▶ Reproducir').click();
  await expect(page.locator('.echo-state')).toHaveText('Tu turno');
  await expect(button(page, '▶ Reproducir')).toBeVisible();
  expect(await page.evaluate(()=>window.attacks)).toBe(14);
  await expect(page.getByLabel('Posición de reproducción')).toHaveText('8.0 / 16 pulsos');
});

test('three clean rounds grow the passage, mistakes lower the guide tempo and flag review', async ({page}) => {
  await bar(page, 2).click();
  await button(page, 'Mano derecha').click();
  await page.getByLabel('Ajustar tempo de escucha').check();
  await page.getByLabel('Sumar el siguiente compás').check();
  await page.getByLabel('Tempo',{exact:true}).fill('72');
  await start(page);
  const status = page.getByLabel('Estado de práctica');
  for (let i=0; i<3; i++) {
    await expect(status).toContainText('Racha ' + i + '/3');
    for (const key of ['g','h','j','k']) await page.keyboard.press(key);
  }
  await expect(status).toContainText('Guía 76 BPM');
  await expect(page.locator('.region-strip')).toContainText('Compases 2–3');
  await page.keyboard.press('a');
  await page.keyboard.press('s');
  await expect(bar(page,2)).toHaveAttribute('aria-label',/2 errores/);
  const length = Number((await status.textContent()).match(/0 \/ (\d+) posiciones/)[1]);
  for(let i=0; i<length; i++) await button(page, 'Omitir posición').click();
  await expect(status).toContainText('Guía 72 BPM');
  await button(page,'Terminar práctica').click();
  await page.locator('.review-bar').click();
  await expect(page.locator('[data-expected]').first()).toHaveAttribute('data-note-location',/^1\//);
});

test('suggestions respect pinned digits and a personal mark survives zoom and reload', async ({page}) => {
  await bar(page, 2).click();
  await button(page, 'Mano derecha').click();
  await button(page,'Sugerir digitación').click();
  await page.getByLabel('Fijar dedo en Sol4').selectOption('1');
  await expect(page.locator('.digit-path')).toHaveCount(2);
  await page.locator('.digit-path').first().click();
  await expect(page.locator('.personal-finger')).toHaveCount(4);
  await expect(page.getByRole('img',{name:'Dedo 1 en Sol4'})).toBeVisible();
  const head = page.locator('[data-note-location^="1/0/"]').first();
  await head.click({button:'right'});
  await page.getByRole('menu').getByRole('button',{name:'Anotar'}).click();
  await page.getByLabel('Nombre o recordatorio').fill('Soltar');
  await button(page,'Guardar anotación').click();
  await page.reload();
  await expect(page.getByRole('img',{name:'Anotación Soltar'})).toBeVisible();
  await page.getByLabel('Zoom').selectOption('130');
  await expect.poll(async () => {
    const mark = await page.locator('.score-mark').boundingBox();
    const note = await head.boundingBox();
    return Math.abs(mark.x + mark.width/2 - note.x - note.width/2);
  }).toBeLessThan(1);
  await button(page,'Sugerir digitación').click();
  await expect(page.getByLabel('Fijar dedo en Sol4')).toBeDisabled();
});

test('narrow screen can mark a bar, close its drawer and play', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('.passage-panel')).not.toBeVisible();
  await bar(page, 2).click();
  await button(page,'Pasaje').click();
  await button(page,'Cerrar pasaje').click();
  await expect(button(page,'▶ Reproducir')).toBeInViewport();
  await start(page);
  await expect(page.locator('[data-expected]').first()).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
});
const openings = [
  ['mozart-k545', [72], [60]],
  ['moonlight', [56], [37,49]],
  ['chopin', [59], [55,59,64]],
  ['melodie', [76], [60]],
  ['arabesque', [69], [57,60,64]],
  ['satie', [78], [43]],
  ['clementi-3', [79], [64]],
];
for (const [id,right,left] of openings) {
  test(id + ' starts on the correct pitches in each hand and keeps its cursor visible', async ({page}) => {
    if (id === 'clementi-3' && !process.env.LIVE_CATALOG) {
      await page.route('**/MuzioClementi_SonatinaOpus36No3_Part1.xml', route =>
        route.fulfill({ path: 'tests/fixtures/real/MuzioClementi_SonatinaOpus36No3_Part1.xml' }));
    }
    await button(page, 'Biblioteca').click();
    await page.getByTestId('score-' + id).getByRole('button',{name:'Abrir partitura'}).click();
    await expect(page.getByRole('dialog',{name:'Biblioteca',exact:true})).not.toBeVisible({timeout:30000});
    for (const [label,pitches] of [['derecha',right],['izquierda',left]]) {
      await button(page, 'Mano ' + label).click();
      await start(page);
      const notes = page.locator('[data-expected]');
      await expect.poll(() => notes.evaluateAll(items =>
        [...new Set(items.map(item => Number(item.dataset.noteLocation.split('/').at(-1))))].sort((a,b)=>a-b)
      )).toEqual(pitches);
      await expect(page.getByRole('img',{name:'Cursor de práctica'})).toBeInViewport();
      await button(page,'Terminar práctica').click();
    }
  });
}
