import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateExtendedBlock} from '../tutorial-blocks.js';
import {foundationDatabase} from './package03-introduction-fixture.mjs';

const read = name => fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const previous = read('041-native-tutorial-quiz-assets.sql').match(/CREATE OR REPLACE FUNCTION public.validate_tutorial_extended_block[\s\S]*?\$function\$;/)[0];
const domain = read('043-graph-studio-coordinate-domain.sql');
const graph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:0,y:100},{id:'b',label:'B',x:100,y:0}],edges:[['a','b']],edgeStyles:[{direction:'both',label:'5'}]};
const replace=(key,value)=>({...graph,nodes:[{...graph.nodes[0],[key]:value},graph.nodes[1]]});
const invalid=[replace('x',-.01),replace('y',100.01),replace('x','0'),replace('y',null)];

test('graph and tree accept both inclusive edges without widening other constraints',()=>{
 for(const kind of ['graph','tree'])assert.equal(validateExtendedBlock({...graph,kind}),true);
 for(const item of invalid)assert.throws(()=>validateExtendedBlock(item),/0–100/);
 assert.throws(()=>validateExtendedBlock({...graph,edges:[['a','missing']]}),/ID/);
});

test('043 preserves ACLs and saved rows, widens both graph RPC and tutorial validation, and rejects replay',async()=>{
 const {db}=await foundationDatabase();
 const owner='00000000-0000-0000-0000-000000000001';
 const stranger='00000000-0000-0000-0000-000000000002';
 const info=async name=>(await db.query(`select md5(pg_get_functiondef(oid)) as hash,proacl::text as acl,
  prosecdef,provolatile,proconfig from pg_proc where oid=$1::regprocedure`,[name])).rows[0];
 const as=async user=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);await db.exec('set role authenticated');};
 const save=async body=>(await db.query("select public.save_my_studio_graph(null,'Boundary fixture',$1,0) as response",[body])).rows[0].response;
 try{
  await db.exec(`create schema study_private; create role service_role;${previous}
    revoke all on function public.validate_tutorial_extended_block(jsonb) from public,anon,authenticated;
    grant execute on function public.validate_tutorial_extended_block(jsonb) to service_role;`);
  await db.exec(read('042-graph-studio-library.sql'));
  await db.query('insert into auth.users values ($1),($2)',[owner,stranger]);
  const validator='public.validate_tutorial_extended_block(jsonb)', saver='public.save_my_studio_graph(uuid,text,jsonb,integer)';
  const before=await info(validator), beforeRpc=await info(saver);
  const catalog=(await db.query('select * from tutorial_catalog order by id')).rows;
  await as(owner);
  await assert.rejects(save(graph),{code:'22023'});
  const original=await save({...graph,nodes:[{id:'a',label:'A',x:12,y:14},{id:'b',label:'B',x:90,y:87}]});
  await db.exec('reset role');
  await db.exec(domain);
  const after=await info(validator);
  assert.notEqual(after.hash,before.hash);
  assert.deepEqual({...after,hash:before.hash},before);
  assert.deepEqual(await info(saver),beforeRpc);
  assert.deepEqual((await db.query('select * from tutorial_catalog order by id')).rows,catalog);
  for(const kind of ['graph','tree'])await db.query('select public.validate_tutorial_extended_block($1)',[{...graph,kind}]);
  for(const item of invalid)await assert.rejects(db.query('select public.validate_tutorial_extended_block($1)',[item]),{code:'22023'});
  await as(owner);
  const stored=await save(graph);
  assert.deepEqual(stored.document,graph);
  assert.deepEqual((await db.query('select public.get_my_studio_graph($1) as row',[original.id])).rows[0].row,original);
  for(const item of invalid)await assert.rejects(save(item),{code:'22023'});
  await as(stranger);
  await assert.rejects(db.query('select public.get_my_studio_graph($1)',[stored.id]),{code:'P0002'});
  await db.exec('reset role');
  await assert.rejects(db.exec(domain),/baseline drift\/already applied/);
  await db.exec('rollback');
 }finally{await db.close();}
});
