import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {buildUsacoImport} from '../tools/usaco_guide_import_job.mjs';
import {assertProblemSelectionReady} from '../problem-content-policy.js';
const sql=n=>fs.readFileSync('supabase/'+n,'utf8');
const seed=(ref,title='Example')=>({source:'USACO',sourceId:ref,ref,title:'USACO 2022 January Silver — '+title,
 sourceCategory:'2022 January Silver',url:'https://usaco.org/index.php?cpid='+ref+'&page=viewproblem2',rating:1400,
 ratingSource:'https://usaco.guide/silver/prefix-sums',tags:['prefix sums']});
async function install(){
 const db=await editorialDatabase({installPriority:false});
 await db.exec(sql('proposals/036-new-problem-metadata-import.sql'));
 await db.exec(sql('038-native-inline-problem-statements.sql'));
 const p039=sql('039-native-inline-problem-editorials.sql');
 for(const sig of [
  ['CREATE FUNCTION public.validate_native_problem_editorial','$native_editorial$'],
  ['CREATE OR REPLACE FUNCTION public.validate_learning_problem','$function$'],
  ['CREATE OR REPLACE FUNCTION public.get_catalog','$function$'],
 ]){
  const a=p039.indexOf(sig[0]),b=p039.indexOf(sig[1],p039.indexOf('AS ',a)+4);
  assert.ok(a>=0&&b>a);
  await db.exec(p039.slice(a,p039.indexOf(';',b+sig[1].length)+1));
 }
 await db.exec(sql('091-native-problem-protocol-examples.sql'));
 await db.exec("insert into public.problem_sources values('USACO'); select setval('public.problem_number_seq',1064,true)");
 return db;
}
test('verified source metadata only: strict cpid IDs, authentic judge URL, estimated rating and skill tags',async()=>{
 const good=[seed('1214'),seed('555')];
 for(const edit of [r=>r.ref='0',r=>r.source='CSES',r=>r.sourceCategory='2022 Silver',r=>r.url='https://example.org/index.php?page=viewproblem2&cpid=555',r=>r.rating=12,r=>r.ratingSource='https://example.org/']){
  const bad=structuredClone(good);edit(bad[1]);
  await assert.rejects(buildUsacoImport(bad),/reviewed USACO/);
 }
 await assert.rejects(buildUsacoImport([good[0],good[0]]),/reviewed USACO/);
 const generated=await buildUsacoImport(good),records=JSON.parse(generated.split('$usaco_reviewed$')[1]);
 records.forEach(assertProblemSelectionReady);
});
test('atomic catalog import adds paired history only; archived aliases and replay fail before sequence allocation',async()=>{
 const db=await install();
 const legacy={id:'task-1',number:1,...seed('99','Archived'),sourceId:'old',ref:'old'};
 try{
  await db.query("insert into public.problem_catalog(problem_id,number,body,revision,archived) values('task-1',1,$1,3,true)",[legacy]);
  const before=(await db.query('select * from public.problem_catalog')).rows;
  await assert.rejects(db.exec(await buildUsacoImport([seed('99')])),/Duplicate or archived USACO cpid/);
  await db.exec('rollback');
  const file='supabase/169-usaco-guide-contest-practice-import.sql';
  const statement=fs.existsSync(file)?fs.readFileSync(file,'utf8'):await buildUsacoImport([seed('1214'),seed('555')]);
  const expected=JSON.parse(statement.split('$usaco_reviewed$')[1]);
  assert.ok(expected.length>=2);assert.equal(new Set(expected.map(r=>r.ref)).size,expected.length);
  assert.equal((await db.query('select last_value from public.problem_number_seq')).rows[0].last_value,1064);
  await db.exec(statement);
  const rows=(await db.query('select * from public.problem_catalog order by number')).rows,history=(await db.query('select * from public.problem_changes order by change_id')).rows;
  assert.deepEqual(rows[0],before[0]);assert.equal(rows.length,1+expected.length);assert.equal(history.length,expected.length);
  for(const [i,r] of rows.slice(1).entries()){
   const {id,number,pack,...metadata}=r.body;
   assert.deepEqual(metadata,expected[i]);
   assert.equal(id,'task-'+number);assert.equal(r.problem_id,id);assert.equal(r.revision,1);assert.equal(r.archived,false);
   assert.equal(history[i].action,'create');assert.equal(history[i].previous_body,null);assert.deepEqual(history[i].next_body,r.body);
  }
  await assert.rejects(db.exec(statement),/Duplicate or archived USACO cpid/);await db.exec('rollback');
  assert.equal((await db.query('select last_value from public.problem_number_seq')).rows[0].last_value,1064+expected.length);
 }finally{await db.close();}
});
