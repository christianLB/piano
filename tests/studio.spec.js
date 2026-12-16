const {test,expect}=require('@playwright/test');
const ready=async page=>{await page.goto('/');await expect(page.locator('[data-note-id]')).toHaveCount(22,{timeout:60000});};
const observeAudio=async page=>page.addInitScript(()=>{
  window.attacks=[];
  const createOsc=AudioContext.prototype.createOscillator, createGain=AudioContext.prototype.createGain;
  AudioContext.prototype.createGain=function(...args){
    const node=createGain.apply(this,args),ramp=node.gain.linearRampToValueAtTime.bind(node.gain);
    node.observedPeak=0;node.gain.linearRampToValueAtTime=(value,time)=>{node.observedPeak=Math.max(node.observedPeak,value);return ramp(value,time);};return node;
  };
  AudioContext.prototype.createOscillator=function(...args){
    const osc=createOsc.apply(this,args),set=osc.frequency.setValueAtTime.bind(osc.frequency),connect=osc.connect.bind(osc),start=osc.start.bind(osc);
    let pitch,envelope;osc.frequency.setValueAtTime=(value,time)=>{pitch=value;return set(value,time);};
    osc.connect=node=>{envelope=node;return connect(node);};
    osc.start=time=>{window.attacks.push({pitch,gain:envelope.observedPeak,time});return start(time);};return osc;
  };
});
const finishPlayback=async page=>{
  await page.getByRole('button',{name:'▶ Reproducir'}).click();
  await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'▶ Reproducir'})).toBeVisible({timeout:10000});
};

test('score owns the first screen and transport stays visible through scrolling',async({page})=>{
  await ready(page);
  await expect(page.getByRole('dialog',{name:'Biblioteca',exact:true})).not.toBeVisible();
  await expect(page.getByRole('complementary',{name:'Cuaderno de práctica'})).not.toBeVisible();
  const note=await page.locator('[data-note-id]').first().boundingBox();
  expect(note.y).toBeLessThan(400);
  const paper=await page.getByRole('region',{name:'Atril',exact:true}).boundingBox();
  expect(paper.width).toBeGreaterThan(1000);
  await page.getByLabel('Abrir MusicXML',{exact:true}).setInputFiles('tests/fixtures/real/MuzioClementi_SonatinaOpus36No1_Part1.xml');
  await expect(page.getByTestId('score-info')).toContainText('38 compases');
  const before=await page.getByRole('button',{name:'▶ Reproducir'}).boundingBox();
  await page.locator('[data-note-id]').last().scrollIntoViewIfNeeded();
  const after=await page.getByRole('button',{name:'▶ Reproducir'}).boundingBox();
  expect(after.y).toBe(before.y);
  expect(await page.evaluate(()=>window.scrollY)).toBe(0);
});

test('right and left hand choices affect visible notes and real audio attacks',async({page})=>{
  await observeAudio(page);await ready(page);
  const ids=await page.locator('[data-note-id]').evaluateAll(notes=>notes.map(note=>note.dataset.noteId));
  await page.getByLabel('Tempo',{exact:true}).fill('220');
  await page.getByRole('button',{name:'Mano derecha',exact:true}).click();
  await expect(page.locator('[data-hand=left]').first()).toHaveCSS('opacity','0.22');
  await finishPlayback(page);
  const right=await page.evaluate(()=>window.attacks);
  expect(right.length).toBe(16);expect(Math.min(...right.map(a=>a.pitch))).toBeGreaterThan(261);
  await page.getByRole('button',{name:'Detener',exact:true}).click();
  await page.evaluate(()=>{window.attacks=[];});
  await page.getByRole('button',{name:'Mano izquierda',exact:true}).click();
  await expect(page.locator('[data-hand=right]').first()).toHaveCSS('opacity','0.22');
  await finishPlayback(page);
  const left=await page.evaluate(()=>window.attacks);
  expect(left.length).toBe(6);expect(Math.max(...left.map(a=>a.pitch))).toBeLessThan(132);
  expect(await page.locator('[data-note-id]').evaluateAll(notes=>notes.map(note=>note.dataset.noteId))).toEqual(ids);
});

