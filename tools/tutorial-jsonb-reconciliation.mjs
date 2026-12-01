// Offline raw JSONB reconciliation. Never uses a network/production client.
// PostgreSQL supplies exact jsonb::text; JS parsing is only a structural review
// check and never the input of an unchanged body, source block or inverse.
import {isDeepStrictEqual} from 'node:util';
import {validateTutorial} from '../tutorial-model.js';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {planGraphHeight} from '../graph-height.js';
import {classifyVisualConversion,pgBodyHash,protectedIds} from './tutorial-visual-batch.mjs';
import {dualReaderHash,recordedDualReaderPlanSha256} from './tutorial-dual-reader-batch.mjs';
import {bytesSha256,validateCanonicalPublicReceipt,validateOwnerMetadataReceipt} from './tutorial-dual-reader-rollout.mjs';

const sha=bytesSha256;
const digestOk=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const get=(x,path)=>path.reduce((o,k)=>o?.[k],x);
const validId=id=>typeof id==='string'&&/^[a-z0-9-]{1,80}$/.test(id)&&!protectedIds.has(id);
const validRevision=n=>Number.isSafeInteger(n)&&n>=1&&n<=2147483645;
const rawString=raw=>typeof raw==='string'?raw:new TextDecoder('utf-8',{fatal:true}).decode(raw);
const padded=p=>p.before?.type==='diagram'&&planGraphHeight(p.before).kind==='padded';
const positionKey=path=>{
 if(!(Array.isArray(path)&&(path.length===4||path.length===6&&path[0]==='translations'&&path[1]==='en')&&
   path.at(-4)==='sections'&&path.at(-2)==='blocks'&&Number.isInteger(path.at(-3))&&path.at(-3)>=0&&path.at(-3)<80&&
   Number.isInteger(path.at(-1))&&path.at(-1)>=0&&path.at(-1)<100))throw Error('Invalid exact reviewed path.');
 return path.join('/');
};
const rawPath=path=>path.map(String);

export async function rawPublicSnapshotRows(db,raw,expectedSha256){
 if(!digestOk(expectedSha256)||sha(raw)!==expectedSha256)throw Error('Raw public response byte digest differs.');
 const value=rawString(raw);
 const {rows:[kind]}=await db.query('select $1::text is json array with unique keys as valid',[value]);
 if(!kind.valid)throw Error('Expected a raw public catalog response array with unique JSON keys.');
 const {rows}=await db.query(`select jsonb_typeof(e)='object' and (e-ARRAY['body','revision'])='{}'::jsonb
    and jsonb_typeof(e->'body')='object' and jsonb_typeof(e#>'{body,id}')='string'
    and jsonb_typeof(e->'revision')='number' as valid,
    e#>>'{body,id}' as id, e->>'revision' as revision, (e->'body')::text as body_text,
    encode(sha256(convert_to((e->'body')::text,'UTF8')),'hex') as body_hash
   from jsonb_array_elements($1::text::jsonb) as t(e)`,[value]);
 const result=new Map();
 for(const row of rows){
  const revision=Number(row.revision);
  if(row.valid!==true||!row.id||!/^\d+$/.test(row.revision)||!validRevision(revision)||result.has(row.id)||
    !digestOk(row.body_hash)||sha(row.body_text)!==row.body_hash)throw Error('Malformed or duplicate raw public snapshot row.');
  result.set(row.id,{id:row.id,revision,bodyText:row.body_text,pgBodySha256:row.body_hash});
 }
 return result;
}
export async function pgJsonbText(db,text){
 const {rows:[row]}=await db.query('select $1::text::jsonb::text as value',[text]);
 return row.value;
}
export async function pgJsonbAt(db,bodyText,path){
 const {rows:[row]}=await db.query('select ($1::text::jsonb #> $2::text[])::text as value',[bodyText,rawPath(path)]);
 return row.value;
}
export async function pgJsonbSet(db,bodyText,path,replacementText){
 // create_missing=false for reviewed existing positions. Callers must prove
 // the existing source and resulting target value separately.
 const {rows:[row]}=await db.query('select jsonb_set($1::text::jsonb,$2::text[],$3::text::jsonb,false)::text as value',
  [bodyText,rawPath(path),replacementText]);
 return row.value;
}
const textHash=text=>text===null?null:sha(text);
export async function rawVisualContext(db,bodyText,path){
 positionKey(path);
 const index=path.at(-1),section=path.slice(0,-2),edition=path.slice(0,-4),blocks=path.slice(0,-1);
 const {rows:[row]}=await db.query(`select
  ($1::text::jsonb #> $2::text[])::text as source,
  ($1::text::jsonb #> $3::text[])::text as edition_title,
  ($1::text::jsonb #> $4::text[])::text as section_title,
  ($1::text::jsonb #> $5::text[])::text as section_key,
  case when $8::boolean then ($1::text::jsonb #> $6::text[])::text else null end as prev,
  ($1::text::jsonb #> $7::text[])::text as next`,[bodyText,rawPath(path),[...edition,'title'].map(String),
   [...section,'title'].map(String),[...section,'key'].map(String),[...blocks,String(index-1)].map(String),
   [...blocks,String(index+1)].map(String),index>0]);
 if(row.source===null)return null;
 return {path:[...path],edition:path.length===4?'mn':'en',editionTitlePgSha256:textHash(row.edition_title),
  sectionTitlePgSha256:textHash(row.section_title),sectionKeyPgSha256:textHash(row.section_key),
  previousPgSha256:textHash(row.prev),nextPgSha256:textHash(row.next)};
}

