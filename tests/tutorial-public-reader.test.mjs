import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {getPublicTutorials,getPublishedTutorial} from '../tutorial-public-reader.js';

const header='x-erdene-tutorial-reader';
const canonical='canonical-v1';
function fixture(replies){
 const calls=[];
 return {calls,rpc(name,args){
  const call={name,args,headers:{}};
  return {
   setHeader(key,value){call.headers[key]=value;return this;},
   then(resolve,reject){
    calls.push(call);
    return Promise.resolve().then(()=>{
     assert(calls.length<=replies.length,'unexpected RPC read');
     return replies[calls.length-1];
    }).then(resolve,reject);
   }
  };
 }};
}

test('only the two public reads negotiate and an SDK without per-request headers stays headerless',async()=>{
 const ok={data:[],error:null,status:200};
 const client=fixture([ok,ok]);
 assert.equal(await getPublicTutorials(client),ok);
 assert.equal(await getPublishedTutorial(client,'lesson'),ok);
 assert.deepEqual(client.calls,[
  {name:'get_tutorials',args:undefined,headers:{[header]:canonical}},
  {name:'get_published_tutorial',args:{p_id:'lesson'},headers:{[header]:canonical}}
 ]);
 const calls=[],old={rpc(...args){calls.push(args);return Promise.resolve(ok);}};
 assert.equal(await getPublicTutorials(old),ok);
 assert.equal(await getPublishedTutorial(old,'lesson'),ok);
 assert.deepEqual(calls,[['get_tutorials'],['get_published_tutorial',{p_id:'lesson'}]]);
});

test('a preflight-style failure retries just once on the same public RPC; the next read negotiates again',async()=>{
 const network={status:0,error:{message:'TypeError: Failed to fetch'}};
 const legacy={data:{body:{title:'Legacy'}}},latest={data:{body:{title:'Canonical'}}};
 const client=fixture([network,legacy,latest]);
 assert.equal(await getPublishedTutorial(client,'any'),legacy);
 assert.equal(await getPublishedTutorial(client,'any'),latest);
 assert.deepEqual(client.calls.map(r=>[r.name,r.args,r.headers[header]]),[
  ['get_published_tutorial',{p_id:'any'},canonical],['get_published_tutorial',{p_id:'any'},undefined],
  ['get_published_tutorial',{p_id:'any'},canonical]
 ]);
 const offline=fixture([network,network]);
 assert.equal(await getPublicTutorials(offline),network);
 assert.equal(offline.calls.length,2);
});

test('permissions, SQL failures, cancellations and stripped headers cause no retry',async()=>{
 for(const result of [
  {status:401,error:{code:'PGRST301',message:'JWT expired'}},
  {status:403,error:{message:'Permission denied'}},
  {status:400,error:{code:'22023',message:'Invalid request'}},
  {status:500,error:{message:'Failed to fetch'}},
  {status:0,error:{message:'AbortError: This operation was aborted'}},
  {status:200,data:[{body:{title:'Headerless shape'}}],error:null}
 ]){
  const client=fixture([result]);
  assert.equal(await getPublicTutorials(client),result);
  assert.equal(client.calls.length,1);
 }
});

