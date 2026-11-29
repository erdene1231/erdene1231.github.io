import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';

const read=name=>fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const migration=read('044-delete-private-studio-graph.sql');
const previous=read('041-native-tutorial-quiz-assets.sql').match(/CREATE OR REPLACE FUNCTION public.validate_tutorial_extended_block[\s\S]*?\$function\$;/)[0];
const alice='00000000-0000-0000-0000-000000000001',bob='00000000-0000-0000-0000-000000000002';
const missing='00000000-0000-0000-0000-000000000003';
const document={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:8,y:80}],edges:[]};

test('044 graph delete enforces owner and revision, leaves other data unchanged, and denies replay',async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec(`create schema study_private; create role service_role;${previous}`);
  await db.exec(read('042-graph-studio-library.sql'));
  await db.query('insert into auth.users(id) values($1),($2)',[alice,bob]);
  const call=async(expr,params=[]) => (await db.query('select '+expr+' as response',params)).rows[0].response;
  const as=async(uid,role='authenticated')=>{
   await db.exec('reset role');
   await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid??'']);
   await db.exec('set role '+role);
  };
  const save=(name,id=null,revision=0)=>call('public.save_my_studio_graph($1,$2,$3,$4)',[id,name,document,revision]);
  const remove=(id,revision)=>call('public.delete_my_studio_graph($1,$2)',[id,revision]);
  const list=()=>call('public.list_my_studio_graphs()');
  const saved=id=>call('public.get_my_studio_graph($1)',[id]);
  const info=async()=> (await db.query(`select md5(pg_get_functiondef(oid)) hash from pg_proc
    where oid='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure`)).rows[0].hash;
  await as(alice);const a=await save('Alice graph'), untouched=await save('Other Alice graph');
  await as(bob);const b=await save('Bob graph');
  await db.exec('reset role');
  const before=(await db.query('select * from public.tutorial_catalog order by id')).rows, saveBefore=await info();
  const library=(await db.query('select * from study_private.graph_studio_documents order by id')).rows;
  await db.exec(migration);
  assert.equal(await info(),saveBefore);
  assert.deepEqual((await db.query('select * from study_private.graph_studio_documents order by id')).rows,library);
  await as(null,'anon');await assert.rejects(remove(a.id,1),{code:'42501'});
  await as(null);await assert.rejects(remove(a.id,1),{code:'42501'});
  await as(bob);
  await assert.rejects(remove(a.id,1),{code:'P0002'});
  await assert.rejects(remove(missing,1),{code:'P0002'});
  assert.deepEqual(await saved(b.id),b);
  await assert.rejects(db.query('delete from study_private.graph_studio_documents'),{code:'42501'});
  await as(alice);
  for(const rev of [null,0,-2])await assert.rejects(remove(a.id,rev),{code:'22023'});
  await assert.rejects(remove(null,1),{code:'22023'});
  const changed=await save('Alice graph changed',a.id,a.revision);assert.equal(changed.revision,2);
  await assert.rejects(remove(a.id,1),{code:'40001'});assert.deepEqual(await saved(a.id),changed);
  assert.deepEqual(await remove(a.id,changed.revision),{id:a.id});
  await assert.rejects(remove(a.id,changed.revision),{code:'P0002'});
  await assert.rejects(saved(a.id),{code:'P0002'});
  assert.deepEqual((await list()).map(row=>row.id),[untouched.id]);assert.deepEqual(await saved(untouched.id),untouched);
  await as(bob);assert.deepEqual(await saved(b.id),b);
  await db.exec('reset role');
  assert.deepEqual((await db.query('select * from public.tutorial_catalog order by id')).rows,before);
  await assert.rejects(db.exec(migration),/baseline drift\/already applied/);
  await db.exec('rollback');
 }finally{await db.close();}
});
