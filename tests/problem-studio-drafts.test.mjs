import assert from 'node:assert/strict';
import test from 'node:test';
import {newProblemDrafts,problemDraftMatches,problemDraftSnapshot,problemDraftTarget,readProblemDraft,writeProblemDraft} from '../problem-studio-drafts.js';

function memoryStorage(){
 const data=new Map();
 return {get length(){return data.size;},key:i=>[...data.keys()][i],getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
}

const row={id:'task-1',revision:2};
const edits={fields:{'admin-title':'Unpublished title'},metadataDirty:true,docs:{}};

test('drafts are scoped by user and problem, with separate recoverable new tabs',()=>{
 const store=memoryStorage(),target=problemDraftTarget(row);
 const saved=writeProblemDraft('a',target,null,edits,store);
 assert.deepEqual(readProblemDraft('a',target.id,store),saved);
 assert.deepEqual(readProblemDraft('b',target.id,store),{raw:null});
 assert.deepEqual(readProblemDraft('a',problemDraftTarget({id:'task-2'}).id,store),{raw:null});
 for(const [actor,id] of [['a','first'],['a','second'],['b','third']])writeProblemDraft(actor,problemDraftTarget(null,id),null,edits,store);
 assert.deepEqual(newProblemDrafts('a',store).map(draft=>draft.id),['new:first','new:second']);
 assert.equal(newProblemDrafts(null,store).length,0);
});

test('a stale tab cannot overwrite or discard a newer browser checkpoint',()=>{
 const store=memoryStorage(),target=problemDraftTarget(row);
 const first=writeProblemDraft('a',target,null,edits,store);
 const second=writeProblemDraft('a',target,first.raw,{...edits,fields:{}},store);
 assert.equal(writeProblemDraft('a',target,first.raw,edits,store),undefined);
 assert.equal(writeProblemDraft('a',target,first.raw,null,store),undefined);
 assert.deepEqual(readProblemDraft('a',target.id,store),second);
 assert.deepEqual(writeProblemDraft('a',target,second.raw,null,store),{raw:null});
});

test('only edited documents are checkpointed and each document must match the loaded revision',()=>{
 const doc={title:'Private statement'},provenance={sourceUrl:'https://example.org/'};
 const state={...edits,bases:{documents:{statement:{revision:2}}},docs:{
  statement:{doc,touched:true,open:true,provenance,stages:new Map([['pending',{file:{}}]])},
  editorial:{doc:{title:'Published editorial'},touched:false}
 }};
 const snapshot=problemDraftSnapshot(state),draft={...problemDraftTarget(row),edits:snapshot};
 assert.deepEqual(snapshot.docs,{statement:{doc,open:true,provenance,touched:true,revision:2}});
 assert.equal(problemDraftMatches(draft,row),true);
 assert.equal(problemDraftMatches(draft,{...row,revision:3}),false);
 assert.equal(problemDraftMatches({...draft,revision:3},{...row,revision:3}),false);
 assert.equal(problemDraftSnapshot({...state,metadataDirty:false,docs:{}}),null);
});
