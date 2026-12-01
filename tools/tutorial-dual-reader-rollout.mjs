// Offline rollout review only. No HTTP access, no production connection, no
// private draft body access. All current source evidence is supplied by owner.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {validateTutorial} from '../tutorial-model.js';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {planGraphHeight} from '../graph-height.js';
import {classifyVisualConversion,protectedIds,pgBodyHash} from './tutorial-visual-batch.mjs';
import {dualReaderHash,dualReaderLessonBatch,loadRecordedDualReaderPlan,recordedDualReaderPlanSha256} from './tutorial-dual-reader-batch.mjs';

export const bytesSha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const hashValid=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const revValid=n=>Number.isSafeInteger(n)&&n>=1&&n<=2147483645;
const slugValid=id=>typeof id==='string'&&/^[a-z0-9-]{1,80}$/.test(id)&&!protectedIds.has(id);
const own=(o,k)=>o!=null&&Object.hasOwn(o,k);
const at=(o,path)=>path.reduce((x,k)=>x?.[k],o);
const keys=(o,names)=>o&&typeof o==='object'&&!Array.isArray(o)&&
 Object.keys(o).length===names.length&&names.every(k=>own(o,k));
const staleMs=24*60*60*1000;
const freshTime=(value,now)=>{
 if(typeof value!=='string'||!/(?:Z|[+-]\d\d:\d\d)$/.test(value))throw Error('Receipt timestamp must identify its timezone.');
 const t=Date.parse(value);
 if(!Number.isFinite(t)||t>now+300000||now-t>staleMs)throw Error('Receipt is stale or future-dated.');
 return t;
};
const pathKey=path=>{
 if(!(Array.isArray(path)&&(path.length===4||path.length===6&&path[0]==='translations'&&path[1]==='en')&&
  path.at(-4)==='sections'&&path.at(-2)==='blocks'&&Number.isInteger(path.at(-3))&&path.at(-3)>=0&&path.at(-3)<80&&
  Number.isInteger(path.at(-1))&&path.at(-1)>=0&&path.at(-1)<100))throw Error('Invalid exact visual path.');
 return path.join('/');
};
const isPadded=p=>p.before?.type==='diagram'&&planGraphHeight(p.before).kind==='padded';
const verifyHash=(value,digest,msg)=>{if(!hashValid(digest)||dualReaderHash(value)!==digest)throw Error(msg);};
const receiptHash=receipt=>dualReaderHash(receipt);

