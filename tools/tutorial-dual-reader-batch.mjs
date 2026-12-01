// Review-only CLI. Prepare exact 404 known deferred visual conversions from
// recorded public data, or EMIT one synthetic/owner-reviewed transaction.
// There is no production connection and this tool never executes its SQL.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {validateTutorial} from '../tutorial-model.js';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {pgBodyHash} from './tutorial-visual-batch.mjs';
import {dualReaderHash,hashBytes,hashValid,slugValid,validRevision,positionPath,checkedPosition,
 validateBatchPlan,dualReaderLessonBatch} from './tutorial-jsonb-lossless-batch.mjs';
export {DUAL_READER_FINGERPRINTS,dualReaderHash,dualReaderLessonBatch} from './tutorial-jsonb-lossless-batch.mjs';

const valueAt=(body,path)=>path.reduce((o,k)=>o?.[k],body);
export const knownDualReaderCounts=Object.freeze({semantic:376,artboard:28,excludedSafe:2,lessons:66});
const safeReviewedPathKeys=new Set(['kmp/sections/2/blocks/1','kmp/translations/en/sections/2/blocks/1']);

function place(body,{path,before,after},reverse=false){
 const expected=reverse?after:before,next=reverse?before:after;
 if(!isDeepStrictEqual(valueAt(body,path),expected))throw Error('Visual path source differs: '+positionPath(path));
 const parent=valueAt(body,path.slice(0,-1));
 parent[path.at(-1)]=structuredClone(next);
}
function snapshotRows(snapshot){
 if(!Array.isArray(snapshot))throw Error('Recorded public snapshot required.');
 const rows=new Map();
 for(const row of snapshot){
  if(!row?.body?.id||rows.has(row.body.id)||!validRevision(row.revision))
   throw Error('Invalid or duplicate public source row.');
  rows.set(row.body.id,row);
 }
 return rows;
}
function safeSignatures(safeReview){
 if(!Array.isArray(safeReview?.plans))throw Error('Reviewed exact-safe exclusion artifact required.');
 const map=new Map();
 for(const plan of safeReview.plans){
  if(!slugValid(plan.id)||!validRevision(plan.revision)||!hashValid(plan.beforeSha256)||!hashValid(plan.beforePgSha256)||
     !Array.isArray(plan.positions)||!plan.positions.length)throw Error('Invalid exact-safe exclusion plan.');
  for(const item of plan.positions){
   const p=checkedPosition(item),id=plan.id+'/'+positionPath(p.path);
   if(p.classification.status!=='legacy-safe-candidate'||p.kind!=='artboard'||map.has(id))throw Error('Invalid duplicate or unsafe exclusion.');
   map.set(id,{plan,item:p});
  }
 }
 return map;
}
const assertHash=(value,expected,message)=>{
 if(!hashValid(expected)||dualReaderHash(value)!==expected)throw Error(message);
};

