import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import {nativeGraphDatabase} from './native-graph-database.mjs';
import {lessonBatch,pgBodyHash} from '../tools/tutorial-visual-batch.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {compactNativeLessonGrid} from '../tutorial-native-grid.js';

const sql=file=>fs.readFileSync('supabase/'+file,'utf8');

test('semantic table proposal accepts exact public candidates after the layer validator',async()=>{
 const db=await nativeGraphDatabase();
 try{
  await db.exec(sql('178-graph-edge-curves.sql'));
  const proposal=sql('proposals/semantic-table-projection.sql');
  await assert.rejects(db.exec(proposal),/reviewed layer validator/);
  await db.exec('rollback');
  await db.exec(sql('proposals/graph-studio-layers.sql'));
  const check=block=>db.query('select public.validate_tutorial_extended_block($1::jsonb)',[block]);
  const sample={type:'table',headers:['A','B'],rows:[['$q$','$q$']],gridPresentation:{
   colors:[{row:0,col:1,color:'#112233'}],fontSizes:[{row:-1,col:1,size:18}],merges:[{row:0,col:0,rowSpan:1,colSpan:2}]}};
  const block=asSemanticTable(sample);
  await assert.rejects(check(block),{code:'22023'});
  const review=JSON.parse(gunzipSync(fs.readFileSync('audit/tutorial-visual-inventory/public-review.json.gz')));
  assert.throws(()=>lessonBatch(review.plans[0],'apply'),/READER_COMPATIBILITY_DEFERRED/);
  await assert.rejects(db.exec(lessonBatch(review.plans[0],'rollback')),/Reviewed publication validators required/);
  await db.exec('rollback');
  await db.exec(proposal);await check(block);
  assert.deepEqual(compactNativeLessonGrid(block),sample);
  const protectedIds=new Set(['sorting','segment-tree','complexity','binary-search','monotonic-stack']);
  for(const p of review.plans){
   assert(!protectedIds.has(p.id));
   assert.throws(()=>lessonBatch(p,'apply'),/READER_COMPATIBILITY_DEFERRED/);
   assert.match(lessonBatch(p,'rollback'),/reviewed visual position/);
   for(const {before,after} of p.positions){
    assert.deepEqual(compactNativeLessonGrid(after),before);
    assert.deepEqual(asSemanticTable(before),after);
    await check(after);
   }
  }
  const invalid=[null,[],{unrecognized:true},{merges:false},{colors:{}},{colors:['00,1']},
   {colors:['-1,0']},{fontSizes:['-2,0']},{colors:['20,0']},{fontSizes:['0,30']},
   {fontSizes:['0,1','0,1']},{fontSizes:[42]}];
  for(const presentation of invalid){
   const bad={...block,lessonGrid:{...block.lessonGrid,presentation}};
   await assert.rejects(check(bad),{code:'22023'});
   assert.equal(compactNativeLessonGrid(bad),null);
  }
  await assert.rejects(check({...block,lessonGrid:{...block.lessonGrid,fixedCells:true}}),{code:'22023'});
  await assert.rejects(check({...block,lessonGrid:{...block.lessonGrid,kind:'array'}}),{code:'22023'});
  const {lessonGrid,...plain}=block;
  await check(plain);await check({...plain,lessonGrid:{version:1,kind:'dp',frame:lessonGrid.frame,fixedCells:true}});
  const id='semantic-review-sample',revision=7;
  const sections=[{title:'Tables',blocks:[sample]}];
  const before={id,title:'Хүснэгт',summary:'Туршилт',category:'Хичээл',levelKey:'beginner',level:'Анхан шат',
    order:1,related:[],prerequisiteIds:[],sections,translations:{en:{title:'Table',summary:'Example',sections}}};
  const positions=[['sections',0,'blocks',0],['translations','en','sections',0,'blocks',0]].map(path=>({path,before:sample,after:block}));
  const after=structuredClone(before);
  for(const edition of [after,after.translations.en])edition.sections[0].blocks[0]=block;
  const plan={id,revision,positions,beforePgSha256:await pgBodyHash(db,before),afterPgSha256:await pgBodyHash(db,after)};
  assert.throws(()=>lessonBatch(plan,'apply'),/READER_COMPATIBILITY_DEFERRED/);
  const undo=lessonBatch(plan,'rollback');
  const read=async()=>(await db.query('select body,revision from tutorial_catalog where id=$1',[id])).rows[0];
  const denied=async(query,match)=>{await assert.rejects(db.exec(query),match);await db.exec('rollback');};
  // Seed a synthetic conversion already performed by the historical tool so
  // the owner rollback contract remains exercised without allowing new
  // incompatible forward publication while v150 readers remain.
  await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,$3,true)',[id,after,revision+1]);
  await db.query('insert into tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body) values($1,null,8,$2,$3)',[id,before,after]);
  for(const protectedId of protectedIds)assert.throws(()=>lessonBatch({...plan,id:protectedId},'rollback'),/protected/);
  const actor='00000000-0000-0000-0000-000000000078';
  await db.query('insert into tutorial_drafts(tutorial_id,editor_id,body,base_revision,revision) values($1,$2,$3,8,1)',[id,actor,before]);
  await denied(undo,/active draft/);
  assert.deepEqual(await read(),{body:after,revision:8});
  await db.query('delete from tutorial_drafts where tutorial_id=$1 and editor_id=$2',[id,actor]);
  await denied(lessonBatch({...plan,revision:6},'rollback'),/revision differs/);
  await denied(lessonBatch({...plan,afterPgSha256:'0'.repeat(64)},'rollback'),/revision differs/);
  const other={...sample,headers:['X','B']};
  assert.throws(()=>lessonBatch({...plan,positions:[{...positions[0],before:other}]},'rollback'),/Invalid visual conversion/);
  await denied(lessonBatch({...plan,positions:[{...positions[0],before:other,after:asSemanticTable(other)}]},'rollback'),/Source differs/);
  await denied(lessonBatch({...plan,beforePgSha256:'0'.repeat(64)},'rollback'),/target differs/);
  assert.deepEqual(await read(),{body:after,revision:8});
  await db.exec(undo);assert.deepEqual(await read(),{body:before,revision:9});
  const changes=await db.query('select previous_body,new_body from tutorial_changes where tutorial_id=$1 order by revision',[id]);
  assert.deepEqual(changes.rows,[{previous_body:before,new_body:after},{previous_body:after,new_body:before}]);
  await denied(undo,/revision differs/);
  await db.exec(sql('proposals/graph-canvas-height-force.sql'));
  for(const p of review.plans)for(const {after} of p.positions)await check(after);
  const latest={...plan,revision:9};
  assert.throws(()=>lessonBatch(latest,'apply'),/READER_COMPATIBILITY_DEFERRED/);
  await db.query('update tutorial_catalog set body=$2,revision=10 where id=$1',[id,after]);
  await db.query('insert into tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body) values($1,null,10,$2,$3)',[id,before,after]);
  await db.exec(lessonBatch(latest,'rollback'));assert.deepEqual(await read(),{body:before,revision:11});
  await assert.rejects(db.exec(proposal),/reviewed layer validator/);
 }finally{await db.close();}
});
