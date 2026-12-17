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
  next='offline';await run(['fetch','First']);
  next={document:{title:'Second'},revision:2};await run(['fetch','Second']);
  next=null;await run(['fetch','fallback','missing']);assert.equal(records.size,0);
  await run(['fallback','missing'],{enabled:false});
 }finally{globalThis.fetch=savedFetch;delete globalThis.indexedDB;}
});

test('cached content and network run concurrently; a late disk read cannot overwrite a definitive result', async()=>{
 const original=globalThis.fetch;
 const config={supabaseUrl:'https://project.example',supabaseKey:'public'};
 const id='task-race';
 let completeDisk;
 globalThis.indexedDB={open(){
  const store={
   get(){const req={result:{key:'statement:'+id,saved:Date.now(),revision:1,body:{title:'old'}}};
    completeDisk=()=>req.onsuccess();return req;},
   getAll:()=>request([]),put(){},delete(){}
  };
  return request({transaction:()=>({objectStore:()=>store})});
 }};
 // A fresh module instance has its own cached database connection.
 const {loadPublicProblemDocument:load}=await import('../problem-public-cache.js?race');
 try{
  for(const [response,expected] of [
   [{ok:true,json:async()=>[{document:{title:'new'},revision:2}]},['network start','new']],
   [{status:403},['network start','fallback','unavailable']]
  ]){
   completeDisk=undefined;
   const events=[];
   globalThis.fetch=async()=>{events.push('network start');return response;};
   await load({kind:'statement',id,revision:1,enabled:true,config,valid:()=>true,
    display:({body})=>events.push(body.title),unavailable:()=>events.push('unavailable'),
    fallback:async()=>{events.push('fallback');return null;}});
   assert.ok(completeDisk,'disk was started but did not delay the result');
   assert.deepEqual(events,expected);
   completeDisk();
   await new Promise(resolve=>setImmediate(resolve));
   assert.deepEqual(events,expected);
  }
  const events=[];
  let finishNetwork;
  globalThis.fetch=()=>{events.push('network start');return new Promise(resolve=>{finishNetwork=resolve;});};
  const pending=load({kind:'statement',id,revision:1,enabled:true,config,valid:()=>true,
   display:({body})=>events.push(body.title),unavailable:()=>events.push('unavailable'),
   fallback:async()=>assert.fail('anonymous hit must not use the signed-in fallback')});
  await new Promise(resolve=>setImmediate(resolve));
  completeDisk();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(events,['network start','old']);
  finishNetwork({status:403});
  await pending;
  assert.deepEqual(events,['network start','old','unavailable']);
 }finally{globalThis.fetch=original;delete globalThis.indexedDB;}
});
