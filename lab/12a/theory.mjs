import {detect} from '@tonaljs/chord-detect';
import {sequence} from '@tonaljs/voicing';
import {analyze,chordName,tonality,spell} from '../../lib/harmony.mjs';
import {progression,voicing} from '../../lib/improv.mjs';

const C=tonality(0);
const names=n=>spell(n,C);
// Include the third in the bass and open-position sevenths in every key.
// Oracle set independently from the two recognizers.
export function chords(){
  return Array.from({length:12},(_,i)=>[
    ['',[0,4,7]],['m',[0,3,7]],['7',[0,4,7,10]],['m7',[0,3,7,10]],
    ['maj7',[0,4,7,11]],['',[4,7,12]],['7',[4,10,12,19]]
  ].map(([label,intervals])=>{
    const notes=intervals.map(k=>48+i+k);
    return {notes,expected:names(i)+label+(intervals[0]?'/'+names(notes[0]):'')};
  })).flat();
}
export const tonal=notes=>detect(notes.map(names)).map(x=>x.replace(/M(?=\/|$)/,''));
export function local(pitches){
  const notes=pitches.map(pitch=>({pitch,startBeat:0,durationBeats:4}));
  const [chord]=analyze({written:{notes},measures:[{signature:{fifths:0,mode:'major'},startBeat:0,length:4}]},
    {start:0,end:4,first:0,last:0,notes});
  return [chordName(chord),...chord.options.map(c=>chordName(c,0,chord.key))];
}
export const symbols=['C','Dm7/C','G7/B','C','Am','D7','G','C/E','F','G7','C','E7','Am'];
const parsed=progression(symbols.join(' '),C,'4/4');
const pitch=s=>{
  const [,n,a,o]=/^([A-G])([b#]*)(-?\d+)$/.exec(s);
  return 12*(1+Number(o))+({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[n]+(a.startsWith('b')?-1:1)*a.length;
};
export function voices(external){
  const rows=external?sequence(symbols,{range:['C3','B4'],spacing:'close',bass:'root'}).map(ns=>ns.map(pitch)):parsed.map(voicing);
  const deviations=[];
  for(const [i,row] of rows.entries()){
    if(!row.length||row[0]%12!==parsed[i].bass%12)deviations.push([symbols[i],'bass']);
    if(!parsed[i].tones.every(t=>row.some(n=>n%12===t)))deviations.push([symbols[i],'missing']);
    // We asked for the upper voices in C3–B4. A separate bass can be lower.
    if(row.slice(1).some(n=>n<48||n>71))deviations.push([symbols[i],'range']);
  }
  return {count:rows.length,deviations};
}
