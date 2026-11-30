import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';

const read=name=>fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const owner='00000000-0000-0000-0000-000000000001';
const base={type:'diagram',kind:'graph',nodes:[{id:'x',label:'X'}],edges:[],
 shapes:[{type:'rect',x:10,y:10,w:40,h:40}],groups:[{kind:'graph',members:[['node','x']]}]};
const ordered={...base,layerOrder:[['group',0],['shape',0]]};
const migration=read('162-graph-studio-layer-order.sql');
test('162 validates, preserves authority, and round-trips authored layer order through the private library',async()=>{
 const {db}=await foundationDatabase();
 try {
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
  for(const migration of ['157-graph-library-unique-names.sql','158-graph-canvas-height-units.sql','159-graph-object-groups.sql','160-linked-pen-handles.sql','161-graph-studio-raster-images.sql'])await db.exec(read(migration));
  const validate=g=>db.query('select public.validate_tutorial_extended_block($1)',[g]);
  const authority=()=>db.query("select oid,proowner,proacl,proconfig,provolatile,prosecdef from pg_proc where oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure) order by oid").then(r=>r.rows);

  const initial=await authority();
  await validate(base);
  await db.exec(migration);
  assert.deepEqual(await authority(),initial);
  await validate(base);await validate(ordered);
  for(const layerOrder of [null,[['group',1]],[['shape','0']],[['graph',10]],[['group',0],['group',0]],[['shape',0.5]]]){
    await assert.rejects(validate({...ordered,layerOrder}),{code:'22023'});
  }
  await db.query('insert into auth.users(id) values($1)',[owner]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  await db.exec('set role authenticated');
  const saved=(await db.query("select public.save_my_studio_graph(null,'Layer diagram',$1,0) doc",[ordered])).rows[0].doc;
  assert.deepEqual(saved.document,ordered);
  assert.deepEqual((await db.query('select public.get_my_studio_graph($1) doc',[saved.id])).rows[0].doc.document,ordered);
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub','',false)");
  await assert.rejects(db.exec(migration),/unexpected existing/);await db.exec('rollback');
 }finally{await db.close();}
});
