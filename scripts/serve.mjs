import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';

const root=resolve('out');
const port=Number(process.env.PORT||3000);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.xml':'application/xml','.musicxml':'application/xml','.svg':'image/svg+xml','.json':'application/json','.zip':'application/zip','.png':'image/png','.pdf':'application/pdf','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json'};
async function serve(req,res){
  const end=code=>{res.writeHead(code);res.end();};
  if(!['GET','HEAD'].includes(req.method)||!['localhost:'+port,'127.0.0.1:'+port].includes(req.headers.host))return end(403);
  let name;
  try {name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{return end(400);}
  if(/[\\:\x00]/.test(name))return end(400);
  const path=resolve(root,'.'+(['/', '/lab','/lab/'].includes(name)?'/index.html':name));
  if(!path.startsWith(root+sep))return end(403);
  try{
    const body=await readFile(path);
    res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':body.length,'X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:body);
  }catch{end(404);}
}
for(const host of ['127.0.0.1','::1'])createServer(serve).listen(port,host,()=>{
  if(host==='127.0.0.1')console.log('Piano Playback Lab · http://localhost:'+port+'/');
});
