// Review/report only. Runs exclusively against supplied public response bytes,
// owner metadata receipt and an isolated local PostgreSQL engine. Never emits
// migration SQL, reads private draft content, or infers a fresh authorization.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {planGraphHeight} from '../graph-height.js';
import {loadRecordedDualReaderPlan,dualReaderHash} from './tutorial-dual-reader-batch.mjs';
import {bytesSha256,validateOwnerMetadataReceipt,validateCanonicalPublicReceipt} from './tutorial-dual-reader-rollout.mjs';
import {createRawLessonReview,rawPublicSnapshotRows,pgJsonbAt,pgJsonbSet,prepareLosslessLessonPlan,rawVisualContext} from './tutorial-jsonb-reconciliation.mjs';
import {hasUniqueRawVisualContext} from './tutorial-lossless-unique-context.mjs';
const square=JSON.parse(fs.readFileSync(new URL('../audit/tutorial-reader-compatibility/legacy-safe-artboard.json',import.meta.url))).plans.find(p=>p.id==='kmp');
const sha=bytesSha256;
const isPad=p=>p.before.type==='diagram'&&planGraphHeight(p.before).kind==='padded';
const removeHeight=async(db,text)=>(await db.query("select ($1::text::jsonb #- '{artboard,heightUnits}')::text result",[text])).rows[0].result;
async function numberStats(db,text){
 const {rows:[r]}=await db.query(`with recursive leaves(v) as(select $1::text::jsonb union all
  select child.v from leaves l cross join lateral(
   select value v from jsonb_each(case when jsonb_typeof(l.v)='object' then l.v else '{}'::jsonb end)
   union all select value from jsonb_array_elements(case when jsonb_typeof(l.v)='array' then l.v else '[]'::jsonb end)
   ) child) select count(*)::int total,count(*) filter(where scale(v::text::numeric)>0)::int scaled
   from leaves where jsonb_typeof(v)='number'`,[text]);
 return r;
}
async function inverseProof(db,plan){
 let inverse=plan.afterBodyText;
 for(const p of [...plan.positions].reverse()){
  assert.equal(await pgJsonbAt(db,inverse,p.path),p.canonicalPgText);
  inverse=await pgJsonbSet(db,inverse,p.path,p.sourcePgText);
 }
 assert.equal(inverse,plan.beforeBodyText);assert.equal(sha(inverse),plan.beforePgSha256);
}
async function artboardProof(db,plan){
 const art=plan.positions.filter(p=>p.kind==='artboard');
 const summaries=[];
 for(const p of art){
  // Removing only the newly added key proves every other number, coordinate,
  // dimension, label, style, and metadata token remains exact PG JSONB text.
  assert.equal(await removeHeight(db,p.canonicalPgText),p.sourcePgText);
  const before=await numberStats(db,p.sourcePgText),after=await numberStats(db,p.canonicalPgText);
  assert.equal(after.total,before.total+1);
  assert.deepEqual(await rawVisualContext(db,plan.beforeBodyText,p.path),p.context);
  summaries.push({path:p.path,sourcePgSha256:p.sourcePgSha256,canonicalPgSha256:p.canonicalPgSha256,
   contextSha256:p.contextSha256,oldNumericTokens:before.total,oldScaledNumericTokens:before.scaled,removeHeightExactlyRestoresSource:true});
 }
 await inverseProof(db,plan);
 return summaries;
}
async function main(){
 const [hist,fresh,meta,receipt]=process.argv.slice(2);if(!receipt)throw Error('Usage: historical.public.json canonical.public.raw.json owner.metadata.json canonical.receipt.json');
 const historicalSnapshot=fs.readFileSync(hist),freshSnapshot=fs.readFileSync(fresh),metadataReceipt=JSON.parse(fs.readFileSync(meta)),canonicalReceipt=JSON.parse(fs.readFileSync(receipt));
 const manifest=loadRecordedDualReaderPlan(),db=new PGlite();
 try{
  // Actual candidate comparisons below require current owner metadata matching
  // the supplied raw public response; advancement since these receipts is not
  // covered by this audit or treated as permission to execute anything.
  const metadata=validateOwnerMetadataReceipt(metadataReceipt,manifest);validateCanonicalPublicReceipt(canonicalReceipt,freshSnapshot);
  const history=await rawPublicSnapshotRows(db,historicalSnapshot,manifest.snapshotSha256),current=await rawPublicSnapshotRows(db,freshSnapshot,canonicalReceipt.snapshotSha256);
  const artLessons=manifest.plans.filter(p=>p.positions.some(x=>x.before.type==='diagram'));
  let padded=0;for(const l of artLessons)for(const p of l.positions.filter(isPad)){
   padded++;
   await assert.rejects(prepareLosslessLessonPlan(db,history.get(l.id).bodyText,{id:l.id,revision:l.revision,positions:[p]}),/padded/);
  }
  assert.equal(padded,14);
  // First-cohort policy holds the entire lesson for any padded position or
  // more than eight positions. Every artboard-containing lesson is held; do
  // not expose any private draft status for these held lessons.
  assert(artLessons.every(l=>l.positions.some(isPad)||l.positions.length>8));
  const evidence=[];
  for(const lessonId of ['geometry','lazy-segment-tree']){
   if(!metadata.get(lessonId)?.published||metadata.get(lessonId)?.hasActiveDraft)continue;
   const r=await createRawLessonReview({db,manifest,historicalSnapshot,freshSnapshot,metadataReceipt,canonicalReceipt,lessonId});
   assert(r.plan&&r.state==='raw-source-exact');const p=r.plan;
   assert.equal(p.beforePgSha256,metadata.get(lessonId).pgBodySha256);
   const positions=await artboardProof(db,p);
   evidence.push({lessonId,reviewedRevision:r.revision,rawBeforePgSha256:p.beforePgSha256,rawAfterPgSha256:p.afterPgSha256,
    totalIndividuallyExactPositions:p.positions.length,heldReason:lessonId==='geometry'?'whole-lesson-padding-held':'whole-lesson-over-eight-position-cap',
    positions,fullBodyInverseExact:true});
  }
  const lessonId='kmp',baseline=history.get(lessonId),freshKmp=current.get(lessonId);let kmp=null;
  if(metadata.get(lessonId)?.published&&!metadata.get(lessonId)?.hasActiveDraft){
   assert.equal(baseline.revision,14);assert.equal(baseline.pgBodySha256,square.beforePgSha256);
   assert.equal(freshKmp.revision,15);assert.equal(freshKmp.pgBodySha256,square.afterPgSha256);
   let derived=baseline.bodyText;
   for(const p of square.positions){
    const source=await pgJsonbAt(db,derived,p.path),target=await pgJsonbAt(db,freshKmp.bodyText,p.path);
    assert.equal(await removeHeight(db,target),source);assert.equal(await pgJsonbAt(db,target,['artboard','heightUnits']),'100');
    derived=await pgJsonbSet(db,derived,p.path,target);
   }
   assert.equal(derived,freshKmp.bodyText);
   const r=await createRawLessonReview({db,manifest,historicalSnapshot,freshSnapshot,metadataReceipt,canonicalReceipt,lessonId});
   assert(r.plan&&r.state==='raw-source-drift');assert.equal(r.plan.positions.length,2);assert.equal(r.plan.beforePgSha256,freshKmp.pgBodySha256);
   const positions=[];
   for(const p of r.plan.positions){
    assert.equal(p.kind,'semantic-table');assert.deepEqual(await rawVisualContext(db,baseline.bodyText,p.path),p.context);
    assert(await hasUniqueRawVisualContext(db,baseline.bodyText,p.path));assert(await hasUniqueRawVisualContext(db,freshKmp.bodyText,p.path));
    positions.push({path:p.path,sourcePgSha256:p.sourcePgSha256,canonicalPgSha256:p.canonicalPgSha256,contextSha256:p.contextSha256,uniqueSameEditionHistoricalAndFresh:true});
   }
   await inverseProof(db,r.plan);
   kmp={status:'optional-exact-fresh-re-review-only',historicalRevision:14,reviewedRevision:15,previousSquareOnlyDeltaExactlyProven:true,
    rawBeforePgSha256:r.plan.beforePgSha256,rawAfterPgSha256:r.plan.afterPgSha256,positions,fullBodyInverseExact:true};
  }
  console.log(JSON.stringify({format:1,mode:'independent-lossless-artboard-and-kmp-review-only',historicalSnapshotSha256:manifest.snapshotSha256,
   canonicalSnapshotSha256:canonicalReceipt.snapshotSha256,ownerEvidenceCheckedAt:metadataReceipt.checkedAt,
   artboardCohort:{allHistoricalArtboardLessons:artLessons.length,paddedPositionsIndividuallyRejected:padded,eligibleFirstCohortLessons:0},
   heldExamples:evidence,kmp,privacy:'No receipt rows, disclosure of draft existence identifiers, or content bodies. No migration SQL. Re-review only for these exact historical receipts.'},null,2));
 }finally{await db.close();}
}
await main();
