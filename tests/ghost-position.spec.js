const { test, expect } = require('@playwright/test');
test('ghost head matches the actual written pitch at every zoom', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
  await page.getByRole('button', { name: 'Mano derecha' }).click();
  await page.getByRole('button', { name: 'Practicar a mi ritmo', exact: true }).click();
  for (const zoom of ['70', '100', '130']) {
    await page.getByLabel('Zoom', { exact: true }).selectOption(zoom);
    await page.keyboard.press('f');
    const ghost = page.getByRole('img', { name: 'Nota tocada Fa4' }).locator('ellipse');
    const written = page.locator('[data-note-name="Fa4"]').first();
    await expect(ghost).toBeVisible();
    const actual = await ghost.boundingBox(), reference = await written.boundingBox();
    expect(Math.abs(actual.y + actual.height / 2 - reference.y - reference.height / 2)).toBeLessThan(1);
  }
});

for (const file of ['MuzioClementi_SonatinaOpus36No1_Part1.xml', 'JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml', 'Dichterliebe01.xml', 'Saltarello.xml']) {
  test('rendered heads match pitch geometry in ' + file, async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
    await page.getByLabel('Abrir MusicXML', { exact: true }).setInputFiles('tests/fixtures/real/' + file);
    await expect(page.getByTestId('score-info')).not.toContainText('4 compases');
    const mismatches = () => page.locator('[data-note-location]').evaluateAll(elements => {
      const groups = new Map();
      for (const element of elements) {
        const box = element.getBoundingClientRect();
        const key = element.dataset.noteLocation.split('/').slice(0, 2).join('/');
        const matrix = element.getScreenCTM(), staff = element.staffGeometry;
        const top = new DOMPoint(0, staff.top).matrixTransform(matrix).y;
        const bottom = new DOMPoint(0, staff.bottom).matrixTransform(matrix).y;
        const predicted = top + (staff.topDiatonic - Number(element.dataset.diatonic)) * (bottom - top) / 8;
        const value = box.y + box.height / 2 - predicted;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ value, name: element.dataset.noteName, id: element.dataset.noteId });
      }
      return [...groups].filter(([, notes]) => notes.some(note => Math.abs(note.value) > 1)).slice(0, 1);
    });
    await expect.poll(mismatches).toEqual([]);
  });
}

test('wrong input preserves manual scroll in Clementi and Bach', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
  for (const file of ['MuzioClementi_SonatinaOpus36No1_Part1.xml', 'JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml']) {
    await page.getByLabel('Abrir MusicXML', { exact: true }).setInputFiles('tests/fixtures/real/' + file);
    await expect(page.getByTestId('score-info')).not.toContainText('4 compases');
    await page.getByRole('button', { name: 'Mano derecha' }).click();
    await page.getByRole('button', { name: 'Practicar a mi ritmo', exact: true }).click();
    const viewport = page.getByLabel('Área de lectura');
    await viewport.evaluate(element => { element.scrollTop = 500; });
    const before = await viewport.evaluate(element => element.scrollTop);
    await page.keyboard.press('w');
    await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBe(before);
    await expect(page.getByLabel('Estado de práctica')).toContainText('0 /');
    await expect(page.getByLabel('Estado de práctica')).toContainText('Tocaste Do♯4');
    await page.getByRole('button', { name: 'Terminar práctica' }).click();
  }
});
