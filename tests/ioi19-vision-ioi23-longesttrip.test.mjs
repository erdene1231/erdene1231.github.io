import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const docs=json('audit/ioi-statements/2019-VISION-2023-LONGESTTRIP.json');
const rows=json('tests/data/ioi19-vision-ioi23-longesttrip-r1.json');
const sql=p=>read('supabase/'+p);
const wave=sql('183-ioi-vision-longesttrip-statements.sql');
test('both reviewed payloads retain native bilingual documents and exact local examples',()=>{
 assert.deepEqual(docs,JSON.parse(wave.split('$wave$')[1]));
 for(const row of rows){
  const {statement,statementProvenance:p}=docs[row.problem_id];
  assert.equal(assertProblemStatementReady({...row.body,...docs[row.problem_id]}).statement,statement);
  for(const s of [statement,statement.translations.en]){
   const io=s.sections[5].blocks.filter(b=>b.type==='code');
   assert.deepEqual(io.map(x=>x.language),['Input','Output']);
   assert.equal(createHash('sha256').update(io[0].text).digest('hex'),p.fixtureMembers['examples/01.in']);
   assert.equal(createHash('sha256').update(io[1].text).digest('hex'),p.fixtureMembers['examples/01.out']);
  }
 }
 for(const lang of [docs['task-843'].statement,docs['task-843'].statement.translations.en]){
  assert.ok(lang.sections[5].blocks.some(b=>b.text?.includes('$-1$') && b.text.includes('log.txt')));
 }
 assert.ok(docs['task-934'].statement.sections[2].blocks.some(b=>b.text?.includes('Таны ямар асуулт асууснаас үл хамааран')));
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
  await db.exec("update problem_catalog set body=body||'{\"different\":true}'::jsonb where problem_id='task-934'");
  await assert.rejects(db.exec(wave),/183 live task-934 exact baseline differs/);await db.exec('rollback');
  assert.equal((await get('task-843')).seal,rows[0].seal);
  assert.deepEqual((await db.query('select * from problem_changes')).rows,[]);
  await db.query("update problem_catalog set body=$1 where problem_id='task-934'",[rows[1].body]);
  await db.exec(wave);
  const expected=[];
  for(const r of rows){
   const live=await get(r.problem_id),after={...r.body,...docs[r.problem_id]};
   assert.deepEqual(live.body,after);assert.equal(live.revision,2);console.log(r.problem_id,'after seal',live.seal);
   expected.push({action:'edit',previous_body:r.body,next_body:after});
  }
  assert.deepEqual((await db.query('select action,previous_body,next_body from problem_changes order by problem_id')).rows,expected);
  assert.deepEqual(await get('untouched'),other);
  await assert.rejects(db.exec(wave),/183 live task-843 exact baseline differs/);await db.exec('rollback');
  assert.equal((await db.query('select * from problem_changes')).rows.length,2);
 }finally{await db.close();}
});

test('current exact native diagram validator accepts both languages',async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec(`create schema study_private; create role service_role;
   revoke all on function public.validate_tutorial_body(text,jsonb) from public;
   grant execute on function public.validate_tutorial_body(text,jsonb) to service_role;`);
  await db.exec(sql('037-tutorial-grid-regions.sql'));
  await db.exec(sql('042-graph-studio-library.sql'));
  const defs=sql('156-graph-vector-toolkit.sql').match(/CREATE OR REPLACE FUNCTION public\.(?:validate_tutorial_extended_block|save_my_studio_graph)[\s\S]*?\$function\$;/g);
  assert.equal(defs.length,2);await db.exec(defs.join('\n'));
  await db.exec(`
   revoke all on function public.validate_tutorial_extended_block(jsonb) from public,anon,authenticated;
   grant execute on function public.validate_tutorial_extended_block(jsonb) to service_role;
   revoke all on function public.save_my_studio_graph(uuid,text,jsonb,integer) from authenticated;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to service_role;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to authenticated;`);
  for(const n of ['157-graph-library-unique-names.sql','158-graph-canvas-height-units.sql','159-graph-object-groups.sql','160-linked-pen-handles.sql','161-graph-studio-raster-images.sql','162-graph-studio-layer-order.sql','163-graph-text-font-sizes.sql','168-diagram-table-typography.sql'])await db.exec(sql(n));
  await db.exec(sql('171-native-studio-grid-shapes.sql'));
  await db.exec(sql('178-graph-edge-curves.sql'));
  await db.exec(JSON.parse(sql('audit/production-before-032.json')).functions.find(f=>f.name==='valid_task_url').definition);
  await db.exec(sql('164-native-problem-grader-api-examples.sql').match(/CREATE OR REPLACE FUNCTION public\.validate_native_problem_statement[\s\S]*?\$function\$;/)[0]);
  for(const {statement,statementProvenance} of Object.values(docs))await db.query('select public.validate_native_problem_statement($1,$2)',[statement,statementProvenance]);
 }finally{await db.close();}
});
