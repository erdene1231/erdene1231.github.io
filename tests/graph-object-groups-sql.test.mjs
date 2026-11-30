import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
const read=name=>fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const migration=read('159-graph-object-groups.sql');
const base={type:'diagram',kind:'graph',artboard:{width:800,height:480,heightUnits:275},
 nodes:[{id:'a',label:'A'},{id:'b',label:'B'},{id:'other',label:'C'}],edges:[['a','b'],['b','other']],
 shapes:[{type:'rect',x:5,y:6,w:7,h:1}],
 groups:[[['node','a'],['shape',0]],{kind:'graph',name:'Tree',members:[['node','a'],['node','b'],['edge',0],['shape',0]]},
  {kind:'graph',members:[['node','other']]}]};
const owner='00000000-0000-0000-0000-000000000001';

test('159 supports graph objects without changing old group semantics or permission boundaries',async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec('create schema study_private; create role service_role;');
  await db.exec(read('042-graph-studio-library.sql'));
  const defs=read('156-graph-vector-toolkit.sql').match(/CREATE OR REPLACE FUNCTION public\.(?:validate_tutorial_extended_block|save_my_studio_graph)[\s\S]*?\$function\$;/g);
  await db.exec(defs.join('\n'));
  await db.exec(`
   revoke all on function public.validate_tutorial_extended_block(jsonb) from public,anon,authenticated;
   grant execute on function public.validate_tutorial_extended_block(jsonb) to service_role;
   revoke all on function public.save_my_studio_graph(uuid,text,jsonb,integer) from authenticated;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to service_role;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to authenticated;
  `);
  await db.exec(read('157-graph-library-unique-names.sql'));await db.exec(read('158-graph-canvas-height-units.sql'));
  const validate=g=>db.query('select public.validate_tutorial_extended_block($1)',[g]);
  const authority=()=>db.query("select oid,proowner,proacl,proconfig,provolatile,prosecdef from pg_proc where oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure) order by oid").then(r=>r.rows);
  const tutorials=await db.query('select * from tutorial_catalog order by id');
  const before=await authority();
  await assert.rejects(validate(base),{code:'22023'});await db.exec(migration);
  assert.deepEqual(await authority(),before);assert.deepEqual(await db.query('select * from tutorial_catalog order by id'),tutorials);
  await validate(base);
  await validate({...base,groups:base.groups.slice(0,1)});
  await validate({...base,groups:[{kind:'graph',name:'😀'.repeat(100),members:[['node','a']]}]});
  const invalid=[
   g=>g.groups[1].kind='shape',g=>g.groups[1].html='x',g=>g.groups[1].name='\u00a0',
   g=>g.groups[1].name='😀'.repeat(101),g=>g.groups[1].name=12,g=>g.groups[1].members=[],
   g=>g.groups[1].members=[['shape',0]],g=>g.groups[1].members.push(['edge',1]),
   g=>g.groups[1].members.push(['node','other']),g=>g.groups[1].members[3]=['shape','0'],
   g=>g.groups[1].members[3]=['edge',2],g=>g.groups[2].members=[['node','missing']],
   g=>g.groups[1].members.push(['node','a']),g=>g.groups[0].splice(1),
  ];
  for(const mutate of invalid){const g=structuredClone(base);mutate(g);await assert.rejects(validate(g),{code:'22023'});}
  await db.query('insert into auth.users(id) values($1)',[owner]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);await db.exec('set role authenticated');
  const saved=(await db.query("select public.save_my_studio_graph(null,'Typed object fixture',$1,0) doc",[base])).rows[0].doc;
  assert.deepEqual(saved.document,base);
  assert.deepEqual((await db.query('select public.get_my_studio_graph($1) doc',[saved.id])).rows[0].doc,saved);
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await assert.rejects(db.exec(migration),/Graph objects guarded procedure mismatch/);await db.exec('rollback');
 }finally{await db.close();}
});
