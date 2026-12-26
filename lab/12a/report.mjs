import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {Explorer} from './navigator.mjs';
import {cases,seeded} from './cases.mjs';
import assert from 'node:assert/strict';

const read=name=>JSON.parse(readFileSync('raw/'+name+'.json','utf8'));
function collect(){
  const model=new Explorer(cases[1].rows,seeded(12));
  const samples=read('listen').map(({prefix,target,continuation})=>{
    const explore=model.generate({prefix,target});
    assert.equal(explore.at(-1),target);
    return {prefix,target,continuation,explore};
  });
  return {js:read('js'),python:read('python'),browser:read('browser'),ingress:read('ingress'),samples};
}
const saved=process.argv.includes('--saved');
const data=saved?JSON.parse(readFileSync('results.json','utf8')):collect();
assert.equal(data.browser.valid,128);
assert.equal(data.js.licenses.length,20);
assert.equal(data.samples.length,12);
mkdirSync('dist',{recursive:true});
if(!saved)writeFileSync('results.json',JSON.stringify(data,(k,v)=>typeof v==='number'?+v.toFixed(5):v,2)+'\n');
writeFileSync('dist/Piano-12A.html',readFileSync('listen.html','utf8')
  .replace('/*DATA*/null',JSON.stringify(data).replaceAll('<','\\u003c')));
console.log('dist/Piano-12A.html');
