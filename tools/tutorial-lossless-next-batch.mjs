// Offline review and paired SQL generation for one approved lesson. The
// caller supplies public response bytes and owner receipts. No remote DB is used.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {nativeTablePublishDatabase} from '../tests/tutorial-native-table-publish-database.mjs';
import {nativePublishPatchSha256,validateNativeSchemaReceipt} from './tutorial-lossless-native-schema.mjs';
import {dualReaderHash,loadRecordedDualReaderPlan} from './tutorial-dual-reader-batch.mjs';
import {losslessLessonBatch,nativeTablePublishProfile} from './tutorial-jsonb-lossless-batch.mjs';
import {bytesSha256} from './tutorial-dual-reader-rollout.mjs';
import {createLosslessBatchReview,completedPilotLessonId,maxLosslessPositions} from './tutorial-lossless-cohort.mjs';

const equalKeys=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
 Object.keys(obj).length===keys.length&&keys.every(key=>Object.hasOwn(obj,key));
const digest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const utf8=value=>typeof value==='string'?value:new TextDecoder('utf-8',{fatal:true}).decode(value);
const requiredVary=['accept','prefer','range','origin','x-erdene-tutorial-reader'];
function checkedAt(value,now){
 if(typeof value!=='string'||!/(?:Z|[+-]\d\d:\d\d)$/.test(value))throw Error('Expected a timestamp with an explicit timezone.');
 const time=Date.parse(value);
 if(!Number.isFinite(time)||time>now+300000||now-time>86400000)throw Error('Receipt or approval is stale or future-dated.');
 return time;
}
function validVary(value){
 if(!Array.isArray(value)||!value.every(v=>typeof v==='string'))return false;
 const fields=value.map(v=>v.trim().toLowerCase());
 return fields.length===1&&fields[0]==='*'||!fields.includes('*')&&requiredVary.every(v=>fields.includes(v));
}
async function checkedDetail({db,rawDetail,detailReceipt:r,lessonId},now){
 if(!equalKeys(r,['format','mode','rpc','lessonId','ack','snapshotSha256','checkedAt','requestHeader','cacheControl','vary','verifiedByOwner'])||
  r.format!==1||r.mode!=='owner-canonical-public-detail'||r.rpc!=='get_published_tutorial'||r.lessonId!==lessonId||
  r.ack!=='canonical-v1'||r.requestHeader!=='canonical-v1'||r.cacheControl!=='no-store'||r.verifiedByOwner!==true||
  !validVary(r.vary)||!digest(r.snapshotSha256)||r.snapshotSha256!==bytesSha256(rawDetail))
  throw Error('Exact acknowledged canonical detail bytes and matching owner receipt required.');
 checkedAt(r.checkedAt,now);
 const rawText=utf8(rawDetail),envelope=JSON.parse(rawText);
 if(!equalKeys(envelope,['body','revision','updatedAt'])||envelope.body?.id!==lessonId||
    !Number.isSafeInteger(envelope.revision)||envelope.revision<1||typeof envelope.updatedAt!=='string'||
    !Number.isFinite(Date.parse(envelope.updatedAt)))throw Error('Invalid canonical detail envelope.');
 // Compare the original bytes as PostgreSQL JSONB. JS decoding above only
 // inspects envelope identity; reserializing it would discard numeric scales.
 const {rows:[row]}=await db.query(`select ($1::text::jsonb->'body')::text as body_text,
  ($1::text::jsonb->>'revision')::integer as revision where $1::text is json object with unique keys`,[rawText]);
 if(!row)throw Error('Duplicate or invalid canonical detail JSON keys.');
 return row;
}

