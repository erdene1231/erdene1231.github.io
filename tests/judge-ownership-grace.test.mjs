import assert from 'node:assert/strict';import test from 'node:test';
import {findProof,submissionDeadline,verificationDeadline} from '../supabase/functions/verify-judge-account/proof.mjs';
const t=1760000000000;
const row=(id,min)=>({id,epoch_second:(t+min*60_000)/1000,user_id:'test',problem_id:'abc100_a',result:'CE'});
const claim={issued_at:new Date(t).toISOString(),handle:'test',task_key:'abc100_a'};
test('same stored claim gains one-hour AtCoder check grace without changing submission deadline',()=>{
 assert.equal(submissionDeadline(claim),t+15*60_000);
 assert.equal(verificationDeadline('atcoder',claim),t+60*60_000);
 assert.equal(verificationDeadline('codeforces',claim),submissionDeadline(claim));
 const observedAt=t+40*60_000;
 assert.equal(findProof('atcoder',[row(2,16),row(1,14)],claim,Math.min(observedAt,submissionDeadline(claim)))?.id,1);
 assert.equal(findProof('atcoder',[row(2,16)],claim,Math.min(observedAt,submissionDeadline(claim))),undefined);
});
test('latest ten still counts newer outside-window rows ahead of allowed proof',()=>{
 const newer=Array.from({length:10},(_,i)=>row(10+i,16+i));
 assert.equal(findProof('atcoder',[row(1,14),...newer],claim,submissionDeadline(claim)),undefined);
});
