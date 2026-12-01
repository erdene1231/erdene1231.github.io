import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
const sql=n=>fs.readFileSync('supabase/'+n,'utf8');
test('graph edge curves validate equally in tutorial diagrams and private library saves, without relaxing authority',async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec(`create schema study_private; create role service_role;
   revoke all on function public.validate_tutorial_body(text,jsonb) from public;
   grant execute on function public.validate_tutorial_body(text,jsonb) to service_role;`);
  await db.exec(sql('037-tutorial-grid-regions.sql'));
  await db.exec(sql('042-graph-studio-library.sql'));
  const defs=sql('156-graph-vector-toolkit.sql').match(/CREATE OR REPLACE FUNCTION public\.(?:validate_tutorial_extended_block|save_my_studio_graph)[\s\S]*?\$function\$;/g);
  assert.equal(defs.length,2);await db.exec(defs.join('\n'));
  await db.exec(`
   revoke all on function public.validate_tutorial_extended_block(jsonb) from public,anon,authenticated;
   grant execute on function public.validate_tutorial_extended_block(jsonb) to service_role;
   revoke all on function public.save_my_studio_graph(uuid,text,jsonb,integer) from authenticated;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to service_role;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to authenticated;`);
  for(const n of ['157-graph-library-unique-names.sql','158-graph-canvas-height-units.sql','159-graph-object-groups.sql','160-linked-pen-handles.sql','161-graph-studio-raster-images.sql','162-graph-studio-layer-order.sql','163-graph-text-font-sizes.sql','168-diagram-table-typography.sql'])await db.exec(sql(n));
  const guards=async()=>(await db.query(`select proname, oid, proacl::text, proowner,provolatile,prosecdef,proconfig from pg_proc where oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure) order by proname`)).rows;
  await db.exec(sql('171-native-studio-grid-shapes.sql'));
  const before=await guards(),migration=sql('178-graph-edge-curves.sql');
  const legacy={type:'diagram',kind:'graph',nodes:[{id:'1',label:'1'},{id:'2',label:'2'}],edges:[['1','2']],edgeStyles:[{direction:'forward',width:2}]};
  const anchor={t:0.5,x:-1000,y:1000,ix:-13.5,iy:0,ox:5,oy:0};
  const curve={sx:-1000,sy:0,ex:1000,ey:5,points:[anchor]};
  const graph=c=>({...legacy,edgeStyles:[{...legacy.edgeStyles[0],curve:c}]});
  const validate=d=>db.query('select public.validate_tutorial_extended_block($1)',[d]);
  const owner='00000000-0000-0000-0000-000000000001',other='00000000-0000-0000-0000-000000000002';
  const as=async(id='',role)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);if(role)await db.exec('set role '+role);};
  const save=(d,id=null,rev=0)=>db.query("select public.save_my_studio_graph($1,'Edge curves',$2,$3) as d",[id,d,rev]).then(r=>r.rows[0].d);
  const get=id=>db.query('select public.get_my_studio_graph($1) as d',[id]).then(r=>r.rows[0].d);
  await db.query('insert into auth.users values($1),($2)',[owner,other]);
  await as(owner,'authenticated');const entry=await save(legacy);
  await assert.rejects(save(graph(curve),entry.id,1),{code:'22023'});await as();
  await db.exec(migration);assert.deepEqual(await guards(),before);
  await validate(legacy);await validate(graph(curve));await validate({...graph(curve),kind:'tree'});
  // Both native statement languages enter through the same tutorial publication
  // checker. Exercise the complete native statement entry point, not a stub.
  await db.exec(JSON.parse(sql('audit/production-before-032.json')).functions.find(f=>f.name==='valid_task_url').definition);
  await db.exec(sql('164-native-problem-grader-api-examples.sql').match(/CREATE OR REPLACE FUNCTION public\.validate_native_problem_statement[\s\S]*?\$function\$;/)[0]);
  const {statement,statementProvenance}=JSON.parse(fs.readFileSync('audit/PART04-REVIEWED-NEW-TASKS.json')).find(task=>task.statement);
  statement.sections[0].blocks.push(graph(curve));statement.translations.en.sections[0].blocks.push(graph(curve));
  await db.query('select public.validate_tutorial_publication($1,$2)',[statement.id,statement]);
  const native=d=>db.query('select public.validate_native_problem_statement($1,$2)',[d,statementProvenance]);
  await native(statement);
  const badEn=structuredClone(statement);badEn.translations.en.sections[0].blocks.at(-1).edgeStyles[0].curve.points[0].t=0;
  await assert.rejects(native(badEn),{code:'22023'});
  const points=n=>Array.from({length:n},(_,i)=>({...anchor,t:(i+1)/(n+1)}));
  await validate(graph({...curve,points:points(64)}));
  const invalid=[null,[],{...curve,junk:0},{...curve,points:[]},{...curve,points:points(65)},{...curve,points:null},
   {...curve,points:[null]},{...curve,points:[{...anchor,unknown:0}]},{...curve,points:[anchor,anchor]},
   {...curve,points:[anchor,{...anchor,t:0.499}]}];
  const without=(obj,k)=>Object.fromEntries(Object.entries(obj).filter(([f])=>f!==k));
  for(const k of ['sx','sy','ex','ey'])for(const v of [undefined,null,'0',1000.01,-1000.01])
   invalid.push(v===undefined?without(curve,k):{...curve,[k]:v});
  for(const k of ['t','x','y','ix','iy','ox','oy'])for(const v of [undefined,null,'0',...(k==='t'?[0,1,-0.01]:[-1000.1,1000.1])])
   invalid.push({...curve,points:[v===undefined?without(anchor,k):{...anchor,[k]:v}]});
  for(const c of invalid)await assert.rejects(validate(graph(c)),{code:'22023'});
  await as(owner,'authenticated');assert.deepEqual(await get(entry.id),entry);
  for(const c of invalid)await assert.rejects(save(graph(c),entry.id,1),{code:'22023'});
  const edited=await save(graph(curve),entry.id,1);assert.deepEqual(edited.document,graph(curve));assert.equal(edited.revision,2);
  assert.deepEqual(await get(entry.id),edited);
  await assert.rejects(save(graph(curve),entry.id,1),{code:'40001'});
  await as(other,'authenticated');await assert.rejects(save(graph(curve),entry.id,2),{code:'P0002'});
  await as('','anon');await assert.rejects(save(graph(curve)),{code:'42501'});
  await as();await assert.rejects(db.exec(migration),/baseline or authority differs/);await db.exec('rollback');
 }finally{await db.close();}
});
