const {test,expect}=require('@playwright/test');
const {persisted}=require('./study-storage.cjs');
const btn=(page,name)=>page.getByRole('button',{name,exact:true});
const panel=page=>page.locator('dialog[open] .gps-room');
test.use({actionTimeout:10000});
async function ready(page){
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
  if(!await btn(page,'GPS de improvisación').isVisible())await btn(page,'Pasaje').click();
}
async function open(page){
  await btn(page,'GPS de improvisación').click();
  await expect(panel(page)).toBeVisible();
}
async function probe(page){
  await page.addInitScript(()=>{
    window.attacks=[];
    const create=AudioContext.prototype.createOscillator;
    const ids=new Map();
    AudioContext.prototype.createOscillator=function(){
      if(!ids.has(this))ids.set(this,ids.size);
      const osc=create.call(this),start=osc.start,stop=osc.stop,set=osc.frequency.setValueAtTime;
      const note={ctx:ids.get(this)};
      osc.frequency.setValueAtTime=function(hz,t){
        note.pitch=Math.round(69+12*Math.log2(hz/440));return set.call(this,hz,t);
      };
      osc.start=function(t){
        note.t=t;window.attacks.push(note);return start.call(this,t);
      };
      osc.stop=function(t){note.end=t;return stop.call(this,t);};
      return osc;
    };
  });
}
test('GPS · actual Web Audio, hot handoffs, held human key and stop',async({page})=>{
  await probe(page);await ready(page);await open(page);
  const room=panel(page);
  await expect(room).toHaveAttribute('data-engine','worker');
  await btn(room,'▶ Iniciar GPS').click();
  await expect(room).toHaveAttribute('data-slot','2');
  const log=()=>page.evaluate(()=>window.attacks);
  expect(await log()).toHaveLength(0);
  await page.keyboard.press('2');
  await expect.poll(async()=>(await log()).length).toBeGreaterThan(0);
  const low=await log();
  expect(low.every(n=>n.pitch<60)).toBeTruthy();
  await page.keyboard.press('3');
  await expect(room).toHaveAttribute('data-active','right');
  await expect(room.locator('[data-attack=right]').first()).toBeVisible();
  const first=(await log()).length;
  await expect.poll(async()=>(await log()).length).toBeGreaterThan(first);
  expect((await log()).slice(first).every(n=>n.pitch>=60)).toBeTruthy();
  await page.keyboard.press('4');
  await expect(room).toHaveAttribute('data-active','auto');
  const from=(await log()).length;
  await expect.poll(async()=>new Set((await log()).slice(from).map(n=>n.pitch>=60)).size).toBe(2);
  expect(new Set((await log()).map(n=>n.ctx)).size).toBe(1);
  await page.keyboard.down('a');
  await page.keyboard.press('1');
  await expect(room).toHaveAttribute('data-active','listen');
  const stopped=await log();
  expect(stopped.at(-1)).toMatchObject({ctx:1,pitch:60});
  expect(stopped.at(-1).end).toBeUndefined();
  await page.waitForTimeout(780);
  expect(await log()).toEqual(stopped);
  await page.keyboard.up('a');
  expect((await log()).at(-1).end).toBeGreaterThan(0);
  await btn(room,'■ Detener').click();
  await expect(room).toHaveAttribute('data-slot','0');
  await page.keyboard.press('Escape');
  await expect(room).toHaveCount(0);
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
});

test('GPS · live detour, target, controls, phrase memory and return',async({page})=>{
  await ready(page);await open(page);
  const room=panel(page),path=room.locator('ol strong');
  await expect(path).toHaveText(['C','Dm7','G7','C']);
  await expect(room.locator('.gps-tip')).toContainText('Probá esta idea');
  await btn(room,'▶ Iniciar GPS').click();
  await page.keyboard.press('t');
  await expect(room.locator('.gps-tip')).toContainText('resolver');
  await expect(path).toHaveText(['C','Dm7','G7','C']);
  await page.waitForTimeout(90);await page.keyboard.press('t');
  await expect(path).toHaveText(['C','D7','G7','C']);
  await expect(room).toHaveAttribute('data-changes','1');
  await btn(room,'Fijar motivo').click();
  const fixed=await room.locator('.gps-memory span').textContent();
  await page.keyboard.press('d');
  await expect(room.locator('.gps-memory span')).toHaveText(fixed);
  await expect(path.first()).toHaveText('D7');
  await room.getByLabel('Destino',{exact:true}).selectOption('21');
  await expect(path.last()).toHaveText('Am');
  for(const name of ['Tempo GPS','Aventura','Densidad','Tensión'])await room.getByLabel(name,{exact:true}).press('End');
  await expect(path.nth(1)).toHaveText('Gb7');
  await expect(path.nth(3)).toHaveText('E9');
  await btn(room,'Volver a casa').click();
  await expect(path.last()).toHaveText('C');
  await expect(btn(room,'Fijar motivo')).toBeDisabled();
  await btn(room,'■ Detener').click();
  await room.getByLabel('Partida').selectOption({label:'Nocturno'});
  await expect(path.first()).toHaveText('Am');
  await btn(room,'Improvisar con base').click();
  await expect(page.getByRole('dialog',{name:'Improvisar',exact:true})).toBeVisible();
  await btn(page.locator('dialog[open]'),'GPS de improvisación').click();
  await expect(room).toBeVisible();
  for(const k of ['h','f','a'])await page.keyboard.down(k);
  await expect(path).toHaveText(['C','F','G7','C']);
  for(const k of ['h','f','a'])await page.keyboard.up(k);
});

