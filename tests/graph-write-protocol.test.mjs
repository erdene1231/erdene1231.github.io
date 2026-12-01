import assert from 'node:assert/strict';
import test from 'node:test';
import {needsGraphWriter,writeGraphPayload} from '../graph-write-protocol.js';
import {saveGraph} from '../graph-library.js';
import {createDraftSession} from '../tutorial-drafts.js';

const marker='__erdeneGraphWriter';
const graph=(extra={})=>({type:'diagram',kind:'graph',nodes:[{id:'1',label:'1'}],edges:[],...extra});
const section=block=>({sections:[{blocks:[block]}]});
const lesson=block=>({id:'demo',...section(graph()),translations:{en:section(block)}});
const legacy={error:{code:'P0002',message:'Saved graph not found.'}};
const guarded={data:{graphWriterProtocol:152}};
const compatible=graph({artboard:{heightUnits:100},layerOrder:['nodes','edges']});
const layered=graph({layers:[]});
const draft='admin_save_tutorial_draft',save='save_my_studio_graph';
const writer={graphWriterProtocol:152};
const flags={code:'GRAPH_WRITER_COMPATIBILITY'};
function endpoint(replies){
 const calls=[];
 return {calls,rpc(name,args){
  calls.push({name,args:structuredClone(args)});
  assert(calls.length<=replies.length,'unexpected RPC '+name);
  return replies[calls.length-1];
 }};
}

test('the compatibility predicate matches graphs inside the base lesson and every translation',()=>{
 for(const extra of [{nodes:[]},{artboard:{heightUnits:100,contentScale:.5}},{shapes:[{visualScale:1.2}]},{layers:null},{layers:[]},{nodes:[{fixed:false}]},{nodes:[{fixed:null}]},
  {artboard:{heightUnits:99}},{artboard:{heightUnits:122.25}},{lessonGrid:{kind:'table'}}]){
  const block=graph({...extra,kind:'tree'});
  for(const body of [block,section(block),lesson(block)])assert.equal(needsGraphWriter(body),true);
 }
 for(const block of [compatible,graph({lessonGrid:{kind:'array'}}),graph({artboard:{heightUnits:300}}),
  {type:'paragraph',layers:[]},{type:'diagram',kind:'array',nodes:[{fixed:true}]}]){
  assert.equal(needsGraphWriter(block),false);
  assert.equal(needsGraphWriter(lesson(block)),false);
 }
});

test('each guarded writer tags only its outgoing transport copy, including removal of every graph',async()=>{
 const names=[save,draft,'admin_publish_tutorial_draft','admin_rebase_tutorial_draft','admin_store_learning_tutorial','admin_save_tutorial'];
 for(const name of names){
  const data={revision:4},client=endpoint([guarded,{data}]);
  const key=name===save?'p_document':'p_body';
  const body=name===save?layered:{id:'demo',sections:[]};
  const args={p_id:'demo',[key]:body},old=structuredClone(args);
  assert.equal((await writeGraphPayload(client,name,args,writer)).data,data);
  assert.deepEqual(client.calls,[{name:'get_my_studio_graph',args:{p_id:null}},
   {name,args:{...old,[key]:{...old[key],[marker]:152}}}]);
  assert.deepEqual(args,old);
 }
});

test('reviewed legacy RPCs accept compatible graph creates, updates and lessons with no marker',async()=>{
 for(const [name,args,stored] of [
  [save,{p_id:null,p_document:compatible}],
  [save,{p_id:'g',p_document:compatible},{id:'g',document:compatible}],
  [draft,{p_id:'demo',p_body:lesson(compatible)},{current:{body:lesson(compatible)},draft:null}],
  ['admin_store_learning_tutorial',{p_body:lesson(compatible),p_revision:0},{current:null,draft:null}]
 ]){
  const client=endpoint([legacy,...(stored?[{data:stored}]:[]),{data:{revision:2}}]);
  assert.deepEqual(await writeGraphPayload(client,name,args,writer),{data:{revision:2}});
  assert.deepEqual(client.calls.at(-1),{name,args});
  if(stored)assert.deepEqual(client.calls[1],{
   name:name===save?'get_my_studio_graph':'admin_tutorial_document',
   args:{p_id:name===save?'g':'demo'}
  });
 }
});

test('legacy fallback blocks incoming protected data and stored protected data before any mutation',async()=>{
 for(const [name,args,stored] of [
  [save,{p_id:null,p_document:layered}],
  [draft,{p_id:'demo',p_body:lesson(layered)}],
  [save,{p_id:'g',p_document:compatible},{id:'g',document:layered}],
  [draft,{p_id:'demo',p_body:lesson(compatible)},{current:{body:lesson(layered)},draft:null}],
  [draft,{p_id:'demo',p_body:lesson(compatible)},{current:null,draft:{body:lesson(layered)}}],
  [draft,{p_id:'demo',p_body:lesson(compatible)},{current:null}],
  [save,{p_id:'g',p_document:compatible},{id:'other',document:compatible}]
 ]){
  const client=endpoint([legacy,...(stored?[{data:stored}]:[])]);
  await assert.rejects(writeGraphPayload(client,name,args,writer),flags);
  assert(client.calls.every(call=>call.name!==name));
 }
});

