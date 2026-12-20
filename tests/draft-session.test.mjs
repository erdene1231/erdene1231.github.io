import {writerFixture} from './graph-writer-fixture.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {createDraftSession} from '../tutorial-drafts.js';
const tick=()=>new Promise(r=>setTimeout(r,20));
const sharedStorage=values=>({get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)});
function fixture(rpc){const values=new Map();let actor='a';const s=createDraftSession({graphWriterProtocol:152,storage:sharedStorage(values),user:()=>({id:actor}),client:()=>({rpc:writerFixture(rpc)}),delay:100000});s.open({actor:'a',id:'lesson',body:{id:'lesson'},baseRevision:5,draftRevision:0});return {s,values,actor:v=>actor=v};}
test('offline edits persist and retry uses expected revision, never publication RPC',async()=>{
 let fail=true,calls=[];const {s}=fixture(async(name,args)=>{calls.push([name,args]);return fail?{error:Error('offline')}:{data:{revision:1}};});
 s.changed({id:'lesson',title:''});await s.flush();assert.equal(s.dirty(),true);assert.equal(s.local('a','lesson').body.title,'');assert.equal(s.local('b','lesson'),null);
 fail=false;await s.flush();assert.equal(s.dirty(),false);assert.equal(calls[1][0],'admin_save_tutorial_draft');assert.equal(calls[1][1].p_base_revision,5);assert.equal(calls[1][1].p_draft_revision,0);s.invalidate();
});
test('changes during a save are drained with the returned revision',async()=>{
 let resolve,calls=[];const {s}=fixture((name,args)=>{calls.push(args);return calls.length===1?new Promise(r=>resolve=r):Promise.resolve({data:{revision:2}});});
 s.changed({id:'lesson',title:'one'});const first=s.flush();await new Promise(setImmediate);s.changed({id:'lesson',title:'two'});resolve({data:{revision:1}});await first;await tick();assert.equal(calls.length,2);assert.equal(calls[1].p_draft_revision,1);assert.equal(calls[1].p_body.title,'two');assert.equal(s.dirty(),false);s.invalidate();
});
test('old account responses cannot mutate a new session and old edits remain recoverable',async()=>{
 let resolve;const {s,actor}=fixture(()=>new Promise(r=>resolve=r));s.changed({id:'lesson',title:'private A'});const old=s.flush();await new Promise(setImmediate);s.invalidate();actor('b');s.open({actor:'b',id:'lesson',body:{id:'lesson'},baseRevision:5,draftRevision:0});resolve({data:{revision:99}});await old;assert.equal(s.snapshot().draftRevision,0);assert.equal(s.local('a','lesson').unsynced,true);assert.equal(s.local('b','lesson'),null);s.invalidate();
});
test('revision conflict retains local payload without retry loop or revision advancement',async()=>{
 let calls=0;const {s}=fixture(async()=>{calls++;return {error:Error('REVISION_CONFLICT')};});s.changed({id:'lesson',title:'local'});await s.flush();await tick();assert.equal(calls,1);assert.equal(s.snapshot().draftRevision,0);assert.equal(s.dirty(),true);assert.equal(s.local('a','lesson').body.title,'local');s.invalidate();
});

test('synchronous client failure allows a later retry',async()=>{
 let fail=true;const {s}=fixture(()=>{if(fail)throw Error('client unavailable');return {data:{revision:1}};});s.changed({id:'lesson'});await s.flush();fail=false;await s.flush();assert.equal(s.dirty(),false);s.invalidate();
});

test('comparison pause prevents autosave until resumed and retains a separate backup',async()=>{
 let calls=0;const {s}=fixture(async()=>{calls++;return {data:{revision:1}};});
 s.changed({id:'lesson',title:'keep me'});await s.pause();await s.flush();assert.equal(calls,0);
 s.preserve(s.snapshot());s.resume();await s.flush();assert.equal(calls,1);
 assert.equal(s.local('a','lesson:before-rebase').body.title,'keep me');
 s.open({actor:'a',id:'lesson',body:{id:'lesson',title:'chosen'},baseRevision:8,draftRevision:3});s.checkpoint();
 assert.equal(s.local('a','lesson').draftRevision,3);assert.equal(s.local('a','lesson').unsynced,false);s.invalidate();
});

