// Pitch classes are sounding semitones. All time arguments are written quarter beats.
export const pc=n=>((n%12)+12)%12;
const flats='C Db D Eb E F Gb G Ab A Bb B'.split(' ');
const sharps='C C# D D# E F F# G G# A A# B'.split(' ');
const names='Do Re♭ Re Mi♭ Mi Fa Fa♯ Sol La♭ La Si♭ Si'.split(' ');
const sharpNames='Do Do♯ Re Re♯ Mi Fa Fa♯ Sol Sol♯ La La♯ Si'.split(' ');
export const latin=(n,key)=> (key?.sharp?sharpNames:names)[pc(n)];
export const spell=(n,key)=> (key?.sharp?sharps:flats)[pc(n)];
export const qualities={'':[0,4,7],m:[0,3,7],dim:[0,3,6],aug:[0,4,8],
  '7':[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],'ø7':[0,3,6,10],dim7:[0,3,6,9],
  sus4:[0,5,7],sus2:[0,2,7],'6':[0,4,7,9],m6:[0,3,7,9],'9':[0,4,7,10,2],m9:[0,3,7,10,2],
  maj9:[0,4,7,11,2],add9:[0,4,7,2]};
const keys=Array.from({length:12},(_,i)=>i);
export function tonality(root,minor=false,sharp=[2,4,7,9,11].includes(pc(root+(minor?3:0)))){
  return {root:pc(root),minor,sharp,scale:(minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).map(x=>pc(x+root))};
}
export const keyName=k=>latin(k.root,k)+(k.minor?' menor':' mayor');
export function chordName(c,shift=0,key=c.key){
  if(c.root==null)return c.bass==null?'Silencio':'Sin definir';
  return spell(c.root+shift,key)+c.quality+(pc(c.bass)===c.root?'':'/'+spell(c.bass+shift,key));
}
const colors=keys.flatMap(root=>Object.entries(qualities).map(([quality,steps])=>({
  root,quality,tones:steps.map(s=>pc(root+s))
})));
const modes=keys.flatMap(n=>[tonality(n),tonality(n,true)]);
function signatureKey(s,minor){
  return tonality(s.fifths*7+(minor?9:0),minor,s.fifths>0);
}
function weight(notes,start,end){
  const w=new Float64Array(12);
  for(const n of notes){
    const len=Math.min(n.startBeat+n.durationBeats,end)-Math.max(n.startBeat,start);
    if(len>1e-6&&Number.isInteger(n.pitch))w[pc(n.pitch)]+=len;
  }
  return w;
}
export function estimateKey(score){
  const notes=score.written.notes;
  const w=weight(notes,0,Infinity);
  const sum=w.reduce((x,y)=>x+y,0)||1;
  const signature=score.measures[0]?.signature;
  const last=notes.at(-1)?.startBeat;
  const end=notes.filter(n=>n.startBeat+n.durationBeats>last);
  const bass=end.reduce((p,n)=>Math.min(p,n.pitch),Infinity);
  const options=signature?[signatureKey(signature,false),signatureKey(signature,true)]:modes;
  const ranked=options.map(k=>{
    const d=k.scale;
    const fit=(d.reduce((s,n)=>s+w[n],0)+.45*w[d[0]]+.15*w[d[2]]+.24*w[d[4]])/sum;
    const score=fit+(pc(bass)===k.root?.22:0)+(signature?.mode===(k.minor?'minor':'major')?.24:0);
    return {...k,score};
  }).sort((a,b)=>b.score-a.score);
  return {...ranked[0],margin:ranked[0].score-ranked[1].score,signature};
}

const triads=['I','ii','iii','IV','V','vi','vii°'];
const minorDegrees=['i','ii°','III','iv','V','VI','VII'];
function degree(root,key){
  const index=key.scale.indexOf(root);
  return index<0?null:(key.minor?minorDegrees:triads)[index];
}
export function symbols(c,key,next){
  if(c.root==null)return {roman:'—',role:'Indeterminada'};
  const d=pc(c.root-key.root);
  const third=pc(c.tones[1]-c.root);
  const dom=third===4 && ['', '7','9'].includes(c.quality);
  const resolves=next?.root!=null && pc(c.root-next.root)===7;
  const recipient=resolves && degree(next.root,key);
  const secondary=dom && d!==7 && recipient && ![0,5].includes(d) && !recipient.includes('°');
  const borrowed=!c.tones.every(t=>key.scale.includes(t)) &&
    c.tones.every(t=>tonality(key.root,!key.minor).scale.includes(t));
  let roman=['I','♭II','II','♭III','III','IV','♯IV','V','♭VI','VI','♭VII','VII'][d];
  if(third===3)roman=roman.toLowerCase();
  if(secondary)roman='V';
  const inv=c.tones.indexOf(pc(c.bass));
  const figure=c.tones.length===3?['','⁶','⁶₄'][inv]:['⁷','⁶₅','⁴₃','⁴₂'][inv];
  const special={dim:'°',dim7:'°','ø7':'ø',aug:'+',sus2:'sus2',sus4:'sus4',add9:'add9','6':'⁶',m6:'⁶'};
  roman+=special[c.quality]||'';
  if(!['6','m6','add9'].includes(c.quality))roman+=c.tones.length===5?'⁹':figure||'';
  let role=secondary?'Dominante secundaria':borrowed?'Préstamo posible':
    d===0?'Tónica':d===7 || d===11?'Dominante':[2,5].includes(d)?'Predominante':
    key.scale.includes(c.root)?'Color diatónico':'Cromático';
  if(secondary)roman+='/'+recipient;
  return {roman,role,secondary,borrowed,inversion:inv};
}

