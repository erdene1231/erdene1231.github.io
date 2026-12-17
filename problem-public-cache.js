// Ordinary, anonymously readable problem documents only. Drafts, authenticated
// reads and group editorials never enter this cache.
const NAME='erdene-public-problem-documents-v1', STORE='documents';
const MAX_AGE=7*86400000, MAX_ENTRIES=48, MAX_BYTES=4*1024*1024, MAX_ITEM=768*1024;
let dbPromise;
function open(){
 if(!globalThis.indexedDB)return Promise.resolve(null);
 return dbPromise??=new Promise(resolve=>{
  const req=indexedDB.open(NAME,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'key'});
  req.onsuccess=()=>resolve(req.result);
  req.onerror=req.onblocked=()=>resolve(null);
 }).catch(()=>null);
}
function settle(request){return new Promise((resolve,reject)=>{
 request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
});}
async function get(key,revision){
 try{
  const db=await open();if(!db)return null;
  const record=await settle(db.transaction(STORE).objectStore(STORE).get(key));
  if(!record||Date.now()-record.saved>MAX_AGE||record.revision<revision)return null;
  return record;
 }catch{return null;}
}
async function remove(key){
 try{const db=await open();if(db)db.transaction(STORE,'readwrite').objectStore(STORE).delete(key);}catch{}
}
async function put(record){
 try{
  const bytes=new TextEncoder().encode(JSON.stringify(record)).length;
  if(bytes>MAX_ITEM)return;
  const db=await open();if(!db)return;
  const store=db.transaction(STORE,'readwrite').objectStore(STORE);
  const req=store.getAll();
  req.onsuccess=()=>{
   const rows=req.result, prior=rows.find(row=>row.key===record.key);
   if(prior?.revision>record.revision)return;
   const ordered=rows.filter(r=>r.key!==record.key).sort((a,b)=>b.saved-a.saved);
   let count=1,size=bytes;
   for(const row of ordered){
    if(Date.now()-row.saved>MAX_AGE||count>=MAX_ENTRIES||size+row.bytes>MAX_BYTES)store.delete(row.key);
    else{count++;size+=row.bytes;}
   }
   store.put({...record,bytes});
  };
 }catch{}
}
export async function readAnonymousProblem(config,kind,id){
 // Use an explicitly anonymous request, not the signed-in/admin Supabase client.
 if(!config?.supabaseUrl||!config?.supabaseKey)return undefined;
 if(!['statement','editorial'].includes(kind))throw Error('invalid document kind');
 const url=new URL('/rest/v1/problem_catalog',config.supabaseUrl);
 url.search=new URLSearchParams({select:'document:body->'+kind+',revision'+(kind==='statement'?',provenance:body->statementProvenance':''),problem_id:'eq.'+id,limit:'1'});
 const r=await fetch(url,{headers:{apikey:config.supabaseKey},credentials:'omit',signal:AbortSignal.timeout(16000)});
 if(r.status===401||r.status===403)return null;
 if(!r.ok)throw Error('public-document-request');
 const rows=await r.json();
 if(!Array.isArray(rows))throw Error('public-document-response');
 const row=rows[0];
 return row?.document?{body:row.document,provenance:row.provenance,revision:row.revision}:null;
}
export async function loadPublicProblemDocument({kind,id,revision,enabled,valid,display,unavailable,fallback,config=globalThis.window?.THINK_CP_CONFIG}){
 const key=kind+':'+id;
 let cached=null;
 if(enabled&&config?.supabaseUrl&&config?.supabaseKey){
  // Do not put IndexedDB on the critical path to the anonymous server.
  // Once the server has answered definitively, ignore a late disk read.
  let resolved=false;
  const disk=get(key,revision).then(record=>{
   if(!record||resolved||!valid())return;
   try{display(record);cached=record;}catch{void remove(key);}
  });
  try{
   const fresh=await readAnonymousProblem(config,kind,id);
   if(!valid())return;
   if(fresh===null){
    resolved=true;
    void remove(key);
    if(cached){unavailable();return;}
   }
   if(fresh&&Number.isSafeInteger(fresh.revision)&&fresh.revision>=revision){
    if(!cached||cached.revision<fresh.revision)display(fresh);
    resolved=true;
    void put({...fresh,key,saved:Date.now()});
    return;
   }
  }catch{}
  if(!resolved)await disk;
  if(!valid())return;
  // A signed-in fallback still follows the original access controls, but any
  // document it returns is never persisted or shared between accounts.
  if(cached)return;
 }
 const result=await fallback();
 if(!valid())return;
 if(result?.body)display(result);
 else unavailable();
}
