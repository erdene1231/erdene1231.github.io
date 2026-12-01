import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {dualReaderBaselineDatabase,dualReaderDatabase,fixtureActor} from './tutorial-dual-reader-database.mjs';
import {planGraphHeight} from '../graph-height.js';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {lessonBatch,pgBodyHash} from '../tools/tutorial-visual-batch.mjs';
import {prepareDualReaderPlans,dualReaderLessonBatch,dualReaderHash,knownDualReaderCounts,
 loadRecordedDualReaderPlan,DUAL_READER_FINGERPRINTS} from '../tools/tutorial-dual-reader-batch.mjs';

const table={type:'table',headers:['MN/EN','$x$'],rows:[['$a^2$','2']],key:'fixture-table'};
const graph=(width,height)=>({type:'diagram',kind:'graph',
 nodes:[{id:'a',label:'$x$',x:25,y:60},{id:'b',label:'B',x:70,y:20}],
 edges:[['a','b']],edgeStyles:[{direction:'forward',label:'$7$'}],
 artboard:{width,height,font:'serif',fontSize:21}});
const blocks=[table,graph(800,480),graph(560,560),graph(800,200)];
const tablePaths=[['sections',0,'blocks',0],['translations','en','sections',0,'blocks',0]];
const boardPaths=[1,2,3].flatMap(i=>[['sections',0,'blocks',i],['translations','en','sections',0,'blocks',i]]);
const at=(value,path)=>path.reduce((o,k)=>o[k],value);
const added=(path,before,after)=>({path,before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after)});
const snapshotBody=(id='synthetic-dual-reader-batch')=>({id,title:'Synthetic dual-reader mapping',summary:'Fixture',
 category:'Test',levelKey:'beginner',level:'Анхан шат',order:1,related:[],prerequisiteIds:[],
 sections:[{title:'MN',blocks:structuredClone(blocks)}],translations:{en:{title:'EN',summary:'Fixture',
 sections:[{title:'EN figure',blocks:structuredClone(blocks)}]}}});
const replace=(body,positions)=>{
 const next=structuredClone(body);
 for(const p of positions)at(next,p.path.slice(0,-1))[p.path.at(-1)]=structuredClone(p.after);
 return next;
};
async function fixture(db,{id}={}){
 const source=snapshotBody(id),revision=7;
 const tables=tablePaths.map(path=>added(path,at(source,path),asSemanticTable(at(source,path))));
 const boards=boardPaths.map(path=>added(path,at(source,path),planGraphHeight(at(source,path)).document));
 const safe=boards.filter(p=>p.path.at(-1)===2);
 const mapped=async positions=>{
  const target=replace(source,positions);
  return {id:source.id,revision,beforeSha256:dualReaderHash(source),afterSha256:dualReaderHash(target),
   beforePgSha256:await pgBodyHash(db,source),afterPgSha256:await pgBodyHash(db,target),positions};
 };
 const tableReview={plans:[await mapped(tables)]},artboardReview={plans:[await mapped(boards)]},safeReview={plans:[await mapped(safe)]};
 const snapshot=[{body:source,revision}],counts={semantic:2,artboard:4,excludedSafe:2,lessons:1};
 const result=await prepareDualReaderPlans(snapshot,tableReview,artboardReview,safeReview,db,{counts,strictKnown:false});
 const plan=result.plans[0],target=replace(source,plan.positions);
 return {source,target,revision,plan,snapshot,tableReview,artboardReview,safeReview,counts};
}
const fakeDb={query:async(_sql,[body])=>({rows:[{hash:dualReaderHash(body)}]})};
const trace=(...args)=>{if(process.env.TRACE_DUAL_READER_BATCH)console.log('[dual-reader synthetic]',...args);};
const cli=(...args)=>spawnSync(process.execPath,['tools/tutorial-dual-reader-batch.mjs',...args],{encoding:'utf8'});

