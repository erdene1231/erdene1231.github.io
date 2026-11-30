import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fixture} from './protocol-statement-fixture.mjs';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {normalizeStatementIO,statementSampleView} from '../problem-statement-samples.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
const p091=fs.readFileSync('supabase/091-native-problem-protocol-examples.sql','utf8');
const p164=fs.readFileSync('supabase/164-native-problem-grader-api-examples.sql','utf8');
const raw=JSON.parse(fs.readFileSync('audit/apio-statements/2024-MAGIC-SHOW.json','utf8'));
const actual={...fixture({mode:false}),...raw,level:'Practice',tags:['communication','encoding','trees','constructive algorithms']};
const trace=v=>v.sections[4].blocks.find(b=>b.type==='table');
const locales=v=>[v.statement,v.statement.translations.en];
const revisions=[
 p=>trace(p.statement.translations.en).rows[2][2]='4',
 p=>locales(p).forEach(v=>trace(v).rows[2][0]='program'),
 p=>locales(p).forEach(v=>trace(v).rows.pop()),
 p=>locales(p).forEach(v=>trace(v).rows[0][2]='Alice'),
 p=>locales(p).forEach(v=>trace(v).rows[0][1]='run'),
 p=>locales(p).forEach(v=>trace(v).rows[0][0]='test'),
 p=>locales(p).forEach(v=>trace(v).rows[2][2]='z'.repeat(1001)),
 p=>locales(p).forEach(v=>trace(v).rows[2][2]='3\t'),
 p=>locales(p).forEach(v=>v.sections[4].blocks.push({type:'code',language:'Input',text:'3'})),
 p=>locales(p).forEach(v=>v.sections[4].blocks.splice(1)),
 p=>p.statement.exampleMode='unsupported',
];
const negatives=revisions.map(f=>{const p=structuredClone(actual);f(p);return p;});
const positive=[actual,fixture(),fixture({mode:false,blocks:['1\n','2\n'],metadata:{level:'Practice'}})];
test('retain two legacy formats and exact bilingual function transitions without fake I/O',()=>{
 for(const p of positive)assert.equal(assertProblemStatementReady(p),p);
 for(const p of negatives)assert.throws(()=>assertProblemStatementReady(p));
 assert.equal(normalizeStatementIO(actual.statement),actual.statement);
 assert.equal(statementSampleView(actual.statement).document,actual.statement);
 assert.deepEqual(trace(actual.statement).rows.map(row=>row[2]),['Alice()','setN(4)','3','{{1, 2}, {2, 3}, {2, 4}}','Bob({{1,2},{2,4}})','3']);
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
test('Postgres validator updates in place, preserves privileges and rolls back stale installs',async()=>{
 const db=await dbWithCurrentValidators();
 try {
  await db.exec(p091);
  const acl=async()=>(await db.query("select oid, proacl::text, proowner,prosecdef,proconfig from pg_proc where oid='public.validate_native_problem_statement(jsonb,jsonb)'::regprocedure")).rows;
  const before=await acl();
  await assert.rejects(db.query('select public.validate_learning_problem($1)',[actual]),/Unsupported statement example mode/);
  await db.exec(p164);
  assert.deepEqual(await acl(),before);
  for(const p of positive)await db.query('select public.validate_learning_problem($1)',[p]);
  for(const p of negatives)await assert.rejects(db.query('select public.validate_learning_problem($1)',[p]),{code:'22023'});
  await assert.rejects(db.exec(p164),/164 reviewed validator baseline differs/);
  await db.exec('rollback');
  const hash=(await db.query("select md5(pg_get_functiondef('public.validate_native_problem_statement(jsonb,jsonb)'::regprocedure)) as md5")).rows[0].md5;
  console.log('164 installed validator hash:',hash);
 } finally {await db.close();}
});
