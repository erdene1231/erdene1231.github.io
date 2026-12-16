// Public tutorial reader documents only. Never use the signed-in client or
// persist library/learning/editor state.
const STORE = 'tutorials', AGE = 7*86400000, ENTRIES = 24, TOTAL = 4*1024*1024, ITEM = 768*1024;
const ID = /^[a-z0-9-]{1,128}$/;
let database;
function open(){
  if (!globalThis.indexedDB) return Promise.resolve(null);
  return database ??= new Promise(resolve => {
    const request = globalThis.indexedDB.open('erdene-public-tutorial-documents-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE,{keyPath:'id'});
    request.onsuccess = () => resolve(request.result);
    request.onerror = request.onblocked = () => resolve(null);
  }).catch(() => null);
}
const usable = (row,id) => row?.body?.id === id &&
  row.body.published !== false && Number.isSafeInteger(row.revision) && row.revision >= 0;
const storage = {
  async get(id){
    try{
      const db = await open(); if (!db) return null;
      return await new Promise(resolve => {
        const request = db.transaction(STORE).objectStore(STORE).get(id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      });
    }catch{return null;}
  },
  async remove(id){
    try{ const db = await open(); db?.transaction(STORE,'readwrite').objectStore(STORE).delete(id); }catch{}
  },
  async put(row){
    try{
      const bytes = new TextEncoder().encode(JSON.stringify(row)).length;
      if (bytes > ITEM) return;
      const db = await open(); if (!db) return;
      const store = db.transaction(STORE,'readwrite').objectStore(STORE), request = store.getAll();
      request.onsuccess = () => {
        const others = request.result;
        if (others.some(x => x.id === row.id && x.revision > row.revision)) return;
        let count = 1, size = bytes;
        for (const old of others.filter(x => x.id !== row.id).sort((a,b) => b.saved-a.saved)){
          if (Date.now()-old.saved > AGE || count >= ENTRIES || size+old.bytes > TOTAL) store.delete(old.id);
          else { count++; size += old.bytes; }
        }
        store.put({...row,bytes});
      };
    }catch{}
  }
};
export async function readAnonymousTutorial(config,id,fetcher=fetch){
  if (!config?.supabaseUrl || !config?.supabaseKey || !ID.test(id)) return undefined;
  const url = new URL('/rest/v1/rpc/get_published_tutorial', config.supabaseUrl);
  const response = await fetcher(url, {
    method:'POST', credentials:'omit', cache:'no-store',
    headers:{apikey:config.supabaseKey,'Content-Type':'application/json','x-erdene-tutorial-reader':'canonical-v1'},
    body:JSON.stringify({p_id:id}), signal:AbortSignal.timeout(16000)
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error('tutorial-read');
  const row = await response.json();
  if (row === null) return null;
  if (!usable(row,id)) throw new Error('invalid-tutorial-response');
  return {body:row.body,revision:row.revision};
}
export async function loadOpenedTutorial({
  id, valid, show, unavailable, validate, failed,
  config=globalThis.window?.THINK_CP_CONFIG, cache=storage, fetcher=fetch,
}){
  if (!config?.supabaseUrl || !config?.supabaseKey || !ID.test(id)) return;
  const remote = readAnonymousTutorial(config,id,fetcher).then(row => ({row}), () => ({}));
  // Do not hold the public request behind IndexedDB open or an upgrade lock.
  let cached, suppressLocal = false;
  const local = Promise.resolve().then(() => cache.get(id)).then(row => {
    if (suppressLocal || !valid() || !usable(row,id) || !Number.isFinite(row.saved) || Date.now()-row.saved>AGE) return;
    try{show(validate(row),true);cached=row;}catch{void cache.remove(id);}
  },()=>{});
  const result = await Promise.race([
    local.then(() => null),
    remote.then(x => x),
  ]);
  if (result !== null && result.row === undefined) { await local; if(valid()&&cached)failed?.(); return; }
  // If the network won, ensure it wins over any late stale local record.
  const freshResult = result ?? await remote;
  if (!valid()) return;
  if (freshResult.row === undefined) {if(cached)failed?.(); return;}
  suppressLocal = result !== null;
  if (freshResult.row === null) {
    void cache.remove(id);
    unavailable();
    return;
  }
  try{
    const fresh = freshResult.row;
    if (cached?.revision > fresh.revision) return;
    const lesson = validate(fresh);
    if (suppressLocal || fresh.revision !== cached?.revision) show(lesson,false);
    void cache.put({...fresh,id,saved:Date.now()});
  }catch{}
}

export const forgetOpenedTutorial=id=>storage.remove(id);