function rank(notes,start,end,key){
  const w=weight(notes,start,end);
  const pcs=keys.filter(i=>w[i]>0);
  const total=w.reduce((a,b)=>a+b,0);
  let bass=null;
  for(const n of notes)if(n.startBeat<end-1e-6 && n.startBeat+n.durationBeats>start+1e-6 &&
    Number.isInteger(n.pitch) && (bass==null||n.pitch<bass))bass=n.pitch;
  const unknown={root:null,quality:'',tones:[],bass,pcs,confidence:'Baja',options:[],fit:0};
  if(pcs.length<3)return unknown;
  const list=[];
  for(const c of colors){
    if(!w[c.root]||!w[c.tones[1]])continue;
    const missing=c.tones.filter(n=>!w[n]);
    if(missing.length && !(missing.length===1 && c.tones.length>=4 && missing[0]===pc(c.root+7)))continue;
    const support=c.tones.reduce((s,n)=>s+w[n],0)/total;
    const inv=c.tones.indexOf(pc(bass));
    const keyFit=c.tones.every(n=>key.scale.includes(n));
    const fit=support-.105*(c.tones.length-3)-.12*missing.length+
      (inv===0?.054:inv<0?-.11:0)+(keyFit?.029:0)+
      (c.quality==='7'&&!missing.length?.089:['7','m7','maj7','ø7'].includes(c.quality)?.046:0)-
      (['sus2','sus4','6','m6','add9'].includes(c.quality)?.045:0);
    list.push({...c,fit,support,bass,missing});
  }
  list.sort((a,b)=>b.fit-a.fit);
  const top=list[0];
  if(!top||top.support<.62)return unknown;
  const options=list.slice(1,3).filter(c=>c.fit>top.fit-.17);
  const margin=top.fit-(list[1]?.fit||0);
  const confidence=top.support<.78||margin<.025||top.missing.length?'Baja':top.support>.92&&margin>.075?'Alta':'Media';
  return {...top,pcs,options,confidence};
}