test('GPS · Bach region, human-only recording, discard guard and storage',async({page})=>{
  await ready(page);
  await page.getByLabel('Abrir MusicXML',{exact:true}).setInputFiles('tests/fixtures/real/JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml');
  await expect(page.getByTestId('score-info')).toContainText('35 compases');
  const map=page.locator('.map-track button');
  await map.first().click();
  await map.nth(3).click({modifiers:['Shift']});
  await open(page);
  const room=panel(page);
  await room.getByLabel('Partida').selectOption({label:'Pasaje · C'});
  await btn(room,'Automático').click();
  await btn(room,'▶ Iniciar GPS').click();
  await btn(room,'Grabar idea').click();
  await expect(room.getByLabel('Tempo GPS')).toBeDisabled();
  for(const k of ['a','d','g'])await page.keyboard.press(k,{delay:120});
  await expect(room).toHaveAttribute('data-slot',/[3-7]/);
  await btn(room,'Finalizar idea').click();
  page.once('dialog',d=>d.dismiss());
  await page.keyboard.press('Escape');
  await expect(room).toBeVisible();
  await room.getByLabel('Nombre de la idea').fill('Solo yo 1234');
  await expect(room).toHaveAttribute('data-mode','auto');
  await btn(room,'Guardar idea').click();
  await expect(room.locator('.ideas summary')).toContainText('1');
  const key='piano-ideas:v1';
  const [take]=JSON.parse((await persisted(page,key))[key]);
  expect(take.notes.map(n=>n.pitch)).toEqual([60,64,67]);
  expect(take.origin).toBeTruthy();
  expect(await persisted(page,'piano-attempts:')).toEqual({});
  await btn(room,'Volver al atril').click();
  await expect(page.getByTestId('score-info')).toContainText('35 compases');
  await page.reload();await open(page);
  await panel(page).locator('.ideas summary').click();
  await btn(panel(page),'Solo yo 1234').click();
  await expect(btn(panel(page),'Detener')).toBeVisible();
});

test('GPS · fallback without worker still plays and stops',async({page})=>{
  await probe(page);
  await page.addInitScript(()=>{window.Worker=class{constructor(url){if(String(url).includes('/assets/gps-'))throw Error('disabled');}};});
  await ready(page);await open(page);
  const room=panel(page);
  await expect(room).toHaveAttribute('data-engine','local');
  await btn(room,'Melodía').click();
  await btn(room,'▶ Iniciar GPS').click();
  await expect.poll(()=>page.evaluate(()=>window.attacks.length)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  const count=await page.evaluate(()=>window.attacks.length);
  await page.waitForTimeout(900);
  expect(await page.evaluate(()=>window.attacks.length)).toBe(count);
});

for(const width of [390,768,1440])test('GPS · local worker offline at '+width,async({page},info)=>{
  await page.setViewportSize({width,height:width===390?844:980});
  await ready(page);
  if(width<1024&&await btn(page,'Pasaje').isVisible())await btn(page,'Pasaje').click();
  await btn(page,'Biblioteca').click();
  await btn(page,'Sin conexión').click();
  await btn(page,'Preparar este equipo').click();
  await expect(page.getByRole('heading',{name:'Tu atril está listo'})).toBeVisible({timeout:40000});
  await page.reload();
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
  await page.context().setOffline(true);
  if(!await btn(page,'GPS de improvisación').isVisible())await btn(page,'Pasaje').click();
  await open(page);
  const room=panel(page);
  await expect(room).toHaveAttribute('data-engine','worker');
  await room.getByLabel('Partida').selectOption({label:'Impulso'});
  await btn(room,'Acompañar').click();
  await room.getByRole('button',{name:'Do4',exact:true}).click();
  await expect(room.locator('.gps-memory span')).toContainText('Do4');
  expect(await room.evaluate(e=>[e,e.parentElement,...e.querySelectorAll('.gps-map,.gps-config,.gps-modes,.gps-sliders,.gps-memory')].every(x=>x.scrollWidth<=x.clientWidth+1))).toBeTruthy();
  await page.locator('dialog[open]').screenshot({path:info.outputPath('GPS-'+width+'.png')});
});