test('flush waits for edits queued during an in-flight save before navigation/publication',async()=>{
 let finish,calls=[];const {s}=fixture((name,args)=>{calls.push(args);return calls.length===1?new Promise(r=>finish=r):Promise.resolve({data:{revision:2}});});
 s.changed({id:'lesson',title:'first'});const old=s.flush();await new Promise(setImmediate);
 s.changed({id:'lesson',title:'latest'});const navigation=s.flush();finish({data:{revision:1}});
 await navigation;assert.equal(s.dirty(),false);assert.equal(calls.at(-1).p_body.title,'latest');await old;s.invalidate();
});
test('closing comparison resumes pending autosave without requiring another keystroke',async()=>{
 let calls=0;const {s}=fixture(async()=>{calls++;return {data:{revision:1}};});
 s.changed({id:'lesson',title:'unsaved'});await s.pause();s.resume();await tick();
 assert.equal(calls,1);assert.equal(s.dirty(),false);s.invalidate();
});

test('disabling editor autosave blocks queued and reconnect saves but leaves manual Save working',async()=>{
 let enabled=true,calls=0;
 const values=new Map(),s=createDraftSession({graphWriterProtocol:152,storage:sharedStorage(values),user:()=>({id:'a'}),client:()=>({rpc:writerFixture(async()=>({data:{revision:++calls}}))}),delay:0,autoSave:()=>enabled,persistUnsaved:()=>enabled});
 s.open({actor:'a',id:'lesson',body:{id:'lesson'},baseRevision:5,draftRevision:0});
 s.changed({id:'lesson',title:'Queued'});enabled=false;
 await tick();assert.equal(calls,0);
 s.changed({id:'lesson',title:'Manual only'});
 await s.autoFlush();await tick();
 assert.equal(calls,0);assert.equal(s.dirty(),true);
 assert.equal(s.recoveries('a','lesson')[0].body.title,'Queued');
 await s.flush();
 assert.equal(calls,1);assert.equal(s.dirty(),false);
 assert.equal(s.local('a','lesson').body.title,'Manual only');
 s.changed({id:'lesson',title:'Resume'});enabled=true;s.scheduleAutosave();
 await tick();assert.equal(calls,2);assert.equal(s.dirty(),false);s.invalidate();
});

test('disabling autosave during a write stops it from draining newer edits',async()=>{
 let enabled=true,started,finish,calls=0;
 const writing=new Promise(resolve=>{started=resolve;});
 const s=createDraftSession({graphWriterProtocol:152,storage:sharedStorage(new Map()),user:()=>({id:'a'}),client:()=>({rpc:writerFixture(()=>++calls===1?new Promise(resolve=>{finish=resolve;started();}):{data:{revision:2}})}),autoSave:()=>enabled,persistUnsaved:()=>enabled});
 s.open({actor:'a',id:'lesson',body:{id:'lesson'},baseRevision:5,draftRevision:0});
 s.changed({id:'lesson',title:'First'});
 const saving=s.autoFlush();await writing;
 enabled=false;s.changed({id:'lesson',title:'Second'});
 finish({data:{revision:1}});await saving;
 assert.equal(calls,1);assert.equal(s.dirty(),true);
 await s.flush();assert.equal(calls,2);assert.equal(s.dirty(),false);s.invalidate();
});

test('invalid or stale save responses preserve the draft and allow a valid retry',async()=>{
 let value={revision:0};const {s}=fixture(async()=>({data:value}));s.changed({id:'lesson',title:'preserve'});
 await s.flush();assert.equal(s.dirty(),true);assert.equal(s.snapshot().draftRevision,0);
 value={revision:1};await s.flush();assert.equal(s.dirty(),false);s.invalidate();
});

test('detaching a conflicted session preserves another tab newer local record',()=>{
 const {s,values}=fixture(async()=>({data:{revision:1}}));s.changed({id:'lesson',title:'older tab'});
 values.set('erdene:tutorial-draft:v3:a:lesson',JSON.stringify({actor:'a',id:'lesson',body:{id:'lesson',title:'newer tab'},unsynced:true}));
 s.invalidate({saveLocal:false});assert.equal(s.local('a','lesson').body.title,'newer tab');assert.equal(s.snapshot(),null);
});


