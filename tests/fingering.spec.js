const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');

test('an editorial fingering in the MusicXML appears on the rendered score', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
  const xml = readFileSync('public/demo.musicxml', 'utf8').replace('</staff></note>',
    '</staff><notations><technical><fingering>5</fingering></technical></notations></note>');
  await page.getByLabel('Abrir MusicXML', { exact: true }).setInputFiles({ name: 'digitada.musicxml',
    mimeType: 'application/xml', buffer: Buffer.from(xml) });
  await expect(page.locator('#score-display svg text').filter({ hasText: /^5$/ }).first()).toBeVisible();
  await expect(page.locator('.personal-finger')).toHaveCount(0);
});

test('personal fingering follows its exact note and round-trips through notebook backup', async ({ page }) => {
  await page.goto('/');
  const head = page.locator('[data-note-name="Do4"]').first();
  await expect(head).toBeVisible({ timeout: 60000 });
  const id = await head.getAttribute('data-note-id');
  const note = page.locator(`[data-note-id="${id}"]`);
  const edit = async () => {
    await note.click({ button: 'right' });
    await page.getByRole('menu').getByRole('button', { name: 'Digitación', exact: true }).click();
  };
  await edit();
  await page.getByRole('button', { name: 'Dedo 1, Pulgar' }).click();
  await page.reload();
  const label = page.getByRole('img', { name: 'Dedo 1 en Do4' });
  await expect(label).toBeVisible();
  for (const zoom of ['70', '130']) {
    await page.getByLabel('Zoom', { exact: true }).selectOption(zoom);
    await expect.poll(async () => {
      const a = await note.boundingBox(), b = await label.boundingBox();
      const chordTop = await page.locator('[data-note-name="Sol4"]').first().boundingBox();
      return Math.max(Math.abs(a.x + a.width / 2 - b.x - b.width / 2), Math.abs(chordTop.y - 4 - b.y - b.height));
    }).toBeLessThan(1);
  }
  await edit();
  await page.getByRole('button', { name: 'Dedo 3, Medio' }).click();
  await expect(page.getByRole('img', { name: 'Dedo 3 en Do4' })).toBeVisible();
  await page.getByRole('button', { name: 'Cuaderno', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar cuaderno' }).click();
  const bytes = readFileSync(await (await download).path());
  await edit();
  await page.getByRole('button', { name: 'Quitar digitación' }).click();
  await expect(page.locator('.personal-finger')).toHaveCount(0);
  await page.getByLabel('Importar cuaderno', { exact: true }).setInputFiles({ name: 'cuaderno.json', mimeType: 'application/json', buffer: bytes });
  await expect(page.getByRole('img', { name: 'Dedo 3 en Do4' })).toBeVisible();
  await page.getByLabel('Abrir MusicXML', { exact: true }).setInputFiles('tests/fixtures/repeat-tempo.musicxml');
  await expect(page.locator('[data-note-id]')).toHaveCount(4);
  await expect(page.locator('.personal-finger')).toHaveCount(0);
});
