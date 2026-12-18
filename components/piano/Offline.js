import {useEffect,useState,useRef} from 'react';

const prefix='piano-atril-v1-';
let installPrompt;
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  installPrompt=event;
  window.dispatchEvent(new Event('piano-prompt'));
});
export const available=(item,ready)=>!!(item.local||item.cached||(ready&&!item.file));
const supported=()=>window.isSecureContext&&'serviceWorker' in navigator&&'caches' in window;
const ours=w=>w&&w.scriptURL===new URL('/sw.js',location.origin).href;
const errorText='No se pudo preparar la descarga. Comprobá la conexión y el espacio disponible. Tus apuntes siguen guardados.';
const inventory=worker=>new Promise((resolve,reject)=>{
  const channel=new MessageChannel();
  const id=setTimeout(()=>{channel.port1.close();reject(Error(errorText));},12000);
  channel.port1.onmessage=e=>{clearTimeout(id);channel.port1.close();resolve(e.data);};
  worker.postMessage('inventory',[channel.port2]);
});
async function current(){
  if(!supported())return {};
  const reg=await navigator.serviceWorker.getRegistration('/');
  if(!ours(reg?.active))return {};
  return {...await inventory(reg.active),waiting:!!reg.waiting};
}
export function useOffline(){
  const [state,set]=useState({});
  const sequence=useRef(0);
  const [removing,removal]=useState(false);
  const [online,setOnline]=useState(navigator.onLine);
  const [busy,working]=useState(false);
  const [error,warn]=useState('');
  const [installable,show]=useState(!!installPrompt);
  useEffect(()=>{
    let live=true;
    const sync=()=>{
      setOnline(navigator.onLine);
      if(removing)return;
      const ticket=++sequence.current;
      current().then(data=>{if(live&&ticket===sequence.current)set(data);}).catch(()=>{if(live&&ticket===sequence.current)set({});});
    };
    const prompt=()=>show(true);
    sync();
    for(const key of ['online','offline','pageshow','focus'])window.addEventListener(key,sync);
    window.addEventListener('piano-prompt',prompt);
    navigator.serviceWorker?.addEventListener('controllerchange',sync);
    return ()=>{
      live=false;
      for(const key of ['online','offline','pageshow','focus'])window.removeEventListener(key,sync);
      window.removeEventListener('piano-prompt',prompt);
      navigator.serviceWorker?.removeEventListener('controllerchange',sync);
    };
  },[removing]);
  const run=async fn=>{
    working(true);warn('');
    try{await fn();set(await current());}
    catch{warn(errorText);}
    finally{working(false);}
  };
  const prepare=()=>run(async()=>{
    const old=await navigator.serviceWorker.getRegistration('/');
    if(old?.active&&!ours(old.active))throw Error();
    const reg=await navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'});
    const worker=reg.installing;
    if(worker)await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>finish(false),120000);
      const finish=ok=>{clearTimeout(timer);worker.removeEventListener('statechange',check);ok?resolve():reject(Error());};
      const check=()=>{
        if(worker.state==='redundant')finish(false);
        if(worker.state==='activated'||(worker.state==='installed'&&reg.active))finish(true);
      };
      worker.addEventListener('statechange',check);
      check();
    });
    if(!(await current()).ready)throw Error();
  });
  const remove=async()=>{
    warn('');removal(true);sequence.current++;
    const clearFiles=async()=>{
      for(const name of await caches.keys())if(name.startsWith(prefix))await caches.delete(name);
    };
    try{
      const reg=await navigator.serviceWorker.getRegistration('/');
      // An update check can keep unregister pending long after connectivity returns.
      await clearFiles();
      set({});
      if(ours(reg?.active))await reg.unregister();
      await clearFiles();
    }catch{warn('No se pudo terminar de quitar la descarga. Volvé a intentarlo con conexión.');}
    finally{removal(false);}
  };
  const install=async()=>{
    if(!installPrompt)return;
    const prompt=installPrompt;
    installPrompt=null;show(false);
    try{await prompt.prompt();await prompt.userChoice;}catch{warn('Usá el menú de tu navegador para instalar el atril.');}
  };
  return {...state,online,busy,removing,error,installable,prepare,remove,install};
}

