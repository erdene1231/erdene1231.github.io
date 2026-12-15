import test from 'node:test';
import assert from 'node:assert/strict';
import {findProof,tasks} from '../supabase/functions/verify-judge-account/proof.mjs';

const sec=1760000000,tt=(sec+5)*1000;
const cf=(id,t,over={})=>({id,creationTimeSeconds:t,problem:{contestId:4,index:'A'},verdict:'COMPILATION_ERROR',author:{members:[{handle:'TargetUser'}]},...over});
const ac=(id,t,over={})=>({id,epoch_second:t,problem_id:'abc100_a',result:'CE',user_id:'TargetUser',...over});
const claim=key=>({handle:'targetuser',task_key:key,issued_at:new Date(sec*1000+1).toISOString()});
test('Codeforces requires fresh exact archived task, judge verdict and handle',()=>{
 const expected=cf(10,sec+2);
 const rows=[cf(2,sec),cf(4,sec+3,{verdict:'OK'}),cf(7,sec+3,{problem:{contestId:4,index:'B'}}),cf(8,sec+3,{author:{members:[{handle:'Other'}]}}),cf(9,sec+10),expected];
 assert.equal(findProof('codeforces',rows,claim('4:A'),tt).id,10);
 assert.equal(findProof('codeforces',rows.slice(0,-1),claim('4:A'),tt),undefined);
});
test('AtCoder inspects only fifty most recent, resolves same-second order by id, and excludes non-CE',()=>{
 const valid=ac(4,sec+1);
 const later=Array.from({length:50},(_,i)=>ac(20+i,sec+1,{result:'AC'}));
 assert.equal(findProof('atcoder',[valid,...later],claim('abc100_a'),tt),undefined);
 assert.equal(findProof('atcoder',[...later.slice(1),valid],claim('abc100_a'),tt).id,4);
 assert.equal(findProof('atcoder',[ac(4,sec+1,{user_id:'other'})],claim('abc100_a'),tt),undefined);
});
test('curated archives are distinct and provider-local',()=>{
 for (const [name,archive] of Object.entries(tasks)){
  assert.equal(new Set(archive.map(v=>v[0])).size,archive.length);
  assert.ok(archive.length>=10);
  assert.ok(archive.every(v=>new URL(v[1]).hostname===(name==='codeforces'?'codeforces.com':'atcoder.jp')));
 }
});