async function reviewedTargetText(db,sourcePgText,p){
 const plainSource=JSON.parse(sourcePgText);
 if(!isDeepStrictEqual(plainSource,p.before)||classifyVisualConversion(p.before,p.after).status!=='deferred'||padded(p))
  throw Error('Unreviewed or padded raw conversion.');
 if(p.before.type==='table'){
  // The native semantic table has a different structural layout. Until all
  // source numeric metadata has an explicit token-level mapping, defer any
  // case in which its reviewed JS serialization changed a token (including
  // numeric scale). The raw source remains available without modifications.
  if(await pgJsonbText(db,JSON.stringify(p.before))!==sourcePgText)return null;
  return pgJsonbText(db,JSON.stringify(p.after));
 }
 if(p.before.type==='diagram'){
  if(!p.after.artboard||typeof p.after.artboard.heightUnits!=='number')throw Error('Reviewed exact artboard target missing height.');
  // For exact geometry only add the new height attribute to the old raw
  // object. Check the board dimensions are numerically exact in the JS review
  // before trusting its derived height. Coordinates/labels/styles remain raw.
  const {rows:[board]}=await db.query(`select
   $1::text::jsonb #> '{artboard,width}' = $2::text::jsonb #> '{artboard,width}'
   and $1::text::jsonb #> '{artboard,height}' = $2::text::jsonb #> '{artboard,height}' as dimensions_exact,
   jsonb_set($1::text::jsonb,ARRAY['artboard','heightUnits'],$3::text::jsonb,true)::text as value`,
   [sourcePgText,JSON.stringify(p.before),JSON.stringify(p.after.artboard.heightUnits)]);
  if(board.dimensions_exact!==true||!isDeepStrictEqual(JSON.parse(board.value),p.after))return null;
  return board.value;
 }
 throw Error('Unknown reviewed raw conversion.');
}

// This derives only reviewed exact substitutions and proves the raw inverse.
// It is not a rollout authorization; the caller still needs the fresh owner
// metadata, canonical response and explicit owner approval checked below.
export async function prepareLosslessLessonPlan(db,rawBodyText,reviewedPlan){
 const beforeBodyText=await pgJsonbText(db,rawBodyText),before=JSON.parse(beforeBodyText);
 if(!validId(reviewedPlan.id)||before.id!==reviewedPlan.id||!validRevision(reviewedPlan.revision)||
  !Array.isArray(reviewedPlan.positions)||!reviewedPlan.positions.length)throw Error('Invalid or protected raw lesson plan.');
 validateTutorial(before);
 if(needsGraphWriter(before))throw Error('Existing incompatible source requires a separately reviewed mapping.');
 const beforePgSha256=sha(beforeBodyText),seen=new Set(),positions=[];
 let afterBodyText=beforeBodyText;
 for(const p of reviewedPlan.positions){
  const key=positionKey(p.path);
  if(seen.has(key)||dualReaderHash(p.before)!==p.beforeSha256||dualReaderHash(p.after)!==p.afterSha256||padded(p))
   throw Error('Invalid, padded or overlapping reviewed raw mapping: '+key);
  seen.add(key);
  const sourcePgText=await pgJsonbAt(db,beforeBodyText,p.path);
  if(sourcePgText===null||(p.sourcePgText!==undefined&&p.sourcePgText!==sourcePgText)||
    !isDeepStrictEqual(JSON.parse(sourcePgText),p.before))throw Error('Exact raw source differs: '+key);
  const canonicalPgText=await reviewedTargetText(db,sourcePgText,p);
  if(canonicalPgText===null)throw Error('Source numeric precision requires explicit block-level review: '+key);
  if(p.canonicalPgText!==undefined&&p.canonicalPgText!==canonicalPgText)throw Error('Exact raw target differs: '+key);
  const context=await rawVisualContext(db,beforeBodyText,p.path),contextSha256=dualReaderHash(context);
  if(!context||(p.contextSha256!==undefined&&p.contextSha256!==contextSha256))throw Error('Exact raw context differs: '+key);
  if(await pgJsonbAt(db,afterBodyText,p.path)!==sourcePgText)throw Error('Overlapping raw substitution: '+key);
  afterBodyText=await pgJsonbSet(db,afterBodyText,p.path,canonicalPgText);
  if(await pgJsonbAt(db,afterBodyText,p.path)!==canonicalPgText)throw Error('Raw substitution did not place exact target: '+key);
  positions.push({...p,kind:p.before.type==='table'?'semantic-table':'artboard',context,contextSha256,sourcePgText,canonicalPgText,
   sourcePgSha256:sha(sourcePgText),canonicalPgSha256:sha(canonicalPgText)});
 }
 const after=JSON.parse(afterBodyText);validateTutorial(after);
 let inverse=afterBodyText;
 for(const p of [...positions].reverse()){
  if(await pgJsonbAt(db,inverse,p.path)!==p.canonicalPgText)throw Error('Raw inverse source differs: '+positionKey(p.path));
  inverse=await pgJsonbSet(db,inverse,p.path,p.sourcePgText);
 }
 if(inverse!==beforeBodyText)throw Error('Exact raw JSONB inverse differs.');
 return {id:before.id,revision:reviewedPlan.revision,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after),
  beforePgSha256,afterPgSha256:sha(afterBodyText),beforeBodyText,afterBodyText,positions};
}

