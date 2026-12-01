// Offline-only next-batch review. Receipts are supplied by the catalog owner;
// no production connection, draft body, or SQL emitter is needed here.
// Rank whole reviewed lessons, never hunt for moved blocks or emit partial
// plans. The final owner-side transaction must still check zero overlays.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {nativeTablePublishDatabase} from '../tests/tutorial-native-table-publish-database.mjs';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {planGraphHeight} from '../graph-height.js';
import {validateTutorial} from '../tutorial-model.js';
import {dualReaderHash,recordedDualReaderPlanSha256,loadRecordedDualReaderPlan} from './tutorial-dual-reader-batch.mjs';
import {protectedIds} from './tutorial-visual-batch.mjs';
import {validateCanonicalPublicReceipt,validateHostedReaderAck,validateOwnerMetadataReceipt} from './tutorial-dual-reader-rollout.mjs';
import {rawPublicSnapshotRows,reviewRawLessonFromVerifiedRows} from './tutorial-jsonb-reconciliation.mjs';
import {hasUniqueRawVisualContext} from './tutorial-lossless-unique-context.mjs';
import {assertLocalNativeSchema,validateNativeSchemaReceipt} from './tutorial-lossless-native-schema.mjs';

export const maxLosslessPositions=8;
export const completedPilotLessonId='string-hashing';
const completedPilotRevision=7;
const completedPilotPgSha256='d40807a9e76110058bf2c12949acccf1b1d391a27398911684972d4ae8d1604f';
// This is a post-pilot rollout, not another pre-pilot dry run. Pin both raw
// list/current owner metadata to the verified published target. If the pilot
// was edited later, a separate fresh proof must precede any next cohort.
export function assertCompletedPilotAnchor(metadata,current){
 const row=metadata.get(completedPilotLessonId),raw=current.get(completedPilotLessonId);
 if(!row?.published||row.revision!==completedPilotRevision||row.pgBodySha256!==completedPilotPgSha256||
    raw?.revision!==completedPilotRevision||raw.pgBodySha256!==completedPilotPgSha256)
  throw Error('Fresh metadata and canonical list must prove the exact completed pilot target; pre-pilot or changed pilot is held.');
}
const isPadded=p=>p.before?.type==='diagram'&&planGraphHeight(p.before).kind==='padded';
const totalPositions=plans=>plans.reduce((n,p)=>n+p.positions.length,0);
const increment=(counts,reason,n)=>{
 const bucket=counts[reason]??={lessons:0,positions:0};bucket.lessons++;bucket.positions+=n;
};

async function openCohort({db,manifest,historicalSnapshot,freshSnapshot,metadataReceipt,canonicalReceipt,hostedReceipt,schemaReceipt,
 manifestSha256=recordedDualReaderPlanSha256,now=Date.now(),maxPositions=maxLosslessPositions,allowKmpRereview=false}){
 if(!Number.isInteger(maxPositions)||maxPositions<1||maxPositions>maxLosslessPositions||typeof allowKmpRereview!=='boolean')
  throw Error('Next-batch policy permits only a bounded whole lesson of 1–8 reviewed positions and explicit KMP opt-in.');
 if(manifestSha256===recordedDualReaderPlanSha256&&dualReaderHash(manifest)!==dualReaderHash(loadRecordedDualReaderPlan()))
  throw Error('The pinned historical review manifest content differs.');
 validateHostedReaderAck(hostedReceipt,{now});
 const metadata=validateOwnerMetadataReceipt(metadataReceipt,manifest,{manifestSha256,now});
 validateCanonicalPublicReceipt(canonicalReceipt,freshSnapshot,{now});
 if([metadataReceipt,canonicalReceipt].some(r=>Date.parse(r.checkedAt)<Date.parse(hostedReceipt.checkedAt)))
  throw Error('Fresh post-hosted-ack metadata and canonical list receipts are required.');
 // Owner schema evidence must already establish the exact native publication
 // contract when the current public/metadata evidence is taken. A locally
 // installed *actual* release, not a mock or old v154 definition, proves the
 // same projector and other bound authority/fingerprints before any ranking.
 validateNativeSchemaReceipt(schemaReceipt,{now,notAfter:Math.min(Date.parse(metadataReceipt.checkedAt),Date.parse(canonicalReceipt.checkedAt))});
 if(Date.parse(schemaReceipt.checkedAt)<Date.parse(hostedReceipt.checkedAt))throw Error('Fresh native schema receipt must follow the hosted acknowledgment.');
 await assertLocalNativeSchema(db);
 // Read each supplied raw catalog only once. All per-lesson operations use
 // PostgreSQL-canonical JSONB text from these maps, not parsed JS serialization.
 const history=await rawPublicSnapshotRows(db,historicalSnapshot,manifest.snapshotSha256);
 const current=await rawPublicSnapshotRows(db,freshSnapshot,canonicalReceipt.snapshotSha256);
 if(manifestSha256===recordedDualReaderPlanSha256)assertCompletedPilotAnchor(metadata,current);
 const bindings={manifestSha256,historicalSnapshotSha256:manifest.snapshotSha256,
  canonicalListSnapshotSha256:canonicalReceipt.snapshotSha256,metadataReceiptSha256:dualReaderHash(metadataReceipt),
  hostedAckReceiptSha256:dualReaderHash(hostedReceipt),canonicalListReceiptSha256:dualReaderHash(canonicalReceipt),
  schemaReceiptSha256:dualReaderHash(schemaReceipt)};
 return {db,manifest,manifestSha256,metadataReceipt,canonicalReceipt,metadata,history,current,bindings,
  policy:{maxPositions,allowKmpRereview,wholeLessonOnly:true,semanticTablesOnly:true,exactNativeProjectorInverseRequired:true,
   zeroOverlaysUnderOwnerLockRequired:true}};
}

