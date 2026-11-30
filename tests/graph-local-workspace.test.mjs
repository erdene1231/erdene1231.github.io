import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_GRAPH_DRAFT,graphWorkspaceScope,saveGraphWorkspace,tryOpenGraphWorkspace,workspaceStorageKey} from '../graph-local-workspace.js';

const BASE='https://erdeneclub.com/graph-local-workspace.js?v=138';
const STUDIO='https://erdeneclub.com/graph-studio.html';
const ID='08d0f058-ace8-44ad-bad5-d51e98cb3f4d';
test('a new workspace writes only its validated browser key and no payload into the URL',()=>{
 const data=new Map([[DEFAULT_GRAPH_DRAFT,'original sensitive local draft fixture']]);
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 assert.deepEqual(graphWorkspaceScope(STUDIO),{separate:false,key:DEFAULT_GRAPH_DRAFT});
 const doc=JSON.stringify({sample:'x+y'});
 const url=saveGraphWorkspace(doc,{storage,createId:()=>ID,base:BASE});
 assert.equal(url,STUDIO+'?workspace='+ID);
 const {key,separate}=graphWorkspaceScope(url);
 assert(separate);assert.equal(data.get(key),doc);assert.equal(data.get(DEFAULT_GRAPH_DRAFT),'original sensitive local draft fixture');
 assert.throws(()=>saveGraphWorkspace('replace',{storage,createId:()=>ID,base:BASE}));
 assert.equal(data.get(key),doc);
 for(const query of ['../../a','',ID+'&workspace='+ID,ID.toUpperCase()]){
  assert.deepEqual(graphWorkspaceScope(STUDIO+'?workspace='+query),{separate:true,key:null});
 }
 assert.equal(workspaceStorageKey('invalid'),null);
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
