// Offline owner-reviewed, two-position pilot only. No network or DB connection
// beyond the caller's disposable local PostgreSQL/PGlite hashing engine.
// The pre-bootstrap diagnostic receipt cannot authorize either direction.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {dualReaderHash,loadRecordedDualReaderPlan,recordedDualReaderPlanSha256} from './tutorial-dual-reader-batch.mjs';
import {validateHostedReaderAck} from './tutorial-dual-reader-rollout.mjs';
import {createRawLessonReview} from './tutorial-jsonb-reconciliation.mjs';
import {losslessLessonBatch} from './tutorial-jsonb-lossless-batch.mjs';

export const pilotLessonId='string-hashing';
const pilotPaths=[['sections',1,'blocks',2],['translations','en','sections',1,'blocks',2]];
const byteHash=v=>createHash('sha256').update(v).digest('hex');
const isHash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const keys=(o,names)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===names.length&&names.every(k=>Object.hasOwn(o,k));
const requiredVary=['accept','prefer','range','origin','x-erdene-tutorial-reader'];
function validVary(vary){
 if(!Array.isArray(vary)||!vary.every(v=>typeof v==='string'))return false;
 const list=vary.map(v=>v.toLowerCase().trim());
 return list.length===1&&list[0]==='*'||!list.includes('*')&&requiredVary.every(v=>list.includes(v));
}
function checkedTime(value,now){
 if(typeof value!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(value))throw Error('Receipt must have an explicit timezone.');
 const n=Date.parse(value);
 if(!Number.isFinite(n)||n>now+300000||now-n>86400000)throw Error('Receipt is stale or future-dated.');
 return n;
}
export async function checkedRawDetail({db,rawDetail,detailReceipt,now=Date.now()}){
 const fields=['format','mode','rpc','lessonId','ack','snapshotSha256','checkedAt','requestHeader','cacheControl','vary','verifiedByOwner'];
 if(!keys(detailReceipt,fields)||detailReceipt.format!==1||detailReceipt.mode!=='owner-canonical-public-detail'||
    detailReceipt.rpc!=='get_published_tutorial'||detailReceipt.lessonId!==pilotLessonId||
    detailReceipt.ack!=='canonical-v1'||detailReceipt.requestHeader!=='canonical-v1'||
    detailReceipt.cacheControl!=='no-store'||detailReceipt.verifiedByOwner!==true||!validVary(detailReceipt.vary)||
    !isHash(detailReceipt.snapshotSha256)||byteHash(rawDetail)!==detailReceipt.snapshotSha256)
   throw Error('Exact owner-acknowledged raw canonical detail receipt required.');
 checkedTime(detailReceipt.checkedAt,now);
 const rawText=typeof rawDetail==='string'?rawDetail:new TextDecoder('utf-8',{fatal:true}).decode(rawDetail);
 const decoded=JSON.parse(rawText);
 if(!keys(decoded,['body','revision','updatedAt'])||decoded.body?.id!==pilotLessonId||
    !Number.isSafeInteger(decoded.revision)||decoded.revision<1||typeof decoded.updatedAt!=='string')
   throw Error('Unexpected public detail response envelope.');
 // Pass original UTF-8 bytes as text to PostgreSQL; never hash JSON.stringify(decoded).
 const {rows}=await db.query(`select ($1::jsonb->'body')::text body_text,
   ($1::jsonb->>'revision')::integer revision,
   pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(($1::jsonb->'body')::text,'UTF8')),'hex') digest`,[rawText]);
 return {bodyText:rows[0].body_text,revision:rows[0].revision,pgBodySha256:rows[0].digest};
}
export async function createPilotReview({db,manifest,historicalSnapshot,freshSnapshot,rawDetail,metadataReceipt,canonicalReceipt,detailReceipt,hostedReceipt,manifestSha256=recordedDualReaderPlanSha256,now=Date.now()}){
 validateHostedReaderAck(hostedReceipt,{now});
 const hostedAt=checkedTime(hostedReceipt.checkedAt,now);
 for(const receipt of [metadataReceipt,canonicalReceipt,detailReceipt]){
  if(checkedTime(receipt?.checkedAt,now)<hostedAt)throw Error('Pilot requires fresh post-install source and metadata receipts after hosted acknowledgement.');
 }
 const rawReview=await createRawLessonReview({db,manifest,historicalSnapshot,freshSnapshot,metadataReceipt,canonicalReceipt,lessonId:pilotLessonId,manifestSha256,now});
 const plan=rawReview.plan;
 if(rawReview.state!=='raw-source-exact'||!plan||plan.id!==pilotLessonId||plan.positions.length!==2||
    !pilotPaths.every(path=>plan.positions.some(p=>p.kind==='semantic-table'&&JSON.stringify(p.path)===JSON.stringify(path)))||
    !isHash(rawReview.reviewSha256))throw Error('Both and only the two reviewed native-table pilot positions must qualify; held or changed source has no pilot.');
 const detail=await checkedRawDetail({db,rawDetail,detailReceipt,now});
 if(detail.revision!==plan.revision||detail.pgBodySha256!==plan.beforePgSha256||detail.bodyText!==plan.beforeBodyText)
  throw Error('Canonical raw list/detail/current owner metadata disagree; pilot held.');
 const summary={format:1,mode:'raw-jsonb-pilot-review-only',lessonId:pilotLessonId,revision:plan.revision,
  beforePgSha256:plan.beforePgSha256,afterPgSha256:plan.afterPgSha256,planSha256:dualReaderHash(plan),
  rawLessonReviewSha256:rawReview.reviewSha256,manifestSha256,
  historicalSnapshotSha256:byteHash(historicalSnapshot),canonicalListSnapshotSha256:byteHash(freshSnapshot),
  canonicalDetailSnapshotSha256:byteHash(rawDetail),metadataReceiptSha256:dualReaderHash(metadataReceipt),
  hostedAckReceiptSha256:dualReaderHash(hostedReceipt),canonicalListReceiptSha256:dualReaderHash(canonicalReceipt),
  canonicalDetailReceiptSha256:dualReaderHash(detailReceipt),positions:plan.positions.map(p=>({path:p.path,kind:p.kind,
   sourcePgSha256:p.sourcePgSha256,canonicalPgSha256:p.canonicalPgSha256,contextSha256:p.contextSha256}))};
 return {summary:{...summary,reviewSha256:dualReaderHash(summary)},plan};
}
export function validatePilotApproval(summary,approval,{now=Date.now(),notBefore}={}){
 const fields=['format','mode','approvedAt','lessonId','revision','beforePgSha256','afterPgSha256','reviewSha256'];
 if(!keys(approval,fields)||approval.format!==1||approval.mode!=='owner-approved-raw-jsonb-pilot'||
  ['lessonId','revision','beforePgSha256','afterPgSha256','reviewSha256'].some(k=>approval[k]!==summary[k]))
  throw Error('Explicit owner approval must bind the exact raw pilot review, source and inverse.');
 const {reviewSha256,...rest}=summary;
 if(dualReaderHash(rest)!==reviewSha256||checkedTime(approval.approvedAt,now)<notBefore)
  throw Error('Approval predates its source receipts or pilot review changed.');
 return true;
}
export async function emitPilot(args){
 if(!['apply','rollback'].includes(args.direction))throw Error('Choose apply or rollback.');
 const {summary,plan}=await createPilotReview(args),now=args.now??Date.now();
 const notBefore=Math.max(...[args.hostedReceipt,args.metadataReceipt,args.canonicalReceipt,args.detailReceipt].map(r=>checkedTime(r.checkedAt,now)));
 validatePilotApproval(summary,args.approval,{now,notBefore});
 return '-- Raw pilot review SHA256: '+summary.reviewSha256+'\n-- Canonical list receipt SHA256: '+summary.canonicalListReceiptSha256+'\n-- Canonical detail receipt SHA256: '+summary.canonicalDetailReceiptSha256+'\n'+
  losslessLessonBatch(plan,args.direction,{authorization:{mode:'owner-raw-pg-rollout',lessonId:pilotLessonId,revision:plan.revision,
   direction:args.direction,beforePgSha256:plan.beforePgSha256,afterPgSha256:plan.afterPgSha256,planSha256:summary.planSha256,
   reviewSha256:summary.reviewSha256,metadataReceiptSha256:summary.metadataReceiptSha256,
   hostedAckReceiptSha256:summary.hostedAckReceiptSha256,canonicalReceiptSha256:dualReaderHash([summary.canonicalListReceiptSha256,summary.canonicalDetailReceiptSha256]),
   ownerApprovalSha256:dualReaderHash(args.approval)}});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [command,...files]=process.argv.slice(2),db=new PGlite();
 try{
  if(!((command==='--review'&&files.length===7)||(command==='--emit'&&files.length===9)))throw Error('Usage: --review HISTORICAL RAW_LIST RAW_DETAIL METADATA HOSTED_ACK LIST_RECEIPT DETAIL_RECEIPT; --emit same files OWNER_APPROVAL apply|rollback');
  const args={db,manifest:loadRecordedDualReaderPlan(),historicalSnapshot:readFileSync(files[0]),freshSnapshot:readFileSync(files[1]),rawDetail:readFileSync(files[2]),
   metadataReceipt:JSON.parse(readFileSync(files[3])),hostedReceipt:JSON.parse(readFileSync(files[4])),canonicalReceipt:JSON.parse(readFileSync(files[5])),detailReceipt:JSON.parse(readFileSync(files[6]))};
  if(command==='--review')process.stdout.write(JSON.stringify((await createPilotReview(args)).summary,null,2)+'\n');
  else process.stdout.write(await emitPilot({...args,approval:JSON.parse(readFileSync(files[7])),direction:files[8]}));
 }catch(err){console.error(err.message);process.exitCode=1;}finally{await db.close();}
}