export async function prepareDualReaderPlans(snapshot,tableReview,artboardReview,safeReview,db,
 {counts=knownDualReaderCounts,strictKnown=true}={}){
 const rows=snapshotRows(snapshot);
 const excluded=safeSignatures(safeReview),observedExcluded=new Set(),merged=new Map();
 if(strictKnown&&(!isDeepStrictEqual(new Set(excluded.keys()),safeReviewedPathKeys)||excluded.size!==knownDualReaderCounts.excludedSafe))
  throw Error('The reviewed KMP exclusion paths differ.');
 let semantic=0,artboard=0;
 for(const [review,type] of [[tableReview,'semantic-table'],[artboardReview,'artboard']]){
  if(!Array.isArray(review?.plans))throw Error('Recorded visual review plans required.');
  const seen=new Set();
  for(const plan of review.plans){
   if(!slugValid(plan.id)||!validRevision(plan.revision)||seen.has(plan.id)||!Array.isArray(plan.positions)||!plan.positions.length)
    throw Error('Protected, duplicate, or invalid visual review lesson.');
   seen.add(plan.id);
   const source=rows.get(plan.id);
   if(!source||source.revision!==plan.revision)throw Error('Reviewed source revision differs: '+plan.id);
   const original=source.body;
   assertHash(original,plan.beforeSha256,'Reviewed complete source hash differs: '+plan.id);
   validateTutorial(original);
   if(needsGraphWriter(original))throw Error('Legacy source already requires a new reader: '+plan.id);
   if(type==='semantic-table'&&(!hashValid(plan.beforePgSha256)||!hashValid(plan.afterPgSha256)))
    throw Error('Missing reviewed semantic PostgreSQL hashes: '+plan.id);
   const sourcePg=await pgBodyHash(db,original);
   if(plan.beforePgSha256!==undefined&&sourcePg!==plan.beforePgSha256)
    throw Error('Reviewed complete source PostgreSQL hash differs: '+plan.id);
   const reconstructed=structuredClone(original),joint=merged.get(plan.id)??{
    id:plan.id,revision:plan.revision,before:original,beforeSha256:plan.beforeSha256,beforePgSha256:sourcePg,positions:[],paths:new Set()
   };
   if(joint.revision!==plan.revision||joint.beforeSha256!==plan.beforeSha256||joint.beforePgSha256!==sourcePg)
    throw Error('Overlapping reviews have different source revision or hash: '+plan.id);
   const inReview=new Set();
   for(const item of plan.positions){
    const p=checkedPosition(item),key=positionPath(p.path),identified=plan.id+'/'+key;
    if(p.kind!==type||inReview.has(key)||joint.paths.has(key))throw Error('Overlapping or incorrectly typed visual path: '+identified);
    inReview.add(key);joint.paths.add(key);
    place(reconstructed,p);
    if(p.classification.status==='legacy-safe-candidate'){
     const skip=excluded.get(identified);
     if(!skip||skip.plan.revision!==plan.revision||skip.plan.beforeSha256!==plan.beforeSha256||
       skip.plan.beforePgSha256!==sourcePg||!isDeepStrictEqual(skip.item.before,p.before)||!isDeepStrictEqual(skip.item.after,p.after))
      throw Error('Unexpected exact-safe artboard outside reviewed exclusions: '+identified);
     observedExcluded.add(identified);continue;
    }
    if(p.classification.status!=='deferred'||!needsGraphWriter(p.after))
     throw Error('Not a deferred incompatible visual: '+identified);
    if(type==='semantic-table')semantic++;else artboard++;
    joint.positions.push(p);
   }
   validateTutorial(reconstructed);
   assertHash(reconstructed,plan.afterSha256,'Reviewed complete target hash differs: '+plan.id);
   if(plan.afterPgSha256!==undefined&&(await pgBodyHash(db,reconstructed))!==plan.afterPgSha256)
    throw Error('Reviewed complete target PostgreSQL hash differs: '+plan.id);
   // Prove the exact historical operation, not just the new merged result.
   for(const item of [...plan.positions].reverse())place(reconstructed,item,true);
   if(!isDeepStrictEqual(reconstructed,original))throw Error('Historical review rollback differs: '+plan.id);
   merged.set(plan.id,joint);
  }
 }
 if(!isDeepStrictEqual(observedExcluded,new Set(excluded.keys())))throw Error('Reviewed exact-safe exclusion set differs.');
 // Verify each old-compatible excluded lesson target independently as recorded.
 for(const plan of safeReview.plans){
  const source=rows.get(plan.id);
  if(!source||source.revision!==plan.revision)throw Error('Excluded exact-safe lesson revision differs.');
  const target=structuredClone(source.body);
  for(const item of plan.positions)place(target,item);
  validateTutorial(target);
  assertHash(target,plan.afterSha256,'Excluded exact-safe complete target hash differs.');
  if(!hashValid(plan.afterPgSha256)||(await pgBodyHash(db,target))!==plan.afterPgSha256)
   throw Error('Excluded exact-safe target PostgreSQL hash differs.');
 }
 const plans=[];
 for(const {before,paths,...plan} of merged.values()){
  if(!plan.positions.length)continue;
  const after=structuredClone(before);
  for(const p of plan.positions)place(after,p);
  validateTutorial(after);
  const afterSha256=dualReaderHash(after),afterPgSha256=await pgBodyHash(db,after);
  const rolled=structuredClone(after);
  for(const p of [...plan.positions].reverse())place(rolled,p,true);
  if(!isDeepStrictEqual(rolled,before))throw Error('Combined lesson rollback differs: '+plan.id);
  plans.push({...plan,afterSha256,afterPgSha256});
 }
 const actual={semantic,artboard,excludedSafe:observedExcluded.size,lessons:plans.length};
 if(!isDeepStrictEqual(actual,counts))throw Error('Unexpected dual-reader review counts: '+JSON.stringify(actual));
 return {format:1,mode:'dual-reader-review-only',counts:actual,
   activeDraftStatus:'NOT QUERIED; owner must recheck under lock before any proposed publication',
   plans};
}

