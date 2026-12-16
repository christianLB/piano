const { test, expect } = require('@playwright/test');
test('Bach right hand starts at G4 and projects C4 under that attack', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
  await page.getByLabel('Abrir MusicXML', { exact: true }).setInputFiles('tests/fixtures/real/JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml');
  await expect(page.getByTestId('score-info')).toContainText('35 compases');
  // Reproduce reopening the work at a previously saved position.
  await page.getByLabel('Ir al compás').fill('2');
  await page.getByRole('button', {name:'Ir',exact:true}).click();
  await page.reload();
  await expect(page.getByTestId('score-info')).toContainText('35 compases');
  await page.getByRole('button', { name: 'Mano derecha' }).click();
  await page.getByRole('button', { name: 'Practicar a mi ritmo', exact: true }).click();
  await expect(page.getByLabel('Estado de práctica')).toContainText('Esperado: Sol4');
  await expect(page.getByLabel('Estado de práctica')).toContainText('0 / 413');
  await page.keyboard.press('a');
  await page.screenshot({path:'../../outputs/bach-practice-fixed.png'});
  const notes = await page.locator('[data-expected]').evaluateAll(elements => elements.map(element => {
    const b = element.getBoundingClientRect();
    return {name: element.dataset.noteName, location:element.dataset.noteLocation, x:b.x+b.width/2,y:b.y+b.height/2};
  }));
  const cursor = await page.getByRole('img', {name:'Cursor de práctica'}).boundingBox();
  const ghost = await page.getByRole('img', {name:'Nota tocada Do4'}).locator('ellipse').boundingBox();
  expect(notes).toHaveLength(1);
  expect(Math.abs(ghost.x+ghost.width/2-notes[0].x)).toBeLessThan(1);
  expect(Math.abs(ghost.y+ghost.height/2-notes[0].y-20)).toBeLessThan(1);
  expect(cursor.x).toBeGreaterThan(notes[0].x-25);
  expect(cursor.x).toBeLessThan(notes[0].x+15);
  expect(cursor.height).toBeLessThan(60);
  for (const zoom of ['70', '130']) {
    await page.getByLabel('Zoom', {exact:true}).selectOption(zoom);
    await page.keyboard.press('a');
    await expect.poll(async () => {
      const head = await page.locator('[data-expected]').boundingBox();
      const marker = await page.getByRole('img', {name:'Cursor de práctica'}).boundingBox();
      const wrong = await page.getByRole('img', {name:'Nota tocada Do4'}).locator('ellipse').boundingBox();
      return Math.max(Math.abs(marker.x-head.x+4),
        Math.abs(wrong.x+wrong.width/2-head.x-head.width/2),
        Math.abs(wrong.y+wrong.height/2-head.y-head.height/2-20*Number(zoom)/100));
    }).toBeLessThan(1);
  }
  await page.getByLabel('Zoom', {exact:true}).selectOption('100');
  await page.keyboard.press('g');
  await expect(page.getByLabel('Estado de práctica')).toContainText('Esperado: Do5');
  const next = await page.locator('[data-expected]').boundingBox();
  const moved = await page.getByRole('img', {name:'Cursor de práctica'}).boundingBox();
  expect(moved.x).toBeGreaterThan(cursor.x);
  expect(Math.abs(moved.x-next.x)).toBeLessThan(10);
});
