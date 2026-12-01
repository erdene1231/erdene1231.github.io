import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {nativeGraphDatabase} from './native-graph-database.mjs';
import {planGraphHeight} from '../graph-height.js';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {classifyVisualConversion,lessonBatch,pgBodyHash,protectedIds} from '../tools/tutorial-visual-batch.mjs';
import {reviewedArtboardSubset} from '../tools/tutorial-reader-safe-artboard.mjs';

const read=name=>fs.readFileSync(name,'utf8');
const review=JSON.parse(gunzipSync(fs.readFileSync('audit/tutorial-visual-inventory/public-review.json.gz')));
const heights=JSON.parse(gunzipSync(fs.readFileSync('audit/tutorial-visual-inventory/artboard-review.json.gz')));
const safeReview=JSON.parse(read('audit/tutorial-reader-compatibility/legacy-safe-artboard.json'));
const graph=(width,height,extra={})=>({type:'diagram',kind:'graph',nodes:[{id:'a',label:'$x$',x:15,y:60}],edges:[],
 artboard:{width,height,font:'sans',fontSize:18},...extra});
const body=(id,block)=>({id,title:'Public synthetic reader fixture',summary:'',category:'Test',levelKey:'beginner',level:'Анхан шат',order:1,
 related:[],prerequisiteIds:[],sections:[{title:'Figure',blocks:[block]}],
 translations:{en:{title:'Figure',sections:[{title:'Figure',blocks:[block]}]}}});
const paths=[['sections',0,'blocks',0],['translations','en','sections',0,'blocks',0]];
const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
const hash=v=>createHash('sha256').update(JSON.stringify(sorted(v))).digest('hex');
const denied=/READER_COMPATIBILITY_DEFERRED/;
const run=(...args)=>spawnSync(process.execPath,['tools/tutorial-visual-batch.mjs',...args],{encoding:'utf8'});

test('all 404 incompatible reviewed public candidates defer; executable CLI emits no SQL for unsafe apply',()=>{
 let tables=0,artboards=0;
 for(const p of review.plans){
  assert.throws(()=>lessonBatch(p,'apply'),denied);
  assert.match(lessonBatch(p,'rollback'),/reviewed visual position/);
  for(const {before,after} of p.positions){assert.equal(classifyVisualConversion(before,after).status,'deferred');tables++;}
 }
 const compatible=[];
 for(const p of heights.plans)for(const pos of p.positions){
  const c=classifyVisualConversion(pos.before,pos.after);
  if(c.status==='legacy-safe-candidate')compatible.push({id:p.id,path:pos.path});
  else {assert.equal(c.status,'deferred');artboards++;}
 }
 assert.equal(tables,376);assert.equal(artboards,28);
 assert.deepEqual(compatible,[{id:'kmp',path:['sections',2,'blocks',1]},{id:'kmp',path:['translations','en','sections',2,'blocks',1]}]);
 assert.equal(safeReview.mode,'legacy-safe-review-only');assert.equal(safeReview.plans.length,1);
 const [kmp]=safeReview.plans;assert.equal(kmp.id,'kmp');assert.equal(kmp.revision,14);assert.equal(kmp.positions.length,2);
 assert.equal(kmp.beforePgSha256,'6fe1a2a207bb420ac176f016ed280d7e85d1332efebf720ee585a28389e0e783');
 assert.equal(kmp.afterPgSha256,'8af0ea97a189ab3d9c5abc507640ac9f1bdba94d155da1d55c0e589b4ad50ce1');
 assert.match(lessonBatch(kmp,'apply'),/READER_COMPATIBILITY_DEFERRED: unsupported forward visual mapping/);
 assert.match(lessonBatch(kmp,'rollback'),/revision differs/);
 const apply=run(review.plans[0].id,'apply');
 assert.notEqual(apply.status,0);assert.equal(apply.stdout,'');assert.match(apply.stderr,denied);
 const rollback=run(review.plans[0].id,'rollback');
 assert.equal(rollback.status,0);assert.match(rollback.stdout,/begin;/);
 const list=run('--list');assert.equal(list.status,0);assert.equal(list.stdout.trim().split('\n').length,65);
 assert(list.stdout.trim().split('\n').every(row=>row.includes('DEFERRED')));
 const listArtboard=run('--list-artboard');assert.equal(listArtboard.status,0);assert.match(listArtboard.stdout,/^kmp 14 2 legacy-safe-review-only/);
 const artboard=run('--artboard','kmp','apply');assert.equal(artboard.status,0);assert.match(artboard.stdout,/begin;/);
});

