import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchAccepted,judgeOverlay,matchJudgeSolves,combineSolved,judgeKey} from '../external-judges.js';
import {buildStatistics,weekStatistics} from '../learning-model.js';

const cf=(id,status='OK',index='A',points=null)=>({id,verdict:status,problem:{contestId:123,index},points});
const ac=(id,sec,status='AC',point=100)=>({id,epoch_second:sec,result:status,problem_id:'abc100_a',point});
const response=doc=>({ok:true,json:async()=>doc});
const pool=[
 {id:'cf',url:'https://codeforces.com/contest/123/problem/A',title:'Same'},
 {id:'ac',url:'https://atcoder.jp/contests/abc100/tasks/abc100_a',title:'Same'},
 {id:'other',url:'https://example.org/abc100_a',title:'Same'},
];

test('Codeforces pages by offset, accepts final OK only, and deduplicates',async()=>{
 const c=[],wait=[];
 const rows=Array.from({length:500},(_,i)=>cf(i+1,i? 'PARTIAL':'OK',i?'B':'A',40));
 const found=await fetchAccepted('codeforces','Test_User',{wait:async n=>wait.push(n),fetcher:async(url)=>{
  c.push(url.searchParams.get('from'));return response({status:'OK',result:c.length===1?rows:[cf(501,'OK','A',90),cf(502,'TESTING','C')]});
 }});
 assert.deepEqual(c,['1','501']);assert.deepEqual(wait,[2100]);
 assert.deepEqual([...found],[['codeforces:123:A',90]]);
 assert.deepEqual(matchJudgeSolves('codeforces',found,pool),{cf:90});
 assert.equal(judgeKey({url:'https://codeforces.com/gym/123/problem/A'}),'codeforces:123:A');
});

test('AtCoder overlaps the boundary second and retains AC with genuine scores',async()=>{
 const c=[];
 const rows=Array.from({length:500},(_,i)=>ac(i+1,i+1,'WA',12));
 const found=await fetchAccepted('atcoder','Test_User',{wait:async()=>{},fetcher:async(url)=>{
  c.push(url.searchParams.get('from_second'));return response(c.length===1?rows:[rows[499],ac(501,500,'AC',250)]);
 }});
 assert.deepEqual(c,['0','500']);
 assert.deepEqual(matchJudgeSolves('atcoder',found,pool),{ac:250});
});

test('errors and capped pagination do not return partially read snapshots',async()=>{
 await assert.rejects(fetchAccepted('codeforces','x',{fetcher:async()=>({ok:false,status:429})}),/rate-limit/);
 await assert.rejects(fetchAccepted('atcoder','x',{fetcher:async()=>response([])}),/no-history/);
 await assert.rejects(fetchAccepted('codeforces','x',{maxPages:1,fetcher:async()=>response({status:'OK',result:Array.from({length:500},(_,i)=>cf(i+1))})}),/incomplete/);
});

test('only the personal display changes; original notes, scores and dated activity stay intact',()=>{
 const original={cf:{status:'solved',score:100},ac:{status:'trying',score:27,notes:'keep'}};
 const imports=judgeOverlay(pool,{codeforces:{solves:{cf:null,other:100}},atcoder:{solves:{ac:250}}});
 const display=combineSolved(original,imports);
 const dates={cf:{first_solved_at:'2026-12-15T00:00:00Z'},ac:{first_attempted_at:'2026-12-15T00:00:00Z'}};
 const calendar=buildStatistics(pool,original,dates,'2026-12-15');
 assert.equal(buildStatistics(pool,display,dates,'2026-12-15').solved.length,2);
 assert.equal(calendar.activity.get('2026-12-15'),1);
 assert.equal(weekStatistics(calendar,dates,'2026-12-14').solved.length,1);
 assert.deepEqual(display.ac,{status:'solved',score:27,notes:'keep'});
 assert.equal(original.ac.status,'trying');
 assert.equal(imports.has('other'),false);
});
