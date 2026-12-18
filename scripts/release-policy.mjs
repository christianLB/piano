import {readFileSync as read} from 'node:fs';
import {hash} from './catalog.mjs';

// Approval must refer to the reviewed bytes. This check grants no rights.
export function rightsManifest(files,shelf){
  const review=shelf.map(s=>({id:s.id,hash:s.hash,kind:s.file?'remote':s.edition?'edition':'exercise',
    source:s.edition||s.url,credit:s.credit,license:s.license,licenseUrl:s.licenseUrl}));
  for(const [path,data] of files)if(path.endsWith('.pdf')||path.startsWith('/alkan/')&&path.endsWith('.png')){
    review.push({id:path,hash:hash(data),kind:'facsimile',source:'IMSLP 309093'});
  }
  for(const [id,path] of [['directory','lib/noctave-index.json'],['software-notices','/avisos.txt'],['edition-credits','/creditos.txt']]){
    review.push({id,hash:hash(files.get(path)||read(path)),kind:'review'});
  }
  const approvals=JSON.parse(read('docs/industrializacion/permisos.json','utf8'));
  return review.map(row=>{
    const approval=approvals.find(a=>a.id===row.id&&a.hash===row.hash&&a.scope==='commercial'&&
      a.evidence?.trim()&&a.reviewer?.trim()&&a.territory?.trim());
    return {...row,review:approval?'documented':'pending'};
  });
}
