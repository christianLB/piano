const {persisted}=require('./study-storage.cjs');
const { test, expect } = require('@playwright/test');
const ready = async page => {
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
};
const practice = page => page.getByRole('button', { name: 'Practicar a mi ritmo', exact: true });
const status = page => page.getByLabel('Estado de práctica');

test('reload restores a partial chord, retains the notebook and keeps summaries actionable', async ({ page }) => {
  await ready(page);
  await page.locator('[data-note-id]').first().click();
  await page.getByLabel('Nombre de marcador o región').fill('Conservar entrada');
  await page.getByRole('button', { name: 'Crear marcador', exact: true }).click();
  await expect(page.getByRole('button', { name: '◆ Conservar entrada', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar cuaderno' }).click();
  const notebook = await persisted(page,'piano-practice:');
  await page.getByRole('button', { name: 'Mano derecha', exact: true }).click();
  expect(Object.keys(notebook)).toHaveLength(1);
  await practice(page).click();
  await page.keyboard.press('w');
  await page.keyboard.press('a');
  await expect(page.locator('[data-correct]')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Retomar práctica', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Retomar práctica', exact: true }).click();
  await expect(status(page)).toContainText('Esperado: Mi4 · Sol4');
  await expect(page.locator('[data-correct]')).toHaveCount(1);
  await page.keyboard.press('d'); await page.keyboard.press('g');
  await expect(status(page)).toContainText('1 /');
  await page.getByRole('button', { name: 'Omitir posición' }).click();
  await page.getByRole('button', { name: 'Terminar práctica' }).click();
  await page.getByRole('button', { name: 'Mi progreso', exact: true }).click();
  const attempt = page.getByLabel('Intentos de práctica').locator(':scope > li').first();
  await expect(attempt).toContainText('Finalizado antes del fin');
  await expect(attempt.locator('dl > div').filter({ hasText: 'Teclas incorrectas' }).locator('dd')).toHaveText('1');
  await expect(attempt.locator('dl > div').filter({ hasText: 'Posiciones omitidas' }).locator('dd')).toHaveText('1');
  await page.screenshot({ path: '../../outputs/progress-summary.png' });
  await expect(page.getByRole('dialog', { name: 'Mi progreso', exact: true })).toHaveScreenshot('progress-summary.png', {
    mask: [page.locator('.attempt-heading p')], maxDiffPixelRatio: .002,
  });
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar progreso' }).click();
  expect((await downloadPromise).suggestedFilename()).toBe('progreso-piano.json');
  await attempt.getByRole('button', { name: 'Repasar compás 1', exact: true }).click();
  await expect(status(page)).toContainText('0 /');
  await expect(page.locator('.region-strip')).toContainText('Compás 1');
  expect(await persisted(page,'piano-practice:')).toEqual(notebook);
});

test('folding the keyboard preserves input, octave shortcuts and cursor clipping', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: 'Mano derecha', exact: true }).click();
  await practice(page).click();
  const before = await page.getByLabel('Área de lectura').boundingBox();
  await page.getByRole('button', { name: 'Plegar teclado' }).click();
  await expect(page.getByRole('region', { name: 'Piano virtual' })).not.toBeVisible();
  const after = await page.getByLabel('Área de lectura').boundingBox();
  expect(after.height).toBeGreaterThan(before.height + 60);
  const clip = await page.locator('.practice-cursor-clip').boundingBox();
  expect(Math.abs(clip.height - after.height)).toBeLessThan(1);
  await page.keyboard.press('a'); await page.keyboard.press('d'); await page.keyboard.press('g');
  await expect(status(page)).toContainText('1 /');
  await page.keyboard.press('x');
  await page.getByRole('button', { name: 'Teclado virtual', exact: true }).click();
  await expect(page.getByLabel('Octava', { exact: true })).toHaveText('5');
  await page.keyboard.press('z');
  await expect(page.getByLabel('Octava', { exact: true })).toHaveText('4');
  await page.getByRole('button', { name: 'Plegar teclado' }).click();
  await page.getByRole('button', { name: 'Terminar práctica' }).click();
  await page.getByRole('button', { name: 'Teclado virtual', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Piano virtual' })).toBeVisible();
});

test('completed region survives reload, repeats independently and preserves whole-work progress', async ({ page }) => {
  await ready(page);
  await page.getByLabel('Abrir MusicXML', { exact: true }).setInputFiles('tests/fixtures/repeat-tempo.musicxml');
  await expect(page.locator('[data-note-id]')).toHaveCount(4);
  await page.getByRole('button', { name: 'Cuaderno', exact: true }).click();
  await page.getByText('Crear región por compases', { exact: true }).click();
  await page.getByLabel('Compás inicial').fill('2');
  await page.getByLabel('Compás final').fill('3');
  await page.getByRole('button', { name: 'Guardar región', exact: true }).click();
  await page.getByRole('button', { name: 'Practicar Compases 2–3', exact: true }).click();
  await page.getByRole('button', { name: 'Cerrar cuaderno' }).click();
  await practice(page).click();
  await page.keyboard.press('s');
  await expect(status(page)).toContainText('Pasaje terminado');
  await page.reload();
  await page.getByRole('button', { name: 'Mi progreso', exact: true }).click();
  const attempt = page.getByLabel('Intentos de práctica').locator(':scope > li').first();
  await expect(attempt).toContainText('Compases 2–3');
  await expect(attempt).toContainText('Completado');
  await expect(attempt.getByRole('button', { name: 'Retomar intento' })).toHaveCount(0);
  await attempt.getByRole('button', { name: 'Repetir pasaje', exact: true }).click();
  await expect(status(page)).toContainText('0 / 1');
  await page.getByRole('button', { name: 'Mi progreso', exact: true }).click();
  await expect(page.getByLabel('Intentos de práctica').locator(':scope > li')).toHaveCount(2);
});

test('blocked legacy storage reports the failure while practice remains usable', async ({ page }) => {
  await page.addInitScript(()=>localStorage.setItem('piano-library:last','demo'));
  await ready(page);
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('piano-attempts:')) throw new DOMException('full', 'QuotaExceededError');
      return set.call(this, key, value);
    };
  });
  await page.getByRole('button', { name: 'Mano derecha', exact: true }).click();
  await practice(page).click();
  await expect(page.getByRole('alert').filter({ hasText: 'No se pudo guardar el progreso' })).toBeVisible();
  await page.keyboard.press('a'); await page.keyboard.press('d'); await page.keyboard.press('g');
  await expect(status(page)).toContainText('1 /');
});

test('mobile practice keeps a useful reading area and no horizontal page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await practice(page).click();
  const area = await page.getByLabel('Área de lectura').boundingBox();
  expect(area.height).toBeGreaterThan(300);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expect(page.getByRole('button', { name: 'Omitir posición' })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Do4', exact: true })).toBeInViewport();
  await page.screenshot({ path: '../../outputs/practice-mobile.png' });
  await expect(page).toHaveScreenshot('practice-mobile.png', { maxDiffPixelRatio: .002 });
});
