import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_GRAPH_DRAFT,LEGACY_GRAPH_DRAFT,graphWorkspaceScope,readGraphDraft,writeGraphDraft,draftRecovery,saveGraphWorkspace,tryOpenGraphWorkspace,workspaceStorageKey,legacyWorkspaceStorageKey} from '../graph-local-workspace.js';

const BASE='https://erdeneclub.com/graph-local-workspace.js?v=138';
const STUDIO='https://erdeneclub.com/graph-studio.html';
const ID='08d0f058-ace8-44ad-bad5-d51e98cb3f4d';
test('a new workspace writes only its validated browser key and no payload into the URL',()=>{
 const data=new Map([[DEFAULT_GRAPH_DRAFT,'original sensitive local draft fixture']]);
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 assert.deepEqual(graphWorkspaceScope(STUDIO),{separate:false,key:DEFAULT_GRAPH_DRAFT,legacyKey:LEGACY_GRAPH_DRAFT});
 const doc=JSON.stringify({sample:'x+y'});
 const url=saveGraphWorkspace(doc,{storage,createId:()=>ID,base:BASE});
 assert.equal(url,STUDIO+'?workspace='+ID);
 const {key,separate}=graphWorkspaceScope(url);
 assert(separate);assert.equal(data.get(key),doc);assert.equal(data.get(DEFAULT_GRAPH_DRAFT),'original sensitive local draft fixture');
 assert.throws(()=>saveGraphWorkspace('replace',{storage,createId:()=>ID,base:BASE}));
 assert.equal(data.get(key),doc);
 for(const query of ['../../a','',ID+'&workspace='+ID,ID.toUpperCase()]){
  assert.deepEqual(graphWorkspaceScope(STUDIO+'?workspace='+query),{separate:true,key:null,legacyKey:null});
 }
 assert.equal(workspaceStorageKey('invalid'),null);
 const legacyOnly=new Map([[legacyWorkspaceStorageKey(ID),'older separate workspace']]);
 const collisionStorage={getItem:k=>legacyOnly.get(k)??null,setItem:(k,v)=>legacyOnly.set(k,v)};
 assert.throws(()=>saveGraphWorkspace(doc,{storage:collisionStorage,createId:()=>ID,base:BASE}));
 assert.equal(legacyOnly.get(legacyWorkspaceStorageKey(ID)),'older separate workspace');
 assert.equal(legacyOnly.get(workspaceStorageKey(ID)),undefined);
 assert.throws(()=>saveGraphWorkspace(doc,{storage:{getItem:()=>null,setItem(){throw Error('quota');}},createId:()=>ID,base:BASE}),/хадгалж чадсангүй/);
});
test('the blank child is severed before navigation and true popup blocking can be detected',()=>{
 const href=STUDIO+'?workspace='+ID;
 let close=0;
 const tab={opener:{test:true},closed:false,location:{replace(value){assert.equal(value,href);assert.equal(tab.opener,null);}},close(){close++;}};
 assert.equal(tryOpenGraphWorkspace(href,()=>tab),true);
 assert.equal(close,0);assert.equal(tryOpenGraphWorkspace(href,()=>null),false);
 assert.equal(tryOpenGraphWorkspace(href,()=>({...tab,location:{replace(){throw Error();}}})),false);
 assert.equal(close,1);
});

