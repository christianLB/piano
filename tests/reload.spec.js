const {test,expect}=require('@playwright/test');
const {persisted}=require('./study-storage.cjs');
const demo=require('../lib/shelf.json').find(s=>s.id==='demo');
const book='piano-practice:v1:'+demo.hash;
const btn=(page,name)=>page.getByRole('button',{name,exact:true});
test('a notebook write cut between validation and commit resumes once on reload',async({page})=>{
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
  await page.evaluate(key=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(value){
      const req=put.apply(this,arguments);
      if(this.name==='rows'&&value.id===key)req.onsuccess=()=>this.transaction.abort();
      return req;
    };
  },book);
  await page.locator('[data-note-id]').first().click();
  await page.getByLabel('Nombre de marcador o región').fill('Reanudado');
  await btn(page,'Crear marcador').click();
  await expect(page.getByRole('alert').filter({hasText:'Escritura pendiente'})).toBeVisible();
  expect((await persisted(page,book))[book]).toBeUndefined();
  await page.reload();
  await expect(btn(page,'◆ Reanudado')).toBeVisible();
  expect(await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('piano-pending:')))).toEqual([]);
  await page.reload();
  await expect(btn(page,'◆ Reanudado')).toBeVisible();
  expect(JSON.parse((await persisted(page,book))[book])).toHaveLength(1);
});

test('a stale tab draft is kept for export without overwriting a different committed mark',async({page})=>{
  await page.goto('/');
  await expect(page.locator('[data-note-id]')).toHaveCount(22);
  await page.locator('[data-note-id]').first().click();
  await page.getByLabel('Nombre de marcador o región').fill('Vigente');
  await btn(page,'Crear marcador').click();
  await expect(btn(page,'◆ Vigente')).toBeVisible();
  await page.evaluate(async key=>{
    const req=indexedDB.open('piano-study-v2');
    const read=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    const db=await read(req);
    const {id}=await read(db.transaction('meta').objectStore('meta').get('active'));
    db.close();
    sessionStorage.setItem('piano-pending:'+id+':'+key,JSON.stringify({ancestors:[null],
      value:JSON.stringify([{id:'draft',kind:'marker',start:'m/1',end:'m/1',label:'Borrador'}])}));
  },book);
  await page.reload();
  await expect(btn(page,'◆ Vigente')).toBeVisible();
  await expect(btn(page,'◆ Borrador')).toHaveCount(0);
  await expect(page.getByText(/Hay una anotación interrumpida/)).toBeVisible();
  await btn(page,'Biblioteca').click();
  await btn(page,'Respaldo').click();
  await expect(page.locator('[data-count=pending]')).toHaveText('1');
  await btn(page,'Exportar todo').click();
  await expect(page.locator('.backup-download')).toContainText('Copia parcial');
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:/Descargar Piano-/}).click();
  const file=require('node:fs').readFileSync(await (await pending).path());
  expect(file.includes('Borrador')).toBe(true);
  expect(file.includes('Vigente')).toBe(true);
});