// The historical manifest was created using a JS-normalized document digest.
// Verify that anchor but do NOT treat it as the authoritative raw PG hash.
// The raw historical byte digest independently anchors old exact block text.
export async function createRawLessonReview({db,manifest,historicalSnapshot,freshSnapshot,metadataReceipt,canonicalReceipt,lessonId,
 manifestSha256=recordedDualReaderPlanSha256,now=Date.now()}){
 const metadata=validateOwnerMetadataReceipt(metadataReceipt,manifest,{manifestSha256,now});
 if(!validId(lessonId)||!metadata.has(lessonId))throw Error('Only exact historically reviewed, unprotected lessons may be reviewed.');
 const old=manifest.plans.find(p=>p.id===lessonId),row=metadata.get(lessonId);
 // Validate wire acknowledgement and byte SHA; ignore this helper's parsed body.
 validateCanonicalPublicReceipt(canonicalReceipt,freshSnapshot,{now});
 const history=(await rawPublicSnapshotRows(db,historicalSnapshot,manifest.snapshotSha256)).get(lessonId);
 const current=(await rawPublicSnapshotRows(db,freshSnapshot,canonicalReceipt.snapshotSha256)).get(lessonId);
 return reviewRawLessonFromVerifiedRows({db,manifest,manifestSha256,metadataReceipt,canonicalReceipt,lessonId,old,row,history,current});
}

