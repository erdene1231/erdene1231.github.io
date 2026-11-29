import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { foundationDatabase } from './package03-introduction-fixture.mjs';
const A='00000000-0000-0000-0000-000000000001', B='00000000-0000-0000-0000-000000000002';
const document={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:20,y:20,color:'#ffeeaa'},{id:'b',label:'B',x:80,y:80}],edges:[['a','b']],edgeStyles:[{direction:'both',label:'ab',labelDy:-12}]};
const migration=fs.readFileSync(new URL('../supabase/042-graph-studio-library.sql',import.meta.url),'utf8');
const quizValidator=fs.readFileSync(new URL('../supabase/041-native-tutorial-quiz-assets.sql',import.meta.url),'utf8').match(/CREATE OR REPLACE FUNCTION public.validate_tutorial_extended_block[\s\S]*?\$function\$;/)[0];
test('private graph library preserve ACLs/data, validate mixed directions, enforce owner/CAS/cap, and reject replay',async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec("create schema study_private");
  await db.query("insert into auth.users(id) values($1),($2) on conflict do nothing",[A,B]);
  await db.exec(quizValidator);
  const before=(await db.query('select * from public.tutorial_catalog order by id')).rows;
  await db.exec(migration);
  const subject=async(uid,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid??'']);await db.exec('set role '+role);};
  const call=async(expr,params=[]) => (await db.query('select '+expr+' as response',params)).rows[0].response;
  const list=()=>call('public.list_my_studio_graphs()');
  const get=id=>call('public.get_my_studio_graph($1)',[id]);
  const save=(id,name,d,rev)=>call('public.save_my_studio_graph($1,$2,$3,$4)',[id,name,d,rev]);
  const rejects=(promise,code)=>assert.rejects(promise,{code});
  await subject(null,'anon');await rejects(list(),'42501');await rejects(save(null,'x',document,0),'42501');
  await subject(null);await rejects(list(),'42501');await rejects(save(null,'x',document,0),'42501');
  await subject(A);assert.deepEqual(await list(),[]);
  const row=await save(null,' Graph A  ',document,0);assert.equal(row.name,'Graph A');assert.equal(row.revision,1);assert.deepEqual(row.document,document);
  const records=await list();assert.deepEqual(Object.keys(records[0]).sort(),['id','name','updated_at']);assert.deepEqual(await get(row.id),row);
  await rejects(db.query('select * from study_private.graph_studio_documents'),'42501');
  await subject(B);assert.deepEqual(await list(),[]);await rejects(get(row.id),'P0002');await rejects(save(row.id,'cannot edit',document,1),'P0002');
  await rejects(db.query('update study_private.graph_studio_documents set name=\'forge\''),'42501');
  const own=await save(null,'Graph B',document,0);assert.notEqual(own.id,row.id);
  await subject(A);assert.equal((await list()).length,1);await rejects(get(own.id),'P0002');
  for(const direction of ['forward','reverse','none','both']){
   const current=await get(row.id); const next={...document,edgeStyles:[{direction}]};
   assert.deepEqual((await save(row.id,'Updated',next,current.revision)).document,next);
  }
  await rejects(save(row.id,'Stale',document,1),'40001');
  for(const bad of [
   {...document,edgeStyles:[{direction:'bad'}]},
   {...document,edgeStyles:[{direction:null}]},
   {...document,edgeStyles:[null]},
   {...document,edges:[['a',null]]},
   {...document,edges:[['missing','b']]},
   {...document,nodes:[{...document.nodes[0],x:0},document.nodes[1]]},
   {...document,nodes:[{...document.nodes[0],color:'url(x)'},document.nodes[1]]},
   {...document,edgeStyles:[{labelDx:-101}]},
   {...document,owner_id:B},
   {...document,kind:'array'},
   {...document,caption:'x'.repeat(100000)}]) await rejects(save(null,'bad',bad,0),'22023');
  await rejects(save(null,'  ',document,0),'22023');await rejects(save(null,'bad',document,1),'22023');
  await db.exec('reset role');
  for(let n=1;n<100;n++)await db.query('insert into study_private.graph_studio_documents(owner_id,name,document) values($1,$2,$3)',[A,'Fixture '+n,document]);
  assert.deepEqual((await db.query('select * from public.tutorial_catalog order by id')).rows,before);
  await subject(A);assert.equal((await list()).length,100);await rejects(save(null,'Overflow',document,0),'22023');
  await subject(B);assert.equal((await list()).length,1);await save(null,'Still room for B',document,0);
  await db.exec('reset role');await assert.rejects(db.exec(migration),/already exists/);await db.exec('rollback');
 }finally{await db.close();}
});
