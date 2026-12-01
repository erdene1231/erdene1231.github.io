import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const docs=json('audit/ioi-statements/2019-SHOES-SPLIT.json');
const base=json('tests/data/ioi19-wave-r1.json');
const sql=p=>read('supabase/'+p);
const wave=sql('177-ioi-2019-shoes-split-statements.sql');
const sha=t=>createHash('sha256').update(t).digest('hex');
const ints=t=>t.match(/-?\d+/g).map(Number);
const args=t=>JSON.parse('['+t.slice(t.indexOf('(')+1,-1)+']');
function minSwaps(s){
 const q=[[s,0]],seen=new Set([s.join()]);
 for(const [a,d] of q){
  if(a.every((x,i)=>i%2===1||x<0&&a[i+1]===-x))return d;
  for(let i=1;i<a.length;i++){
   const b=a.slice();[b[i-1],b[i]]=[b[i],b[i-1]];
   if(!seen.has(b.join())){seen.add(b.join());q.push([b,d+1]);}
  }
 }
}
function splitAudit(n,sizes,p,q,witness){
 const g=Array.from({length:n},()=>[]);
 p.forEach((x,i)=>{g[x].push(q[i]);g[q[i]].push(x);});
 const a=[],counts=[0,0,0],h=[0,0,0,0];
 const connected=a=>[1,2,3].map(i=>{
  const seen=new Set([a.indexOf(i)]);
  for(const v of seen)for(const u of g[v])if(a[u]===i)seen.add(u);
  return seen.size===sizes[i-1];
 });
 function visit(){
  if(a.length===n){h[connected(a).filter(Boolean).length]++;return;}
  for(let i=0;i<3;i++)if(counts[i]<sizes[i]){counts[i]++;a.push(i+1);visit();a.pop();counts[i]--;}
 }
 visit();
 if(witness[0]!==0){
  assert.deepEqual([1,2,3].map(i=>witness.filter(v=>v===i).length),sizes);
  assert.deepEqual(connected(witness),[true,true,false]);
 }else assert.deepEqual(witness,Array(n).fill(0));
 return h;
}
test('Exact official grader samples and native argument/return traces in both languages',()=>{
 assert.deepEqual(docs,JSON.parse(wave.split('$wave$')[1]));
 for(const row of base){
  const x=docs[row.problem_id],shoes=row.problem_id==='task-712';
  assert.equal(assertProblemStatementReady({...row.body,...x}).statement,x.statement);
  for(const lang of [x.statement,x.statement.translations.en]){
   const calls=lang.sections[4].blocks.filter(o=>o.type==='table').map(t=>t.rows);
   const diagrams=lang.sections[4].blocks.filter(o=>o.type==='diagram');
   const codes=lang.sections[5].blocks.filter(o=>o.type==='code');
   assert.equal(calls.length,2);assert.equal(codes.length,4);
   assert.equal(diagrams.length,shoes?0:2);
   calls.forEach((rows,i)=>{
    const [input,output]=codes.slice(2*i,2*i+2),name='examples/0'+(i+1);
    assert.deepEqual([input.language,output.language],['Input','Output']);
    assert.equal(sha(input.text),x.statementProvenance.fixtureMembers[name+'.in']);
    assert.equal(sha(output.text),x.statementProvenance.fixtureMembers[name+'.out']);
    if(shoes){
     const [n,...a]=ints(input.text);assert.equal(a.length,2*n);
     assert.deepEqual(args(rows[0][2]),[a]);
     assert.equal(+rows[1][2],minSwaps(a));assert.equal(+output.text,minSwaps(a));
    }else{
     const [n,m,a,b,c,...edges]=ints(input.text),p=edges.filter((_,j)=>j%2===0),q=edges.filter((_,j)=>j%2===1);
     assert.equal(p.length,m);
     assert.deepEqual(args(rows[0][2]),[n,a,b,c,p,q]);
     const witness=ints(output.text);
     assert.deepEqual(JSON.parse(rows[1][2]),witness);
     assert.deepEqual(splitAudit(n,[a,b,c],p,q,witness),i===0?[357,765,134,4]:[0,90,0,0]);
     assert.deepEqual(diagrams[i].edges,p.map((x,j)=>['v'+x,'v'+q[j]]));
     assert.equal(diagrams[i].nodes.length,n);
    }
   });
  }
 }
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
test('SQL guards, atomic two-row apply, unchanged neighbour and replay protection',async()=>{
 const db=await dbWithCurrentValidators();try{
  await db.exec(sql('091-native-problem-protocol-examples.sql'));await db.exec(sql('164-native-problem-grader-api-examples.sql'));
  const get=async id=>(await db.query('select revision, archived, md5(body::text) as hash,body from problem_catalog where problem_id=$1',[id])).rows[0];
  for(const row of base){await db.query('insert into problem_catalog(problem_id,number,revision,body) values($1,$2,$3,$4)',[row.problem_id,row.body.number,row.revision,row.body]);assert.equal((await get(row.problem_id)).hash,row.seal);}
  await db.query('insert into problem_catalog(problem_id,number,body) values($1,$2,$3)',['untouched',800,{id:'untouched'}]);const other=await get('untouched');
  await db.exec("update problem_catalog set revision=2 where problem_id='task-928'");
  await assert.rejects(db.exec(wave),/177 live task-928 exact baseline differs/);await db.exec('rollback');
  assert.equal((await get('task-712')).hash,base[0].seal);assert.equal((await db.query('select count(*)::int n from problem_changes')).rows[0].n,0);
  await db.exec("update problem_catalog set revision=1 where problem_id='task-928'");await db.exec(wave);
  for(const row of base){const next=await get(row.problem_id);assert.deepEqual(next.body,{...row.body,...docs[row.problem_id]});assert.equal(next.revision,row.revision+1);console.log(row.problem_id,next.hash);const h=(await db.query('select previous_body,next_body,action from problem_changes where problem_id=$1',[row.problem_id])).rows;assert.deepEqual(h,[{action:'edit',previous_body:row.body,next_body:next.body}]);}
  assert.deepEqual(await get('untouched'),other);
  await assert.rejects(db.exec(wave),/177 live task-712 exact baseline differs/);await db.exec('rollback');assert.equal((await db.query('select count(*)::int n from problem_changes')).rows[0].n,2);
 }finally{await db.close();}
});
