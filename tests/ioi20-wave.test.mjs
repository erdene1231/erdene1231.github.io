import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const docs=json('audit/ioi-statements/2020-SUPERTREES-MUSHROOMS.json');
const base=json('tests/data/ioi20-wave-r1-r2.json');
const sql=p=>read('supabase/'+p);
const wave=sql('175-ioi-2020-supertrees-mushrooms-statements.sql');
const ints=t=>t.trim().split(/\s+/).map(Number);
const matrix=(n,flat)=>Array.from({length:n},(_,i)=>flat.slice(n*i,n*(i+1)));
const value=c=>JSON.parse(c.slice(c.indexOf('(')+1,-1));
const hash=t=>createHash('sha256').update(t).digest('hex');
test('source fixture hashes, all local I/O, source call traces, constructive and interactive semantics',()=>{
 assert.deepEqual(docs,JSON.parse(wave.split('$wave$')[1]));
 for(const r of base){
  const {statement,statementProvenance:p}=docs[r.problem_id],tree=r.problem_id==='task-713';
  assert.equal(assertProblemStatementReady({...r.body,...docs[r.problem_id]}).statement,statement);
  assert.equal(p.licenseLabel,'CC BY');assert.ok(p.sourceAuthor);assert.equal(p.judgeUrl,r.body.url);
  for(const v of [statement,statement.translations.en]){
   const traces=v.sections[4].blocks.filter(b=>b.type==='table');
   const codes=v.sections[5].blocks.filter(b=>b.type==='code');
   assert.equal(traces.length,tree?3:2);assert.equal(codes.length,traces.length*2);
   traces.forEach(({rows},i)=>{
    const input=codes[2*i],output=codes[2*i+1],stem='examples/0'+(i+1);
    assert.deepEqual([input.language,output.language],['Input','Output']);
    assert.equal(hash(input.text),p.fixtureMembers[stem+'.in']);assert.equal(hash(output.text),p.fixtureMembers[stem+'.out']);
    const [n,...arr]=ints(input.text),[result,...rest]=ints(output.text);
    assert.equal(Number(rows.at(-1)[2]),result);
    if(tree){
     const req=matrix(n,arr);assert.deepEqual(value(rows[0][2]),req);
     if(result===0){assert.equal(rows.length,2);assert.deepEqual(req,[[1,3],[3,1]]);return;}
     const adj=matrix(n,rest);assert.deepEqual(value(rows[1][2]),adj);assert.equal(rows[2][2],'<void>');
     for(let a=0;a<n;a++){const cnt=Array(n).fill(0);function visit(x,seen){cnt[x]++;for(let j=0;j<n;j++)if(adj[x][j]&&!seen.has(j))visit(j,new Set([...seen,j]));}visit(a,new Set([a]));assert.deepEqual(cnt,req[a]);}
     if(i===0){const fig=v.sections[4].blocks.find(b=>b.type==='diagram');assert.equal(fig.nodes.length,n);assert.deepEqual(fig.edges,[['v0','v1'],['v1','v2'],['v1','v3'],['v2','v3']]);}
    }else{
     assert.equal(value(rows[0][2]),n);
     assert.equal(result,arr.filter(x=>x===0).length);const calls=rows.filter(([a,e])=>a==='grader'&&e==='call');assert.equal(calls.length,rest[0]);
     for(let k=1;k<rows.length-1;k+=2){const xs=value(rows[k][2]);assert.equal(new Set(xs).size,xs.length);assert.equal(xs.slice(1).filter((x,j)=>arr[x]!==arr[xs[j]]).length,Number(rows[k+1][2]));}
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
  for(const row of base){await db.query('insert into problem_catalog(problem_id,number,revision,body) values($1,$2,$3,$4)',[row.problem_id,row.body.number,row.revision,row.body]);assert.equal((await get(row.problem_id)).hash,row.hash);}
  await db.query('insert into problem_catalog(problem_id,number,body) values($1,$2,$3)',['untouched',800,{id:'untouched'}]);const other=await get('untouched');
  await db.exec("update problem_catalog set revision=3 where problem_id='task-994'");
  await assert.rejects(db.exec(wave),/175 live task-994 exact baseline differs/);await db.exec('rollback');
  assert.equal((await get('task-713')).hash,base[0].hash);assert.equal((await db.query('select count(*)::int n from problem_changes')).rows[0].n,0);
  await db.exec("update problem_catalog set revision=2 where problem_id='task-994'");await db.exec(wave);
  for(const row of base){const next=await get(row.problem_id);assert.deepEqual(next.body,{...row.body,...docs[row.problem_id]});assert.equal(next.revision,row.revision+1);console.log(row.problem_id,next.hash);const h=(await db.query('select previous_body,next_body,action from problem_changes where problem_id=$1',[row.problem_id])).rows;assert.deepEqual(h,[{action:'edit',previous_body:row.body,next_body:next.body}]);}
  assert.deepEqual(await get('untouched'),other);
  await assert.rejects(db.exec(wave),/175 live task-713 exact baseline differs/);await db.exec('rollback');assert.equal((await db.query('select count(*)::int n from problem_changes')).rows[0].n,2);
 }finally{await db.close();}
});
