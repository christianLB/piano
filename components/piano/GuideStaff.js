import {latin,spell} from '../../lib/harmony.mjs';
import {tone} from '../../lib/improv.mjs';

// Fixed treble register for reading from C4 to C5. Independent of OSMD,
// so switching harmony never reflows the score behind the dialog.
export default function GuideStaff({chord}){
  const pitches=Array.from({length:13},(_,i)=>60+i)
    .filter(n=>tone(chord,n)!=='outside');
  return <svg className="guide-staff" viewBox="0 0 360 86" role="img"
    aria-label={'Guía en clave de sol · '+pitches.map(p=>latin(p,chord.key)).join(' ')}>
    {[14,22,30,38,46].map(y=><path key={y} d={'M4 '+y+'H356'} stroke="#aabdb3" strokeWidth=".8"/>)}
    <text x="6" y="46" fontFamily="Segoe UI Symbol,serif" fontSize="47">𝄞</text>
    {pitches.map((p,i)=>{
      const symbol=spell(p,chord.key);
      const y=54-4*('CDEFGAB'.indexOf(symbol[0])+(p===72?7:0));
      const x=52+284*i/Math.max(1,pitches.length-1);
      return <g key={p} data-tone={tone(chord,p)} transform={'translate('+x+' '+y+')'}>
        {y===54&&<path d="M-9 0H9" stroke="#28443a"/>}
        {symbol.length>1&&<text x="-17" y="4" fontSize="14">{symbol[1]==='#'?'♯':'♭'}</text>}
        <ellipse rx="5.6" ry="3.9" transform="rotate(-20)" fill="var(--dot)" stroke="#173d35"/>
        <text y={74-y} fontSize="11" textAnchor="middle">{latin(p,chord.key)}</text>
      </g>;
    })}
  </svg>;
}
