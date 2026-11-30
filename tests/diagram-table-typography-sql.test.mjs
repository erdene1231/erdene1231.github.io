import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
const sql=n=>fs.readFileSync('supabase/'+n,'utf8');
const doc={type:'diagram',kind:'graph',nodes:[{id:'a',label:'1'}],edges:[],
 shapes:[
  {type:'table',x:2,y:3,w:40,h:20,rows:[['$x^2$','b'],['c','d']],merges:[[0,0,1,2]],cellFontSizes:{'0,0':96,'0,1':17.25,'1,0':8}},
  {type:'pie',x:5,y:25,w:35,h:24,series:[{label:'$x$',value:4,color:'#225588',labelSize:20,valueSize:47.5,valueText:'$x+1$'}]},
  {type:'bar',x:44,y:50,w:36,h:36,series:[{label:'$x$',value:-10,color:'#112233',labelSize:22,valueSize:30}]},
 ]};
const legacy={type:'table',headers:['$h$','i'],rows:[['$x$','y'],['z','w']],gridPresentation:{
 fontSizes:[{row:-1,col:0,size:96},{row:0,col:0,size:8},{row:0,col:1,size:18.5}],
 colors:[{row:0,col:1,color:'#224466'}],merges:[{row:0,col:0,rowSpan:1,colSpan:2}],
}};
const tutorial=(...blocks)=>({id:'typography-grid-test',title:'Typography',levelKey:'advanced',order:1,sections:[{title:'Demo',blocks}],translations:{en:{title:'Typography',sections:[{title:'Demo',blocks}]}}});
const migration=sql('168-diagram-table-typography.sql');
const preNames=['157-graph-library-unique-names.sql','158-graph-canvas-height-units.sql','159-graph-object-groups.sql','160-linked-pen-handles.sql','161-graph-studio-raster-images.sql','162-graph-studio-layer-order.sql','163-graph-text-font-sizes.sql'];
test('168 validates individual vector/table/chart sizes and captions, and nested tutorial grid sizes, without widening authority or changing saved data',async()=>{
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
  for(const n of preNames)await db.exec(sql(n));
  const before=(await db.query('select id,body,revision from public.tutorial_catalog order by id')).rows;
  const oidList="('public.validate_tutorial_body(text,jsonb)'::regprocedure,'public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure)";
  const acl=async()=>(await db.query("select oid,oid::regprocedure::text as name,proacl::text,proowner,proconfig,prosecdef,provolatile from pg_proc where oid in "+oidList+" order by oid")).rows;
  const seals=async()=>Object.fromEntries((await db.query("select proname,md5(pg_get_functiondef(oid)) as md5 from pg_proc where oid in "+oidList)).rows.map(r=>[r.proname,r.md5]));
  assert.deepEqual(await seals(),{validate_tutorial_extended_block:'dd50ce6a7a16d1838eb7fc430d2880f2',validate_tutorial_body:'0f9b801dc278b722b623f62591be4c42',save_my_studio_graph:'6ff28080c4a420fbb9e96a9d753e2bfa'});
  const permissions=await acl();
  const v=d=>db.query('select public.validate_tutorial_extended_block($1)',[d]);
  const t=(...blocks)=>db.query('select public.validate_tutorial_body($1,$2)',['typography-grid-test',tutorial(...blocks)]);
  await assert.rejects(v(doc),{code:'22023'});await assert.rejects(t(legacy),{code:'22023'});
  await db.exec('grant execute on function public.validate_tutorial_body(text,jsonb) to anon');
  await assert.rejects(db.exec(migration),/unexpected current validate_tutorial_body/);
  await db.exec('rollback');
  assert.equal((await seals()).validate_tutorial_extended_block,'dd50ce6a7a16d1838eb7fc430d2880f2');
  await db.exec('revoke execute on function public.validate_tutorial_body(text,jsonb) from anon');
  await db.exec(migration);
  assert.deepEqual(await acl(),permissions);
  assert.deepEqual(await seals(),{validate_tutorial_extended_block:'aeda736be6316e37d828d7edea6bbd82',validate_tutorial_body:'ace0c5da540dc4d21c34718ddbaa766e',save_my_studio_graph:'6ff28080c4a420fbb9e96a9d753e2bfa'});
  assert.deepEqual((await db.query('select id,body,revision from public.tutorial_catalog order by id')).rows,before);
  await v(doc);await t(doc,legacy);
  const dp={type:'diagram',kind:'dp',rows:[['a','b'],['c','d']],gridPresentation:{fontSizes:[{row:0,col:0,size:8}]}};
  await t(dp);
  const vectorErrors=[
   d=>d.shapes[0].cellFontSizes=null,d=>d.shapes[0].cellFontSizes=[],
   d=>d.shapes[0].cellFontSizes['00,0']=16,d=>d.shapes[0].cellFontSizes['0,2']=18,d=>d.shapes[0].cellFontSizes['0,1']=null,
   d=>d.shapes[0].cellFontSizes['0,0']='96',d=>d.shapes[0].cellFontSizes['0,0']=97,
   d=>d.shapes[0].rows[1][1]='x'.repeat(161),d=>d.shapes[1].series[0].label='x'.repeat(97),
   d=>d.shapes[1].series[0].valueSize=7.999,d=>d.shapes[1].series[0].labelSize='16',
   d=>d.shapes[1].series[0].valueText='\u00a0\u202f',d=>d.shapes[1].series[0].valueText='x'.repeat(97),
   d=>d.shapes[1].series[0].valueText=24,d=>d.shapes[1].series[0].value=0,d=>d.shapes[2].series[0].valueText=null,
   d=>d.shapes[2].series[0].test=20,
  ];
  for(const mutate of vectorErrors){const d=structuredClone(doc);mutate(d);await assert.rejects(v(d),{code:'22023'});}
  for(const fontSizes of [null,{},[{row:-2,col:0,size:8}],[{row:0,col:2,size:8}],
    [{row:0.1,col:0,size:8}],[{row:0,col:0,size:'24'}],[{row:0,col:0,size:96.1}],
    [{row:0,col:0,size:9},{row:0,col:0,size:10}],[{row:0,col:0,size:9,unexpected:true}]]){
   await assert.rejects(t({...legacy,gridPresentation:{fontSizes}}),{code:'22023'});
  }
  await assert.rejects(t({...dp,gridPresentation:{fontSizes:[{row:-1,col:0,size:16}]}}),{code:'22023'});
  const who='00000000-0000-0000-0000-000000000001';
  await db.query('insert into auth.users values ($1)',[who]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who]);
  await db.exec('set role authenticated');
  const saved=(await db.query("select public.save_my_studio_graph(null,'Typography',$1,0) as d",[doc])).rows[0].d;
  const read=(await db.query('select public.get_my_studio_graph($1) as d',[saved.id])).rows[0].d;
  assert.deepEqual(read.document,doc);
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await assert.rejects(db.exec(migration),/unexpected current validate_tutorial_extended_block/);
  await db.exec('rollback');
 }finally{await db.close();}
});
