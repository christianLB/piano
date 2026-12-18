import {PNG} from 'pngjs';
// Original rounded keyboard mark. Keep all keys inside the maskable safe zone.
export function icon(size){
  const png=new PNG({width:size,height:size});
  const rect=(x,y,w,h,r)=>Math.hypot(Math.max(0,Math.abs(x)-w+r),Math.max(0,Math.abs(y)-h+r))<=r;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let pixel=[20,71,61];
    const u=(x+.5)/size*100-50,v=(y+.5)/size*100-50;
    for(let i=-2;i<=2;i++)if(rect(u-i*12,v,5.25,24,2))pixel=i===0?[219,235,154]:[252,249,235];
    for(const n of [-18,-6,18])if(rect(u-n,v+11,3.8,14,1.5))pixel=[20,71,61];
    png.data.set([...pixel,255],(y*size+x)*4);
  }
  return PNG.sync.write(png);
}