// Internal proof step for a caller that has already validated receipts and
// ingested both byte-pinned catalog responses. This is not authorization; the
// caller must require fresh receipts and an explicit owner approval. Passing
// rows avoids reparsing the entire public catalog once per reviewed lesson.
export async function reviewRawLessonFromVerifiedRows({db,manifest,manifestSha256=recordedDualReaderPlanSha256,
 metadataReceipt,canonicalReceipt,lessonId,old,row,history,current}){
 if(!validId(lessonId)||old?.id!==lessonId||row?.id!==lessonId||history?.id!==lessonId||
   history.revision!==old.revision||sha(history.bodyText)!==history.pgBodySha256||
   current&&(current.id!==lessonId||sha(current.bodyText)!==current.pgBodySha256))
  throw Error('Historical or current raw source anchor differs: '+lessonId);
 const oldBody=JSON.parse(history.bodyText);validateTutorial(oldBody);
 if(dualReaderHash(oldBody)!==old.beforeSha256||await pgBodyHash(db,oldBody)!==old.beforePgSha256)
  throw Error('Historical normalized manifest source anchor differs: '+lessonId);
 const state=!row.published?'not-published':row.hasActiveDraft?'active-draft':
  !current||current.revision!==row.revision||current.pgBodySha256!==row.pgBodySha256?'owner-metadata-mismatch':
  current.revision===history.revision&&current.pgBodySha256===history.pgBodySha256?'raw-source-exact':'raw-source-drift';
 const usable=['raw-source-exact','raw-source-drift'].includes(state);
 const currentBody=usable?JSON.parse(current.bodyText):null;
 if(usable)validateTutorial(currentBody);
 const held=[],eligible=[],observed=new Set();
 for(const p of old.positions){
  const key=positionKey(p.path);
  if(observed.has(key)||!isDeepStrictEqual(get(oldBody,p.path),p.before))throw Error('Historical reviewed source path differs: '+key);
  observed.add(key);
  const historicalText=await pgJsonbAt(db,history.bodyText,p.path);
  const sourcePgSha256=sha(historicalText);
  let reason=padded(p)?'padding-held':!usable?state:needsGraphWriter(currentBody)?'existing-incompatible-source':null;
  let sourcePgText=null,context=null,canonicalPgText=null;
  if(!reason){
   sourcePgText=await pgJsonbAt(db,current.bodyText,p.path);
   if(sourcePgText!==historicalText)reason='source-or-path-drift';
   else {
    const originalContext=await rawVisualContext(db,history.bodyText,p.path);
    context=await rawVisualContext(db,current.bodyText,p.path);
    if(!originalContext||!isDeepStrictEqual(originalContext,context))reason='context-drift';
    else {
     canonicalPgText=await reviewedTargetText(db,sourcePgText,p);
     if(canonicalPgText===null)reason='source-review-precision-mismatch';
    }
   }
  }
  if(reason){held.push({path:p.path,reason,beforeSha256:p.beforeSha256,sourcePgSha256});continue;}
  eligible.push({...p,sourcePgText,canonicalPgText,contextSha256:dualReaderHash(context)});
 }
 const plan=eligible.length?await prepareLosslessLessonPlan(db,current.bodyText,{id:lessonId,revision:row.revision,positions:eligible}):null;
 if(plan&&plan.beforePgSha256!==row.pgBodySha256)throw Error('Fresh metadata compare-and-set hash differs.');
 const contextSha256=dualReaderHash((plan?.positions??[]).map(p=>({path:p.path,contextSha256:p.contextSha256})));
 const review={format:1,mode:'raw-jsonb-lesson-review',lessonId,revision:row.revision,beforePgSha256:row.pgBodySha256,
  historicalManifestSha256:manifestSha256,historicalSnapshotSha256:manifest.snapshotSha256,
  historicalNormalizedPgSha256:old.beforePgSha256,historicalRawPgSha256:history.pgBodySha256,
  canonicalSnapshotSha256:canonicalReceipt.snapshotSha256,canonicalReceiptSha256:dualReaderHash(canonicalReceipt),
  metadataReceiptSha256:dualReaderHash(metadataReceipt),contextSha256,state,held,plan,approvalRequired:true};
 return {...review,reviewSha256:dualReaderHash(review)};
}

export function validateRawOwnerApproval(review,approval,{now=Date.now(),metadataReceipt,canonicalReceipt}={}){
 const names=['format','mode','approvedAt','lessonId','revision','beforePgSha256','canonicalSnapshotSha256','contextSha256','reviewSha256'];
 if(!review?.plan||review.mode!=='raw-jsonb-lesson-review'||!approval||Object.keys(approval).length!==names.length||
  names.some(k=>!Object.hasOwn(approval,k))||approval.format!==1||approval.mode!=='owner-approved-raw-jsonb-plan'||
  ['lessonId','revision','beforePgSha256','canonicalSnapshotSha256','contextSha256','reviewSha256'].some(k=>approval[k]!==review[k]))
  throw Error('Explicit owner approval does not match the exact raw lesson/context review.');
 const {reviewSha256,...rest}=review;
 if(dualReaderHash(rest)!==reviewSha256||review.plan.id!==review.lessonId||review.plan.revision!==review.revision||
   review.plan.beforePgSha256!==review.beforePgSha256||sha(review.plan.beforeBodyText)!==review.plan.beforePgSha256||
   sha(review.plan.afterBodyText)!==review.plan.afterPgSha256||review.plan.positions.some(p=>
    sha(p.sourcePgText)!==p.sourcePgSha256||sha(p.canonicalPgText)!==p.canonicalPgSha256||dualReaderHash(p.context)!==p.contextSha256)||
   dualReaderHash(review.plan.positions.map(p=>({path:p.path,contextSha256:p.contextSha256})))!==review.contextSha256)
  throw Error('Raw review content or context digest differs.');
 const t=Date.parse(approval.approvedAt);
 if(typeof approval.approvedAt!=='string'||!/(?:Z|[+-]\d\d:\d\d)$/.test(approval.approvedAt)||!Number.isFinite(t)||
  t>now+300000||now-t>86400000)throw Error('Raw owner approval is stale or future-dated.');
 if(metadataReceipt&&dualReaderHash(metadataReceipt)!==review.metadataReceiptSha256||
    canonicalReceipt&&dualReaderHash(canonicalReceipt)!==review.canonicalReceiptSha256)
  throw Error('Raw review receipt digest differs.');
 if(t<Math.max(Date.parse(metadataReceipt?.checkedAt??approval.approvedAt),Date.parse(canonicalReceipt?.checkedAt??approval.approvedAt)))
  throw Error('Raw owner approval predates the exact source receipts.');
 return true;
}