export async function createNextBatchReview(args){
 const {lessonId,detailReceipt,hostedReceipt,canonicalReceipt,metadataReceipt,schemaReceipt,now=Date.now()}=args;
 if(typeof lessonId!=='string'||lessonId===completedPilotLessonId||(lessonId==='kmp')!==(args.allowKmpRereview===true))
  throw Error('Select one next-batch lesson. KMP re-review requires the explicit KMP selection.');
 const notAfter=Math.min(...[metadataReceipt,canonicalReceipt,detailReceipt].map(r=>checkedAt(r?.checkedAt,now)));
 validateNativeSchemaReceipt(schemaReceipt,{now,notAfter});
 const {plan,summary:cohort}=await createLosslessBatchReview({...args,now});
 if(lessonId==='kmp'&&cohort.sourceState!=='explicit-kmp-rereview')throw Error('KMP requires its explicit revision-specific re-review.');
 const ackAt=checkedAt(hostedReceipt.checkedAt,now);
 for(const r of [detailReceipt,canonicalReceipt,metadataReceipt])
  if(checkedAt(r?.checkedAt,now)<ackAt)throw Error('Next-batch receipts must follow the hosted acknowledgement.');
 const {rows:[list]}=await args.db.query('select $1::text is json array with unique keys as valid',[utf8(args.freshSnapshot)]);
 if(!list.valid)throw Error('Duplicate or invalid canonical list JSON keys.');
 const detail=await checkedDetail(args,now);
 if(detail.revision!==plan.revision||detail.body_text!==plan.beforeBodyText||bytesSha256(detail.body_text)!==plan.beforePgSha256)
  throw Error('Raw canonical list, detail and metadata disagree on the source lesson.');
 const receipts={metadataReceiptSha256:cohort.metadataReceiptSha256,hostedAckReceiptSha256:cohort.hostedAckReceiptSha256,
  canonicalListReceiptSha256:cohort.canonicalListReceiptSha256,canonicalDetailReceiptSha256:dualReaderHash(detailReceipt),
  schemaReceiptSha256:dualReaderHash(schemaReceipt)};
 const summary={format:1,mode:'raw-jsonb-next-batch-review-only',lessonId,revision:plan.revision,
  beforePgSha256:plan.beforePgSha256,afterPgSha256:plan.afterPgSha256,planSha256:cohort.planSha256,
  cohortReviewSha256:cohort.reviewSha256,manifestSha256:cohort.manifestSha256,historicalSnapshotSha256:cohort.historicalSnapshotSha256,
  canonicalListSnapshotSha256:cohort.canonicalListSnapshotSha256,canonicalDetailSnapshotSha256:detailReceipt.snapshotSha256,
  schemaProfile:nativeTablePublishProfile,schemaPatchSha256:nativePublishPatchSha256,
  policy:cohort.policy,sourceState:cohort.sourceState,...receipts,receiptsSha256:dualReaderHash(receipts),
  positions:cohort.positions,positionsSha256:dualReaderHash(cohort.positions)};
 return {summary:{...summary,reviewSha256:dualReaderHash(summary)},plan};
}

export function validateNextBatchApproval(summary,approval,{now=Date.now(),notBefore}={}){
 const bound=['lessonId','revision','beforePgSha256','afterPgSha256','positionsSha256','receiptsSha256','schemaReceiptSha256','reviewSha256'];
 if(!equalKeys(approval,['format','mode','approvedAt',...bound])||approval.format!==1||approval.mode!=='owner-approved-raw-jsonb-next-batch-pair'||
  !summary||summary.mode!=='raw-jsonb-next-batch-review-only'||summary.lessonId===completedPilotLessonId||
  summary.schemaProfile!==nativeTablePublishProfile||summary.schemaPatchSha256!==nativePublishPatchSha256||!digest(summary.schemaReceiptSha256)||
  !Array.isArray(summary.positions)||summary.positions.length<1||summary.positions.length>maxLosslessPositions||
  summary.positions.some(p=>p.kind!=='semantic-table'||!digest(p.sourcePgSha256)||p.nativeInversePgSha256!==p.sourcePgSha256)||
  bound.some(key=>approval[key]!==summary[key]))throw Error('Explicit owner approval must match this exact lesson, positions, receipts and SQL pair.');
 const {reviewSha256,...beforeHash}=summary;
 if(!digest(reviewSha256)||dualReaderHash(beforeHash)!==reviewSha256||dualReaderHash(summary.positions)!==summary.positionsSha256)
  throw Error('Next-batch review or position digest differs.');
 if(!Number.isFinite(notBefore)||checkedAt(approval.approvedAt,now)<notBefore)
  throw Error('Approval predates its bound source receipts.');
 return true;
}

