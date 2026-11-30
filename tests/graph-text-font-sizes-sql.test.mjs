import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';

const sql=name=>fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const owner='00000000-0000-0000-0000-000000000001', other='00000000-0000-0000-0000-000000000002';
const legacy={
 type:'diagram',kind:'graph',
 nodes:[{id:'a',label:'1',size:100,annotation:'root'},{id:'b',label:'2'}],
 edges:[['a','b']],edgeStyles:[{label:'7',arrowSize:36}],
 shapes:[{type:'rect',x:10,y:10,w:20,h:20,text:'box'},{type:'text',x:50,y:65,text:'note',size:36}],
 connectors:[{from:'b',to:0,label:'entry',width:12}]
};
const fields=[
 ['nodes',0,'labelSize'],['nodes',0,'annotationSize'],['edgeStyles',0,'labelSize'],
 ['connectors',0,'labelSize'],['shapes',0,'labelSize'],['shapes',1,'size']
];
const styled=structuredClone(legacy);
fields.forEach(([kind,index,key],i)=>{styled[kind][index][key]=[8,96,31.25,88,64,80][i];});
const migration=sql('163-graph-text-font-sizes.sql');

test('163 independently round-trips optional font sizes and rejects nonnumeric or out-of-range values without changing authority or existing data',async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec('create schema study_private; create role service_role;');
  await db.exec(sql('042-graph-studio-library.sql'));
  const defs=sql('156-graph-vector-toolkit.sql').match(/CREATE OR REPLACE FUNCTION public\.(?:validate_tutorial_extended_block|save_my_studio_graph)[\s\S]*?\$function\$;/g);
  assert.equal(defs.length,2);await db.exec(defs.join('\n'));
  await db.exec(`
   revoke all on function public.validate_tutorial_extended_block(jsonb) from public,anon,authenticated;
   grant execute on function public.validate_tutorial_extended_block(jsonb) to service_role;
   revoke all on function public.save_my_studio_graph(uuid,text,jsonb,integer) from authenticated;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to service_role;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to authenticated;
  `);
  for(const name of ['157-graph-library-unique-names.sql','158-graph-canvas-height-units.sql','159-graph-object-groups.sql',
    '160-linked-pen-handles.sql','161-graph-studio-raster-images.sql','162-graph-studio-layer-order.sql']) await db.exec(sql(name));

  const as=async(id='',role)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);if(role)await db.exec('set role '+role);};
  const validate=d=>db.query('select public.validate_tutorial_extended_block($1)',[d]);
  const save=(d,id=null,rev=0)=>db.query("select public.save_my_studio_graph($1,'Typography',$2,$3) doc",[id,d,rev]).then(r=>r.rows[0].doc);
  const get=id=>db.query('select public.get_my_studio_graph($1) doc',[id]).then(r=>r.rows[0].doc);
  const authority=()=>db.query("select oid,proowner,proacl,proconfig,provolatile,prosecdef from pg_proc where oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure) order by oid").then(r=>r.rows);
  const hashes=()=>db.query("select proname,md5(pg_get_functiondef(oid)) hash from pg_proc where oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure)").then(r=>Object.fromEntries(r.rows.map(f=>[f.proname,f.hash])));
  const before=await hashes(),authorityBefore=await authority();
  assert.deepEqual(before,{validate_tutorial_extended_block:'868d96486fb8f204e2b5057bfb0b6adc',save_my_studio_graph:'60f79f1dda5eec1c6ce22f076d0e7900'});

  await db.query('insert into auth.users(id) values($1),($2)',[owner,other]);
  await as(owner,'authenticated');const original=await save(legacy);await as();
  const published=await db.query('select * from tutorial_catalog order by id');
  await assert.rejects(validate(styled),{code:'22023'});

  // Deny a different security contract even if the definition itself has not changed.
  await db.exec('grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to anon');
  await assert.rejects(db.exec(migration),/unexpected existing save_my_studio_graph/);await db.exec('rollback');
  assert.deepEqual(await hashes(),before); // Rolling back also restored the first replacement.
  await db.exec('revoke execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) from anon');
  await db.exec(migration);
  assert.deepEqual(await authority(),authorityBefore);
  assert.deepEqual(await hashes(),{validate_tutorial_extended_block:'dd50ce6a7a16d1838eb7fc430d2880f2',save_my_studio_graph:'6ff28080c4a420fbb9e96a9d753e2bfa'});
  assert.deepEqual(await db.query('select * from tutorial_catalog order by id'),published);

  await validate(legacy);await validate(styled);await validate({...styled,kind:'tree'});
  const invalid=[];
  for(const [kind,index,key] of fields){
   for(const valid of [8,8.125,95.999,96,undefined]){
    const d=structuredClone(styled);
    if(valid===undefined)delete d[kind][index][key];else d[kind][index][key]=valid;
    await validate(d);
   }
   for(const bad of [null,true,{},[],7.999,96.001,'24','NaN','Infinity']){
    const d=structuredClone(styled);d[kind][index][key]=bad;invalid.push(d);
   }
  }
  // The rectangle label key is rectangle-only, the free-text size key is text-only,
  // and relaxing typography must not relax unrelated numeric bounds.
  for(const mutate of [
   d=>{d.shapes[0].size=64;},d=>{d.shapes[1].labelSize=64;},d=>{d.connectors[0].arrowSize=37;},
   d=>{d.edgeStyles[0].width=13;},d=>{d.nodes[0].size=201;},d=>{d.artboard={width:800,height:480,fontSize:73};}
  ]){const d=structuredClone(styled);mutate(d);invalid.push(d);}
  for(const d of invalid)await assert.rejects(validate(d),{code:'22023'});
  await as(owner,'authenticated');
  assert.deepEqual(await get(original.id),original);
  for(const d of invalid)await assert.rejects(save(d,original.id,1),{code:'22023'});
  for(const [kind,index] of [['nodes',0],['edgeStyles',0],['connectors',0],['shapes',0]]){
   const d=structuredClone(styled);d[kind][index].unsupportedSize=24;
   await assert.rejects(save(d,original.id,1),{code:'22023'});
  }
  const updated=await save(styled,original.id,1);assert.deepEqual(updated.document,styled);assert.equal(updated.revision,2);
  assert.deepEqual(await get(updated.id),updated);
  await assert.rejects(save(styled,updated.id,1),{code:'40001'});
  await as(other,'authenticated');await assert.rejects(save(styled,updated.id,2),{code:'P0002'});
  await as('','anon');await assert.rejects(save(styled),{code:'42501'});
  await as();await assert.rejects(db.exec(migration),/unexpected existing/);await db.exec('rollback');
 }finally{await db.close();}
});