async function assessLesson(cohort,old){
 const {db,manifest,manifestSha256,metadataReceipt,canonicalReceipt,metadata,history,current,policy}=cohort;
 const lessonId=old.id,n=old.positions.length;
 if(protectedIds.has(lessonId))return {reason:'protected'};
 if(lessonId===completedPilotLessonId)return {reason:'completed-pilot'};
 const row=metadata.get(lessonId),oldRaw=history.get(lessonId),freshRaw=current.get(lessonId);
 if(!row?.published)return {reason:'not-published'};
 // Do not emit any held lesson identifier. The caller gets aggregate counts
 // only; in particular, private draft existence never becomes a public list.
 if(row.hasActiveDraft)return {reason:'active-draft'};
 if(!oldRaw||oldRaw.revision!==old.revision)throw Error('Historical public source anchor is incomplete.');
 if(!freshRaw||freshRaw.revision!==row.revision||freshRaw.pgBodySha256!==row.pgBodySha256)return {reason:'owner-metadata-mismatch'};
 if(old.positions.some(isPadded))return {reason:'whole-lesson-padding-held'};
 if(old.positions.some(p=>p.before?.type!=='table'||p.after?.lessonGrid?.kind!=='table'))return {reason:'whole-lesson-nonsemantic-held'};
 if(n>policy.maxPositions)return {reason:'position-limit'};
 const body=JSON.parse(freshRaw.bodyText);
 try{validateTutorial(body);}catch{return {reason:'invalid-current-source'};}
 // Covers already-converted native semantic tables and height/layer fields
 // requiring the new writer. A stranded zero-body overlay is independently
 // held by the final owner's exact zero-overlay CAS gate under the locks.
 if(needsGraphWriter(body))return {reason:'existing-incompatible-source'};
 const exact=oldRaw.revision===freshRaw.revision&&oldRaw.pgBodySha256===freshRaw.pgBodySha256;
 const kmpRereview=!exact&&policy.allowKmpRereview&&lessonId==='kmp'&&oldRaw.revision===14&&freshRaw.revision===15;
 if(!exact&&!kmpRereview)return {reason:'source-drift'};
 const review=await reviewRawLessonFromVerifiedRows({db,manifest,manifestSha256,metadataReceipt,canonicalReceipt,lessonId,
  old,row,history:oldRaw,current:freshRaw});
 // No partial lesson. One failed exact source, context, precision or other
 // reviewed position holds the entire lesson; no replacement/path scanning.
 if(!review.plan||review.held.length||review.plan.positions.length!==n){
  let reason='whole-lesson-position-held';
  const causes=new Set(review.held.map(p=>p.reason));
  if(causes.size===1)reason='whole-lesson-'+[...causes][0];
  return {reason};
 }
 // The v154 forward matcher alone did not prove that future ordinary native
 // publication can generate the exact legacy source. Require every candidate
 // position to roundtrip through the actual pinned native-table projector,
 // comparing raw JSONB::text (not scale-insensitive JSONB/JavaScript equality).
 // A single unrepresentable position holds the entire lesson.
 let inverseExact=true;
 for(const p of review.plan.positions){
  if(p.kind!=='semantic-table')throw Error('Unexpected nonsemantic position in reviewed semantic-only cohort.');
  const {rows:[result]}=await db.query('select study_private.project_tutorial_native_semantic_table($1::text::jsonb)::text as projected',
   [p.canonicalPgText]);
  if(result?.projected!==p.sourcePgText)inverseExact=false;
 }
 if(!inverseExact)return {reason:'whole-lesson-native-projector-inverse-held'};
 // With a drifted source the same raw content and neighborhood at the same
 // index can still be an ambiguous repeated occurrence. Never use a scan to
 // relocate; only reject any non-unique tuple within its original edition.
 if(kmpRereview){
  for(const p of review.plan.positions){
   if(!await hasUniqueRawVisualContext(db,oldRaw.bodyText,p.path)||
      !await hasUniqueRawVisualContext(db,freshRaw.bodyText,p.path))return {reason:'whole-lesson-ambiguous-context'};
  }
 }
 if(review.state!==(exact?'raw-source-exact':'raw-source-drift')||review.plan.beforePgSha256!==row.pgBodySha256||
   review.plan.revision!==row.revision)throw Error('Whole-lesson raw compare-and-set proof differs.');
 return {review,sourceState:exact?'raw-source-exact':'explicit-kmp-rereview'};
}