export async function emitNextBatch(args){
 if(args.direction!==undefined)throw Error('Approve and emit the apply and rollback pair together.');
 const now=args.now??Date.now(),{summary,plan}=await createNextBatchReview({...args,now});
 const notBefore=Math.max(...[args.metadataReceipt,args.hostedReceipt,args.canonicalReceipt,args.detailReceipt,args.schemaReceipt].map(r=>checkedAt(r.checkedAt,now)));
 validateNextBatchApproval(summary,args.approval,{now,notBefore});
 const ownerApprovalSha256=dualReaderHash(args.approval);
 const base={mode:'owner-raw-pg-native-publish',schemaProfile:nativeTablePublishProfile,schemaPatchSha256:summary.schemaPatchSha256,
  schemaReceiptSha256:summary.schemaReceiptSha256,lessonId:summary.lessonId,revision:summary.revision,
  beforePgSha256:summary.beforePgSha256,afterPgSha256:summary.afterPgSha256,planSha256:summary.planSha256,
  reviewSha256:summary.reviewSha256,metadataReceiptSha256:summary.metadataReceiptSha256,hostedAckReceiptSha256:summary.hostedAckReceiptSha256,
  canonicalReceiptSha256:dualReaderHash([summary.canonicalListReceiptSha256,summary.canonicalDetailReceiptSha256]),ownerApprovalSha256};
 const render=direction=>'-- Owner-approved per-lesson review SHA256: '+summary.reviewSha256+
  '\n-- Ordered position set SHA256: '+summary.positionsSha256+'\n-- Bound receipts SHA256: '+summary.receiptsSha256+
  '\n-- Owner approval SHA256: '+ownerApprovalSha256+'\n-- Bound native schema receipt SHA256: '+summary.schemaReceiptSha256+
  '\n-- Native publication release SHA256: '+summary.schemaPatchSha256+'\n'+
  losslessLessonBatch(plan,direction,{authorization:{...base,direction},schemaProfile:nativeTablePublishProfile});
 const applySql=render('apply'),rollbackSql=render('rollback');
 return {format:1,mode:'owner-approved-raw-jsonb-next-batch-pair',lessonId:summary.lessonId,revision:summary.revision,
  beforePgSha256:summary.beforePgSha256,afterPgSha256:summary.afterPgSha256,reviewSha256:summary.reviewSha256,ownerApprovalSha256,
  schemaProfile:nativeTablePublishProfile,schemaPatchSha256:summary.schemaPatchSha256,schemaReceiptSha256:summary.schemaReceiptSha256,
  applySha256:bytesSha256(applySql),rollbackSha256:bytesSha256(rollbackSql),applySql,rollbackSql};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [command,...params]=process.argv.slice(2);
 let db;
 try{
  let allowKmpRereview=false,maxPositions=maxLosslessPositions;
  const seen=new Set();
  while(params[0]?.startsWith('--')){
   const option=params.shift(),key=option.split('=')[0];
   if(seen.has(key))throw Error('Duplicate next-batch option.');seen.add(key);
   if(option==='--rereview-kmp')allowKmpRereview=true;
   else if(/^--max-positions=[1-8]$/.test(option))maxPositions=Number(option.split('=')[1]);
   else throw Error('Unknown next-batch option.');
  }
  if(command!=='--review'&&command!=='--emit-pair'||params.length!==(command==='--review'?9:10))
   throw Error('Usage: --review|--emit-pair [--rereview-kmp] [--max-positions=N] LESSON HISTORICAL CURRENT_LIST CURRENT_DETAIL METADATA HOSTED_ACK LIST_RECEIPT DETAIL_RECEIPT SCHEMA_RECEIPT [OWNER_APPROVAL]');
  const [lessonId,historical,list,detail,metadata,hosted,listReceipt,detailReceipt,schemaReceipt,approval]=params;
  db=await nativeTablePublishDatabase();
  const json=async path=>{
   const raw=utf8(readFileSync(path)),{rows:[row]}=await db.query('select $1::text is json object with unique keys as valid',[raw]);
   if(!row.valid)throw Error('Receipt and approval files must be JSON objects with unique keys.');
   return JSON.parse(raw);
  };
  const inputs={db,lessonId,maxPositions,allowKmpRereview,manifest:loadRecordedDualReaderPlan(),
   historicalSnapshot:readFileSync(historical),freshSnapshot:readFileSync(list),rawDetail:readFileSync(detail),
   metadataReceipt:await json(metadata),hostedReceipt:await json(hosted),canonicalReceipt:await json(listReceipt),detailReceipt:await json(detailReceipt),schemaReceipt:await json(schemaReceipt)};
  const result=command==='--review'?(await createNextBatchReview(inputs)).summary:await emitNextBatch({...inputs,approval:await json(approval)});
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
 }catch(error){console.error(error.message);process.exitCode=1;}finally{await db?.close();}
}
