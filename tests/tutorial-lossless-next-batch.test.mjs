import test from 'node:test';
import assert from 'node:assert/strict';
import {dualReaderHash} from '../tools/tutorial-dual-reader-batch.mjs';
import {bytesSha256} from '../tools/tutorial-dual-reader-rollout.mjs';
import {pgBodyHash} from '../tools/tutorial-visual-batch.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {planGraphHeight} from '../graph-height.js';
import {createNextBatchReview,emitNextBatch} from '../tools/tutorial-lossless-next-batch.mjs';
import {fixtureActor,nativeTablePublishDatabase} from './tutorial-native-table-publish-database.mjs';
import {nativeTablePublishProposalSql,nativeTablePublishRollbackSql} from '../tools/build-tutorial-native-table-publish.mjs';
import {assertLocalNativeSchema,nativePublishPatchSha256} from '../tools/tutorial-lossless-native-schema.mjs';
import {losslessLessonBatch} from '../tools/tutorial-jsonb-lossless-batch.mjs';

const id='synthetic-next-batch',rev=7,now=Date.parse('2026-12-01T17:00:00Z');
const at=delta=>new Date(now+delta).toISOString(),manifestSha256='a'.repeat(64);
const vary=['Accept','Prefer','Range','Origin','X-Erdene-Tutorial-Reader'];
const table={type:'table',headers:['Formula'],rows:[['$x^2$']],gridPresentation:{fontSizes:[{row:0,col:0,size:14}]}};
const paths=[['sections',0,'blocks',1],['translations','en','sections',0,'blocks',1]];
const pos=(path,before,after)=>({path,before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after)});
const contents=block=>[{title:'Tabular example',blocks:[{type:'p',text:'Previous paragraph'},block]}];
const rawBody=b=>JSON.stringify(b).replace('"reference":1.25','"reference":1.25000000000000001');
const canonicalReceipt=bytes=>({format:1,mode:'owner-canonical-public-response',ack:'canonical-v1',checkedAt:at(-2000),requestHeader:'canonical-v1',
 cacheControl:'no-store',vary,verifiedByOwner:true,snapshotSha256:bytesSha256(bytes)});
const detailReceipt=(bytes,id)=>({...canonicalReceipt(bytes),mode:'owner-canonical-public-detail',rpc:'get_published_tutorial',lessonId:id});
const hosted=()=>({format:1,mode:'hosted-reader-ack-probe',checkedAt:at(-60000),origin:'https://erdeneclub.com',cases:
 ['get_tutorials','get_published_tutorial'].flatMap(rpc=>['GET','POST'].flatMap(method=>['absent','wrong','canonical-v1'].map(requestMode=>
 ({rpc,method,requestMode,status:200,ack:requestMode==='canonical-v1'?'canonical-v1':'legacy',cacheControl:'no-store',vary}))))});
function approval(s){
 return {format:1,mode:'owner-approved-raw-jsonb-next-batch-pair',approvedAt:at(-100),lessonId:s.lessonId,revision:s.revision,
  beforePgSha256:s.beforePgSha256,afterPgSha256:s.afterPgSha256,reviewSha256:s.reviewSha256,positionsSha256:s.positionsSha256,receiptsSha256:s.receiptsSha256,schemaReceiptSha256:s.schemaReceiptSha256};
}
async function fixture(db,{name=id,padded=false,oldRevision=rev,newRevision=oldRevision,change}={}){
 const source=padded?{type:'diagram',kind:'graph',nodes:[{id:'A',label:'A',x:20,y:30}],edges:[],artboard:{width:800,height:320}}:table;
 const native=padded?planGraphHeight(source).document:asSemanticTable(source);
 const before={id:name,title:'Synthetic review',summary:'Private-free public fixture',level:'Beginner',levelKey:'beginner',order:904,reference:1.25,
  category:'Test',related:[],prerequisiteIds:[],sections:contents(source),translations:{en:{title:'EN',summary:'Example',sections:contents(source)}}};
 const after={...before,sections:contents(native),translations:{en:{...before.translations.en,sections:contents(native)}}};
 const current=structuredClone(before);change?.(current);
 const list=(b,rev)=>Buffer.from('[{"revision":'+rev+',"body":'+rawBody(b)+'}]');
 const historicalSnapshot=list(before,oldRevision),freshSnapshot=list(current,newRevision);
 const rawDetail=Buffer.from('{"revision":'+newRevision+',"body":'+rawBody(current)+',"updatedAt":"'+at(-24000)+'"}');
 const plan={id:name,revision:oldRevision,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after),
  beforePgSha256:await pgBodyHash(db,before),afterPgSha256:await pgBodyHash(db,after),positions:paths.map(p=>pos(p,source,native))};
 const {rows:[r]}=await db.query("select encode(sha256(convert_to($1::jsonb::text,'UTF8')),'hex') sha",[rawBody(current)]);
 return {db,lessonId:name,manifest:{mode:'dual-reader-review-only',snapshotSha256:bytesSha256(historicalSnapshot),plans:[plan]},manifestSha256,
  now,historicalSnapshot,freshSnapshot,rawDetail,metadataReceipt:{format:1,mode:'owner-metadata-preflight',checkedAt:at(-2500),historicalManifestSha256:manifestSha256,
   rows:[{id:name,revision:newRevision,published:true,hasActiveDraft:false,pgBodySha256:r.sha}]},
  schemaReceipt:{...await assertLocalNativeSchema(db),checkedAt:at(-4000)},hostedReceipt:hosted(),canonicalReceipt:canonicalReceipt(freshSnapshot),detailReceipt:detailReceipt(rawDetail,name)};
}