test('same-account tabs have independent recovery slots; a clean stale tab cannot erase either',async()=>{
 const values=new Map(),storage=sharedStorage(values);let rpcCalls=0;
 const ctx={graphWriterProtocol:152,storage,user:()=>({id:'a'}),client:()=>({rpc:writerFixture(async()=>{rpcCalls++;return {error:{message:'REVISION_CONFLICT'}};})}),autoSave:()=>false};
 const open=()=>{const s=createDraftSession(ctx);s.open({actor:'a',id:'lesson',body:{id:'lesson'},baseRevision:5,draftRevision:1});return s;};
 const clean=open(),left=open(),right=open(),reader=open();
 left.changed({id:'lesson',title:'Left tab'});right.changed({id:'lesson',title:'Right tab'});
 clean.invalidate();
 assert.deepEqual(new Set(reader.recoveries('a','lesson').map(x=>x.body.title)),new Set(['Left tab','Right tab']));
 assert.equal(reader.recoveries('other','lesson').length,0);
 // A reviewed tab can change while comparison is open. Acknowledging the
 // exact reviewed bodies must leave any newer edits independently recoverable.
 const reviewed=reader.recoveries('a','lesson');reader.preserveRecoveries(reviewed);
 right.changed({id:'lesson',title:'Right tab newer edit'});
 reader.resolveRecoveries(reviewed);left.invalidate();
 assert.deepEqual(reader.recoveries('a','lesson').map(x=>x.body.title),['Right tab newer edit']);
 assert.deepEqual(new Set([...values].filter(([k])=>k.includes(':before-rebase')).map(([,v])=>JSON.parse(v).body.title)),new Set(['Left tab','Right tab']));
 await right.flush();assert.equal(right.conflicted(),true);assert.equal(rpcCalls,1);
 right.invalidate();reader.invalidate();
});

test('legacy unsynced cache survives another tab saving and participates in explicit comparison',async()=>{
 const values=new Map(),storage=sharedStorage(values),legacy='erdene:tutorial-draft:v3:a:lesson';
 storage.setItem(legacy,JSON.stringify({actor:'a',id:'lesson',body:{id:'lesson',title:'legacy'},baseRevision:4,draftRevision:1,unsynced:true}));
 const ctx={graphWriterProtocol:152,storage,user:()=>({id:'a'}),client:()=>({rpc:writerFixture(async()=>({data:{revision:3}}))}),autoSave:()=>false};
 const s=createDraftSession(ctx);s.open({actor:'a',id:'lesson',body:{id:'lesson'},baseRevision:5,draftRevision:2});
 s.changed({id:'lesson',title:'new tab saved'});await s.flush();
 assert.equal(s.recoveries('a','lesson')[0].body.title,'legacy');
 const recovery=s.recoveries('a','lesson');s.preserveRecoveries(recovery);s.resolveRecoveries(recovery);s.checkpoint();
 assert.equal(s.recoveries('a','lesson').length,0);assert.equal(s.local('a','lesson').body.title,'new tab saved');
 assert.equal(s.local('a','lesson:before-rebase').body.title,'legacy');s.invalidate();
});

test('published changes remain volatile until save is attempted; failed explicit save is recoverable',async()=>{
 const values=new Map(),s=createDraftSession({graphWriterProtocol:152,storage:sharedStorage(values),user:()=>({id:'a'}),client:()=>({rpc:writerFixture(async()=>({error:{message:'REVISION_CONFLICT'}}))}),autoSave:()=>false,persistUnsaved:()=>false});
 s.open({actor:'a',id:'lesson',body:{id:'lesson'},baseRevision:5,draftRevision:1});s.changed({id:'lesson',title:'published edit'});
 assert.equal(s.recoveries('a','lesson').length,0);await s.flush();assert.equal(s.conflicted(),true);
 assert.equal(s.recoveries('a','lesson')[0].body.title,'published edit');s.invalidate();
});