test('wrong or failed probes and account changes cannot cause a write or a downgrade',async()=>{
 const args={p_id:null,p_document:compatible};
 for(const data of [null,{}, {graphWriterProtocol:'152'}, {graphWriterProtocol:153},
  {document:{graphWriterProtocol:152}}]){
  const client=endpoint([{data}]);
  await assert.rejects(writeGraphPayload(client,save,args,writer),flags);
  assert.equal(client.calls.length,1);
 }
 for(const code of ['42501','PGRST301','NETWORK_ERROR']){
  const failed={error:{code}},client=endpoint([failed]);
  assert.equal(await writeGraphPayload(client,save,args,writer),failed);
  assert.equal(client.calls.length,1);
 }
 const signedOut=endpoint([guarded]);
 await assert.rejects(writeGraphPayload(signedOut,save,args,{...writer,current:()=>false}));
 assert.equal(signedOut.calls.length,1);
 let checks=0;
 const switched=endpoint([legacy,{data:{current:null,draft:null}}]);
 await assert.rejects(writeGraphPayload(switched,draft,{p_id:'demo',p_body:{id:'demo'}},{...writer,current:()=>++checks===1}));
 assert.equal(switched.calls.length,2);
 const forged=endpoint([]);
 await assert.rejects(writeGraphPayload(forged,draft,{p_body:{id:'demo',[marker]:152}}),flags);
 assert.equal(forged.calls.length,0);
});

test('server guard errors give localized refresh instructions and never trigger a second write',async t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;});
 for(const [lang,text] of [['mn',/дахин ачаална уу/],['en',/reload the page/]]){
  Object.defineProperty(globalThis,'document',{configurable:true,value:{documentElement:{lang}}});
  for(const message of ['GRAPH_WRITER_UPGRADE_REQUIRED','INVALID_GRAPH_WRITER_PROTOCOL']){
   const client=endpoint([guarded,{error:{message,code:'22023'}}]);
   await assert.rejects(writeGraphPayload(client,draft,{p_body:{id:'demo'}},writer),err=>
    err.code===flags.code&&text.test(err.message));
   assert.equal(client.calls.length,2);
  }
 }
});

test('a failed draft handshake preserves the exact editable graph, revision and local recovery for retry',async()=>{
 const values=new Map(),messages=[],client=endpoint([legacy,guarded,{data:{revision:4}}]);
 const storage={get length(){return values.size;},key:i=>[...values.keys()][i],
  getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const context={...writer,storage,user:()=>({id:'test-actor'}),client:()=>client,
  autoSave:()=>false,persistUnsaved:()=>false,message:s=>messages.push(s)};
 const session=createDraftSession(context);
 const body=lesson(layered);
 try{
  session.open({id:'demo',actor:'test-actor',body:{id:'demo'},baseRevision:2,draftRevision:3});
  session.changed(body);
  assert.equal(session.recoveries('test-actor','demo').length,0);
  const error=await session.flush();
  assert.equal(error.code,flags.code);
  assert.equal(messages.at(-1),error.message);
  assert.equal(session.dirty(),true);
  assert.equal(session.snapshot().draftRevision,3);
  const reopened=createDraftSession(context);
  assert.deepEqual(reopened.recoveries('test-actor','demo')[0].body,body);
  reopened.invalidate();
  assert.equal(client.calls.length,1);
  await session.flush();
  assert.equal(session.dirty(),false);
  assert.equal(session.snapshot().draftRevision,4);
  assert.equal(client.calls.at(-1).args.p_body[marker],152);
  assert.deepEqual(session.savedBody(),body);
  assert.deepEqual(session.local('test-actor','demo').body,body);
  assert([...values.values()].every(value=>!value.includes(marker)));
 }finally{session.invalidate();}
});


test('a fresh library loaded by a cached editor cannot overwrite a protected graph or claim protocol 152',async()=>{
 const id='443594ae-1e00-4153-af8c-2bed23059857';
 const document=graph({nodes:[{id:'a',label:'A',x:0,y:0}]});
 const stale={id,name:'demo',revision:1,document};
 const protectedServer=endpoint([guarded,{data:{id,document:layered}}]);
 await assert.rejects(saveGraph(protectedServer,stale),flags);
 assert(protectedServer.calls.every(call=>call.name!=='save_my_studio_graph'));
 const legacyServer=endpoint([guarded,{data:{id,document}},{data:{id,name:'demo',revision:2,document}}]);
 await saveGraph(legacyServer,stale);
 assert.equal(legacyServer.calls.at(-1).name,'save_my_studio_graph');
 assert(!Object.hasOwn(legacyServer.calls.at(-1).args.p_document,marker));
 const incoming=endpoint([guarded]);
 await assert.rejects(writeGraphPayload(incoming,save,{p_id:null,p_document:layered}),flags);
 assert.equal(incoming.calls.length,1);
});

test('an old Tutorial Editor context stays dirty when the fresh transport finds protected server content',async()=>{
 const client=endpoint([guarded,{data:{current:null,draft:{body:lesson(layered)}}}]);
 const values=new Map(),storage={setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)};
 const session=createDraftSession({storage,user:()=>({id:'stale'}),client:()=>client,autoSave:()=>false});
 const body=lesson(compatible);
 try{
  session.open({id:'demo',actor:'stale',body,baseRevision:2,draftRevision:3});
  session.changed({...body,title:'edited after a stale editor already flattened the diagram'});
  assert.equal((await session.flush()).code,flags.code);
  assert.equal(session.dirty(),true);
  assert.equal(session.snapshot().draftRevision,3);
  assert.deepEqual(session.local('stale','demo').body,session.snapshot().body);
  assert(client.calls.every(({name})=>name!==draft));
  assert([...values.values()].every(value=>!value.includes(marker)));
 }finally{session.invalidate();}
});
