import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'msedge'});
try{
  const page=await browser.newPage({offline:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
    window.played=[];
    const create=AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator=function(){
      const node=create.apply(this,arguments),start=node.start.bind(node);
      node.start=(...args)=>{
        window.played.push(Math.round(69+12*Math.log2(node.frequency.value/440)));
        return start(...args);
      };
      return node;
    };
  });
  await page.goto(pathToFileURL(resolve('dist/Piano-12A.html')).href);
  for(const width of [320,390,980]){
    await page.setViewportSize({width,height:820});
    await page.locator('summary').click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:'raw/view-'+width+'.png',fullPage:true});
    await page.locator('summary').click();
  }
  for(let i=0;i<12;i++){
    await page.evaluate(()=>window.played=[]);
    for(const [side,count] of [['a',12],['b',24]]){
      await page.click('#'+side);
      await page.waitForFunction(n=>window.played.length===n,count);
    }
    const [notes,q]=await page.evaluate(index=>[window.played,data.samples[index]],i);
    assert.deepEqual(notes.slice(0,4),q.prefix);
    assert.deepEqual(notes.slice(12,16),q.prefix);
    assert.equal(notes[11],q.target);assert.equal(notes[23],q.target);
    assert.deepEqual([notes.slice(4,12).join(),notes.slice(16).join()].sort(),[q.continuation.join(),q.explore.join()].sort());
    await page.click('#stop');
    await page.locator('[data-v]').nth(i%3).click();
    await page.click('#reveal');
    assert.match(await page.innerText('#revealed'),/Continuator/);
    await page.click('#next');
    assert.equal(await page.locator('#revealed').isVisible(),false);
  }
  assert.match(await page.innerText('#summary'),/^12 de 12/);
  assert.deepEqual(errors,[]);
  console.log('12 offline pairs · 288 verified attacks · 320, 390, 980px');
}finally{await browser.close()}
