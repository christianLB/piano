const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');

async function openScore(page) {
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
  await expect(page.locator('#score-display')).toHaveAttribute('aria-busy', 'false');
}

test('hover names the written note above its notehead and preserves selection', async ({ page }) => {
  await openScore(page);
  const note = page.locator('[data-note-name="Do4"]').first();
  await note.hover();
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toHaveText('Do4');
  const label = await tooltip.boundingBox({ timeout: 2500 }), head = await note.boundingBox();
  expect(label.y + label.height).toBeLessThan(head.y);
  await note.click();
  await expect(page.getByLabel('Selección', { exact: true })).toHaveText('1 seleccionados');
  await page.getByRole('button', { name: 'Teclado virtual' }).hover();
  await expect(tooltip).toHaveCount(0);
  const xml = readFileSync('public/demo.musicxml', 'utf8')
    .replace('<step>D</step><octave>4</octave>', '<step>D</step><alter>-1</alter><octave>4</octave>');
  await page.getByLabel('Abrir MusicXML', { exact: true }).setInputFiles({
    name: 'bemol.musicxml', mimeType: 'application/xml', buffer: Buffer.from(xml),
  });
  await page.locator('[data-note-name="Re♭4"]').hover();
  await expect(tooltip).toHaveText('Re♭4');
});

test('repeats light the written note for the current pass, including tied continuations', async ({ page }) => {
  await openScore(page);
  await page.getByLabel('Abrir MusicXML', { exact: true }).setInputFiles('tests/fixtures/repeat-tempo.musicxml');
  await expect(page.locator('[data-note-id]')).toHaveCount(4);
  await page.getByLabel('Tempo', { exact: true }).fill('40');
  await page.getByRole('button', { name: '▶ Reproducir' }).click();
  const sounding = page.locator('[data-sounding]');
  await expect(sounding).toHaveAttribute('data-note-name', 'Do4');
  await expect(sounding).toHaveAttribute('data-note-location', /^1\//);
  await expect(sounding).toHaveAttribute('data-note-location', /^2\//);
  await expect(page.getByLabel('Pasada')).toHaveText('Pasada 2');
  await expect(sounding).toHaveAttribute('data-note-location', /^1\//);
  await expect(sounding).toHaveAttribute('data-note-location', /^3\//);
});

test('only the notes that sound are marked and pausing clears the marks', async ({ page }) => {
  await openScore(page);
  await page.getByLabel('Tempo', { exact: true }).fill('35');
  await page.getByRole('button', { name: 'Mano derecha' }).click();
  await page.getByRole('button', { name: '▶ Reproducir' }).click();
  const sounding = page.locator('[data-sounding]');
  await expect(sounding).toHaveCount(3);
  expect(await sounding.evaluateAll(notes => notes.map(note => note.dataset.noteName).sort()))
    .toEqual(['Do4', 'Mi4', 'Sol4']);
  await expect(page.locator('[data-hand=left][data-sounding]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await expect(sounding).toHaveCount(0);
});

test('virtual keyboard plays a chord, changes octave and releases pressed notes', async ({ page }) => {
  await page.addInitScript(() => {
    window.pitches = [];
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const node = create.call(this);
      const setFrequency = node.frequency.setValueAtTime.bind(node.frequency);
      let frequency;
      node.frequency.setValueAtTime = (value, time) => {
        frequency = value;
        return setFrequency(value, time);
      };
      const start = node.start.bind(node);
      node.start = (...args) => {
        window.pitches.push(frequency);
        return start(...args);
      };
      return node;
    };
  });
  await openScore(page);
  await page.getByRole('button', { name: 'Teclado virtual' }).click();
  const keyboard = page.getByRole('region', { name: 'Piano virtual' });
  const key = name => keyboard.getByRole('button', { name, exact: true });
  await page.keyboard.down('a');
  await page.keyboard.down('d');
  await page.keyboard.down('g');
  await expect(keyboard.locator('[data-held=true]')).toHaveCount(3);
  const pitches = await page.evaluate(() => window.pitches.map(Math.round));
  expect(pitches).toEqual([262, 330, 392]);
  await page.keyboard.up('d');
  await expect(key('Mi4')).toHaveAttribute('data-held', 'false');
  await key('Subir octava').click();
  await expect(keyboard.locator('[data-held=true]')).toHaveCount(0);
  await page.keyboard.up('a');
  await page.keyboard.up('g');
  await key('Do5').click();
  expect(await page.evaluate(() => Math.round(window.pitches.at(-1)))).toBe(523);
  await key('Plegar teclado').click();
  await expect(keyboard).toHaveCount(0);
});

test.describe('touch at 390px', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('a tap reveals the note name and the virtual keyboard fits beside the score', async ({ page }) => {
    await openScore(page);
    await page.locator('[data-note-name="Do4"]').first().tap();
    await expect(page.getByRole('tooltip')).toHaveText('Do4');
    await page.getByRole('button', { name: 'Teclado virtual' }).tap();
    await expect(page.getByRole('tooltip')).toHaveCount(0);
    const keyboard = page.getByRole('region', { name: 'Piano virtual' });
    const bounds = await keyboard.boundingBox();
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
    await keyboard.getByRole('button', { name: 'Do♯4', exact: true }).tap();
    await expect(keyboard.locator('[data-held=true]')).toHaveCount(0);
  });
});