test('bounded next-batch review and a separately approved pair are source-, placement-, receipt- and revision-bound',async t=>{
 const db=await nativeTablePublishDatabase({actors:[fixtureActor]});
 try{
  // Model the actual reviewed production ACL order after #444, without
  // changing the set of privileges. Every emitted direction below must run
  // on this alternative exact order (and the schema rollback/reinstall).
  await db.exec('revoke execute on function public.admin_tutorial_document(text) from authenticated;grant execute on function public.admin_tutorial_document(text) to authenticated;');
  const actualDocument=(await assertLocalNativeSchema(db)).routines.find(r=>r.signature==='public.admin_tutorial_document(text)');
  assert.equal(actualDocument.acl,'{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}');
  const args=await fixture(db),{plan,summary}=await createNextBatchReview(args),ok=approval(summary);
  await t.test('body-free review, immutable approval and exact public forward/rollback on a synthetic lesson',async()=>{
   assert.equal(summary.positionsSha256,dualReaderHash(summary.positions));assert.equal(summary.positions.length,2);
   assert.equal(summary.schemaProfile,'native-table-publish');
   assert.equal(summary.schemaPatchSha256,nativePublishPatchSha256);
   assert.equal(summary.schemaReceiptSha256,dualReaderHash(args.schemaReceipt));
   assert(summary.positions.every(p=>p.nativeInversePgSha256===p.sourcePgSha256));
   assert.equal(summary.canonicalDetailSnapshotSha256,bytesSha256(args.rawDetail));
   assert(!JSON.stringify(summary).includes(table.rows[0][0]));assert(!JSON.stringify(summary).includes('Previous paragraph'));
   await assert.rejects(emitNextBatch(args),/approval/);
   for(const key of ['beforePgSha256','afterPgSha256','positionsSha256','receiptsSha256','schemaReceiptSha256','reviewSha256'])
    await assert.rejects(emitNextBatch({...args,approval:{...ok,[key]:'f'.repeat(64)}}),/approval/);
   await assert.rejects(emitNextBatch({...args,approval:{...ok,revision:rev+1}}),/approval/);
   await assert.rejects(emitNextBatch({...args,approval:{...ok,approvedAt:at(-3000)}}),/predates/);
   await assert.rejects(emitNextBatch({...args,approval:ok,direction:'apply'}),/together/);
   const refreshed={...args,detailReceipt:{...args.detailReceipt,checkedAt:at(-500)}};
   await assert.rejects(emitNextBatch({...refreshed,approval:ok}),/approval/);
   const pair=await emitNextBatch({...args,approval:ok});
   for(const [sql,h] of [[pair.applySql,pair.applySha256],[pair.rollbackSql,pair.rollbackSha256]]){
    assert.equal(bytesSha256(sql),h);assert(sql.includes(summary.reviewSha256));assert(sql.includes(dualReaderHash(ok)));
    assert(sql.includes(summary.positionsSha256));assert(sql.includes(summary.receiptsSha256));
   }
   assert.notEqual(pair.applySha256,pair.rollbackSha256);
   const historical=losslessLessonBatch(plan,'apply',{schemaProfile:'dual-reader-v154'});
   assert.equal(historical,losslessLessonBatch(plan,'apply'));
   assert.throws(()=>losslessLessonBatch(plan,'apply',{schemaProfile:'unknown'}),/Unknown lossless schema profile/);
   await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2::jsonb,$3,true)',[id,plan.beforeBodyText,rev]);
   const row=async()=>(await db.query('select body::text body,revision from tutorial_catalog where id=$1',[id])).rows[0];
   const effects=async()=>(await db.query(`select
    (select count(*)::int from tutorial_changes where tutorial_id=$1) history,
    (select count(*)::int from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1) overlays`,[id])).rows[0];
   const failed=async(sql,message)=>{await assert.rejects(db.exec(sql),message);await db.exec('rollback');};
   // The same new pair rejects BOTH directions under v154 before reading
   // the lesson revision. The historical compiler still has its original gate.
   await db.exec(nativeTablePublishRollbackSql());
   for(const sql of [pair.applySql,pair.rollbackSql])await failed(sql,/native-table publication schema required/);
   assert.deepEqual(await row(),{body:plan.beforeBodyText,revision:rev});assert.deepEqual(await effects(),{history:0,overlays:0});
   await db.exec(historical);
   await db.exec(losslessLessonBatch(plan,'rollback',{schemaProfile:'dual-reader-v154'}));
   assert.deepEqual(await row(),{body:plan.beforeBodyText,revision:rev+2});assert.deepEqual(await effects(),{history:2,overlays:0});
   // Use a fresh synthetic source state for the independent new-schema replay.
   await db.query('delete from tutorial_changes where tutorial_id=$1',[id]);
   await db.query('update tutorial_catalog set revision=$2 where id=$1',[id,rev]);
   await db.exec(nativeTablePublishProposalSql());
   await failed(historical,/v154 reader\/gate fingerprint required/);
   await db.exec('grant execute on function study_private.project_tutorial_native_semantic_table(jsonb) to authenticated');
   await failed(pair.applySql,/native-table publication schema required/);
   await db.exec('revoke execute on function study_private.project_tutorial_native_semantic_table(jsonb) from authenticated');
   assert.deepEqual(await effects(),{history:0,overlays:0});
   // JSONB numeric equality admits 0.00 as a style-map coordinate. The
   // new projector reconstructs 0, so even an internally hash-consistent
   // raw plan for that source must fail the SQL inverse check before staging.
   const scaled=structuredClone(plan),scale=text=>text.replaceAll('"row": 0','"row": 0.00');
   scaled.beforeBodyText=scale(scaled.beforeBodyText);scaled.beforePgSha256=bytesSha256(scaled.beforeBodyText);
   assert.notEqual(scaled.beforePgSha256,plan.beforePgSha256);
   for(const p of scaled.positions){p.sourcePgText=scale(p.sourcePgText);p.sourcePgSha256=bytesSha256(p.sourcePgText);}
   await db.query('update tutorial_catalog set body=$2::jsonb where id=$1',[id,scaled.beforeBodyText]);
   await failed(losslessLessonBatch(scaled,'apply',{schemaProfile:'native-table-publish'}),/Exact native-table inverse required/);
   assert.deepEqual(await row(),{body:scaled.beforeBodyText,revision:rev});assert.deepEqual(await effects(),{history:0,overlays:0});
   await db.query('update tutorial_catalog set body=$2::jsonb where id=$1',[id,plan.beforeBodyText]);
   await db.query('insert into tutorial_drafts(tutorial_id,editor_id,body,base_revision,revision) values($1,$2,$3::jsonb,$4,1)',[id,fixtureActor,plan.beforeBodyText,rev]);
   await assert.rejects(db.exec(pair.applySql),/active draft/);await db.exec('rollback');
   assert.deepEqual(await row(),{body:plan.beforeBodyText,revision:rev});
   await db.query('delete from tutorial_drafts where tutorial_id=$1',[id]);
   await db.exec(pair.applySql);assert.deepEqual(await row(),{body:plan.afterBodyText,revision:rev+1});
   await assert.rejects(db.exec(pair.applySql),/revision differs/);await db.exec('rollback');
   await db.exec('alter function public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid) set search_path=public');
   await failed(pair.rollbackSql,/native-table publication schema required/);
   assert.deepEqual(await row(),{body:plan.afterBodyText,revision:rev+1});assert.deepEqual(await effects(),{history:1,overlays:2});
   await db.exec(`alter function public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid) set search_path=''`);
   await db.exec(pair.rollbackSql);assert.deepEqual(await row(),{body:plan.beforeBodyText,revision:rev+2});
   const {rows:[{count}]}=await db.query('select count(*)::int count from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1',[id]);
   assert.equal(count,0);assert.deepEqual(await effects(),{history:2,overlays:0});
   assert.deepEqual((await assertLocalNativeSchema(db)).routines,args.schemaReceipt.routines);
  });
  await t.test('malformed/duplicate/mismatched raw reads, receipts and stale metadata cannot emit',async()=>{
   const oldApproval={...ok};delete oldApproval.schemaReceiptSha256;
   await assert.rejects(emitNextBatch({...args,approval:oldApproval}),/approval/);
   const refreshedSchema={...args.schemaReceipt,checkedAt:at(-3500)};
   await assert.rejects(emitNextBatch({...args,schemaReceipt:refreshedSchema,approval:ok}),/approval/);
   const check=input=>assert.rejects(createNextBatchReview({...args,...input}));
   await check({schemaReceipt:undefined});
   for(const invalid of [{patchSha256:'f'.repeat(64)},{patchSha256:'2814b3adf17efa6330c7a5fb77249f3f3bbaf216116dd8c1d0a0651849c9b556'},{checkedAt:at(-1)},{routines:args.schemaReceipt.routines.slice(1)}])
    await check({schemaReceipt:{...args.schemaReceipt,...invalid}});
   for(const raw of [Buffer.from('null'),Buffer.from('{"body":'),Buffer.from('{"revision":7,'+args.rawDetail.toString().slice(1)),
    Buffer.from(args.rawDetail.toString().replace('1.25000000000000001','1.25')),Buffer.from(args.rawDetail.toString().replace('"revision":7','"revision":8'))])
    await check({rawDetail:raw,detailReceipt:detailReceipt(raw,id)});
   for(const raw of [Buffer.from(args.freshSnapshot.toString().replace('[{"revision":7','[{"revision":7,"revision":7')),
    Buffer.from('['+args.freshSnapshot.toString().slice(1,-1)+','+args.freshSnapshot.toString().slice(1,-1)+']')])
    await check({freshSnapshot:raw,canonicalReceipt:canonicalReceipt(raw)});
   for(const bad of [{ack:'legacy'},{cacheControl:'public'},{vary:['Origin']},{verifiedByOwner:false},{lessonId:'another'},{checkedAt:at(-61000)}])
    await check({detailReceipt:{...args.detailReceipt,...bad}});
   await check({metadataReceipt:{...args.metadataReceipt,checkedAt:at(-2*86400000)}});
   await check({metadataReceipt:{...args.metadataReceipt,rows:[args.metadataReceipt.rows[0],args.metadataReceipt.rows[0]]}});
   await check({hostedReceipt:{...hosted(),cases:hosted().cases.slice(1)}});
   const duplicate=structuredClone(args.manifest);duplicate.plans[0].positions[1]=duplicate.plans[0].positions[0];
   await check({manifest:duplicate});
  });
  await t.test('completed pilot, protected, padded, moved, excessive-size and unapproved drift stay held',async()=>{
   for(const name of ['string-hashing','sorting','segment-tree','complexity','binary-search','monotonic-stack'])
    await assert.rejects(createNextBatchReview(await fixture(db,{name})));
   await assert.rejects(createNextBatchReview(await fixture(db,{padded:true})));
   await assert.rejects(createNextBatchReview({...args,maxPositions:1}));
   await assert.rejects(createNextBatchReview({...args,maxPositions:9}));
   const moved=await fixture(db,{change:b=>b.sections[0].blocks.unshift({type:'p',text:'New predecessor'})});
   await assert.rejects(createNextBatchReview(moved));
   const unsafe=await fixture(db,{name:'kmp',oldRevision:14,newRevision:15,change:b=>b.sections[0].blocks.unshift({type:'p',text:'Moved mapping'})});
   await assert.rejects(createNextBatchReview({...unsafe,allowKmpRereview:true}));
   const rereview=await fixture(db,{name:'kmp',oldRevision:14,newRevision:15,change:b=>{b.summary='Unrelated updated summary';}});
   await assert.rejects(createNextBatchReview(rereview));
   const kmp=await createNextBatchReview({...rereview,allowKmpRereview:true});
   assert.equal(kmp.summary.sourceState,'explicit-kmp-rereview');assert.equal(kmp.summary.revision,15);
  });
 }finally{await db.close();}
});
