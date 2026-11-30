import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fixture,dialogue,multiPhase,multiInstance} from './protocol-statement-fixture.mjs';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const p091=fs.readFileSync('supabase/091-native-problem-protocol-examples.sql','utf8');
const legacy=()=>fixture({mode:false,blocks:['7\n','4\n'],metadata:{level:'Practice'}});
const positive=[fixture(),fixture({blocks:[multiPhase]}),fixture({blocks:[multiInstance]}),
 fixture({blocks:[dialogue,multiPhase,multiInstance],metadata:{level:'Practice',tags:['Communication']}}),legacy()];
const negative=[
 fixture({metadata:{level:'Practice',tags:['dp']}}),
 fixture({mode:'anything'}),fixture({mode:null}),fixture({mode:false}),
 fixture({blocks:['5\n? 1 2 3','3\n! 3']}),fixture({blocks:[]}),
 fixture({blocks:[dialogue],en:[dialogue.replace('?','!')]}),
 fixture({blocks:['[grader] 5\n[grader] 3']}),
 fixture({blocks:['[grader phase=2] 5\n[program phase=2] ?\n[grader phase=1] 3\n[program phase=1] !']}),
 fixture({blocks:['[grader] 5\n[program instance=0] !']}),
 fixture({blocks:['[grader instance=0] 5\n[program instance=1] !']}),
 fixture({blocks:[dialogue+'\r\n']}),fixture({blocks:[dialogue+'\n\n']}),
 fixture({blocks:[dialogue+'\x7f']}),fixture({blocks:[dialogue+'\u0080']}),
 fixture({blocks:Array(13).fill(dialogue)}),
 fixture({blocks:[dialogue+'\n'+'[program] x\n'.repeat(498)]}),
 fixture({mode:false,blocks:['1\n','2\n'],en:['1\n','3\n']}),
];
const wrongLanguage=fixture();
wrongLanguage.statement.translations.en.sections[4].blocks[1].language='cpp';
negative.push(wrongLanguage);
const noRights=fixture();
noRights.statementProvenance.checks.rights=false;
negative.push(noRights);
test('client protocol docs keep exact same literal text, cannot opt in a batch task, and preserve all standard sample requirements',()=>{
 for(const p of positive){
   assert.equal(assertProblemStatementReady(p),p);
   assert.deepEqual(validateProblem(p).statement,p.statement);
 }
 for(const p of negative)assert.throws(()=>assertProblemStatementReady(p));
});
test('protocol script dependencies have one versioned URL each',()=>{
 const names=['app','admin','problem-statement','problem-statement-policy','problem-store'];
 const refs=new Map(names.map(n=>[n,new Set()]));
 for(const f of fs.readdirSync('.').filter(f=>/\.(js|html)$/.test(f))){
  const src=fs.readFileSync(f,'utf8');
  for(const n of names)for(const m of src.matchAll(new RegExp('(?:[.\\/]|")'+n+'\\.js\\?v=([0-9]+)','g')))
   refs.get(n).add(m[1]);
 }
 for(const [n,versions] of refs)assert.equal(versions.size,1,n+' must have one versioned URL');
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
test('guarded local PostgreSQL migration keeps exact privileges, validates same protocol rules, and anonymous list remains metadata only',async()=>{
 const db=await dbWithCurrentValidators();
 try{
  const shapes=async()=>(await db.query("select oid::text,proname,proowner::text,proacl::text,prosecdef,provolatile,proconfig from pg_proc where oid in ('public.validate_learning_problem(jsonb)'::regprocedure,'public.validate_native_problem_statement(jsonb,jsonb)'::regprocedure,'public.get_catalog()'::regprocedure,'public.admin_save_problem(jsonb,bigint,integer)'::regprocedure) order by proname")).rows;
  const before=await shapes();
  await db.query('select public.validate_learning_problem($1)',[legacy()]);
  await assert.rejects(db.query('select public.validate_learning_problem($1)',[fixture()]),/Literal sample input\/output pairs/);
  await db.exec(p091);
  assert.deepEqual(await shapes(),before);
  const hashes=(await db.query("select oid::regprocedure::text as name,md5(pg_get_functiondef(oid)) as md5 from pg_proc where oid in ('public.validate_learning_problem(jsonb)'::regprocedure,'public.validate_native_problem_statement(jsonb,jsonb)'::regprocedure) order by name")).rows;
  console.log('091 installed definition hashes',JSON.stringify(hashes));
  for(const p of positive){
   const result=(await db.query('select public.validate_learning_problem($1) as body',[p])).rows[0].body;
   assert.deepEqual(result.statement,p.statement);
  }
  for(const [i,p] of negative.entries())await assert.rejects(db.query('select public.validate_learning_problem($1)',[p]),e=>e.code==='22023'||(i===15&&/exceed|text/i.test(e.message)));
  const selected=fixture();
  await db.query('insert into public.problem_catalog(problem_id,number,body,revision)values($1,$2,$3,3)',[selected.id,selected.number,selected]);
  await db.exec('set role anon');
  const dto=(await db.query('select public.get_catalog() as value')).rows[0].value;
  for(const p of dto.problems) {
    assert.equal(p.id,selected.id);assert.equal(p.hasStatement,true);assert.equal(p.level,'Interactive');
    assert(!('statement' in p));assert(!('statementProvenance' in p));assert(!('exampleMode' in p));
  }
  assert.deepEqual(dto.knownIds,[selected.id]);
  await assert.rejects(db.query('select public.validate_native_problem_statement($1,$2)',[selected.statement,selected.statementProvenance]),{code:'42501'});
  await db.exec('reset role');
  await assert.rejects(db.exec(p091),/baseline differs/);
  await db.exec('rollback');
 }finally{await db.close();}
});
