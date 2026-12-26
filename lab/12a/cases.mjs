// Generated pitch tokens, never a library work, a take or a MIDI file.
export function seeded(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}
export function fixture(count) {
  const rand=seeded(1201);
  const alphabet=[60,62,64,65,67,69,71,72];
  const rows=Array.from({length:count},()=>{
    let pos=Math.floor(rand()*8);
    return Array.from({length:16},()=>{
      pos=(pos+[0,1,-1,2,-2,3][Math.floor(rand()*6)]+8)%8;
      return alphabet[pos];
    });
  });
  const requests=Array.from({length:64},(_,i)=>({
    prefix:rows[(i*7)%rows.length].slice(i%10,i%10+4),
    target:alphabet[(i*3+1)%8]
  }));
  return {rows,requests};
}
export function stats(times) {
  const a=[...times].sort((a,b)=>a-b);
  const q=p=>+a[Math.ceil(p*a.length)-1].toFixed(5);
  return {n:a.length,p50:q(.5),p95:q(.95),max:q(1)};
}
export const cases=[fixture(8),fixture(64)];
