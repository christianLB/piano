const { test, expect } = require('@playwright/test');
const fs = require('node:fs');

test('region stops at its endpoint, loops and resumes from pause', async ({page}) => {
  await page.goto('/');
  const notes = page.locator('[data-note-id]');
  await expect(notes.first()).toBeVisible({timeout:60000});
  await page.getByLabel('Seleccionar', {exact:true}).selectOption('compás');
  await notes.first().click();
  await page.getByLabel('Nombre de marcador o región').fill('Estudio');
  await page.getByRole('button', {name:'Crear región',exact:true}).click();
  await page.getByRole('button', {name:'Practicar Estudio'}).click();
  await page.getByLabel('Tempo',{exact:true}).fill('220');
  await page.getByRole('button', {name:'▶ Reproducir'}).click();
  await expect(page.getByRole('button', {name:'▶ Reproducir'})).toBeVisible({timeout:5000});
  await expect(page.getByLabel('Posición de reproducción')).toHaveText('4.0 / 16 pulsos');
  await page.getByLabel('Repetir en bucle').check();
  await page.getByRole('button', {name:'▶ Reproducir'}).click();
  const positions = await page.evaluate(async () => {
    const values = [];
    for (let i=0;i<40;i++) {
      values.push(parseFloat(document.querySelector('[aria-label="Posición de reproducción"]').textContent));
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    return values;
  });
  expect(positions.some((value,index)=>index && value < positions[index-1])).toBeTruthy();
  expect(Math.max(...positions)).toBeLessThanOrEqual(4);
  await page.getByRole('button', {name:'Pausar',exact:true}).click();
  const paused = await page.getByLabel('Posición de reproducción').textContent();
  await page.waitForTimeout(150);
  await expect(page.getByLabel('Posición de reproducción')).toHaveText(paused);
  await page.getByRole('button', {name:'Detener',exact:true}).click();
});

test('rename, cross-tab persistence, undo, keyboard menu and visual baseline', async ({page, context}) => {
  await page.goto('/');
  const notes = page.locator('[data-note-id]');
  await expect(notes.first()).toBeVisible({timeout:60000});
  await notes.first().click();
  await page.getByLabel('Nombre de marcador o región').fill('Entrada');
  await page.getByRole('button',{name:'Crear marcador',exact:true}).click();
  await page.getByLabel('Renombrar Entrada').click();
  await page.getByLabel('Nuevo nombre').fill('Tema A');
  await page.getByRole('button',{name:'Guardar nombre'}).click();
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByRole('button',{name:'◆ Tema A'})).toBeVisible({timeout:60000});
  await page.getByLabel('Eliminar Tema A').click();
  await expect(second.getByRole('button',{name:'◆ Tema A'})).toHaveCount(0);
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();
  await expect(second.getByRole('button',{name:'◆ Tema A'})).toBeVisible();
  await second.close();
  await notes.first().click({button:'right'});
  await expect(page.getByRole('menu').getByRole('button',{name:'Ir a selección'})).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menu').getByRole('button',{name:'Crear marcador'})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(page).toHaveScreenshot('practice-desktop.png',{maxDiffPixelRatio:0.002});
});

test('long score retains IDs after resize, scroll and reload', async ({page}) => {
  const source = fs.readFileSync('public/demo.musicxml','utf8');
  const measures = source.match(/<measure\b[\s\S]*?<\/measure>/g);
  const longScore = source.replace(/<measure\b[\s\S]*<\/measure>/, Array.from({length:8},(_,i) =>
    measures.map((measure,j)=>measure.replace(/number="\d+"/, 'number="'+(i*4+j+1)+'"')).join('')).join(''));
  await page.goto('/');
  await expect(page.locator('[data-note-id]').first()).toBeVisible({timeout:60000});
  await page.getByLabel('Abrir MusicXML', {exact:true}).setInputFiles({name:'long.musicxml',mimeType:'application/xml',buffer:Buffer.from(longScore)});
  const last = page.locator('[data-note-id]').last();
  await expect(page.getByText(/32 compases/)).toBeVisible();
  const before = await last.getAttribute('data-note-id');
  await last.click();
  await expect(page.getByLabel('Selección',{exact:true})).toHaveText('1 seleccionados');
  await page.setViewportSize({width:900,height:800});
  await page.waitForTimeout(500);
  await expect(last).toHaveAttribute('data-note-id',before);
  await page.getByLabel('Zoom').selectOption('130');
  await expect(last).toHaveAttribute('data-note-id',before);
  await last.click();
  await expect(page.getByLabel('Selección',{exact:true})).toHaveText('1 seleccionados');
  await page.getByRole('button',{name:'Crear marcador',exact:true}).click();
  await page.reload();
  await expect(page.locator('[data-note-id]').first()).toBeVisible({timeout:60000});
  await page.getByLabel('Abrir MusicXML', {exact:true}).setInputFiles({name:'long.musicxml',mimeType:'application/xml',buffer:Buffer.from(longScore)});
  await expect(page.getByRole('button',{name:'◆ Marcador 1'})).toBeVisible();
});
