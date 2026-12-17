// Shared by the audio worklet, the file laboratory and the offline tests.
// A rolling Hann window is zero padded for sub-bin peak interpolation.
const N = 8192, WINDOW = 4096;
const hann = Float32Array.from({ length: WINDOW }, (_,i) => .5 - .5*Math.cos(2*Math.PI*i/WINDOW));
const sine = Float32Array.from({ length: N }, (_,i) => Math.sin(2*Math.PI*i/N));

function transform(x,y) {
  for (let i=1,j=0; i<N; i++) {
    let bit=N>>1;
    for (;j&bit; bit>>=1) j^=bit;
    j^=bit;
    if (i<j) { const tmp=x[i]; x[i]=x[j]; x[j]=tmp; }
  }
  for (let half=1; half<N; half*=2) {
    for (let i=0; i<N; i+=2*half) {
      for (let j=i,k=0; j<i+half; j++, k+=N/(half*2)) {
        const c=sine[k+N/4], s=sine[k], v=j+half;
        const re=c*x[v]+s*y[v], im=c*y[v]-s*x[v];
        x[v]=x[j]-re; y[v]=y[j]-im;
        x[j]+=re; y[j]+=im;
      }
    }
  }
}

export class PianoDetector {
  constructor(rate, options={}) {
    this.rate=rate;
    this.options={ tuning:440, floor:.002, poly:false, ...options };
    this.frame=new Float32Array(WINDOW);
    this.x=new Float32Array(N);
    this.y=new Float32Array(N);
    this.power=new Float32Array(N/2);
    this.samples=0;
    this.active=new Map();
    this.previously=[];
    this.attack=-1;
    this.envelope=0;
    this.frames=[];
    this.lastAttack=-1;
  }

  peaks() {
    const {x,y,power,frame,rate}=this;
    for (let i=0;i<WINDOW;i++) x[i]=hann[i]*frame[i];
    x.fill(0,WINDOW); y.fill(0);
    transform(x,y);
    let max=0;
    const end=Math.min(N/2-2, Math.ceil(5400*N/rate));
    for (let i=1;i<=end+1;i++) {
      power[i]=x[i]*x[i]+y[i]*y[i];
      max=Math.max(max,power[i]);
    }
    const peaks=[];
    for (let i=2;i<=end;i++) {
      if (power[i]<max*.008 || power[i]<=power[i-1] || power[i]<power[i+1]) continue;
      const a=Math.log(power[i-1]), b=Math.log(power[i]), c=Math.log(power[i+1]);
      const hz=(i+.5*(a-c)/(a-2*b+c))*rate/N;
      const midi=69+12*Math.log2(hz/this.options.tuning);
      const pitch=Math.round(midi);
      if (pitch<21 || pitch>108) continue;
      peaks.push({pitch, hz, cents:Math.round((midi-pitch)*100), strength:Math.sqrt(power[i]/max)});
    }
    // A lower partial with supporting harmonics outranks a louder overtone.
    const harmonic=(h,f) => {
      const n=Math.round(h/f);
      return n>=2 && n<=12 && Math.abs(h-n*f)<Math.max(4,h*.016);
    };
    for (const p of peaks) {
      const support=peaks.filter(q=>harmonic(q.hz,p.hz));
      p.score=p.strength+support.reduce((s,q)=>s+.7*q.strength,0);
    }
    const chosen=[];
    for (const p of peaks.sort((a,b)=>b.score-a.score)) {
      if (chosen.some(q=>q.pitch===p.pitch || harmonic(p.hz,q.hz) || harmonic(q.hz,p.hz))) continue;
      if (p.strength<.18 && p.score<.65) continue;
      chosen.push(p);
      if (chosen.length===4) break;
    }
    return chosen;
  }

  push(chunk) {
    this.samples+=chunk.length;
    this.frame.copyWithin(0,chunk.length);
    this.frame.set(chunk,WINDOW-chunk.length);
    const now=this.samples/this.rate, dt=chunk.length/this.rate;
    let energy=0;
    for (const value of chunk) energy+=value*value;
    const rms=Math.sqrt(energy/chunk.length);
    const {floor,poly}=this.options;
    if (rms>floor && (this.envelope<=floor || rms>this.envelope*(poly?1.65:2.35)) && now-this.attack>.095) this.attack=now-dt;
    this.envelope=poly ? Math.max(rms,this.envelope*Math.exp(-dt/.075)) : rms;
    const peaks=rms>floor ? this.peaks() : [];
    let candidates=poly ? peaks : peaks.slice(0,1);
    // A decaying bass string can leave its octave louder than the fundamental.
    const sustained=this.active.keys().next().value;
    if (!poly && sustained && this.attack===this.lastAttack && peaks[0]?.pitch===sustained+12) {
      candidates=[{ ...peaks[0], pitch:sustained, hz:peaks[0].hz/2 }];
    }
    // In a decaying chord a partial may become prominent without a new
    // attack. Compare absolute energy with the same band 60–100 ms ago.
    const history=this.frames[0];
    const notes=[], ended=[];
    for (const [pitch,last] of this.active) {
      if (!candidates.some(p=>p.pitch===pitch) && now-last>.055) {
        this.active.delete(pitch); ended.push(pitch);
      }
    }
    for (const p of candidates) {
      if (now-this.attack<.05 || !this.previously.includes(p.pitch)) continue;
      const repeated=this.attack>this.lastAttack && now-this.attack>.045;
      if (!this.active.has(p.pitch) || repeated) {
        if (poly && rms<floor*1.7) continue;
        if (poly && history) {
          const bin=Math.round(p.hz*N/this.rate);
          const power=x=>Math.max(x[bin-1],x[bin],x[bin+1]);
          if (power(this.power)<power(history)*4) continue;
        }
        if (this.active.has(p.pitch)) ended.push(p.pitch);
        const uncertain=Math.abs(p.cents)>36 || (!poly && peaks[1]?.score>p.score*.73) || (poly && p.strength<.29);
        notes.push({pitch:p.pitch, uncertain, time: now-this.attack<.13 ? this.attack : now-WINDOW/2/this.rate-dt});
      }
      this.active.set(p.pitch, now);
    }
    if (poly) {
      const frame=this.frames.length===4 ? this.frames.shift() : new Float32Array(N/2);
      if (rms>floor) frame.set(this.power);
      else frame.fill(0);
      this.frames.push(frame);
    }
    if (notes.length) this.lastAttack=this.attack;
    this.previously=candidates.map(p=>p.pitch);
    return {rms,peaks:candidates,notes,ended,now};
  }
}

export function inspectSamples(samples, rate, options) {
  const detector=new PianoDetector(rate,options);
  const events=[];
  for (let i=0;i+1024<=samples.length;i+=1024) events.push(...detector.push(samples.subarray(i,i+1024)).notes);
  return events;
}

if (typeof AudioWorkletProcessor !== 'undefined') {
  registerProcessor('piano-listener', class extends AudioWorkletProcessor {
    constructor({processorOptions}) {
      super();
      this.detector=new PianoDetector(sampleRate,processorOptions);
      this.buffer=new Float32Array(1024);
      this.index=0;
      this.port.onmessage=e=>Object.assign(this.detector.options,e.data);
    }
    process(inputs) {
      const channel=inputs[0]?.[0];
      if (channel) for (const value of channel) {
        this.buffer[this.index++]=value;
        if (this.index===this.buffer.length) {
          this.index=0;
          const frame=this.detector.push(this.buffer);
          this.port.postMessage({...frame,clock:currentTime+channel.length/sampleRate});
        }
      }
      return true;
    }
  });
}
