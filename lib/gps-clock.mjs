import {midiToHz} from './playback.js';
import {advance,bassLine,frames,permits} from './gps.mjs';
import {phrase} from './gps-phrase.mjs';

// Each replacement invalidates pending replies for BOTH bars. A lost
// reply can't block the audio clock or introduce an old melody.
export class Planner {
  constructor(create,report){
    this.report=report;
    this.id=0;
    try{
      this.worker=create();
      this.worker.onmessage=({data})=>this.accept(data);
      this.worker.onerror=e=>{e.preventDefault();this.fallback();};
    }catch{this.fallback();}
  }
  fallback(){
    this.worker?.terminate();
    this.worker=null;
    this.report('local');
    if(this.requests)this.plan(this.requests);
  }
  plan(requests){
    this.requests=requests;
    this.id+=2;
    this.bars=requests.map(frame=>({left:bassLine(frame),right:[]}));
    clearTimeout(this.timeout);
    if(this.worker)this.timeout=setTimeout(()=>this.fallback(),500);
    this.pending=2;
    requests.forEach((frame,i)=>{
      const id=this.id+i;
      if(this.worker)this.worker.postMessage({id,frame});
      else this.accept({id,notes:phrase(frame)});
    });
  }
  accept({id,notes}){
    const bar=this.bars?.[id-this.id];
    if(!bar||bar.ready)return;
    bar.ready=true;
    bar.right=notes;
    if(!--this.pending){
      clearTimeout(this.timeout);
      this.report(this.worker?'worker':'local');
    }
  }
  dispose(){
    clearTimeout(this.timeout);
    this.worker?.terminate();
    this.bars=null;
  }
}

export class GpsClock {
  constructor(planner,update,error){
    this.planner=planner;
    this.update=update;
    this.error=error;
    this.voices=new Set();
    this.step=0;
  }
  set(state){
    this.state=state;
    this.planner.plan([frames(state),frames(advance(state))]);
  }
  role(role){
    this.state={...this.state,role};
    if(role==='listen')this.active='listen';
    for(const v of this.voices)if(!permits(role,v.hand))this.release(v);
  }
  release(v){
    const time=this.audio.currentTime;
    const level=v.gain.gain;
    if(time<=v.start){
      // The scheduler looks ahead. Cancel an unstarted attack completely.
      level.cancelScheduledValues(time);
      level.setValueAtTime(0,time);
      v.osc.stop(time);
    }else{
      if(level.cancelAndHoldAtTime)level.cancelAndHoldAtTime(time);
      else level.cancelScheduledValues(time);
      level.setTargetAtTime(0,time,.009);
      v.osc.stop(time+.05);
    }
    this.voices.delete(v);
  }
  play({pitch,span,hand},start,unit){
    const ctx=this.audio,osc=ctx.createOscillator(),gain=ctx.createGain();
    const v={osc,gain,hand,pitch,start};
    this.voices.add(v);
    osc.type=hand==='left'?'sine':'triangle';
    osc.frequency.setValueAtTime(midiToHz(pitch),start);
    const end=start+span*unit;
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(hand==='left'?.085:.064,start+.012);
    gain.gain.exponentialRampToValueAtTime(.017,end);
    gain.gain.setTargetAtTime(0,end,.012);
    osc.connect(gain).connect(ctx.destination);
    osc.onended=()=>{osc.disconnect();gain.disconnect();this.voices.delete(v);};
    osc.start(start);
    osc.stop(end+.07);
  }
  // Release overlapping machine notes only. A held key remains human-owned.
  key(pitch,down){
    if(down){
      this.held.add(pitch);
      for(const v of this.voices)if(v.pitch===pitch)this.release(v);
    }else this.held.delete(pitch);
  }
  held=new Set();
  tick(){
    const now=this.audio.currentTime;
    if(this.due>now+.036)return;
    const slot=this.step%8;
    let bar=this.planner.bars[0];
    if(slot===0&&this.step){
      bar=this.planner.bars[1];
      this.set(advance(this.state));
    }
    const unit=30/this.state.bpm;
    const start=Math.max(this.due,now+.004);
    // Never replay a queue of missed attacks after a stalled main thread.
    if(slot%2===0)this.active=this.state.role;
    const attacks=[];
    for(const hand of ['left','right']){
      if(!permits(this.active,hand)||!permits(this.state.role,hand))continue;
      for(const n of bar[hand])if(n.slot===slot&&!this.held.has(n.pitch)){
        this.play(n,start,unit);
        attacks.push(n);
      }
    }
    this.update(this.state,slot,this.active,attacks);
    this.step++;
    this.due=start+unit;
  }
  async start(){
    if(this.audio)return;
    let ctx;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      ctx=this.audio=new Audio();
      await ctx.resume();
      if(this.audio!==ctx)return;
      this.due=ctx.currentTime+.025;
      this.tick();
      this.timer=setInterval(()=>this.tick(),16);
    }catch{
      if(ctx&&this.audio!==ctx)return;
      this.stop();this.error();
    }
  }
  stop(){
    clearInterval(this.timer);
    for(const v of this.voices)this.release(v);
    this.audio?.close().catch(()=>{});
    this.audio=null;
    this.step=0;
  }
}
