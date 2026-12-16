const { test, expect } = require('@playwright/test');

test('Alkan opens at the first system, plays and evaluates the right-hand pickup', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
  await page.getByRole('button', { name: 'Biblioteca', exact: true }).click();
  const card = page.getByTestId('score-alkan');
  await expect(card).toBeInViewport();
  await expect(card.getByRole('button', { name: 'Practicar el inicio' })).toHaveCSS('color', 'rgb(255, 249, 231)');
  await page.screenshot({ path: '../../outputs/alkan-biblioteca.png' });
  await page.getByLabel('Buscar partituras').fill('quatre ages');
  await expect(page.locator('.score-catalog li')).toHaveCount(1);
  await card.getByRole('button', { name: 'Practicar el inicio' }).click();
  await expect(page.locator('[data-note-id]')).toHaveCount(42);
  await expect(page.locator('h1')).toHaveText('20 ans · Primer sistema');
  await page.getByRole('button', { name: '▶ Reproducir' }).click();
  await expect.poll(async () => parseFloat(await page.getByLabel('Posición de reproducción').textContent())).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Detener', exact: true }).click();
  await page.getByRole('button', { name: 'Mano derecha' }).click();
  await page.getByRole('button', { name: 'Practicar a mi ritmo' }).click();
  await expect(page.getByLabel('Estado de práctica')).toContainText('Esperado: Re4');
  await page.keyboard.press('s');
  await expect(page.getByLabel('Estado de práctica')).toContainText('Esperado: Do♯4');
  await page.keyboard.press('w');
  await expect(page.getByLabel('Estado de práctica')).toContainText('Esperado: Mi4');
  await page.getByRole('button', { name: 'Mano izquierda' }).click();
  await page.getByRole('button', { name: 'Practicar a mi ritmo' }).click();
  await expect(page.getByLabel('Estado de práctica')).toContainText('Esperado: Re2');
  await page.keyboard.press('z'); await page.keyboard.press('z'); await page.keyboard.press('s');
  await expect(page.getByLabel('Estado de práctica')).toContainText('Esperado: Re3');
});

test('mobile reader shows the scan, remembers the page and returns to the active work', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22, { timeout: 60000 });
  const openReader = async () => {
    await page.getByRole('button', { name: 'Biblioteca', exact: true }).click();
    await page.getByRole('button', { name: 'Leer las 13 páginas' }).click();
  };
  await openReader();
  await page.getByRole('button', { name: 'Página siguiente' }).click();
  await page.getByLabel('Página del facsímil').selectOption('13');
  const scan = page.getByAltText('20 ans, página 13 de 13');
  await expect.poll(() => scan.evaluate(image => image.naturalWidth)).toBeGreaterThan(1000);
  await expect(page.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();
  await page.getByRole('button', { name: 'Ampliar' }).click();
  const paper = page.getByLabel('Página escaneada');
  expect(await paper.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
  await page.getByRole('button', { name: 'Cerrar 20 ans' }).click();
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
  await page.reload(); await openReader();
  await expect(page.getByLabel('Página del facsímil')).toHaveValue('13');
  const pdf = await page.request.get(await page.getByText('Descargar PDF').getAttribute('href'));
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
  await page.screenshot({ path: '../../outputs/alkan-reader-mobile.png' });
  await page.getByRole('button', { name: 'Practicar el inicio' }).click();
  await expect(page.locator('[data-note-id]')).toHaveCount(42);
});
