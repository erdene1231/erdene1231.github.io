import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPublicProblemDocument} from '../problem-public-cache.js';
const records=new Map();
function request(result){
 const r={result};
 queueMicrotask(()=>r.onsuccess?.());
 return r;
}
function fakeIDB(){
 return {open(){
  const store={get:k=>request(records.get(k)),getAll:()=>request([...records.values()]),put:r=>records.set(r.key,r),delete:k=>records.delete(k)};
  return request({transaction:()=>({objectStore:()=>store})});
 }};
}
test('reader caches explicitly anonymous public documents, recovers offline, revalidates and purges',async()=>{
 globalThis.indexedDB=fakeIDB();
 const savedFetch=globalThis.fetch;
 let events=[],next={document:{title:'First'},revision:1};
 globalThis.fetch=async (url,options)=>{
  assert.equal(options.credentials,'omit');
  assert.equal(options.headers.authorization,undefined);
  assert.match(url.searchParams.get('select'),/^document:body->statement,/);
  events.push('fetch');
  if(next==='offline')throw Error('offline');
  return {ok:true,json:async()=>next?[next]:[]};
 };
 try{
  const input={kind:'statement',id:'task-23',revision:1,enabled:true,valid:()=>true,
   display:r=>events.push(r.body.title),unavailable:()=>events.push('missing'),
   config:{supabaseUrl:'https://project.example',supabaseKey:'public'},
   fallback:async()=>{events.push('fallback');return null;}};
  async function run(expected,opts={}){
   events=[];await loadPublicProblemDocument({...input,...opts});
   await new Promise(resolve=>setImmediate(resolve));
   assert.deepEqual(events,expected);
  }
  await run(['fetch','First']);
  next='offline';await run(['First','fetch']);
  next={document:{title:'Second'},revision:2};await run(['First','fetch','Second']);
  next=null;await run(['Second','fetch','missing']);assert.equal(records.size,0);
  await run(['fallback','missing'],{enabled:false});
 }finally{globalThis.fetch=savedFetch;delete globalThis.indexedDB;}
});