export function Travel({offline:o,items,choose,back,open,busy}){
  const [confirm,setConfirm]=useState(false);
  useEffect(()=>{if(!o.version)setConfirm(false);},[o.version]);
  const saved=items.filter(s=>available(s,o.ready));
  const recent=saved.filter(i=>i.openedAt).sort((a,b)=>b.openedAt-a.openedAt).slice(0,3);
  const remote=items.filter(s=>s.file&&!s.cached);
  const included=items.filter(s=>!s.local&&!s.file).length;
  return <section className="trip-panel">
    <button onClick={back}>‹ Volver a la biblioteca</button>
    <div className="trip-cover">
      <div><small>{o.online?'Con conexión':'Sin conexión'} · Este dispositivo</small>
        <h3>{o.ready?'Tu atril está listo':o.busy?'Preparando tu atril…':'Llevate el atril'}</h3>
        <p>{o.ready?saved.length+' partituras disponibles sin conexión. Podés cerrar la app y volver a practicar donde quedaste.':
          'Guardá la app y las '+included+' partituras incluidas para practicar sin internet. Usalo sólo en un equipo personal.'}</p>
        {o.ready?<button className="trip-primary" onClick={()=>choose('offline')}>Ver disponibles ({saved.length})</button>:
          <button className="trip-primary" disabled={o.busy||o.removing||!o.online||!supported()} onClick={o.prepare}>Preparar este equipo</button>}
      </div>
      <svg viewBox="0 0 220 140" aria-hidden="true">
        {[42,54,66,78,90].map(y=><path key={y} d={'M0 '+y+'h220'} stroke="currentColor" opacity=".35"/>)}
        {[32,68,104,140].map((x,i)=><g key={x} transform={'translate('+x+' '+(84-i*6)+')'}>
          <ellipse rx="9" ry="6" transform="rotate(-20)" fill="currentColor"/>
          <path d="M8 0v-46" stroke="currentColor" strokeWidth="2"/>
        </g>)}
        <path d="M39 38l110-18v8L39 46z" fill="currentColor"/>
        <circle cx="181" cy="97" r="26" fill="#dbeaa8"/>
        <path d={o.ready?'M169 96l9 9 16-18':'M181 81v23m-10-10 10 10 10-10m-21 17h22'} fill="none" stroke="#154d42" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </div>
    {o.removing&&<p role="status">{o.version?'Quitando la descarga…':'Archivos retirados. El navegador está desactivando el modo sin conexión. Podés seguir practicando.'}</p>}
    {o.busy&&<p role="status"><progress/> Verificando archivos…</p>}
    {o.error&&<p role="alert">{o.error}</p>}
    {!supported()&&<p role="alert">Este navegador no permite preparar el atril. Probá en una ventana normal con HTTPS.</p>}
    {o.waiting&&<p role="status">Hay una actualización lista. Cerrá todas las pestañas de Piano al terminar de practicar para aplicarla.</p>}
    {o.version&&!o.ready&&<p role="alert">La descarga está incompleta. Quitala y volvé a preparar este equipo.</p>}
    <div className="trip-columns">
      <article><h4>{o.ready?'Seguí practicando':'Qué se guarda'}</h4>
        {o.ready&&recent.length?recent.map(i=><button className="trip-recent" key={i.id} disabled={busy} onClick={()=>open(i)}>
          <span>{i.title}<small>{i.composer}</small></span><b>Retomar</b></button>):
          <p>Las partituras personales y tus anotaciones permanecen en el navegador. No subimos archivos ni audio. Guardá una copia desde Respaldo antes de borrar los datos del navegador.</p>}
        {remote.length>0&&<details><summary>{remote.length} muestras requieren internet</summary>
          <p>Abrilas con conexión para guardarlas en este navegador.</p>
          {remote.map(i=><button key={i.id} disabled={busy||!o.online} onClick={()=>open(i)}>{i.title}</button>)}</details>}
      </article>
      <article><h4>Instalar Piano</h4>
        {o.installable?<button onClick={o.install}>Instalar en este equipo</button>:<p>En Chrome o Edge, buscá «Instalar» en el menú. En iPhone o iPad, usá Compartir y «Añadir a pantalla de inicio» desde Safari.</p>}
        <p>Prepará la descarga dentro de la app que vayas a usar. Si el navegador libera espacio, es posible que debas repetirla.</p>
        {o.version&&<><small>{(o.bytes/1048576).toFixed(1)} MiB · Aplicación y repertorio</small>
          {confirm?<div><p>Se quitará la descarga del atril para este navegador. Conservás los archivos importados y el estudio.</p>
            <button disabled={o.busy||o.removing} onClick={o.remove}>Confirmar quitar descarga</button> <button onClick={()=>setConfirm(false)}>Cancelar</button></div>:
            <button className="trip-remove" onClick={()=>setConfirm(true)}>Quitar descarga</button>}</>}
      </article>
    </div>
    <footer><a href="/creditos.txt" target="_blank" rel="noreferrer">Créditos de las ediciones</a> · <a href="/avisos.txt" target="_blank" rel="noreferrer">Licencias de software</a></footer>
  </section>;
}