test('recorded 404-position cohort is explicit, excludes only two previous KMP-safe positions, and legacy apply remains deferred',()=>{
 const manifest=loadRecordedDualReaderPlan();
 assert.equal(manifest.mode,'dual-reader-review-only');
 assert.deepEqual(manifest.counts,knownDualReaderCounts);
 assert.equal(manifest.snapshotSha256,'77664ed5c7c3fb866ed6b3a7a595bc1e5e3d46db11e090d5975be0de1e35e1ba');
 const positions=manifest.plans.flatMap(p=>p.positions.map(item=>({id:p.id,...item})));
 assert.equal(positions.length,404);assert.equal(positions.filter(p=>p.kind==='semantic-table').length,376);
 assert.equal(positions.filter(p=>p.kind==='artboard').length,28);
 assert.equal(positions.filter(p=>p.id==='kmp').length,2);
 assert(positions.filter(p=>p.id==='kmp').every(p=>p.kind==='semantic-table'));
 const list=cli('--list');assert.equal(list.status,0,list.stderr);assert.equal(list.stdout.trim().split('\n').length,66);
 for(const id of ['sorting','segment-tree','complexity','binary-search','monotonic-stack','not-reviewed']){
  const missing=cli('--emit',id,'apply');assert.notEqual(missing.status,0);assert.equal(missing.stdout,'');
 }
 const existing=manifest.plans[0];
 assert.throws(()=>lessonBatch(existing,'apply'),/READER_COMPATIBILITY_DEFERRED/);
 // Emission only, deliberately never execute any recorded public plan.
 assert.throws(()=>dualReaderLessonBatch(existing,'apply'),/FRESH_OWNER_RECEIPT_REQUIRED/);
 const historicalApply=cli('--emit',existing.id,'apply');assert.notEqual(historicalApply.status,0);
 assert.equal(historicalApply.stdout,'');assert.match(historicalApply.stderr,/FRESH_OWNER_RECEIPT_REQUIRED/);
 assert.match(dualReaderLessonBatch(existing,'rollback'),/Rollback did not prune exact legacy overlays/);
});

test('offline synthetic overlapping lesson reviews merge by exact revision and whole/block hashes; any stale or malformed mapping fails',async()=>{
 const f=await fixture(fakeDb),options={counts:f.counts,strictKnown:false};
 const call=(snap=f.snapshot,tables=f.tableReview,boards=f.artboardReview,safe=f.safeReview)=>
  prepareDualReaderPlans(snap,tables,boards,safe,fakeDb,options);
 const original=structuredClone(f.source),result=await call(),p=result.plans[0];
 assert.equal(p.positions.length,6);
 assert.equal(p.positions.filter(x=>x.kind==='semantic-table').length,2);
 assert.equal(p.positions.filter(x=>x.kind==='artboard').length,4);
 assert.deepEqual(f.source,original);assert.equal(p.afterSha256,dualReaderHash(f.target));
 assert.equal(p.beforePgSha256,dualReaderHash(original));
 assert.equal(p.afterPgSha256,dualReaderHash(f.target));
 for(const path of boardPaths.filter(path=>path.at(-1)===2))assert.deepEqual(at(f.target,path),at(original,path));
 await assert.rejects(call([{body:original,revision:8}]),/revision differs/);
 await assert.rejects(call([{body:{...original,title:'drift'},revision:7}]),/complete source hash differs/);
 await assert.rejects(call(f.snapshot,{plans:[{...f.tableReview.plans[0],beforePgSha256:'0'.repeat(64)}]}),/source PostgreSQL hash differs/);
 await assert.rejects(call(f.snapshot,{plans:[{...f.tableReview.plans[0],afterPgSha256:'0'.repeat(64)}]}),/target PostgreSQL hash differs/);
 await assert.rejects(call(f.snapshot,{plans:[{...f.tableReview.plans[0],afterSha256:'0'.repeat(64)}]}),/complete target hash differs/);
 const tables=structuredClone(f.tableReview);tables.plans[0].positions.push(tables.plans[0].positions[0]);
 await assert.rejects(call(f.snapshot,tables),/Overlapping/);
 const wrong=structuredClone(f.artboardReview);wrong.plans[0].positions[0].path=tablePaths[0];
 await assert.rejects(call(f.snapshot,f.tableReview,wrong),/Overlapping/);
 const mismatch=structuredClone(f.artboardReview);mismatch.plans[0].positions[0].after.nodes[0].label='drift';
 await assert.rejects(call(f.snapshot,f.tableReview,mismatch),/Visual block hash differs/);
 await assert.rejects(call(f.snapshot,f.tableReview,f.artboardReview,{plans:[]}),/Unexpected exact-safe/);
 const unsafe=structuredClone(p);unsafe.positions.push(f.safeReview.plans[0].positions[0]);
 assert.throws(()=>dualReaderLessonBatch(unsafe,'apply'),/only for reviewed deferred/);
 assert.throws(()=>dualReaderLessonBatch({...p,id:'sorting'},'apply'),/protected/);
 assert.throws(()=>dualReaderLessonBatch({...p,positions:[p.positions[0],p.positions[0]]},'apply'),/Duplicate/);
 assert.throws(()=>dualReaderLessonBatch({...p,positions:[{...p.positions[0],path:['sections',80,'blocks',0]}]},'apply'),/Invalid visual position/);
});

