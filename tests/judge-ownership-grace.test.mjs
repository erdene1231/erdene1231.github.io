import assert from 'node:assert/strict';
import test from 'node:test';
import {findProof,verificationDeadline,verificationSubmissionLimit} from '../supabase/functions/verify-judge-account/proof.mjs';
const t=1760000000000;
const row=(provider,id,min,valid=true)=>provider==='atcoder'
 ? {id,epoch_second:(t+min*60_000)/1000,user_id:'test',problem_id:'abc100_a',result:valid?'CE':'AC'}
 : {id,creationTimeSeconds:(t+min*60_000)/1000,author:{members:[{handle:'Test'}]},problem:{contestId:4,index:'A'},verdict:valid?'COMPILATION_ERROR':'OK'};
for(const provider of ['atcoder','codeforces']){
 const claim={issued_at:new Date(t).toISOString(),handle:'test',task_key:provider==='atcoder'?'abc100_a':'4:A'};
 const make=(...args)=>row(provider,...args);
 test(provider+' accepts proof after minute 15, but not at issuance or at the hour boundary',()=>{
   assert.equal(verificationDeadline(claim),t+60*60_000);
   assert.equal(findProof(provider,[make(1,59),make(2,60)],claim,t+61*60_000)?.id,1);
   assert.equal(findProof(provider,[make(1,0),make(2,60)],claim,t+61*60_000),undefined);
   assert.equal(findProof(provider,[make(1,59)],{...claim,issued_at:new Date(t+60*60_000).toISOString()},t+61*60_000),undefined);
 });
 test(provider+' treats 50 as inclusive and 51 as outside, sorting same-second rows by ID',()=>{
   assert.equal(verificationSubmissionLimit,50);
   const newer=Array.from({length:50},(_,i)=>make(i+2,10,false));
   assert.equal(findProof(provider,[make(1,10),...newer.slice(0,49)],claim,t+59*60_000)?.id,1);
   assert.equal(findProof(provider,[make(1,10),...newer],claim,t+59*60_000),undefined);
 });
}