export async function createLosslessCohort(args){
 const cohort=await openCohort(args),candidates=[],heldCounts={};
 for(const old of cohort.manifest.plans){
  const assessed=await assessLesson(cohort,old);
  if(!assessed.review){increment(heldCounts,assessed.reason,old.positions.length);continue;}
  const {review,sourceState}=assessed,p=review.plan;
  const kinds={};for(const item of p.positions)kinds[item.kind]=(kinds[item.kind]??0)+1;
  // The ranking intentionally contains no lesson body or block text, and no
  // identifying information about any held/published-with-draft lesson.
  candidates.push({lessonId:p.id,revision:p.revision,positionCount:p.positions.length,kinds,sourceState,
   beforePgSha256:p.beforePgSha256,afterPgSha256:p.afterPgSha256,rawLessonReviewSha256:review.reviewSha256});
 }
 candidates.sort((a,b)=>Number(a.sourceState!=='raw-source-exact')-Number(b.sourceState!=='raw-source-exact')||
   a.positionCount-b.positionCount||a.lessonId.localeCompare(b.lessonId,'en'));
 const result={format:1,mode:'raw-jsonb-cohort-ranking-only',...cohort.bindings,policy:cohort.policy,
  counts:{lessons:cohort.manifest.plans.length,positions:totalPositions(cohort.manifest.plans)},
  eligibleCounts:{lessons:candidates.length,positions:candidates.reduce((n,c)=>n+c.positionCount,0)},heldCounts,candidates};
 return {...result,rankingSha256:dualReaderHash(result)};
}

export async function createLosslessBatchReview(args){
 const cohort=await openCohort(args),old=cohort.manifest.plans.find(p=>p.id===args.lessonId);
 if(!old)throw Error('Only a historically reviewed, unprotected next-batch lesson may be selected.');
 const assessed=await assessLesson(cohort,old);
 if(!assessed.review)throw Error('The selected whole lesson is held and cannot be reviewed for a next batch.');
 const {review,sourceState}=assessed,plan=review.plan;
 const summary={format:1,mode:'raw-jsonb-cohort-batch-review-only',lessonId:plan.id,revision:plan.revision,
  beforePgSha256:plan.beforePgSha256,afterPgSha256:plan.afterPgSha256,planSha256:dualReaderHash(plan),
  rawLessonReviewSha256:review.reviewSha256,...cohort.bindings,policy:cohort.policy,sourceState,
  positions:plan.positions.map(p=>({path:p.path,kind:p.kind,sourcePgSha256:p.sourcePgSha256,
   canonicalPgSha256:p.canonicalPgSha256,contextSha256:p.contextSha256,nativeInversePgSha256:p.sourcePgSha256}))};
 return {summary:{...summary,reviewSha256:dualReaderHash(summary)},plan};
}

export function parseLosslessCohortArgs(argv){
 let allowKmpRereview=false,maxPositions=maxLosslessPositions,seenLimit=false;
 const files=[];
 for(const arg of argv){
  if(arg==='--rereview-kmp'&&!allowKmpRereview){allowKmpRereview=true;continue;}
  if(/^--max-positions=[1-8]$/.test(arg)&&!seenLimit){maxPositions=Number(arg.at(-1));seenLimit=true;continue;}
  if(arg.startsWith('--'))throw Error('Unknown or repeated cohort option.');
  files.push(arg);
 }
 if(files.length!==6)throw Error('Usage: [--rereview-kmp] [--max-positions=N] HISTORICAL RAW_CANONICAL_LIST OWNER_METADATA HOSTED_ACK CANONICAL_LIST_RECEIPT SCHEMA_RECEIPT');
 return {files,allowKmpRereview,maxPositions};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 let db;
 try{
  const {files,allowKmpRereview,maxPositions}=parseLosslessCohortArgs(process.argv.slice(2));
  db=await nativeTablePublishDatabase();
  const json=async file=>{
   const raw=new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(file));
   const {rows:[parsed]}=await db.query('select $1::text is json object with unique keys as valid',[raw]);
   if(!parsed.valid)throw Error('Receipt files must be JSON objects with unique keys.');
   return JSON.parse(raw);
  };
  const result=await createLosslessCohort({db,manifest:loadRecordedDualReaderPlan(),historicalSnapshot:readFileSync(files[0]),
   freshSnapshot:readFileSync(files[1]),metadataReceipt:await json(files[2]),hostedReceipt:await json(files[3]),
   canonicalReceipt:await json(files[4]),schemaReceipt:await json(files[5]),allowKmpRereview,maxPositions});
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
 }catch(err){console.error(err.message);process.exitCode=1;}finally{if(db)await db.close();}
}