test('synthetic v154 owner batch installs both reader views atomically, rejects stale/fingerprint/draft/overlay failures and exact rollback prunes all mappings',async()=>{
 trace('initialize database');
 const db=await dualReaderDatabase({actors:[fixtureActor]});
 trace('combined schema ready');
 try{
  const f=await fixture(db),positions=f.plan.positions.filter(p=>p.before.type==='table'||planGraphHeight(p.before).kind!=='padded');
  const target=replace(f.source,positions);
  const p={...f.plan,positions,afterSha256:dualReaderHash(target),afterPgSha256:await pgBodyHash(db,target)};
  f.target=target;
  const apply=dualReaderLessonBatch(p,'apply'),rollback=dualReaderLessonBatch(p,'rollback');
  trace('fixture and SQL ready');
  const id=p.id;
  await db.query('insert into public.tutorial_catalog(id,body,revision,published) values($1,$2,7,true)',[id,f.source]);
  const state=async()=>({
   catalog:(await db.query('select body,revision,published from public.tutorial_catalog where id=$1',[id])).rows,
   overlays:(await db.query('select path,source_revision,source_block,canonical_block from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id])).rows,
   drafts:(await db.query('select body,revision,base_revision from public.tutorial_drafts where tutorial_id=$1 order by editor_id',[id])).rows,
   history:(await db.query('select revision,actor_id,previous_body,new_body from public.tutorial_changes where tutorial_id=$1 order by revision',[id])).rows
  });
  const fail=async(statement,pattern)=>{
   const before=await state();
   await assert.rejects(db.exec(statement),pattern);
   await db.exec('rollback');
   assert.deepEqual(await state(),before);
  };
  const before=await state();
  trace('source inserted, checking fingerprints');
  for(const [signature,hash] of DUAL_READER_FINGERPRINTS){
   const {rows}=await db.query('select md5(pg_get_functiondef($1::regprocedure)) as hash',[signature]);
   assert.equal(rows[0].hash,hash,signature);
  }
  trace('fingerprints matched; negative guards');
  await fail(dualReaderLessonBatch({...p,revision:8},'apply'),/revision differs/);
  await fail(dualReaderLessonBatch({...p,beforePgSha256:'0'.repeat(64)},'apply'),/revision differs/);
  await fail(dualReaderLessonBatch({...p,afterPgSha256:'0'.repeat(64)},'apply'),/full lesson target differs/);
  await db.query('insert into public.tutorial_drafts(tutorial_id,editor_id,body,revision,base_revision) values($1,$2,$3,1,7)',[id,fixtureActor,f.source]);
  await fail(apply,/active draft/);
  await db.query('delete from public.tutorial_drafts where tutorial_id=$1',[id]);
  await db.exec('alter table public.tutorial_catalog disable trigger tutorial_publication_check');
  await fail(apply,/publication trigger required/);
  await db.exec('alter table public.tutorial_catalog enable trigger tutorial_publication_check');
  const originalReader=(await db.query("select pg_get_functiondef('public.get_tutorials()'::regprocedure) as definition")).rows[0].definition;
  await db.exec(originalReader.replace('begin\n','begin\n -- synthetic fingerprint drift\n'));
  await fail(apply,/reader\/gate fingerprint required/);
  await db.exec(originalReader);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[fixtureActor]);
  await fail(apply,/unimpersonated reviewed catalog owner/);
  await db.query("select set_config('request.jwt.claim.sub','',false)");
  const first=p.positions[0],stringPath=first.path.map(String);
  await db.query('insert into study_private.tutorial_reader_legacy_blocks(tutorial_id,path,source_revision,source_block,canonical_block) values($1,$2,7,$3,$4)',
   [id,stringPath,first.before,first.after]);
  await fail(apply,/Existing legacy overlay count differs/);
  await db.query('delete from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1',[id]);
  assert.deepEqual(await state(),before);

  trace('negative guards passed; apply');
  await db.exec(apply);
  trace('applied, checking overlays and RPC views');
  const converted=await state();
  assert.deepEqual(converted.catalog,[{body:f.target,revision:8,published:true}]);
  assert.equal(converted.overlays.length,p.positions.length);
  for(const row of converted.overlays){
   const match=p.positions.find(item=>item.path.map(String).join('/')===row.path.join('/'));
   assert(match);assert.equal(row.source_revision,7);
   assert.deepEqual(row.source_block,match.before);assert.deepEqual(row.canonical_block,match.after);
  }
  assert.deepEqual(converted.history,[{revision:8,actor_id:null,previous_body:f.source,new_body:f.target}]);
  await db.exec('set role anon');
  const get=async header=>{
   await db.query("select set_config('request.headers',$1,false)",[JSON.stringify(header)]);
   const list=(await db.query('select public.get_tutorials() result')).rows[0].result.filter(row=>row.body.id===id);
   const detail=(await db.query('select public.get_published_tutorial($1) result',[id])).rows[0].result;
   assert.deepEqual(list,[{revision:8,body:detail.body}]);
   assert.equal(detail.revision,8);return detail.body;
  };
  assert.deepEqual(await get({}),f.source);
  assert.deepEqual(await get({'x-erdene-tutorial-reader':'canonical-v1'}),f.target);
  await db.exec('reset role');
  await fail(apply,/revision differs/);
  const altered={...first.before,headers:['other','$x$']};
  await db.query('update study_private.tutorial_reader_legacy_blocks set source_block=$1 where tutorial_id=$2 and path=$3',[altered,id,stringPath]);
  await fail(rollback,/Exact legacy overlay mapping differs/);
  await db.query('update study_private.tutorial_reader_legacy_blocks set source_block=$1 where tutorial_id=$2 and path=$3',[first.before,id,stringPath]);
  const alteredCanonical=structuredClone(first.after);alteredCanonical.shapes[0].rows[0][0]='drift';
  await db.query('update study_private.tutorial_reader_legacy_blocks set canonical_block=$1 where tutorial_id=$2 and path=$3',
   [alteredCanonical,id,stringPath]);
  await fail(rollback,/Exact legacy overlay mapping differs/);
  await db.query('update study_private.tutorial_reader_legacy_blocks set canonical_block=$1 where tutorial_id=$2 and path=$3',
   [first.after,id,stringPath]);
  await db.query('update study_private.tutorial_reader_legacy_blocks set source_revision=6 where tutorial_id=$1 and path=$2',[id,stringPath]);
  await fail(rollback,/Exact legacy overlay mapping differs/);
  await db.query('update study_private.tutorial_reader_legacy_blocks set source_revision=7 where tutorial_id=$1 and path=$2',[id,stringPath]);
  assert.deepEqual(await state(),converted);
  trace('rollback mismatch guard passed; exact rollback');
  await db.exec(rollback);
  const restored=await state();
  assert.deepEqual(restored.catalog,[{body:f.source,revision:9,published:true}]);
  assert.deepEqual(restored.overlays,[]);
  assert.deepEqual(restored.history,[...converted.history,{revision:9,actor_id:null,previous_body:f.target,new_body:f.source}]);
  await db.exec('set role anon');
  for(const header of [{},{'x-erdene-tutorial-reader':'canonical-v1'}]){
   await db.query("select set_config('request.headers',$1,false)",[JSON.stringify(header)]);
   assert.deepEqual((await db.query('select public.get_tutorials() result')).rows[0].result.filter(row=>row.body.id===id),[{revision:9,body:f.source}]);
  }
  await db.exec('reset role');
  await fail(rollback,/revision differs/);

  // All valid padded mappings are explicitly held in this release. The
  // first valid table staging must roll back if the second is held by SQL.
  const partialSource=snapshotBody('synthetic-partial-stage-reject');
  delete partialSource.translations;
  const drawing=graph(800,200);
  partialSource.sections[0].blocks=[table,drawing];
  const partialPositions=[added(['sections',0,'blocks',0],table,asSemanticTable(table)),
   added(['sections',0,'blocks',1],drawing,planGraphHeight(drawing).document)];
  const partialTarget=replace(partialSource,partialPositions);
  const partial={id:partialSource.id,revision:11,beforeSha256:dualReaderHash(partialSource),afterSha256:dualReaderHash(partialTarget),
   beforePgSha256:await pgBodyHash(db,partialSource),afterPgSha256:await pgBodyHash(db,partialTarget),positions:partialPositions};
  await db.query('insert into public.tutorial_catalog(id,body,revision,published) values($1,$2,11,true)',[partial.id,partialSource]);
  await assert.rejects(db.exec(dualReaderLessonBatch(partial,'apply')),/PADDED_TUTORIAL_READER_CONVERSION_HELD/);
  await db.exec('rollback');
  assert.deepEqual((await db.query('select body,revision,published from public.tutorial_catalog where id=$1',[partial.id])).rows,
   [{body:partialSource,revision:11,published:true}]);
  assert.deepEqual((await db.query('select path from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1',[partial.id])).rows,[]);
  assert.deepEqual((await db.query('select revision from public.tutorial_changes where tutorial_id=$1',[partial.id])).rows,[]);
 }finally{await db.close();}
});
