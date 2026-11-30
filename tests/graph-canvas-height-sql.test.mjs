import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';

const sql=name=>fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const savedOwner='00000000-0000-0000-0000-000000000001';
const doc={type:'diagram',kind:'graph',nodes:[{id:'1',label:'A',x:70,y:60}],edges:[],
 artboard:{width:800,height:480},shapes:[{type:'rect',x:5,y:6,w:7,h:1}]};
const tall={...doc,artboard:{...doc.artboard,heightUnits:1000},shapes:[{...doc.shapes[0],h:.01},
 {type:'bar',x:10,y:10,w:20,h:.1,series:[{label:'a',value:5,color:'#8888ff'}]},
 {type:'table',x:15,y:15,w:10,h:.25,rows:[['A','B']],merges:[[0,0,1,2]]}]};
const migration=sql('158-graph-canvas-height-units.sql');

test('158 adds height units for native graph readers and private Library writes without changing previous data',async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec('create schema study_private; create role service_role;');
  await db.exec(sql('042-graph-studio-library.sql'));
  const definitions=sql('156-graph-vector-toolkit.sql').match(/CREATE OR REPLACE FUNCTION public\.(?:validate_tutorial_extended_block|save_my_studio_graph)[\s\S]*?\$function\$;/g);
  await db.exec(definitions.join('\n'));
  await db.exec(`
   revoke all on function public.validate_tutorial_extended_block(jsonb) from public,anon,authenticated;
   grant execute on function public.validate_tutorial_extended_block(jsonb) to service_role;
   revoke all on function public.save_my_studio_graph(uuid,text,jsonb,integer) from authenticated;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to service_role;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to authenticated;
  `);
  await db.exec(sql('157-graph-library-unique-names.sql'));
  await db.query('insert into auth.users(id) values($1)',[savedOwner]);
  const as=async(id='',role)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);if(role)await db.exec('set role '+role);};
  const save=(name,g)=>db.query('select public.save_my_studio_graph(null,$1,$2,0) doc',[name,g]).then(r=>r.rows[0].doc);
  const validate=g=>db.query('select public.validate_tutorial_extended_block($1)',[g]);
  const authority=()=>db.query("select oid,proowner,proacl,proconfig,provolatile,prosecdef from pg_proc where oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure) order by oid").then(r=>r.rows);
  await as(savedOwner,'authenticated');const old=await save('Legacy',doc);await as();
  const before=await authority();
  const tutorials=(await db.query('select * from tutorial_catalog order by id')).rows;
  await assert.rejects(validate(tall),{code:'22023'});
  await db.exec(migration);
  assert.deepEqual(await authority(),before);
  assert.deepEqual((await db.query('select * from tutorial_catalog order by id')).rows,tutorials);
  await validate(doc);await validate(tall);await validate({...doc,artboard:{...doc.artboard,heightUnits:100}});
  await validate({...doc,artboard:{...doc.artboard,heightUnits:275}});
  for(const heightUnits of [99,1001,137.5,null,'275',true]){
    await assert.rejects(validate({...doc,artboard:{...doc.artboard,heightUnits}}),{code:'22023'});
  }
  await assert.rejects(validate({...tall,artboard:doc.artboard}),{code:'22023'});
  await assert.rejects(validate({...tall,shapes:[{...tall.shapes[0],h:.009}]}),{code:'22023'});
  await assert.rejects(validate({...doc,artboard:{...doc.artboard,width:101,heightUnits:350}}),{code:'22023'});
  await as(savedOwner,'authenticated');
  assert.deepEqual((await db.query('select public.get_my_studio_graph($1) doc',[old.id])).rows[0].doc,old);
  const newSaved=await save('Tall',tall);assert.deepEqual(newSaved.document,tall);
  await as();await assert.rejects(db.exec(migration),/guarded procedure mismatch/);await db.exec('rollback');
 }finally{await db.close();}
});