function manifestPlans(manifest){
 if(manifest?.mode!=='dual-reader-review-only'||!Array.isArray(manifest.plans))throw Error('Exact historical review manifest required.');
 const map=new Map();
 for(const p of manifest.plans){
  if(!slugValid(p.id)||!revValid(p.revision)||!hashValid(p.beforePgSha256)||!hashValid(p.beforeSha256)||
    map.has(p.id)||!Array.isArray(p.positions)||!p.positions.length)throw Error('Protected or malformed historical plan.');
  const seen=new Set();
  for(const item of p.positions){
   const key=pathKey(item.path);
   if(seen.has(key))throw Error('Overlapping historical visual position.');
   seen.add(key);
   verifyHash(item.before,item.beforeSha256,'Historical block source digest differs.');
   verifyHash(item.after,item.afterSha256,'Historical block target digest differs.');
   if(classifyVisualConversion(item.before,item.after).status!=='deferred'||!needsGraphWriter(item.after))
    throw Error('Historical plan contains a non-deferred or invalid visual.');
  }
  map.set(p.id,p);
 }
 return map;
}
function snapshotRows(raw,expectedHash){
 if(!hashValid(expectedHash)||bytesSha256(raw)!==expectedHash)throw Error('Recorded public response byte digest differs.');
 const rows=JSON.parse(raw);
 if(!Array.isArray(rows))throw Error('Expected a public catalog response array.');
 const map=new Map();
 for(const row of rows){
  if(!keys(row,['body','revision'])||!row.body?.id||!revValid(row.revision)||map.has(row.body.id))
   throw Error('Malformed or duplicate public snapshot row.');
  map.set(row.body.id,row);
 }
 return map;
}
export function validateOwnerMetadataReceipt(receipt,manifest,{manifestSha256=recordedDualReaderPlanSha256,now=Date.now()}={}){
 const plans=manifestPlans(manifest);
 if(!keys(receipt,['format','mode','checkedAt','historicalManifestSha256','rows'])||
   receipt.format!==1||receipt.mode!=='owner-metadata-preflight'||
   !hashValid(manifestSha256)||receipt.historicalManifestSha256!==manifestSha256||!Array.isArray(receipt.rows))
  throw Error('Fresh exact owner metadata receipt required.');
 freshTime(receipt.checkedAt,now);
 const map=new Map();
 for(const row of receipt.rows){
  if(!keys(row,['id','revision','published','pgBodySha256','hasActiveDraft'])||!plans.has(row.id)||map.has(row.id)||
   typeof row.published!=='boolean'||typeof row.hasActiveDraft!=='boolean'||
   (row.published?(!revValid(row.revision)||!hashValid(row.pgBodySha256)):(row.revision!==null||row.pgBodySha256!==null)))
   throw Error('Metadata receipt has an unknown, duplicate, malformed or non-metadata row.');
  map.set(row.id,row);
 }
 if(map.size!==plans.size)throw Error('Metadata receipt must contain every exact reviewed lesson ID; never infer missing IDs.');
 return map;
}
const requiredVary=['accept','prefer','range','origin','x-erdene-tutorial-reader'];
const safeHeaders=(cache,vary)=>{
 if(cache!=='no-store'||!Array.isArray(vary)||!vary.every(x=>typeof x==='string'))return false;
 const tokens=vary.map(v=>v.trim().toLowerCase());
 return tokens.length===1&&tokens[0]==='*'||!tokens.includes('*')&&requiredVary.every(x=>tokens.includes(x));
};
export function validateHostedReaderAck(receipt,{now=Date.now()}={}){
 if(!keys(receipt,['format','mode','checkedAt','origin','cases'])||receipt.format!==1||
   receipt.mode!=='hosted-reader-ack-probe'||receipt.origin!=='https://erdeneclub.com'||!Array.isArray(receipt.cases))
  throw Error('Hosted dual-reader acknowledgement receipt required.');
 freshTime(receipt.checkedAt,now);
 const seen=new Set();
 for(const c of receipt.cases){
  if(!keys(c,['rpc','method','requestMode','status','ack','cacheControl','vary'])||
    !['get_tutorials','get_published_tutorial'].includes(c.rpc)||!['GET','POST'].includes(c.method)||
    !['absent','wrong','canonical-v1'].includes(c.requestMode)||c.status!==200||
    c.ack!==(c.requestMode==='canonical-v1'?'canonical-v1':'legacy')||!safeHeaders(c.cacheControl,c.vary))
   throw Error('Hosted reader acknowledgement/cache case differs.');
  const id=[c.rpc,c.method,c.requestMode].join('/');
  if(seen.has(id))throw Error('Duplicate hosted reader acknowledgement case.');
  seen.add(id);
 }
 if(seen.size!==12)throw Error('All 12 hosted reader acknowledgement cases are required.');
 return true;
}
export function validateCanonicalPublicReceipt(receipt,raw,{now=Date.now()}={}){
 if(!keys(receipt,['format','mode','ack','snapshotSha256','checkedAt','requestHeader','cacheControl','vary','verifiedByOwner'])||
   receipt.format!==1||receipt.mode!=='owner-canonical-public-response'||receipt.ack!=='canonical-v1'||
   receipt.requestHeader!=='canonical-v1'||receipt.verifiedByOwner!==true||!safeHeaders(receipt.cacheControl,receipt.vary))
  throw Error('Owner-verified canonical public response acknowledgement is required.');
 freshTime(receipt.checkedAt,now);
 return snapshotRows(raw,receipt.snapshotSha256);
}
function metadataState(row,plan){
 return !row.published?'not-published':row.hasActiveDraft?'active-draft':
  row.revision===plan.revision&&row.pgBodySha256===plan.beforePgSha256?'exact-no-draft':'source-drift';
}
async function historicalSource(rows,plan,db){
 const row=rows.get(plan.id);
 if(!row||row.revision!==plan.revision)throw Error('Historical source revision differs: '+plan.id);
 validateTutorial(row.body);verifyHash(row.body,plan.beforeSha256,'Historical full source hash differs: '+plan.id);
 if(await pgBodyHash(db,row.body)!==plan.beforePgSha256)throw Error('Historical full source PostgreSQL hash differs: '+plan.id);
 return row.body;
}
async function derivePlan(source,revision,positions,db){
 validateTutorial(source);
 if(needsGraphWriter(source))throw Error('Source already contains incompatible canonical visuals; mapping re-review required.');
 const next=structuredClone(source),seen=new Set();
 for(const p of positions){
  const key=pathKey(p.path);
  if(seen.has(key)||isPadded(p)||!isDeepStrictEqual(at(next,p.path),p.before)||
    classifyVisualConversion(p.before,p.after).status!=='deferred')throw Error('Invalid, padded or mismatched rollout mapping: '+key);
  seen.add(key);
  at(next,p.path.slice(0,-1))[p.path.at(-1)]=structuredClone(p.after);
 }
 validateTutorial(next);
 const restored=structuredClone(next);
 for(const p of [...positions].reverse())at(restored,p.path.slice(0,-1))[p.path.at(-1)]=structuredClone(p.before);
 if(!isDeepStrictEqual(restored,source))throw Error('Exact rollout inverse differs.');
 return {id:source.id,revision,beforeSha256:dualReaderHash(source),afterSha256:dualReaderHash(next),
  beforePgSha256:await pgBodyHash(db,source),afterPgSha256:await pgBodyHash(db,next),positions};
}
const bucket=(object,key,n)=>{
 const item=object[key]??={lessons:0,positions:0};item.lessons++;item.positions+=n;
};
export async function prepareFirstCohort({manifest,historicalSnapshot,metadataReceipt,db,
 manifestSha256=recordedDualReaderPlanSha256,now=Date.now()}){
 const plans=manifestPlans(manifest),metadata=validateOwnerMetadataReceipt(metadataReceipt,manifest,{manifestSha256,now});
 const history=snapshotRows(historicalSnapshot,manifest.snapshotSha256),statusCounts={},held=[],padded=[],eligible=[];
 for(const [id,old] of plans){
  const row=metadata.get(id),state=metadataState(row,old);
  bucket(statusCounts,state,old.positions.length);
  for(const p of old.positions)if(isPadded(p))padded.push({id,path:p.path,beforeSha256:p.beforeSha256,state});
  if(state!=='exact-no-draft'){held.push({id,state,positions:old.positions.length});continue;}
  const lossless=old.positions.filter(p=>!isPadded(p));
  if(lossless.length!==old.positions.length)held.push({id,state:'padding-held',positions:old.positions.length-lossless.length});
  if(!lossless.length)continue;
  const source=await historicalSource(history,old,db),plan=await derivePlan(source,row.revision,lossless,db);
  if(plan.beforePgSha256!==row.pgBodySha256)throw Error('Owner receipt is not exact: '+id);
  eligible.push(plan);
 }
 return {format:1,mode:'first-dual-reader-cohort-review-only',historicalManifestSha256:manifestSha256,
  historicalSnapshotSha256:manifest.snapshotSha256,metadataReceiptSha256:receiptHash(metadataReceipt),
  statusCounts,eligibleCounts:{lessons:eligible.length,positions:eligible.reduce((n,p)=>n+p.positions.length,0)},
  paddedHeld:padded,held,plans:eligible};
}
const tag=(o,k)=>own(o,k)?{present:true,value:o[k]}:{present:false};
export function visualContext(body,path){
 pathKey(path);
 const edition=path.length===4?'mn':'en';
 const doc=edition==='mn'?body:body?.translations?.en;
 const section=doc?.sections?.[path.at(-3)],blocks=section?.blocks,index=path.at(-1);
 if(!Array.isArray(blocks)||index>=blocks.length||!own(blocks,index))return null;
 return {edition,path:[...path],editionTitle:tag(doc,'title'),sectionTitle:tag(section,'title'),sectionKey:tag(section,'key'),
  previousSha256:index>0?dualReaderHash(blocks[index-1]):null,
  nextSha256:index+1<blocks.length?dualReaderHash(blocks[index+1]):null};
}
export async function createFreshLessonReview({manifest,historicalSnapshot,freshSnapshot,metadataReceipt,canonicalReceipt,lessonId,db,
 manifestSha256=recordedDualReaderPlanSha256,now=Date.now()}){
 const old=manifestPlans(manifest).get(lessonId);
 if(!old)throw Error('Only an exact historically reviewed, unprotected lesson may be re-reviewed.');
 const metadata=validateOwnerMetadataReceipt(metadataReceipt,manifest,{manifestSha256,now}),row=metadata.get(lessonId);
 const history=snapshotRows(historicalSnapshot,manifest.snapshotSha256);
 const current=validateCanonicalPublicReceipt(canonicalReceipt,freshSnapshot,{now}).get(lessonId);
 if(!current||!row.published||current.revision!==row.revision)throw Error('Fresh public source or current revision differs.');
 validateTutorial(current.body);
 if(await pgBodyHash(db,current.body)!==row.pgBodySha256)throw Error('Canonical public response does not match current owner metadata PostgreSQL hash.');
 const original=await historicalSource(history,old,db),held=[],eligible=[];
 const state=metadataState(row,old);
 for(const p of old.positions){
  const previous=visualContext(original,p.path),nowContext=visualContext(current.body,p.path),source=at(current.body,p.path);
  const reason=isPadded(p)?'padding-held':state==='active-draft'?'active-draft':state!=='source-drift'?'not-drift-review':
   needsGraphWriter(current.body)?'existing-incompatible-source':!isDeepStrictEqual(source,p.before)?'source-or-path-drift':
   !previous||!isDeepStrictEqual(previous,nowContext)?'context-drift':null;
  if(reason){held.push({path:p.path,reason,beforeSha256:p.beforeSha256});continue;}
  if(!isDeepStrictEqual(at(original,p.path),p.before))throw Error('Historical source at exact path differs.');
  eligible.push({...p,context:nowContext,contextSha256:dualReaderHash(nowContext)});
 }
 const plan=eligible.length?await derivePlan(current.body,row.revision,eligible,db):null;
 const contextSha256=dualReaderHash(eligible.map(p=>({path:p.path,contextSha256:p.contextSha256})));
 const review={format:1,mode:'fresh-dual-reader-re-review-only',historicalManifestSha256:manifestSha256,
  historicalSnapshotSha256:manifest.snapshotSha256,canonicalSnapshotSha256:canonicalReceipt.snapshotSha256,
  canonicalReceiptSha256:receiptHash(canonicalReceipt),metadataReceiptSha256:receiptHash(metadataReceipt),
  lessonId,revision:row.revision,beforePgSha256:row.pgBodySha256,contextSha256,state,
  held,plan,approvalRequired:true};
 return {...review,reviewSha256:dualReaderHash(review)};
}
export function validateFreshOwnerApproval(review,approval,{now=Date.now()}={}){
 if(!review?.plan||!keys(approval,['format','mode','approvedAt','lessonId','revision','beforePgSha256','canonicalSnapshotSha256','contextSha256','reviewSha256'])||
  approval.format!==1||approval.mode!=='owner-approved-fresh-dual-reader-plan'||
  ['lessonId','revision','beforePgSha256','canonicalSnapshotSha256','contextSha256','reviewSha256'].some(k=>approval[k]!==review[k]))
  throw Error('Explicit owner approval does not match the exact fresh lesson/context review.');
 const {reviewSha256,...rest}=review;
 if(dualReaderHash(rest)!==reviewSha256||review.plan.revision!==review.revision||review.plan.beforePgSha256!==review.beforePgSha256||
   review.plan.positions.some(p=>dualReaderHash(p.context)!==p.contextSha256)||
   dualReaderHash(review.plan.positions.map(p=>({path:p.path,contextSha256:p.contextSha256})))!==review.contextSha256)
  throw Error('Fresh review content or context digest differs.');
 freshTime(approval.approvedAt,now);return true;
}
const authorization=(plan,metadata,hosted)=>({mode:'fresh-dual-reader-rollout',lessonId:plan.id,revision:plan.revision,
 beforePgSha256:plan.beforePgSha256,planSha256:dualReaderHash(plan),metadataReceiptSha256:receiptHash(metadata),
 hostedAckReceiptSha256:receiptHash(hosted)});
