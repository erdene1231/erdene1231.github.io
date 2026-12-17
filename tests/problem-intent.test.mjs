import {test} from 'node:test';
import assert from 'node:assert/strict';
import {problemIntent,planProblemChoice,toggleLaterBookmark} from '../problem-intent.js';
import {updateProgress,progressScore,CURRENT_EMPTY} from '../progress.js';
import {filterProblems} from '../catalog.js';

test('retry grants full credit once, then remains a private marker on a solve',()=>{
 const change=planProblemChoice({saved:true},'new','retry');
 assert.deepEqual(change,{record:{saved:false,intent:'retry'},status:'solved'});
 const entry=updateProgress(CURRENT_EMPTY,{status:change.status},'fixture');
 assert.equal(progressScore(entry,'fixture'),100);
 assert.equal(problemIntent(change.record,entry.status),'retry');
 assert.equal(planProblemChoice(change.record,'solved','retry').status,null);
 assert.equal(problemIntent(change.record,'trying'),null);
});
test('later and skipped preserve underlying solved status and score',()=>{
 for(const choice of ['later','skipped']){
  const next=planProblemChoice({custom:'keep'},'solved',choice);
  assert.equal(next.status,null);
  assert.equal(problemIntent(next.record,'solved'),choice);
  assert.equal(next.record.custom,'keep');
 }
 assert.equal(problemIntent({saved:true},'new'),'later');
 assert.deepEqual(toggleLaterBookmark({intent:'retry'}),{saved:true});
 assert.equal(planProblemChoice({},'solved','retry',{importOnly:true}).status,null);
 assert.equal(planProblemChoice({},'solved','new',{importOnly:true}),null);
 assert.equal(planProblemChoice({},'solved','trying',{importOnly:true}),null);
});
test('status filtering can include a reminder without removing canonical solves',()=>{
 const bank=['a','b','c'].map((id,i)=>({id,number:i+1,title:id,source:'CSES',tags:[]}));
 const progress={a:{status:'solved'},b:{status:'solved'},c:{status:'trying'}};
 const personal=(id,status)=>problemIntent({a:{intent:'retry'},b:{saved:true},c:{intent:'skipped'}}[id],status);
 const ids=statuses=>filterProblems(bank,progress,{statuses},personal).map(p=>p.id);
 assert.deepEqual(ids(['solved']),['a','b']);
 assert.deepEqual(ids(['retry']),['a']);
 assert.deepEqual(ids(['later','skipped']),['b','c']);
 assert.deepEqual(ids(['trying']),[]);
});

test('existing private learning records retain reminders across device/account changes',async()=>{
 const {createLearningStore}=await import('../learning-store.js');
 const oldWindow=globalThis.window,oldStorage=globalThis.localStorage;
 const local=new Map(),remote=new Map();
 globalThis.window=new EventTarget();
 globalThis.localStorage={getItem:key=>local.get(key)||null,setItem:(k,v)=>local.set(k,v)};
 let uid='first';
 const key=r=>[r.user_id,r.kind,r.key].join(':');
 const client={from(name){
  assert.equal(name,'learning_records');
  return {select:()=>({eq:async(field,value)=>{
   assert.equal(field,'user_id');
   return {data:[...remote.values()].filter(r=>r.user_id===value),error:null};
  }}),upsert:rows=>({select:async()=>{
   assert.ok(rows.every(r=>r.user_id===uid&&r.kind==='bookmark'));
   for(const row of rows)remote.set(key(row),structuredClone(row));
   return {data:rows,error:null};
  }})};
 }};
 try{
  const make=()=>createLearningStore({client:()=>client,user:()=>({id:uid})});
  const store=make();await store.accountChanged();
  store.set('bookmark','task-101',planProblemChoice({},'solved','retry').record);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(remote.size,1);local.clear();
  const secondDevice=make();await secondDevice.accountChanged();
  assert.equal(problemIntent(secondDevice.get('bookmark','task-101'),'solved'),'retry');
  uid='second';await secondDevice.accountChanged();
  assert.equal(problemIntent(secondDevice.get('bookmark','task-101'),'solved'),null);
 }finally{globalThis.window=oldWindow;globalThis.localStorage=oldStorage;}
});
