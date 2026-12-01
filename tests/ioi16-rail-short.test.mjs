import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const docs=json('audit/ioi-statements/2016-RAILROAD-SHORTCUT.json');
const rows=json('tests/data/ioi16-rail-short-r1.json');
const sql=p=>read('supabase/'+p);
const wave=sql('180-ioi-2016-railroad-shortcut-statements.sql');
const digest=s=>createHash('sha256').update(s).digest('hex');
const integers=s=>s.match(/-?\d+/g).map(Number);
function* permutations(a){
 if(!a.length){yield [];return;}
 for(const v of a)for(const b of permutations(a.filter(x=>x!==v)))yield [v,...b];
}
function buildRail(s,t){
 return [...permutations(s.map((_,i)=>i))].map(q=>[q.slice(1).reduce((v,i,j)=>v+Math.max(0,t[q[j]]-s[i]),0),q]).sort((a,b)=>a[0]-b[0]);
}
function buildShort(n,l,d,c){
 const branches=d.map((v,i)=>v?[i,v]:null).filter(Boolean);
 const results=[];
 for(let a=0;a<n;a++)for(let b=a+1;b<n;b++){
  const V=n+branches.length,M=Array.from({length:V},(_,i)=>Array.from({length:V},(_,j)=>i===j?0:Infinity));
  const edge=(x,y,w)=>M[x][y]=M[y][x]=Math.min(M[x][y],w);
  l.forEach((w,i)=>edge(i,i+1,w));branches.forEach(([i,w],j)=>edge(i,n+j,w));edge(a,b,c);
  for(let k=0;k<V;k++)for(let x=0;x<V;x++)for(let y=0;y<V;y++)M[x][y]=Math.min(M[x][y],M[x][k]+M[k][y]);
  results.push([Math.max(...M.flat()),a,b]);
 }
 return results.sort((a,b)=>a[0]-b[0]);
}
test('exact bilingual calls, fixture bytes, all route optima, 64-bit result and native diagrams',()=>{
 assert.deepEqual(docs,JSON.parse(wave.split('$wave$')[1]));
 for(const row of rows){
  const rail=row.problem_id==='task-925';
  const {statement,statementProvenance:p}=docs[row.problem_id];
  assert.equal(assertProblemStatementReady({...row.body,...docs[row.problem_id]}).statement,statement);
  for(const s of [statement,statement.translations.en]){
   const traces=s.sections[4].blocks.filter(b=>b.type==='table').map(b=>b.rows);
   const io=s.sections[5].blocks.filter(b=>b.type==='code');
   const points=s.sections[3].blocks[1].rows.map(r=>+r[1]);assert.equal(points.reduce((a,b)=>a+b,0),100);
   assert.match(s.sections[1].blocks[0].text,rail?/long long plan_roller_coaster\(/:/long long find_shortcut\(/);
   assert.match(s.sections[2].blocks[1].text,rail?/int\* s, int\* t/:/int\* l, int\* d, int c/);
   assert.equal(traces.length,rail?1:4);
   assert.equal(io.length,traces.length*2);
   for(let i=0;i<traces.length;i++){
    const [inp,out]=io.slice(2*i,2*i+2),[call,ret]=traces[i],f=(rail?'public/':'')+'examples/0'+(i+1);
    assert.deepEqual([inp.language,out.language],['Input','Output']);
    assert.equal(digest(rail?inp.text.replace(/^4\n/,'4 1\n'):inp.text),p.fixtureMembers[f]);assert.equal(digest(out.text),p.fixtureMembers[f+'.a']);
    if(rail){
     const [n,...pairs]=integers(inp.text),sv=pairs.filter((_,i)=>i%2===0),tv=pairs.filter((_,i)=>i%2===1);
     assert.equal(sv.length,n);assert.deepEqual(JSON.parse('['+call[2].slice(20,-1)+']'),[sv,tv]);
     const all=buildRail(sv,tv);
     assert.deepEqual(all[0],[3,[0,3,1,2]]);
     assert.equal(all.filter(([cost])=>cost===3).length,1);
     assert.equal(+ret[2],+out.text);assert.equal(+out.text,all[0][0]);
    }else{
     const [[n,c],l,d]=inp.text.trim().split('\n').map(integers);
     assert.deepEqual(JSON.parse('['+call[2].slice(14,-1)+']'),[n,l,d,c]);assert.equal(+ret[2],+out.text);
     const all=buildShort(n,l,d,c);
     assert.equal(all[0][0],[80,110,21,4][i]);assert.equal(+out.text,all[0][0]);
     if(i<3){const pair=[[1,3],[2,7],[1,2]][i];assert.ok(all.some(([v,a,b])=>v===+out.text&&a===pair[0]&&b===pair[1]));}
     else assert.ok(all.every(([v])=>v===4));
    }
   }
   if(!rail){
    const before=s.sections[0].blocks.find(b=>b.type==='diagram'),after=s.sections[4].blocks.find(b=>b.type==='diagram');
    assert.deepEqual(before.nodes,after.nodes);assert.deepEqual(before.edges,after.edges.slice(0,5));
    assert.deepEqual(after.edges[5],['v1','v3']);assert.equal(after.edgeStyles[5].label,'10');
   }
  }
 }
 assert.equal(buildRail([1,1,1,1],Array(4).fill(1e9))[0][0],2999999997);
 assert.equal(buildShort(4,Array(3).fill(1e9),Array(4).fill(1e9),1e9)[0][0],4e9);
});
async function dbWithCurrentValidators(){
 const db=await editorialDatabase({installPriority:false});
 await db.exec(fs.readFileSync('supabase/proposals/036-new-problem-metadata-import.sql','utf8'));
 await db.exec(fs.readFileSync('supabase/038-native-inline-problem-statements.sql','utf8'));
 const current=fs.readFileSync('supabase/039-native-inline-problem-editorials.sql','utf8');
 function installed(prefix,delimiter){
  const a=current.indexOf(prefix),b=current.indexOf(delimiter,current.indexOf('AS ',a)+4);
  assert.ok(a>=0&&b>a);return current.slice(a,current.indexOf(';',b+delimiter.length)+1);
 }
 for(const sig of [
  ['CREATE FUNCTION public.validate_native_problem_editorial','$native_editorial$'],
  ['CREATE OR REPLACE FUNCTION public.validate_learning_problem','$function$'],
  ['CREATE OR REPLACE FUNCTION public.get_catalog','$function$'],
 ])await db.exec(installed(...sig));
 return db;
}
test('late drift rolls back the whole exact two-row batch; successful replay denied',async()=>{
 const db=await dbWithCurrentValidators();
 try{
  await db.exec(sql('091-native-problem-protocol-examples.sql'));await db.exec(sql('164-native-problem-grader-api-examples.sql'));
  const get=async id=>(await db.query('select revision,archived,md5(body::text) as seal,body from problem_catalog where problem_id=$1',[id])).rows[0];
  for(const r of rows){
   await db.query('insert into problem_catalog(problem_id,number,revision,body) values($1,$2,$3,$4)',[r.problem_id,r.number,r.revision,r.body]);
   assert.equal((await get(r.problem_id)).seal,r.seal);
  }
  await db.query('insert into problem_catalog(problem_id,number,body) values($1,$2,$3)',['untouched',800,{id:'untouched'}]);
  const other=await get('untouched');
  await db.exec("update problem_catalog set body=body||'{\"different\":true}'::jsonb where problem_id='task-933'");
  await assert.rejects(db.exec(wave),/180 live task-933 exact baseline differs/);await db.exec('rollback');
  assert.equal((await get('task-925')).seal,rows[0].seal);
  assert.deepEqual((await db.query('select * from problem_changes')).rows,[]);
  await db.query("update problem_catalog set body=$1 where problem_id='task-933'",[rows[1].body]);
  await db.exec(wave);
  const expected=[];
  for(const r of rows){
   const live=await get(r.problem_id),after={...r.body,...docs[r.problem_id]};
   assert.deepEqual(live.body,after);assert.equal(live.revision,2);console.log(r.problem_id,'after seal',live.seal);
   expected.push({action:'edit',previous_body:r.body,next_body:after});
  }
  assert.deepEqual((await db.query('select action,previous_body,next_body from problem_changes order by problem_id')).rows,expected);
  assert.deepEqual(await get('untouched'),other);
  await assert.rejects(db.exec(wave),/180 live task-925 exact baseline differs/);await db.exec('rollback');
  assert.equal((await db.query('select * from problem_changes')).rows.length,2);
 }finally{await db.close();}
});
