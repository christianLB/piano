// RELEASE is injected by the static build. Only immutable, verified files go into this cache.
const prefix='piano-atril-v1-';
const cacheName=prefix+RELEASE.version;
const paths=new Set(RELEASE.manifest.map(item=>item.path));
const shell=['/','/lab','/lab/','/lab.html','/index.html'];
async function prepare(){
  const storage=await caches.open(cacheName);
  try{
    // Do not store authenticated HTML, response headers, signed URLs or user imports.
    for(const {path,sha} of RELEASE.manifest){
      const res=await fetch(path,{cache:'no-store',redirect:'error'});
      if(!res.ok)throw Error('Missing asset');
      const body=await res.arrayBuffer();
      const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',body)),b=>b.toString(16).padStart(2,'0')).join('');
      if(actual!==sha)throw Error('Wrong edition');
      await storage.put(path,new Response(body,{headers:{'Content-Type':res.headers.get('Content-Type')||'application/octet-stream'}}));
    }
    await storage.put('/index.html',new Response(RELEASE.html,{headers:{'Content-Type':'text/html; charset=utf-8'}}));
  }catch(error){await caches.delete(cacheName);throw error;}
}
self.addEventListener('install',event=>event.waitUntil(prepare()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{
  if(event.data!=='inventory'||!event.ports[0])return;
  event.waitUntil((async()=>{
    if(!await caches.has(cacheName)){event.ports[0].postMessage({ready:false});return;}
    const store=await caches.open(cacheName);
    const keys=new Set((await store.keys()).map(req=>new URL(req.url).pathname));
    event.ports[0].postMessage({ready:keys.has('/index.html')&&[...paths].every(key=>keys.has(key)),
      version:RELEASE.version,bytes:RELEASE.manifest.reduce((n,f)=>n+f.bytes,0)});
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.headers.has('range'))return;
  const url=new URL(request.url);
  if(url.origin!==location.origin||url.search)return;
  if(request.mode==='navigate'&&shell.includes(url.pathname)){
    event.respondWith((async()=>{
      try{return await fetch(request);}
      catch{return (await caches.match('/index.html',{cacheName}))||Response.error();}
    })());
  }else if(paths.has(url.pathname)){
    event.respondWith(caches.match(request,{cacheName}).then(hit=>hit||fetch(request)));
  }
});