test('safe-mode allowlist rejects mixed/unknown edits and preserves exact public reviewed subset',async()=>{
 const source=graph(560,560),target=planGraphHeight(source).document;
 assert.equal(classifyVisualConversion(source,target).status,'legacy-safe-candidate');
 assert.equal(classifyVisualConversion(source,{...target,caption:'changed'}).status,'invalid');
 for(const candidate of [graph(800,400),graph(500,577),graph(560,560,{layers:[]}),
  graph(560,560,{shapes:[]}),graph(560,560,{connectors:[]}),
  graph(560,560,{nodes:[{...source.nodes[0],fixed:false}]})]){
  const mapped=planGraphHeight(candidate);
  assert.notEqual(classifyVisualConversion(candidate,mapped.document).status,'legacy-safe-candidate');
 }
 const original=body('synthetic-review',source);const transformed=body(original.id,target);
 const pos=paths.map(path=>({path,before:source,after:target,beforeSha256:hash(source),afterSha256:hash(target)}));
 const plan={id:original.id,revision:7,beforeSha256:hash(original),afterSha256:hash(transformed),positions:pos};
 const fakeDb={query:async(_sql,[data])=>({rows:[{hash:hash(data)}]})};
 const rows=[{body:original,revision:7}];
 const subset=await reviewedArtboardSubset(rows,{plans:[plan]},fakeDb);
 assert.equal(subset.length,1);assert.equal(subset[0].positions.length,2);
 assert.equal(subset[0].beforePgSha256,hash(original));assert.equal(subset[0].afterPgSha256,hash(transformed));
 assert.deepEqual(rows[0].body,original);
 await assert.rejects(reviewedArtboardSubset([{body:original,revision:8}],{plans:[plan]},fakeDb),/source\/revision changed/);
 await assert.rejects(reviewedArtboardSubset([{body:{...original,title:'drift'},revision:7}],{plans:[plan]},fakeDb),/source\/revision changed/);
 await assert.rejects(reviewedArtboardSubset(rows,{plans:[{...plan,positions:[{...pos[0],beforeSha256:'0'.repeat(64)}]}]},fakeDb),/block mismatch/);
});

test('synthetic legacy-safe artboard apply and rollback retain revision, source, full hash, active-draft and SQL defense',async()=>{
 const db=await nativeGraphDatabase();
 try{
  for(const f of ['178-graph-edge-curves.sql','proposals/graph-studio-layers.sql','proposals/semantic-table-projection.sql','proposals/graph-canvas-height-force.sql'])
   await db.exec(read('supabase/'+f));
  const source=graph(560,560),target=planGraphHeight(source).document;
  const before=body('synthetic-reader-safe',source),after=body(before.id,target);
  const plan={id:before.id,revision:7,positions:paths.map(path=>({path,before:source,after:target})),
   beforePgSha256:await pgBodyHash(db,before),afterPgSha256:await pgBodyHash(db,after)};
  const readRow=async()=>(await db.query('select body,revision from tutorial_catalog where id=$1',[plan.id])).rows[0];
  const fail=async(statement,match)=>{await assert.rejects(db.exec(statement),match);await db.exec('rollback');};
  const apply=lessonBatch(plan,'apply'),rollback=lessonBatch(plan,'rollback');
  for(const id of protectedIds)assert.throws(()=>lessonBatch({...plan,id},'apply'),/protected/);
  await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,7,true)',[plan.id,before]);
  const actor='00000000-0000-0000-0000-000000000078';
  await db.query('insert into tutorial_drafts(tutorial_id,editor_id,body,base_revision,revision) values($1,$2,$3,7,1)',[plan.id,actor,before]);
  await fail(apply,/active draft/);
  assert.deepEqual(await readRow(),{body:before,revision:7});
  await db.query('delete from tutorial_drafts where tutorial_id=$1 and editor_id=$2',[plan.id,actor]);
  await fail(lessonBatch({...plan,revision:6},'apply'),/revision differs/);
  await fail(lessonBatch({...plan,beforePgSha256:'0'.repeat(64)},'apply'),/revision differs/);
  await fail(lessonBatch({...plan,afterPgSha256:'0'.repeat(64)},'apply'),/target differs/);
  const different=graph(500,500),differentAfter=planGraphHeight(different).document;
  await fail(lessonBatch({...plan,positions:[{path:paths[0],before:different,after:differentAfter}]},'apply'),/Source differs/);
  const unsafe=apply.replace('"heightUnits":100','"heightUnits":99');
  assert.notEqual(unsafe,apply);await fail(unsafe,denied);
  const table={type:'table',headers:['A'],rows:[['B']]};
  assert.throws(()=>lessonBatch({...plan,positions:[...plan.positions,{path:['sections',0,'blocks',1],before:table,after:asSemanticTable(table)}]},'apply'),denied);
  assert.deepEqual(await readRow(),{body:before,revision:7});
  await db.exec(apply);assert.deepEqual(await readRow(),{body:after,revision:8});
  await fail(apply,/revision differs/);
  await db.exec(rollback);assert.deepEqual(await readRow(),{body:before,revision:9});
  await fail(rollback,/revision differs/);
  const history=(await db.query('select revision,previous_body,new_body from tutorial_changes where tutorial_id=$1 order by revision',[plan.id])).rows;
  assert.deepEqual(history,[{revision:8,previous_body:before,new_body:after},{revision:9,previous_body:after,new_body:before}]);
 }finally{await db.close();}
});
