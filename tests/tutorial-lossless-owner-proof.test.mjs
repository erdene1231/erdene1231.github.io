import test from 'node:test';
import assert from 'node:assert/strict';
import {dualReaderDatabase,fixtureActor} from './tutorial-dual-reader-database.mjs';
import {installNativeTablePublish} from './tutorial-native-table-publish-database.mjs';
import {nativePublishPatchSha256} from '../tools/tutorial-lossless-native-schema.mjs';
import {dualReaderHash,losslessLessonBatch} from '../tools/tutorial-jsonb-lossless-batch.mjs';
import {prepareLosslessLessonPlan} from '../tools/tutorial-jsonb-reconciliation.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {ownerBatchProofQuery,ownerVisibilityQuery,verifyOwnerBatchProof} from '../tools/tutorial-lossless-owner-proof.mjs';

const id='synthetic-next-owner-proof',revision=7,copy=structuredClone;
const table={type:'table',headers:['A','$n$'],rows:[['$x$','3']]};
const doc=()=>({id,title:'Disposable next-batch owner proof',category:'Synthetic',summary:'Only fixture',levelKey:'beginner',order:4,
 sections:[{title:'MN',blocks:[table]}],translations:{en:{title:'Fixture EN',sections:[{title:'EN',blocks:[copy(table)]}]}}});
const paths=[['sections',0,'blocks',0],['translations','en','sections',0,'blocks',0]];
const at=(body,path)=>path.reduce((v,k)=>v[k],body);
const reviewed=body=>({id,revision,positions:paths.map(path=>{const before=at(body,path),after=asSemanticTable(before);return {path,before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after)};})});
const summaryFor=plan=>{
 const positions=plan.positions.map(({path,kind,sourcePgSha256,canonicalPgSha256,contextSha256})=>({path,kind,sourcePgSha256,canonicalPgSha256,contextSha256,nativeInversePgSha256:sourcePgSha256}));
 const s={format:1,mode:'raw-jsonb-next-batch-review-only',lessonId:id,revision,schemaProfile:'native-table-publish',schemaPatchSha256:nativePublishPatchSha256,schemaReceiptSha256:'a'.repeat(64),beforePgSha256:plan.beforePgSha256,
  afterPgSha256:plan.afterPgSha256,positions,positionsSha256:dualReaderHash(positions)};
 return {...s,reviewSha256:dualReaderHash(s)};
};