export async function emitFirstCohort(args){
 validateHostedReaderAck(args.hostedReceipt,{now:args.now??Date.now()});
 const review=await prepareFirstCohort(args),plan=review.plans.find(p=>p.id===args.lessonId);
 if(!plan)throw Error('Lesson is held or has no exact lossless first-cohort plan.');
 const auth=authorization(plan,args.metadataReceipt,args.hostedReceipt);
 return '-- Review receipt SHA256: '+auth.metadataReceiptSha256+'\n-- Hosted reader acknowledgement SHA256: '+auth.hostedAckReceiptSha256+'\n'+
   dualReaderLessonBatch(plan,args.direction,{authorization:auth});
}
export async function emitFreshReviewed(args){
 validateHostedReaderAck(args.hostedReceipt,{now:args.now??Date.now()});
 const review=await createFreshLessonReview(args);
 validateFreshOwnerApproval(review,args.approval,{now:args.now??Date.now()});
 if(Date.parse(args.approval.approvedAt)<Math.max(Date.parse(args.metadataReceipt.checkedAt),Date.parse(args.canonicalReceipt.checkedAt)))
  throw Error('Approval predates the exact source receipts.');
 if(Date.parse(args.canonicalReceipt.checkedAt)<Date.parse(args.hostedReceipt.checkedAt))throw Error('Canonical snapshot predates hosted reader acknowledgement.');
 const auth=authorization(review.plan,args.metadataReceipt,args.hostedReceipt);
 return '-- Review receipt SHA256: '+auth.metadataReceiptSha256+'\n-- Hosted reader acknowledgement SHA256: '+auth.hostedAckReceiptSha256+
   '\n-- Owner-approved exact fresh review SHA256: '+review.reviewSha256+'\n-- Exact placement context SHA256: '+review.contextSha256+'\n'+
   dualReaderLessonBatch(review.plan,args.direction,{authorization:auth});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [command,...args]=process.argv.slice(2),manifest=loadRecordedDualReaderPlan(),raw=path=>readFileSync(path),json=path=>JSON.parse(raw(path));
 const db=new PGlite();
 try{
  if(command==='--prepare-first'&&args.length===2)
   process.stdout.write(JSON.stringify(await prepareFirstCohort({manifest,historicalSnapshot:raw(args[0]),metadataReceipt:json(args[1]),db}),null,2)+'\n');
  else if(command==='--emit-first'&&args.length===5)
   process.stdout.write(await emitFirstCohort({manifest,historicalSnapshot:raw(args[0]),metadataReceipt:json(args[1]),
    hostedReceipt:json(args[2]),lessonId:args[3],direction:args[4],db}));
  else if(command==='--review-fresh'&&args.length===5)
   process.stdout.write(JSON.stringify(await createFreshLessonReview({manifest,historicalSnapshot:raw(args[0]),freshSnapshot:raw(args[1]),
    metadataReceipt:json(args[2]),canonicalReceipt:json(args[3]),lessonId:args[4],db}),null,2)+'\n');
  else if(command==='--emit-fresh'&&args.length===8)
   process.stdout.write(await emitFreshReviewed({manifest,historicalSnapshot:raw(args[0]),freshSnapshot:raw(args[1]),
    metadataReceipt:json(args[2]),canonicalReceipt:json(args[3]),hostedReceipt:json(args[4]),approval:json(args[5]),lessonId:args[6],direction:args[7],db}));
  else throw Error('Choose explicit --prepare-first, --emit-first, --review-fresh or --emit-fresh; see rollout documentation.');
 }finally{await db.close();}
}