function analyzeBar(notes,start,end,key,measure,depth=0){
  const local=notes.filter(n=>n.startBeat<end-1e-6 && n.startBeat+n.durationBeats>start+1e-6);
  const block={...rank(local,start,end,key),start,end,key,measure};
  if(depth<3 && end-start>=1 && block.pcs.length>=4){
    const attacks=new Map();
    for(const n of local){
      const t=n.startBeat;
      if(t<start+.49||t>end-.49)continue;
      attacks.set(t,(attacks.get(t)||0)+1);
    }
    let split=null, best=block.fit+.087;
    for(const [t,hits] of [...attacks].sort((a,b)=>b[1]-a[1]).slice(0,12)){
      if(hits<2 && Math.abs(t-(start+end)/2)>.01)continue;
      const a=rank(local,start,t,key),b=rank(local,t,end,key);
      if(a.root==null||b.root==null||a.root===b.root&&a.quality===b.quality)continue;
      const fit=(a.fit*(t-start)+b.fit*(end-t))/(end-start);
      if(fit>best){split=t;best=fit;}
    }
    if(split!=null)return [...analyzeBar(local,start,split,key,measure,depth+1),...analyzeBar(local,split,end,key,measure,depth+1)];
  }
  return [block];
}
function embellishments(events,notes){
  const lanes=new Map();
  for(const n of notes){
    const id=[n.part,n.staff,n.voice].join('/');
    if(!lanes.has(id))lanes.set(id,[]);
    lanes.get(id).push(n);
  }
  for(const lane of lanes.values()){
    let i=0;
    lane.forEach((n,j)=>{
      while(i+1<events.length && events[i].end<=n.startBeat+1e-6)i++;
      const c=events[i],prev=lane[j-1],next=lane[j+1];
      if(!c||!c.tones.length||c.tones.includes(pc(n.pitch))||!next)return;
      const approach=n.pitch-prev?.pitch, release=next.pitch-n.pitch;
      if(Math.abs(release)>2||!release||next.startBeat<=n.startBeat||
        next.startBeat-n.startBeat-n.durationBeats>.01||!c.tones.includes(pc(next.pitch)))return;
      let kind='Nota ajena';
      if(n.startBeat<c.start-1e-6 || approach===0)kind='Retardo posible';
      else if(prev && prev.startBeat<n.startBeat && Math.abs(approach)<=2 && approach*release>0)kind='Nota de paso posible';
      else if(prev && prev.pitch===next.pitch)kind='Bordadura posible';
      else if(Math.abs(approach)>2 && approach*release<0)kind='Apoyatura posible';
      c.ornaments.push({kind,pitch:n.pitch,to:next.pitch});
    });
  }
}
function cadence(a,b){
  if(a?.root==null||b.root==null)return '';
  const d=pc(a.root-b.key.root);
  if(b.root===b.key.root && d===7 && a.tones.includes(pc(a.root+4)))return 'Enlace auténtico V–I';
  if(b.root===b.key.root && d===5)return 'Enlace plagal IV–I';
  if(d===7 && b.root===b.key.scale[5])return 'Resolución evitada';
  return '';
}
export function analyze(score,part){
  if(!part)return [];
  const global=estimateKey(score),events=[];
  const {start,end,notes,first,last}=part;
  let key=global, previous=global.signature,offset=0;
  for(let i=first;i<=last;i++){
    const m=score.measures[i],s=m.signature;
    if(s && (s.fifths!==previous?.fifths||s.mode!==previous?.mode)){
      key=signatureKey(s,s.mode==='minor');previous=s;
    }
    const a=Math.max(start,m.startBeat),b=Math.min(end,m.startBeat+m.length);
    if(b-a<1e-6)continue;
    while(offset<notes.length && notes[offset].startBeat+notes[offset].durationBeats<=a)offset++;
    let limit=offset;
    while(limit<notes.length && notes[limit].startBeat<b)limit++;
    events.push(...analyzeBar(notes.slice(offset,limit),a,b,key,i));
  }
  let tonic=null;
  events.forEach((c,i)=>{
    const prev=events[i-1],next=events[i+1];
    // Require a dominant, its resolution and further support before
    // suggesting a modulation with no written change of signature.
    if(tonic && (tonic.source!==c.key || !c.tones.every(t=>tonic.key.scale.includes(t))))tonic=null;
    if(c.root!=null && prev?.quality==='7' && pc(prev.root-c.root)===7 &&
       !c.key.scale.includes(c.root) && ['','m'].includes(c.quality) && next?.tones.length){
      const possible=tonality(c.root,c.quality==='m');
      if(next.tones.every(t=>possible.scale.includes(t)))tonic={key:possible,source:c.key};
    }
    if(tonic)c.key=tonic.key;
    c.global=global;c.ornaments=[];
    c.modulation=!!prev && (c.key.root!==prev.key.root||c.key.minor!==prev.key.minor);
    Object.assign(c,symbols(c,c.key,next));
    c.cadence=cadence(prev,c);
  });
  embellishments(events,notes);
  return events;
}

export function describe(c,level){
  if(c.root==null)return c.pcs.length?'Faltan notas o hay varias lecturas. Escuchá el pasaje o ampliá la selección.':'Silencio en esta parte del pasaje.';
  const notes=c.tones.map(n=>latin(n,c.key)).join(', ');
  const action=c.secondary?'Prepara de forma momentánea el acorde siguiente.':
    c.borrowed?'Comparte notas con el modo paralelo. Probá alternar mayor y menor.':
    ({'Tónica':'Escuchá el punto de reposo.','Dominante':'Escuchá la tensión antes de volver a la tónica.',
      'Predominante':'Puede preparar la llegada de la dominante.'}[c.role]||'Compará su color con el acorde anterior.');
  return 'Bajo en '+latin(c.bass,c.key)+'. '+action+(level>0?' '+c.roman+' en '+keyName(c.key)+' · '+notes+'.':'')+
    (level===2?' '+(['Estado fundamental','Primera inversión','Segunda inversión','Tercera inversión','Cuarta inversión'][c.inversion]||'Bajo ajeno al acorde')+
      '. Cobertura por duración '+Math.round(c.support*100)+' %. '+(c.missing.length?'Falta '+c.missing.map(latin).join(', ')+'.':''):'');
}
