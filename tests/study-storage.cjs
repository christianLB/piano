// Observe committed data, independent of the React view, in a disposable context.
exports.persisted=(page,prefix)=>page.evaluate(async prefix=>{
  const read=req=>new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  const db=await read(indexedDB.open('piano-study-v2'));
  try{
    const tx=db.transaction(['meta','rows']);
    const {id}=await read(tx.objectStore('meta').get('active'));
    if(id==='legacy')return Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith(prefix)));
    const rows=await read(tx.objectStore('rows').getAll());
    return Object.fromEntries(rows.filter(r=>r.space===id&&r.kind==='value'&&r.id.startsWith(prefix)).map(r=>[r.id,r.value]));
  }finally{db.close();}
},prefix);
