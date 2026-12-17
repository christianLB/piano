const {test,expect}=require('@playwright/test');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const ready=async page=>{
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
};
const setup=async page=>{
  await button(page,'Mano derecha').click();
  await page.locator('.map-track button').first().click();
  await button(page,'A tempo').click();
  await page.getByLabel('Preparación').selectOption('2');
};
test('timed take advances through omissions, saves, replays and reopens a bar',async({page})=>{
  await ready(page);
  await setup(page);
  await page.getByLabel('Velocidad de práctica').press('Home');
  await page.getByLabel('Velocidad de práctica').press('PageUp');
  await page.screenshot({path:'../../outputs/tempo-config.png'});
  await button(page,'Empezar a tempo').click();
  await expect(page.locator('.count-over')).toBeVisible();
  await expect(page.locator('.count-over')).toHaveCount(0);
  await page.keyboard.press('a');
  await page.keyboard.press('w');
  await expect(page.locator('.practice-ghost')).toBeVisible({timeout:1500});
  await expect(page.locator('[data-timing]').first()).toBeAttached();
  await expect(page.getByRole('dialog',{name:'Tu interpretación'})).toBeVisible();
  await expect(page.locator('.take-stats')).toContainText('Ritmo');
  const attempt=await page.evaluate(()=>JSON.parse(localStorage[Object.keys(localStorage).find(k=>k.startsWith('piano-tempo:'))])[0]);
  expect(attempt.played.map(n=>n.pitch)).toEqual([60,61]);
  expect(attempt.summary.missed).toBeGreaterThan(0);
  expect(attempt.summary.wrong).toBeGreaterThan(0);
  await button(page,'Escuchar mi toma').click();
  await expect(page.locator('.tempo-bar')).toContainText('Escuchando tu toma');
  await page.keyboard.press('q');
  await expect(page.locator('.tempo-bar')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
  await page.keyboard.press('p');
  await page.locator('.take-history').first().click();
  await page.getByRole('dialog',{name:'Tu interpretación'}).getByRole('button',{name:/Compás 1 · .*de ritmo/}).click();
  await expect(page.locator('.tempo-bar')).toBeVisible();
  await page.keyboard.press('Escape');
  await button(page,'Practicar a mi ritmo').click();
  await expect(page.getByLabel('Estado de práctica')).toContainText('Esperado');
});
test('mic permission failure and offline acoustic lab keep virtual input available',async({page})=>{
  await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('blocked','NotAllowedError');};});
  await ready(page);await button(page,'A tempo').click();
  await button(page,'Micrófono').click();
  await expect(page.locator('.tempo-panel')).toContainText('Permiso denegado',{timeout:5000});
  await page.getByText('Laboratorio de audio').click();
  await page.getByLabel('Probar una grabación').setInputFiles('tests/fixtures/acoustic/66.wav');
  await expect(page.locator('.tempo-panel output')).toContainText('Fa♯4');
  await button(page,'Teclado virtual').last().click();
  await button(page,'Empezar a tempo').click();
  await expect(page.locator('.virtual-keyboard')).toBeVisible();
});
test('live worklet detects an audio stream and releases the input',async({page})=>{
  await page.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const ctx=new AudioContext(),dest=ctx.createMediaStreamDestination();
      await ctx.resume();
      window.track=dest.stream.getAudioTracks()[0];
      window.note=()=>{
        const osc=ctx.createOscillator(),gain=ctx.createGain();
        gain.gain.value=.2;osc.frequency.value=261.63;
        osc.connect(gain).connect(dest); osc.start(); osc.stop(ctx.currentTime+.55);
      };
      return dest.stream;
    };
  });
  await ready(page);await setup(page);
  await button(page,'Micrófono').click();
  await expect(page.getByLabel('Notas detectadas')).toBeVisible({timeout:6000});
  await button(page,'Medir silencio').click();
  await expect(page.locator('.tempo-panel')).toContainText('Ruido medido');
  await button(page,'Practicar a mi ritmo con micrófono').click();
  await page.evaluate(()=>window.note());
  await expect(page.locator('[data-correct]')).toHaveCount(1,{timeout:5000});
  await button(page,'Terminar práctica').click();
  expect(await page.evaluate(()=>window.track.readyState)).toBe('ended');
});
test('fingerings support chords, independent preferences and 88 keys',async({page})=>{
  await ready(page);
  await button(page,'Mano derecha').click();
  await page.locator('.map-track button').first().click();
  await button(page,'Sugerir digitación').click();
  await page.getByLabel('Prioridad').selectOption('fast');
  await page.locator('.digit-path').first().click({timeout:5000});
  await button(page,'Practicar a mi ritmo').click();
  await page.getByLabel('Extensión del teclado').selectOption('full');
  await expect(page.locator('.virtual-keys button')).toHaveCount(88);
  await expect(page.locator('.key-digit').first()).toBeVisible();
  await page.getByLabel('Extensión del teclado').selectOption('auto');
  await page.keyboard.press('a');
  await expect(page.locator('[data-correct]')).toHaveCount(1);
});

