import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const docs=json('audit/ioi-statements/2020-STATIONS.json');
const row=json('tests/data/ioi20-stations-r2.json');
const payload=docs[row.problem_id];
const sql=p=>read('supabase/'+p);
const wave=sql('176-ioi-2020-stations-statement.sql');
const digest=s=>createHash('sha256').update(s).digest('hex');
const integers=s=>s.match(/-?\d+/g).map(Number);
test('official local samples, bilingual API traces, routing and diagram',()=>{
 assert.deepEqual(docs,JSON.parse(wave.split('$wave$')[1]));
 const {statement,statementProvenance:p}=payload;
 assert.equal(assertProblemStatementReady({...row.body,...payload}).statement,statement);
 for(const v of [statement,statement.translations.en]){
  const [a,b,c]=v.sections[4].blocks.filter(x=>x.type==='table').map(x=>x.rows);
  const [input,output]=v.sections[5].blocks.filter(x=>x.type==='code');
  assert.deepEqual([input.language,output.language],['Input','Output']);
  assert.equal(digest(input.text),p.fixtureMembers['examples/01.in']);
  assert.equal(digest(output.text),p.fixtureMembers['examples/01.out']);
  const [scenarios,n,k,...rest]=integers(input.text);
  assert.equal(scenarios,1);
  const labels=JSON.parse(a[1][2]),neighbors=Array.from({length:n},()=>[]);
  assert.equal(new Set(labels).size,n);assert.ok(labels.every(x=>x>=0&&x<=k));
  const U=[],V=[];
  for(let i=0;i<n-1;i++){const [u,v]=rest.splice(0,2);neighbors[u].push(v);neighbors[v].push(u);U.push(u);V.push(v);}
  assert.deepEqual(integers(a[0][2]),[n,k,...U,...V]);
  const diag=v.sections[4].blocks.find(x=>x.type==='diagram');
  assert.equal(diag.nodes.length,2*n);
  assert.deepEqual(diag.nodes.slice(n).map(x=>Number(x.label)),labels);
  assert.deepEqual(diag.edges,['i','l'].flatMap(s=>U.map((u,i)=>[s+u,s+V[i]])));
  const count=rest.shift(),out=[Math.max(...labels)];
  assert.equal(count,2);
  for(const call of [b,c]){
   const [s,t,w]=rest.splice(0,3),q=neighbors[s].map(x=>[x,x]),seen=new Set([s,...neighbors[s]]);
   let step=-1;
   while(q.length){const [u,first]=q.shift();if(u===t){step=first;break;}for(const v of neighbors[u])if(!seen.has(v)){seen.add(v);q.push([v,first]);}}
   assert.equal(step,w);
   assert.deepEqual(integers(call[0][2]),[labels[s],labels[t],...neighbors[s].map(x=>labels[x]).sort((a,b)=>a-b)]);
   assert.equal(Number(call[1][2]),labels[step]);out.push(step);
  }
  assert.deepEqual(rest,[]);assert.deepEqual(integers(output.text),out);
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
test('guarded owner SQL and exact one-row revision/history, rollback and replay',async()=>{
 const db=await dbWithCurrentValidators();try{
  await db.exec(sql('091-native-problem-protocol-examples.sql'));await db.exec(sql('164-native-problem-grader-api-examples.sql'));
  const get=async id=>(await db.query('select revision, archived, md5(body::text) as seal,body from problem_catalog where problem_id=$1',[id])).rows[0];
  await db.query('insert into problem_catalog(problem_id,number,revision,body) values($1,$2,$3,$4)',[row.problem_id,row.number,row.revision,row.body]);
  await db.query('insert into problem_catalog(problem_id,number,body) values($1,$2,$3)',['untouched',800,{id:'untouched'}]);
  const other=await get('untouched');assert.equal((await get(row.problem_id)).seal,row.seal);
  await db.exec("update problem_catalog set body=body||'{\"different\":true}'::jsonb where problem_id='task-930'");
  await assert.rejects(db.exec(wave),/176 live task-930 exact baseline differs/);await db.exec('rollback');
  assert.deepEqual((await db.query('select * from problem_changes')).rows,[]);
  await db.query("update problem_catalog set body=$1 where problem_id='task-930'",[row.body]);
  await db.exec(wave);
  const live=await get(row.problem_id);
  const after={...row.body,...payload};assert.deepEqual(live.body,after);assert.equal(live.revision,3);console.log('after seal',live.seal);
  assert.deepEqual((await db.query('select action,previous_body,next_body from problem_changes')).rows,[{action:'edit',previous_body:row.body,next_body:after}]);
  assert.deepEqual(await get('untouched'),other);
  await assert.rejects(db.exec(wave),/176 live task-930 exact baseline differs/);await db.exec('rollback');
  assert.equal((await db.query('select * from problem_changes')).rows.length,1);
 }finally{await db.close();}
});
