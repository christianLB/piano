import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {DOMParser} from 'linkedom';
import JSZip from 'jszip';
import {parseMusicXML} from '../lib/musicxml.js';
import {analyze,keyName,chordName} from '../lib/harmony.mjs';
import {backing} from '../lib/improv.mjs';

globalThis.DOMParser=DOMParser;
// Regression references chosen at identifiable arrivals and arpeggios.
// Columns: expected key name and [written bar, first chord, Roman numeral].
const reference={
  bach:['Do mayor',[1,'C','I'],[2,'Dm7/C','ii⁴₂'],[3,'G7/B','V⁶₅'],[4,'C','I'],[5,'Am/C','vi⁶'],[6,'D7/C','V⁴₂/V']],
  clementi:['Do mayor',[1,'C','I'],[2,'C','I'],[4,'G7','V⁷']],
  'mozart-k545':['Do mayor',[1,'C','I'],[2,'G7/D','V⁴₃'],[3,'F/C','IV⁶₄']],
  moonlight:['Do♯ menor',[1,'C#m','i'],[2,'C#m7/B','i⁴₂']],
  'chopin-nocturne-b108':['Do menor',[2,'Cm','i'],[4,'G7','V⁷']],
  'debussy-clair-de-lune':['Re♭ mayor',[1,'Db/F','I⁶']],
  'schumann-presque-trop-serieux-op15-10':['Sol♯ menor',[2,'G#m','i']],
  satie:['Re mayor',[1,'Gmaj7','IV⁷'],[2,'Dmaj7','I⁷']],
  arabesque:['La menor',[1,'Am','i'],[5,'Dm/A','iv⁶₄']]
};
const checked={keys:0,chords:0,degrees:0};
const catalog=JSON.parse(readFileSync('lib/shelf.json'));
const volumes=new Map(),totals={scores:0,bars:0,events:0,unknown:0,silent:0,low:0,high:0};
for(const entry of catalog){
  if(entry.volume&&!volumes.has(entry.volume))volumes.set(entry.volume,await JSZip.loadAsync(readFileSync('public'+entry.volume)));
  const xml=entry.volume?await volumes.get(entry.volume).file(entry.path).async('string'):
    readFileSync(entry.url.startsWith('/')?'public'+entry.url:'tests/fixtures/real/'+entry.url.split('/').at(-1),'utf8');
  const score=parseMusicXML(xml);
  const part={start:0,end:score.totalBeats,first:0,last:score.measures.length-1,notes:score.written.notes};
  const events=analyze(score,part);
  assert.ok(events.length,entry.id);
  for(const [i,c] of events.entries()){
    assert.ok(c.start<c.end&&Math.abs((events[i-1]?.end??0)-c.start)<.00001,entry.id);
    if(c.root==null)totals[c.pcs.length?'unknown':'silent']++;
    else if(c.confidence==='Baja')totals.low++;
    else if(c.confidence==='Alta')totals.high++;
  }
  assert.ok(Math.abs(events.at(-1).end-part.end)<.00001,entry.id);
  for(const n of backing(events,'arp'))assert.ok(n.startBeat>=0&&n.durationBeats>0&&n.startBeat+n.durationBeats<=part.end+.00001&&Number.isInteger(n.pitch));
  if(reference[entry.id]){
    const [key,...cases]=reference[entry.id];
    assert.equal(keyName(events[0].global),key,entry.id);
    checked.keys++;
    for(const [bar,name,roman] of cases){
      const c=events.find(e=>e.measure===bar-1);
      const message=entry.id+' bar '+bar;
      assert.equal(chordName(c),name,message);checked.chords++;
      assert.equal(c.roman,roman,message);checked.degrees++;
    }
  }
  totals.scores++;totals.bars+=score.measures.length;totals.events+=events.length;
  console.log(entry.id,keyName(events[0].global),events.slice(0,5).map(c=>[c.measure+1,chordName(c),c.roman].join(':')).join(' '));
}
assert.equal(checked.keys,Object.keys(reference).length);
console.log(JSON.stringify({totals,checked}));