const validate=d=>d&&d.type==='diagram'&&d.kind==='graph'&&d.nodes?.length===1;
const raw=label=>JSON.stringify({type:'diagram',kind:'graph',nodes:[{id:'1',label}],edges:[]},null,2)+'\n';
const memory=initial=>{
 const data=new Map(initial),writes=[];
 const storage={getItem:k=>data.get(k)??null,setItem(k,v){writes.push([k,v]);data.set(k,v);}};
 return {data,writes,storage};
};
test('v2 migration is a byte-exact copy, never an overwrite of old default/workspace data',()=>{
 for(const href of [STUDIO,STUDIO+'?workspace='+ID]){
  const scope=graphWorkspaceScope(href),old=raw('legacy');
  assert.match(scope.key,/^erdene\.graph-studio\.v2/);
  assert.match(scope.legacyKey,/^erdene\.graph-studio\.v1/);
  const {storage,data,writes}=memory([[scope.legacyKey,old]]);
  const migrated=readGraphDraft(scope,validate,{storage});
  assert.deepEqual(migrated,{kind:'copied',document:JSON.parse(old),expected:old});
  assert.deepEqual(writes,[[scope.key,old]]);
  assert.deepEqual(draftRecovery(scope,{storage}),{current:old,legacy:old});
  assert.equal(writeGraphDraft(scope,migrated.expected,raw('v2 edit'),{storage}).kind,'saved');
  data.set(scope.legacyKey,raw('old tab wrote again'));
  const opened=readGraphDraft(scope,validate,{storage});
  assert.equal(opened.kind,'current');
  assert.equal(opened.document.nodes[0].label,'v2 edit');
  assert.equal(data.get(scope.legacyKey),raw('old tab wrote again'));
  assert.equal(writes.length,2);
  const newer=raw('another v2 tab');
  data.set(scope.key,newer);
  assert.deepEqual(writeGraphDraft(scope,opened.expected,raw('stale'),{storage}),{kind:'conflict'});
  assert.equal(data.get(scope.key),newer);
  assert.equal(writes.length,2);
 }
});
test('manual mode opens a legacy graph without writing until Save',()=>{
 const scope=graphWorkspaceScope(STUDIO),old=raw('legacy');
 const {storage,data,writes}=memory([[scope.legacyKey,old]]);
 const legacy=readGraphDraft(scope,validate,{storage,copyLegacy:false});
 assert.deepEqual(legacy,{kind:'legacy',document:JSON.parse(old),expected:null});
 assert.deepEqual(writes,[]);
 assert.equal(writeGraphDraft(scope,legacy.expected,raw('manual edit'),{storage}).kind,'saved');
 assert.equal(data.get(scope.legacyKey),old);
});
test('corrupt current and legacy drafts and inaccessible storage remain unmodified, with recovery',()=>{
 const scope=graphWorkspaceScope(STUDIO),bad='{malformed',old=raw('older valid');
 for(const [initial,kind,key] of [
  [[[scope.key,bad],[scope.legacyKey,old]],'current-invalid',scope.key],
  [[[scope.legacyKey,bad]],'legacy-invalid',scope.legacyKey],
  [[[scope.legacyKey,JSON.stringify({type:'unrecognized'})]],'legacy-invalid',scope.legacyKey]]){
   const {storage,data,writes}=memory(initial),state=readGraphDraft(scope,validate,{storage});
   assert.equal(state.kind,kind);assert.equal(state.expected,undefined);
   assert.deepEqual(writeGraphDraft(scope,state.expected,raw('do not overwrite'),{storage}),{kind:'blocked'});
   assert.equal(writes.length,0);assert.equal(data.get(key),initial[0][1]);
 }
 const unavailable={getItem(){throw Error('denied');},setItem(){throw Error('unexpected');}};
 assert.deepEqual(readGraphDraft(scope,validate,{storage:unavailable}),{kind:'storage-error'});
 const {data,storage}=memory([[scope.legacyKey,old]]);storage.setItem=()=>{throw Error('quota')};
 const opened=readGraphDraft(scope,validate,{storage});
 assert.deepEqual(opened,{kind:'copy-pending',document:JSON.parse(old)});
 assert.equal(data.get(scope.legacyKey),old);assert.equal(data.get(scope.key),undefined);
 assert.deepEqual(writeGraphDraft(scope,opened.expected,raw('unsaved'),{storage}),{kind:'blocked'});
 assert.deepEqual(writeGraphDraft({...scope,key:scope.legacyKey},old,raw('bad scope'),{storage}),{kind:'blocked'});
 assert.deepEqual(writeGraphDraft({separate:true,key:5,legacyKey:null},old,raw('bad scope'),{storage}),{kind:'blocked'});
});
test('destination rechecked after legacy validation; a competing v2 draft takes precedence',()=>{
 const scope=graphWorkspaceScope(STUDIO),old=raw('v1'),newer=raw('v2 concurrent');
 let checks=0,written=false;
 const storage={getItem:k=>k===scope.key?(checks++===0?null:newer):old,setItem(){written=true;}};
 const state=readGraphDraft(scope,validate,{storage});
 assert.deepEqual(state,{kind:'current',document:JSON.parse(newer),expected:newer});
 assert.equal(written,false);
});
