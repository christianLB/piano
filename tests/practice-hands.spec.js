const { test, expect } = require('@playwright/test');
const open = async (page, file, count) => {
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
  await page.getByLabel('Abrir MusicXML', { exact: true }).setInputFiles('tests/fixtures/real/' + file);
  await expect(page.getByTestId('score-info')).toContainText(`${count} compases`);
};

test('Bach left hand respects tied attacks and both hands transfer the cursor between staves', async ({ page }) => {
  await open(page, 'JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml', 35);
  await page.getByRole('button', { name: 'Mano izquierda', exact: true }).click();
  await page.getByRole('button', { name: 'Practicar a mi ritmo', exact: true }).click();
  await expect(page.locator('[data-expected]')).toHaveAttribute('data-note-name', 'Do4');
  await expect(page.locator('[data-expected]')).toHaveAttribute('data-staff-index', '1');
  await page.keyboard.press('a');
  await expect(page.locator('[data-expected]')).toHaveAttribute('data-note-name', 'Mi4');
  await page.keyboard.press('d');
  await expect(page.getByLabel('Estado de práctica')).toContainText('2 /');
  await expect(page.locator('[data-expected]')).toHaveAttribute('data-note-location', '0/1/2.000000/60');
  await expect(page.locator('[data-correct][data-note-name="Mi4"]')).toHaveCount(2);
  await page.getByRole('button', { name: 'Ambas manos', exact: true }).click();
  await page.getByRole('button', { name: 'Practicar a mi ritmo', exact: true }).click();
  const bass = await page.getByRole('img', { name: 'Cursor de práctica' }).boundingBox();
  await page.keyboard.press('a'); await page.keyboard.press('d');
  await expect(page.locator('[data-expected]')).toHaveAttribute('data-note-name', 'Sol4');
  await expect(page.locator('[data-expected]')).toHaveAttribute('data-staff-index', '0');
  const treble = await page.getByRole('img', { name: 'Cursor de práctica' }).boundingBox();
  expect(treble.y).toBeLessThan(bass.y - 50);
  expect(treble.height).toBeLessThan(60);
  await expect(page.getByRole('img', { name: 'Cursor de práctica' })).toBeInViewport();
});

test('Clementi two-hand chord narrows to the pending hand and a later system remains aligned', async ({ page }) => {
  await open(page, 'MuzioClementi_SonatinaOpus36No1_Part1.xml', 38);
  await page.getByRole('button', { name: 'Practicar a mi ritmo', exact: true }).click();
  await expect(page.locator('[data-expected]')).toHaveCount(2);
  const both = await page.getByRole('img', { name: 'Cursor de práctica' }).boundingBox();
  expect(both.height).toBeGreaterThan(100);
  await page.keyboard.press('k');
  await expect(page.locator('[data-expected]')).toHaveAttribute('data-note-name', 'Do3');
  await page.getByRole('button', { name: 'Octava pendiente', exact: true }).click();
  await expect(page.getByLabel('Octava', { exact: true })).toHaveText('3');
  await page.getByRole('button', { name: 'Do3', exact: true }).click();
  await expect(page.getByLabel('Estado de práctica')).toContainText('1 /');
  await expect(page.locator('[data-expected]')).toHaveAttribute('data-note-name', 'Mi5');
  await page.getByRole('button', { name: 'Terminar práctica' }).click();
  await page.getByRole('button', { name: 'Cuaderno', exact: true }).click();
  await page.getByText('Crear región por compases', { exact: true }).click();
  await page.getByLabel('Compás inicial').fill('6');
  await page.getByLabel('Compás final').fill('7');
  await page.getByRole('button', { name: 'Guardar región', exact: true }).click();
  await page.getByRole('button', { name: 'Practicar Compases 6–7', exact: true }).click();
  await page.getByRole('button', { name: 'Cerrar cuaderno' }).click();
  await page.getByRole('button', { name: 'Mano derecha', exact: true }).click();
  await page.getByRole('button', { name: 'Practicar a mi ritmo', exact: true }).click();
  await expect(page.locator('[data-expected]').first()).toHaveAttribute('data-note-location', /^5\//);
  await expect(page.getByRole('img', { name: 'Cursor de práctica' })).toBeInViewport();
  for (const zoom of ['70', '130']) {
    await page.getByLabel('Zoom', { exact: true }).selectOption(zoom);
    await expect.poll(async () => {
      const cursor = await page.getByRole('img', { name: 'Cursor de práctica' }).boundingBox();
      const head = await page.locator('[data-expected]').first().boundingBox();
      return Math.abs(cursor.x - head.x + 4);
    }).toBeLessThan(1);
  }
});
