import {createHash} from 'node:crypto';
import {readFileSync as read, readdirSync} from 'node:fs';
import JSZip from 'jszip';
import assert from 'node:assert/strict';

export const hash=b=>createHash('sha256').update(b).digest('hex');
const normalize=s=>s.replace(/\r\n/g,'\n');
const links={'CC0 1.0':'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY 4.0':'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 4.0':'https://creativecommons.org/licenses/by-sa/4.0/'};

export async function collectCatalog(files,privateEdition){
  const shelf=JSON.parse(read('lib/shelf.json','utf8'));
  const volumes=new Map(),credits=[],ledger=[];
  assert.equal(new Set(shelf.map(s=>s.id)).size,shelf.length);
  for(const entry of shelf){
    const {id,title,composer,edition,license,credit,path,volume,url}=entry;
    const asset=volume||url;
    let bytes;
    if(!entry.file){
      assert.match(asset,/^\/(?:scores\/|volumes\/|alkan\/)?[\w-]+\.(musicxml|zip)$/);
      if(!files.has(asset)) files.set(asset,read('public'+asset));
      bytes=files.get(asset);
      if(volume){
        if(!volumes.has(volume)){
          const zip=await JSZip.loadAsync(bytes,{checkCRC32:true});
          const expected=shelf.filter(s=>s.volume===volume).map(s=>s.path).sort();
          assert.deepEqual(Object.keys(zip.files).sort(),expected,'Hay archivos sin inventariar en '+volume);
          volumes.set(volume,zip);
        }
        const item=volumes.get(volume).file(path);
        assert.ok(item&&item.unsafeOriginalName===path&&/^[\w.-]+\.musicxml$/.test(path));
        bytes=await item.async('nodebuffer');
      }else if(!edition){
        // IDs include exact line endings. Preserve the two historical distributions.
        const crlf=id!=='repeat-study'||privateEdition;
        const text=normalize(bytes.toString('utf8'));
        bytes=Buffer.from(crlf?text.replaceAll('\n','\r\n'):text);
        if(id==='repeat-study'&&privateEdition)entry.hash='a88fbd4b55e67c4e6766dac5ff3b8b938ebc98ae59d302e0b8f24e207b84ca41';
        files.set(asset,bytes);
      }
      assert.equal(hash(bytes),entry.hash,'Cambió el XML de '+id);
    }
    if(edition){
      entry.licenseUrl??=links[license];
      assert.ok(credit&&entry.licenseUrl===links[license]&&license&&bytes,'Faltan créditos de '+id);
      const rights=[...bytes.toString('utf8').matchAll(/<rights\b[^>]*>([\s\S]*?)<\/rights>/g)].map(m=>m[1]);
      assert.ok(rights.length&&rights.some(s=>s.includes(license)||s.includes(entry.licenseUrl)),'Derechos distintos en '+id);
      credits.push([composer+' · '+title,credit,edition,license+' · '+entry.licenseUrl,...rights].join('\n'));
    }
    ledger.push({id,title,composer,asset:entry.file?null:asset,path,hash:entry.hash,source:edition||url,license,
      licenseUrl:entry.licenseUrl,credit,status:entry.file?'external-only':edition?'declared-review':'pending'});
  }
  assert.equal(credits.length,85);
  assert.equal(ledger.filter(e=>!e.asset).length,6);
  files.set('/ediciones.json',Buffer.from(JSON.stringify(ledger,null,2)));
  files.set('/creditos.txt',Buffer.from(['Piano Playback Lab · Ediciones del atril privado',
    'Noctave · Se conserva el MusicXML. Títulos traducidos, archivos renombrados y agrupados para su lectura. Los créditos de cada edición siguen en el XML.',
    ...credits,'Ejercicios · Playback Lab. Alkan · Brandus, plancha B. et Cie. 4788, reimpresión Billaudot. IMSLP 309093. Uso privado en revisión.',
    'Las muestras de OSMD se consultan en origen. El directorio adicional remite a https://noctavepiano.com/partitions/'].join('\n\n')));
  return shelf;
}

export function notices(inputs){
  const packages=new Set(['vexflow','typescript-collections','loglevel']);
  for(const name of inputs){
    const pkg=name.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1];
    if(pkg)packages.add(pkg);
  }
  const texts=['Avisos de software · JSZip se distribuye bajo la opción MIT.'];
  for(const name of [...packages].sort()){
    const root='node_modules/'+name+'/';
    const p=JSON.parse(read(root+'package.json','utf8'));
    const filename=readdirSync(root).find(f=>/^licen[cs]e(\.|$)/i.test(f));
    const content=filename?read(root+filename,'utf8'):read(root+'README.md','utf8').split('## License').at(1);
    assert.ok(content,'Falta licencia de '+name);
    texts.push([name+' '+p.version,normalize(content)].join('\n'));
  }
  return Buffer.from(texts.join('\n\n'));
}
