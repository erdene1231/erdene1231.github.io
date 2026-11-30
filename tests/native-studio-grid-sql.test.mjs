import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
const sql=n=>fs.readFileSync('supabase/'+n,'utf8');
test('native grid SQL accepts all reviewed table conversions and rejects bad shape data without changing private authority',async()=>{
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
  const before=await guards();
  const p171=sql('171-native-studio-grid-shapes.sql');
  await db.exec(p171);
  assert.deepEqual(await guards(),before);
  const shape={type:'table',x:2,y:3,w:96,h:94,rows:Array.from({length:20},()=>Array(30).fill('$x$')),merges:[[16,26,4,4]],
    cellColors:{'19,29':'#112244'},cellFontSizes:{'18,28':32},cellHighlights:['18,29','16,26'],
    colLabels:Array(30).fill('$j$'),colLabelFontSizes:{29:25}};
  const doc={type:'diagram',kind:'graph',nodes:[{id:'1',label:'1'}],edges:[],shapes:[shape],shapesOnly:true,
    artboard:{width:1600,height:1000},lessonGrid:{version:1,kind:'dp',frame:[1600,1000,2,3,96,94]}};
  const v=b=>db.query('select public.validate_tutorial_extended_block($1)',[b]);
  await v(doc);
  for(const fn of [b=>b.shapes[0].cellColors['01,2']='#ffffff',b=>b.shapes[0].cellFontSizes['20,0']=20,
   b=>b.shapes[0].cellColors['0,0']='transparent',b=>b.shapes[0].cellHighlights.push('18,29'),
   b=>b.shapes[0].colLabels.pop(),b=>b.shapes[0].colLabelFontSizes[30]=22,b=>delete b.shapes[0].colLabels,
   b=>b.shapes[0].merges.push([17,27,1,2]),b=>b.lessonGrid.frame[0]=2400,b=>b.lessonGrid.fixedCells='true']){
   const b=structuredClone(doc);fn(b);await assert.rejects(v(b),{code:'22023'});
  }
  const planPath='supabase/172-replace-tutorial-legacy-grids.sql';
  if(fs.existsSync(planPath)){
   const docs=JSON.parse(fs.readFileSync(planPath,'utf8').split('$grid_wave$')[1]).flatMap(t=>t.ops.map(x=>x.new));
   assert.equal(docs.length,284);
   const check=(await db.query('with tests as materialized(select public.validate_tutorial_extended_block(value) from jsonb_array_elements($1::jsonb)) select count(*) as n from tests',[JSON.stringify(docs)])).rows[0].n;
   assert.equal(check,284);
  }
  const owner='00000000-0000-0000-0000-000000000001';
  await db.query('insert into auth.users values($1)',[owner]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  await db.exec('set role authenticated');
  const {lessonGrid,...portable}=doc;
  const d=(await db.query("select public.save_my_studio_graph(null,'Rich Grid',$1,0) as d",[portable])).rows[0].d;
  assert.deepEqual(d.document,portable);
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");
  await assert.rejects(db.exec(p171),/Native grid validator baseline differs/);await db.exec('rollback');
 }finally{await db.close();}
});