test('accompaniment plays the opposite hand with persisted independent volumes',async({page})=>{
  await observeAudio(page);await ready(page);
  await page.getByLabel('Tempo',{exact:true}).fill('220');
  await page.getByRole('button',{name:'Mano derecha',exact:true}).click();
  await page.getByRole('button',{name:'Sonido y manos'}).click();
  await page.getByRole('button',{name:'Yo toco · la otra acompaña'}).click();
  await page.getByLabel('Acompañamiento de la otra mano',{exact:true}).fill('40');
  await page.getByRole('button',{name:'Cerrar sonido y manos'}).click();
  await finishPlayback(page);
  const attacks=await page.evaluate(()=>window.attacks);
  expect(attacks.length).toBe(6);
  for(const attack of attacks){expect(attack.pitch).toBeLessThan(132);expect(attack.gain).toBeCloseTo(.034,6);}
  await page.reload();await expect(page.locator('[data-note-id]')).toHaveCount(22);
  await expect(page.getByRole('button',{name:'Mano derecha',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Sonido y manos'}).click();
  await expect(page.getByLabel('Guía de mi parte',{exact:true})).toHaveValue('0');
  await expect(page.getByLabel('Acompañamiento de la otra mano',{exact:true})).toHaveValue('40');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button',{name:'Sonido y manos'})).toBeFocused();
});

test('real separate parts and voice plus piano map to the correct graphical staves',async({page})=>{
  await ready(page);
  for(const [file,firstRight,firstLeft] of [['MuzioClementi_SonatinaOpus36No1_Part1.xml',0,1],['Dichterliebe01.xml',1,2]]){
    await page.getByLabel('Abrir MusicXML',{exact:true}).setInputFiles('tests/fixtures/real/'+file);
    await expect(page.locator(`[data-staff-index="${firstLeft}"]`).first()).toHaveAttribute('data-hand','left',{timeout:30000});
    await expect(page.locator(`[data-staff-index="${firstRight}"]`).first()).toHaveAttribute('data-hand','right');
    await page.getByRole('button',{name:'Mano izquierda',exact:true}).click();
    await expect(page.locator(`[data-staff-index="${firstRight}"]`).first()).toHaveCSS('opacity','0.22');
    if(firstRight===1) await expect(page.locator('[data-staff-index="0"]').first()).toHaveAttribute('data-hand','other');
  }
});

test('ambiguous staff assignment can be corrected without changing musical IDs',async({page})=>{
  await ready(page);
  await page.getByLabel('Abrir MusicXML',{exact:true}).setInputFiles('tests/fixtures/repeat-tempo.musicxml');
  await expect(page.locator('[data-note-id]')).toHaveCount(4);
  await expect(page.getByRole('button',{name:'Mano derecha',exact:true})).toBeDisabled();
  const id=await page.locator('[data-note-id]').first().getAttribute('data-note-id');
  await page.getByRole('button',{name:'Sonido y manos'}).click();
  await page.getByLabel('Mano de Piano, pentagrama 1').selectOption('right');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Mano derecha',exact:true}).click();
  await page.reload();
  await expect(page.getByRole('button',{name:'Mano derecha',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-note-id]').first()).toHaveAttribute('data-note-id',id);
});

test('focus mode, dialogs, keyboard playback and narrow screens keep controls usable',async({page})=>{
  await ready(page);
  await page.getByRole('button',{name:'Modo enfoque'}).click();
  await expect(page.getByLabel('Herramientas de selección')).not.toBeVisible();
  await page.getByLabel('Partitura MusicXML',{exact:true}).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button',{name:'▶ Reproducir'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Herramientas de selección')).toBeVisible();
  await page.getByRole('button',{name:'Biblioteca',exact:true}).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button',{name:'Biblioteca',exact:true})).toBeFocused();
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole('button',{name:'Mano derecha',exact:true})).toBeInViewport();
  await expect(page.getByRole('button',{name:'▶ Reproducir'})).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button',{name:'Mano derecha',exact:true}).click();
  await page.getByRole('button',{name:'Detener',exact:true}).click();
  await expect(page).toHaveScreenshot('studio-mobile.png',{maxDiffPixelRatio:.002});
});

test('score-first desktop visual baseline',async({page})=>{
  await ready(page);
  await expect(page).toHaveScreenshot('studio-desktop.png',{maxDiffPixelRatio:.002});
});

test('a personal score can be opened from the library on a narrow screen',async({page})=>{
  await page.setViewportSize({width:390,height:844});await ready(page);
  await page.getByRole('button',{name:'Biblioteca',exact:true}).click();
  await expect(page.getByText('＋ Añadir mi MusicXML',{exact:true})).toBeVisible();
  await page.getByLabel('Importar MusicXML en biblioteca',{exact:true}).setInputFiles('tests/fixtures/repeat-tempo.musicxml');
  await expect(page.locator('[data-note-id]')).toHaveCount(4);
  await expect(page.getByRole('dialog',{name:'Biblioteca',exact:true})).not.toBeVisible();
  await expect(page.getByRole('button',{name:'▶ Reproducir'})).toBeInViewport();
});