test('current tutorial catalog, group activity, and learning import reads all use the scoped API',()=>{
 for(const file of ['tutorials.js','groups.js','learning.js']){
  const src=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  assert.match(src,/getPublicTutorials\((?:ctx\.client\(\)|client)\)/);
  assert.doesNotMatch(src,/\.rpc\(['"](?:get_tutorials|get_published_tutorial)['"]/);
 }
});

// SUPABASE_READER_SDK can point to the exact CDN release's local index.mjs.
// Run with the optional installed SDK to exercise the real PostgREST builder,
// fetchWithAuth, Auth and Storage transports without an external connection.
let sdk=process.env.SUPABASE_READER_SDK;
if(!sdk){
 try{sdk=import.meta.resolve('@supabase/supabase-js');}
 catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;}
}
const verify={skip:!sdk&&'Set SUPABASE_READER_SDK to a local @supabase/supabase-js module.'};
test('real Supabase SDK preserves per-request JWT/API key, concurrent bare queries, Auth, Storage and writes',verify,async()=>{
 const {createClient}=await import(sdk);
 const calls=[];
 const fetch=async(input,init)=>{
  const path=new URL(input).pathname;
  calls.push({path,method:init.method,body:init.body,headers:new Headers(init.headers)});
  return Response.json(path==='/auth/v1/user'?{id:'test-user',app_metadata:{},user_metadata:{}}:[]);
 };
 const key='fixture-anon-key',url='https://tutorial-fixture.invalid';
 const options={global:{fetch},auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}};
 const guest=createClient(url,key,options);
 let token='fixture-account-a';
 const signed=createClient(url,key,{...options,accessToken:async()=>token});
 const bare=signed.rpc('get_tutorials');
 await Promise.all([getPublicTutorials(guest),getPublishedTutorial(signed,'demo'),bare]);
 token='fixture-account-b';
 await getPublicTutorials(signed);
 await Promise.all([signed.rpc('admin_save_tutorial_draft',{p_id:'demo'}),guest.auth.getUser('fixture-account-a'),
  signed.storage.from('fixture-media').list()]);
 const reads=calls.filter(r=>r.headers.get(header)===canonical);
 const details=reads.find(r=>r.path==='/rest/v1/rpc/get_published_tutorial');
 assert.equal(details.body,JSON.stringify({p_id:'demo'}));
 assert.equal(details.headers.get('authorization'),'Bearer fixture-account-a');
 assert.equal(reads.length,3);
 const lists=reads.filter(r=>r.path==='/rest/v1/rpc/get_tutorials');
 assert.deepEqual(new Set(lists.map(r=>r.headers.get('authorization'))),new Set(['Bearer '+key,'Bearer fixture-account-b']));
 assert(reads.every(r=>r.method==='POST'));
 assert(calls.every(r=>r.headers.get('apikey')===key));
 const bareCalls=calls.filter(r=>!r.headers.has(header));
 assert.equal(bareCalls.length,4);
 const expected=new Map([
  ['/rest/v1/rpc/get_tutorials','Bearer fixture-account-a'],
  ['/rest/v1/rpc/admin_save_tutorial_draft','Bearer fixture-account-b'],
  ['/storage/v1/object/list/fixture-media','Bearer fixture-account-b'],
  ['/auth/v1/user','Bearer fixture-account-a']
 ]);
 for(const r of bareCalls)assert.equal(r.headers.get('authorization'),expected.get(r.path));
});

test('real SDK retries a CORS/network fetch failure with the current signed-in client and leaves no cached downgrade',verify,async()=>{
 const {createClient}=await import(sdk);
 const calls=[];
 const fetch=async(input,init)=>{
  const headers=new Headers(init.headers);
  calls.push({url:String(input),body:init.body,version:headers.get(header),auth:headers.get('authorization')});
  if(calls.length===1)throw new TypeError('Failed to fetch');
  return Response.json({body:{id:'fixture',title:headers.has(header)?'Canonical':'Legacy'}});
 };
 const client=createClient('https://tutorial-fixture.invalid','fixture-anon-key',
  {accessToken:async()=>'fixture-account',global:{fetch}});
 assert.equal((await getPublishedTutorial(client,'fixture')).data.body.title,'Legacy');
 assert.equal((await getPublishedTutorial(client,'fixture')).data.body.title,'Canonical');
 assert.deepEqual(calls.map(r=>r.version),[canonical,null,canonical]);
 assert(calls.every(r=>r.auth==='Bearer fixture-account'&&r.body==='{"p_id":"fixture"}'&&r.url.endsWith('/rpc/get_published_tutorial')));
});
