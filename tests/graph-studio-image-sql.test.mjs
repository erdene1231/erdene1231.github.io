import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';

const read=name=>fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
const image={type:'image',x:10,y:12,w:30,h:20,src,lockAspect:true,alt:'Жишээ зураг 🖼️'};
const baseline={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A'}],edges:[]};
const withImage=(...shapes)=>({...baseline,shapes});
const owner='00000000-0000-0000-0000-000000000001';
const other='00000000-0000-0000-0000-000000000002';
const migration=read('161-graph-studio-raster-images.sql');

test('bounded embedded graph images work with existing private save and tutorial validator without any authority change',async()=>{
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
  for(const migration of ['157-graph-library-unique-names.sql','158-graph-canvas-height-units.sql','159-graph-object-groups.sql','160-linked-pen-handles.sql'])await db.exec(read(migration));
  const validate=g=>db.query('select public.validate_tutorial_extended_block($1)',[g]);
  const authority=()=>db.query("select oid,proowner,proacl,proconfig,provolatile,prosecdef from pg_proc where oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure) order by oid").then(r=>r.rows);
  const initialAuthority=await authority();
  await validate(baseline);
  await assert.rejects(validate(withImage(image)),{code:'22023'});
  await db.exec(migration);
  assert.deepEqual(await authority(),initialAuthority);
  await validate(baseline);
  await validate(withImage(image,{...image,lockAspect:false,alt:'🎨'.repeat(100)}));
  await validate({...withImage({...image,h:0.5}),artboard:{width:1000,height:500,font:'sans',heightUnits:200}});
  for(const extra of [
   {src:'https://example.invalid/a.png'},
   {src:'data:image/svg+xml;base64,PHN2Zz4='},
   {src:src.replace('png','jpeg')},
   {src:src.slice(0,35)+' '+src.slice(35)},
   {src:'data:image/png;base64,iVBORw0KGgp='},
   {src:'data:image/png;base64,'+'A'.repeat(48000)},
   {alt:'🎨'.repeat(101)},
   {alt:5},
   {lockAspect:'true'},
   {lockAspect:undefined},
   {w:0.9},
   {h:0.9},
   {y:85},
   {unknown:'not allowed'},
  ])await assert.rejects(validate(withImage({...image,...extra})),{code:'22023'});
  await assert.rejects(validate(withImage(...Array(13).fill(image))),{code:'22023'});
  const bigger={...image,src:'data:image/png;base64,'+Buffer.concat([
   Buffer.from(src.split(',')[1],'base64'),Buffer.alloc(28000),
  ]).toString('base64')};
  await validate(withImage(bigger));
  await assert.rejects(validate(withImage(bigger,bigger)),{code:'22023'});

  await db.query('insert into auth.users(id) values($1),($2)',[owner,other]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  await db.exec('set role authenticated');
  const doc=withImage(image);
  const saved=(await db.query("select public.save_my_studio_graph(null,'Image diagram',$1,0) doc",[doc])).rows[0].doc;
  assert.deepEqual(saved.document,doc);
  assert.deepEqual((await db.query('select public.get_my_studio_graph($1) doc',[saved.id])).rows[0].doc.document,doc);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
  await assert.rejects(db.query('select public.get_my_studio_graph($1) doc',[saved.id]),{code:'P0002'});
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub','',false)");
  await assert.rejects(db.exec(migration),/Graph images guarded procedure mismatch/);
  await db.exec('rollback');
 }finally{await db.close();}
});