const reviewFile=(path)=>readFileSync(new URL(path,import.meta.url));
export async function prepareTrackedDualReaderPlan(rawSnapshot,db){
 const tables=reviewFile('../audit/tutorial-visual-inventory/public-review.json.gz');
 const boards=reviewFile('../audit/tutorial-visual-inventory/artboard-review.json.gz');
 const safe=reviewFile('../audit/tutorial-reader-compatibility/legacy-safe-artboard.json');
 const inventory=JSON.parse(reviewFile('../audit/tutorial-reader-compatibility/inventory.json'));
 const safeReview=JSON.parse(safe),tableReview=JSON.parse(gunzipSync(tables)),artboardReview=JSON.parse(gunzipSync(boards));
 const snapshot=JSON.parse(rawSnapshot),snapshotSha256=hashBytes(rawSnapshot),semanticSha256=hashBytes(tables),artboardSha256=hashBytes(boards);
 if(snapshotSha256!==inventory.snapshot?.sourceSha256||snapshotSha256!==safeReview.snapshotSha256||
    semanticSha256!==inventory.snapshot?.publicVisualReviewGzipSha256||
    artboardSha256!==inventory.snapshot?.artboardReviewGzipSha256||artboardSha256!==safeReview.artboardReviewSha256||
    snapshot.length!==inventory.snapshot?.publishedLessons||snapshot.length!==tableReview.publicLessons||
    snapshot.length!==artboardReview.publicLessons)
  throw Error('Tracked review artifact or recorded complete public snapshot digest differs.');
 const result=await prepareDualReaderPlans(snapshot,tableReview,artboardReview,safeReview,db);
 return {...result,snapshotSha256,sourceArtifacts:{
  semanticSha256,artboardSha256,excludedExactSafeSha256:hashBytes(safe)
 }};
}

export const recordedDualReaderPlanPath='../audit/tutorial-dual-reader/dual-reader-review.json.gz';
export const recordedDualReaderPlanSha256='99651fb4a480bb9f23b05b8af53a7cf3997482a73d96c0767376cd87208a005a';
export function loadRecordedDualReaderPlan(){
 const compressed=reviewFile(recordedDualReaderPlanPath);
 if(hashBytes(compressed)!==recordedDualReaderPlanSha256)throw Error('Recorded dual-reader plan bytes differ from reviewed artifact.');
 const manifest=JSON.parse(gunzipSync(compressed));
 const inventory=JSON.parse(reviewFile('../audit/tutorial-reader-compatibility/inventory.json'));
 const tables=reviewFile('../audit/tutorial-visual-inventory/public-review.json.gz');
 const boards=reviewFile('../audit/tutorial-visual-inventory/artboard-review.json.gz');
 const safe=reviewFile('../audit/tutorial-reader-compatibility/legacy-safe-artboard.json');
 if(manifest.mode!=='dual-reader-review-only'||manifest.format!==1||!isDeepStrictEqual(manifest.counts,knownDualReaderCounts)||
   manifest.snapshotSha256!==inventory.snapshot?.sourceSha256||
   !isDeepStrictEqual(manifest.sourceArtifacts,{semanticSha256:hashBytes(tables),artboardSha256:hashBytes(boards),excludedExactSafeSha256:hashBytes(safe)})||
   !Array.isArray(manifest.plans)||manifest.plans.length!==knownDualReaderCounts.lessons)
  throw Error('Recorded dual-reader manifest identity differs.');
 const expected=new Map();
 for(const review of [JSON.parse(gunzipSync(tables)),JSON.parse(gunzipSync(boards))])
  for(const plan of review.plans)for(const item of plan.positions){
   const p=checkedPosition(item);
   if(p.classification.status==='legacy-safe-candidate')continue;
   const key=plan.id+'/'+positionPath(p.path);
   if(expected.has(key))throw Error('Tracked review overlap: '+key);
   expected.set(key,{plan,p});
  }
 const seen=new Set();
 for(const plan of manifest.plans){
  validateBatchPlan(plan);
  if(seen.has(plan.id))throw Error('Duplicate recorded dual-reader lesson.');
  seen.add(plan.id);
  for(const item of plan.positions){
   const key=plan.id+'/'+positionPath(item.path),want=expected.get(key);
   if(!want||plan.revision!==want.plan.revision||plan.beforeSha256!==want.plan.beforeSha256||
     (want.plan.beforePgSha256!==undefined&&plan.beforePgSha256!==want.plan.beforePgSha256)||
     !isDeepStrictEqual(checkedPosition(item),want.p))
    throw Error('Recorded dual-reader reviewed position differs: '+key);
   expected.delete(key);
  }
 }
 if(expected.size)throw Error('Recorded dual-reader manifest omits reviewed positions.');
 return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2);
 if(args[0]==='--prepare'&&args.length===2){
  const db=new PGlite();
  try{
   const result=await prepareTrackedDualReaderPlan(readFileSync(args[1]),db);
   process.stdout.write(JSON.stringify(result)+'\n');
  }finally{await db.close();}
 }else if(args[0]==='--list'&&args.length===1){
  for(const plan of loadRecordedDualReaderPlan().plans)
   console.log(plan.id,plan.revision,plan.positions.length,'dual-reader-review-only');
 }else if(args[0]==='--emit'&&args.length===3){
  const [,id,direction]=args;
  if(direction==='apply')throw Error('FRESH_OWNER_RECEIPT_REQUIRED: historical forward CLI is review-only; use tutorial-dual-reader-rollout.mjs.');
  process.stdout.write(dualReaderLessonBatch(loadRecordedDualReaderPlan().plans.find(p=>p.id===id),direction));
 }else throw Error('Choose --prepare <recorded-public-snapshot>, --list, or --emit <lesson-id> <apply|rollback>. This tool never executes SQL.');
}
