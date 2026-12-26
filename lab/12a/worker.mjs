import {cases,seeded} from './cases.mjs';
import {Navigator,Explorer} from './navigator.mjs';
import {progression,backing} from '../../lib/improv.mjs';
import {tonality} from '../../lib/harmony.mjs';

const rows=cases[1].rows;
const engines={strict:new Navigator(rows,seeded(12)),explore:new Explorer(rows,seeded(12))};
const bases={60:'G7 C',67:'D7 G',69:'E7 Am',72:'G7 C'};

self.onmessage=({data:{id,mode,prefix,target}})=>{
  const chords=bases[target]||'';
  const base=chords?backing(progression(chords,tonality(target,target===69),'4/4'),'arp'):[];
  const phrase=engines[mode].generate({prefix,target});
  self.postMessage({id,phrase,backing:base,chords});
};