test('owner metadata SELECT verifies exact preflight, apply and rollback history/overlays and fails closed without any body result',async()=>{
 const db=await dualReaderDatabase({actors:[fixtureActor]});
 try{
  const body=doc(),plan=await prepareLosslessLessonPlan(db,JSON.stringify(body),reviewed(body)),review=summaryFor(plan);
  await db.query('insert into public.tutorial_catalog(id,body,revision,published) values($1,$2::jsonb,$3,true)',[id,JSON.stringify(body),revision]);
  async function readProof(phase){
   const sql=ownerBatchProofQuery(review,phase);
   assert.match(sql,/^-- Read-only/);assert(!/\b(insert|update|delete|alter|drop|grant)\b/i.test(sql));
   await db.exec('begin read only');try{return (await db.query(sql)).rows[0].receipt;}finally{await db.exec('rollback');}
  }
  function verify(proof,phase){return verifyOwnerBatchProof({review,proof,phase});}
  const hiddenId='synthetic-hidden-next-proof';
  const hiddenBody={...doc(),id:hiddenId,title:'Hidden body never selected',order:9};
  await db.query('insert into public.tutorial_catalog(id,body,revision,published) values($1,$2::jsonb,1,false)',[hiddenId,JSON.stringify(hiddenBody)]);
  const visibility=async phase=>{
   await db.exec('begin read only');try{return (await db.query(ownerVisibilityQuery(review,phase))).rows[0].receipt;}finally{await db.exec('rollback');}
  };
  const oldProof=await readProof('preflight');assert.equal(oldProof.currentSchemaExact,false);assert.throws(()=>verify(oldProof,'preflight'),/exact native-publish schema/);
  assert.equal((await visibility('preapply')).verifiedByOwner,false);
  await installNativeTablePublish(db);
  const visibleBefore=await visibility('preapply');
  assert.equal(visibleBefore.verifiedByOwner,true);assert(visibleBefore.publishedIds.includes(id));assert(!visibleBefore.publishedIds.includes(hiddenId));assert(visibleBefore.hiddenIds.includes(hiddenId));
  assert(!JSON.stringify(visibleBefore).includes(hiddenBody.title));
  const pre=await readProof('preflight');
  assert.equal(verify(pre,'preflight').historyCount,0);assert.equal(verify(pre,'preflight').overlayCount,0);
  assert(!JSON.stringify(pre).includes(body.title));assert(!JSON.stringify(pre).includes(table.rows[0][0]));
  await db.exec(losslessLessonBatch(plan,'apply',{schemaProfile:'native-table-publish'}));
  const applied=await readProof('apply'),a=verify(applied,'apply');
  assert.equal(a.revision,revision+1);assert.equal(a.pgBodySha256,plan.afterPgSha256);assert.equal(a.historyCount,1);assert.equal(a.overlayCount,2);
  const visibleAfter=await visibility('apply');assert.deepEqual(visibleAfter.publishedIds,visibleBefore.publishedIds);assert.deepEqual(visibleAfter.hiddenIds,visibleBefore.hiddenIds);
  assert(!JSON.stringify(applied).includes(body.title));assert(!JSON.stringify(applied).includes(table.rows[0][0]));
  // Wrong actor, stale revision/scale-derived hash, partial history, wrong block
  // digest, extra receipt data, draft existence and impersonation all fail shut.
  for(const mutate of [p=>p.history[0].actorIsNull=false,p=>p.history[0].previousPgSha256='f'.repeat(64),p=>p.history.push(copy(p.history[0])),
   p=>p.overlays.pop(),p=>p.overlays[0].sourceRevision++,p=>p.overlays[0].canonicalPgSha256='f'.repeat(64),p=>p.current.revision++,
   p=>p.current.pgBodySha256='f'.repeat(64),p=>p.current.published=false,p=>p.hasActiveDraft=true,p=>p.unimpersonatedOwner=false,p=>p.currentSchemaExact=false,p=>p.schemaReceiptSha256='f'.repeat(64),
   p=>p.checkedAt='2020-01-01T00:00:00Z',p=>p.body={}]){
   const bad=copy(applied);mutate(bad);assert.throws(()=>verify(bad,'apply'));
  }
  assert.throws(()=>verify(applied,'rollback'));
  await db.exec(losslessLessonBatch(plan,'rollback',{schemaProfile:'native-table-publish'}));
  const rolled=await readProof('rollback'),r=verify(rolled,'rollback');
  assert.equal(r.revision,revision+2);assert.equal(r.pgBodySha256,plan.beforePgSha256);assert.equal(r.historyCount,2);assert.equal(r.overlayCount,0);
  const visibleRollback=await visibility('rollback');assert.deepEqual(visibleRollback.publishedIds,visibleBefore.publishedIds);assert.deepEqual(visibleRollback.hiddenIds,visibleBefore.hiddenIds);
  assert.throws(()=>verify(rolled,'apply'));
  // Hidden/missing current body hash never disclosed, and cannot verify.
  await db.query('update public.tutorial_catalog set published=false where id=$1',[id]);
  const hidden=await readProof('rollback');assert.equal(hidden.current.pgBodySha256,null);assert.throws(()=>verify(hidden,'rollback'));
  const forged={...review,positions:[...review.positions,review.positions[0]]};assert.throws(()=>ownerBatchProofQuery(forged,'apply'));
  assert.throws(()=>ownerBatchProofQuery({...review,lessonId:'sorting'},'apply'));
 }finally{await db.close();}
});
