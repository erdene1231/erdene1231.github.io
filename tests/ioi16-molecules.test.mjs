import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const docs=json('audit/ioi-statements/2016-MOLECULES.json');
const row=json('tests/data/ioi16-molecules-r2.json');
const payload=docs[row.problem_id];
const sql=p=>read('supabase/'+p);
const wave=sql('179-ioi-2016-molecules-statement.sql');
const digest=s=>createHash('sha256').update(s).digest('hex');
const integers=s=>s.match(/-?\d+/g).map(Number);
test('same published API examples and exact judge artifacts in both languages',()=>{
 assert.deepEqual(docs,JSON.parse(wave.split('$wave$')[1]));
 const {statement,statementProvenance:p}=payload;
 assert.equal(assertProblemStatementReady({...row.body,...payload}).statement,statement);
 for(const s of [statement,statement.translations.en]){
  const traces=s.sections[4].blocks.filter(b=>b.type==='table').map(b=>b.rows);
  const cases=s.sections[5].blocks.filter(b=>b.type==='code');
  assert.equal(traces.length,3);assert.equal(cases.length,6);
  assert.match(s.sections[1].blocks[0].text,/std::vector<int> find_subset\(/);
  assert.match(s.sections[2].blocks[1].text,/int\* w, int w_len, int\* result/);
  const totals=s.sections[3].blocks[1].rows.map(r=>+r[1]);assert.equal(totals.reduce((a,b)=>a+b,0),100);
  for(let i=0;i<3;i++){
   const [inp,out]=cases.slice(i*2,i*2+2),[call,ret]=traces[i],prefix='examples/0'+(i+1);
   assert.deepEqual([inp.language,out.language],['Input','Output']);
   assert.equal(digest(inp.text),p.fixtureMembers[prefix]);assert.equal(digest(out.text),p.fixtureMembers[prefix+'.a']);
   const [n,l,u,...w]=integers(inp.text);
   assert.equal(n,w.length);assert.ok(u-l>=Math.max(...w)-Math.min(...w));
   assert.deepEqual(JSON.parse('['+call[2].slice(12,-1)+']'),[l,u,w]);
   const valid=[];
   for(let mask=1;mask<2**n;mask++){const ids=w.map((_,j)=>j).filter(j=>mask>>j&1);const mass=ids.reduce((a,j)=>a+w[j],0);if(l<=mass&&mass<=u)valid.push(ids);}
   assert.equal(valid.length,[3,0,4][i]);
   const [count,...output]=integers(out.text);assert.equal(output.length,count);
   for(const got of [output,JSON.parse(ret[2])]){
    if(!valid.length)assert.deepEqual(got,[]);
    else assert.ok(valid.some(a=>a.join()===got.slice().sort((x,y)=>x-y).join()));
   }
   if(!i){assert.deepEqual(output,[2,1]);assert.deepEqual(JSON.parse(ret[2]),[1,3]);}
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
test('guarded owner SQL and exact one-row revision/history, rollback and replay',async()=>{
 const db=await dbWithCurrentValidators();try{
  await db.exec(sql('091-native-problem-protocol-examples.sql'));await db.exec(sql('164-native-problem-grader-api-examples.sql'));
  const get=async id=>(await db.query('select revision, archived, md5(body::text) as seal,body from problem_catalog where problem_id=$1',[id])).rows[0];
  await db.query('insert into problem_catalog(problem_id,number,revision,body) values($1,$2,$3,$4)',[row.problem_id,row.number,row.revision,row.body]);
  await db.query('insert into problem_catalog(problem_id,number,body) values($1,$2,$3)',['untouched',800,{id:'untouched'}]);
  const other=await get('untouched');assert.equal((await get(row.problem_id)).seal,row.seal);
  await db.exec("update problem_catalog set body=body||'{\"different\":true}'::jsonb where problem_id='task-115'");
  await assert.rejects(db.exec(wave),/179 live task-115 exact baseline differs/);await db.exec('rollback');
  assert.deepEqual((await db.query('select * from problem_changes')).rows,[]);
  await db.query("update problem_catalog set body=$1 where problem_id='task-115'",[row.body]);
  await db.exec(wave);
  const live=await get(row.problem_id);
  const after={...row.body,...payload};assert.deepEqual(live.body,after);assert.equal(live.revision,3);console.log('after seal',live.seal);
  assert.deepEqual((await db.query('select action,previous_body,next_body from problem_changes')).rows,[{action:'edit',previous_body:row.body,next_body:after}]);
  assert.deepEqual(await get('untouched'),other);
  await assert.rejects(db.exec(wave),/179 live task-115 exact baseline differs/);await db.exec('rollback');
  assert.equal((await db.query('select * from problem_changes')).rows.length,1);
 }finally{await db.close();}
});