for(const [id,file,target] of [
  ['bach','JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml','Sol4'],
  ['clementi','MuzioClementi_SonatinaOpus36No1_Part1.xml',null],
  ['moonlight',null,'Sol♯3'],
]) test('visible timed cursor and safe return to playback · '+id,async({page})=>{
  if(file) await page.route('**/'+file,r=>r.fulfill({path:'tests/fixtures/real/'+file}));
  await ready(page);
  await button(page,'Biblioteca').click();
  await page.getByTestId('score-'+id).getByRole('button',{name:'Abrir partitura'}).click();
  await expect(page.locator('.map-track button')).not.toHaveCount(4);
  await setup(page);
  await button(page,'Empezar a tempo').click();
  await expect(page.locator('#score-display img').first()).toBeVisible();
  if(target) await expect(page.locator('.tempo-bar')).toContainText('Entrada · '+target,{timeout:2500});
  await expect(page.locator('.count-over')).toHaveCount(0);
  await expect(page.locator('[data-timing=miss]').first()).toBeAttached({timeout:5000});
  await page.keyboard.press('q');
  await expect(page.locator('[data-timing]')).toHaveCount(0);
  await button(page,'▶ Reproducir').click();
  await expect(button(page,'Pausar')).toBeVisible();
  await button(page,'Pausar').click();
});

test('timed practice settings remain reachable on a phone',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await ready(page);
  await button(page,'A tempo').click();
  await expect(page.getByRole('dialog',{name:'Práctica a tempo'})).toBeVisible();
  expect(await page.locator('.tempo-panel').evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBe(true);
  await page.getByText('Latencia y atajos').click();
  await page.getByRole('combobox',{name:'Salir',exact:true}).selectOption('v',{timeout:3500});
  await button(page,'Empezar a tempo').click();
  await expect(page.locator('.count-over')).toBeVisible();
  await expect(page.locator('.tempo-bar button').last()).toBeInViewport();
  expect((await page.getByLabel('Área de lectura').boundingBox()).height).toBeGreaterThan(300);
  await page.keyboard.press('v');
  await expect(page.locator('.tempo-bar')).toHaveCount(0);
});

test('timed mic input uses the same clock, stops the stream and stores no audio',async({page})=>{
  await page.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const ctx=new AudioContext(),dest=ctx.createMediaStreamDestination();
      await ctx.resume();
      window.track=dest.stream.getAudioTracks()[0];
      window.strike=()=>{
        const osc=ctx.createOscillator(),gain=ctx.createGain();
        gain.gain.value=.18;osc.frequency.value=261.63;
        osc.connect(gain).connect(dest); osc.start(); osc.stop(ctx.currentTime+.35);
      };
      return dest.stream;
    };
  });
  await ready(page);
  await setup(page);
  await button(page,'Micrófono').click();
  await expect(page.getByLabel('Notas detectadas')).toBeVisible();
  await button(page,'Empezar a tempo').click();
  await expect(page.locator('.count-over')).toBeVisible();
  await expect(page.locator('.count-over')).toHaveCount(0);
  await page.evaluate(()=>window.strike());
  await expect(page.locator('.tempo-bar b')).toContainText('Do4');
  await expect(page.getByRole('dialog',{name:'Tu interpretación'})).toBeVisible();
  expect(await page.evaluate(()=>window.track.readyState)).toBe('ended');
  const attempt=await page.evaluate(()=>JSON.parse(localStorage[Object.keys(localStorage).find(k=>k.startsWith('piano-tempo:'))])[0]);
  expect(attempt.source).toBe('mic');
  expect(attempt.played.map(n=>n.pitch)).toEqual([60]);
  expect(attempt.audio).toBeUndefined();
});
