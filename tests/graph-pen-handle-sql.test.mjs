import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
const read=name=>fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const baseline={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A'}],edges:[],
 shapes:[{type:'path',closed:true,points:[{x:30,y:30,ix:20,iy:20,ox:34,oy:22},{x:25,y:60},{x:40,y:55}]}]};
const owner='00000000-0000-0000-0000-000000000001';
const updated=()=>{const doc=structuredClone(baseline);
  Object.assign(doc.shapes[0].points[0],{linked:true,handleAngle:112.5});
  doc.shapes[0].points[1].linked=false;return doc;};

test('160 preserves linked direction metadata in the Library and rejects bad angle/flag types',async()=>{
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
  for(const migration of ['157-graph-library-unique-names.sql','158-graph-canvas-height-units.sql','159-graph-object-groups.sql'])await db.exec(read(migration));
  const validate=g=>db.query('select public.validate_tutorial_extended_block($1)',[g]);
  const authority=()=>db.query("select oid,proowner,proacl,proconfig,provolatile,prosecdef from pg_proc where oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure) order by oid").then(r=>r.rows);
  const before=await authority(),existing=await db.query('select * from tutorial_catalog order by id'),doc=updated();
  const migration=read('160-linked-pen-handles.sql');
  await validate(baseline);await assert.rejects(validate(doc),{code:'22023'});
  await db.exec(migration);
  assert.deepEqual(await authority(),before);
  assert.deepEqual(await db.query('select * from tutorial_catalog order by id'),existing);
  await validate(baseline);await validate(doc);
  for(const [key,v] of [['linked','true'],['linked',null],['linked',1],['handleAngle',360],['handleAngle',-.01],['handleAngle','90'],['handleAngle',null]]){
   const bad=updated();bad.shapes[0].points[0][key]=v;await assert.rejects(validate(bad),{code:'22023'});
  }
  for(const v of [0,180,359.999]){const sample=updated();sample.shapes[0].points[0].handleAngle=v;await validate(sample);}
  const implied=updated();delete implied.shapes[0].points[0].handleAngle;await validate(implied);
  await db.query('insert into auth.users(id) values($1)',[owner]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);await db.exec('set role authenticated');
  const saved=(await db.query("select public.save_my_studio_graph(null,'Locked handles',$1,0) doc",[doc])).rows[0].doc;
  assert.deepEqual(saved.document,doc);
  assert.deepEqual((await db.query('select public.get_my_studio_graph($1) doc',[saved.id])).rows[0].doc.document,doc);
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await assert.rejects(db.exec(migration),/Linked pen handles guarded procedure mismatch/);await db.exec('rollback');
 }finally{await db.close();}
});
