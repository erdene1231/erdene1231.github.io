// Offline public-only post-commit verification. This command never fetches
// data or executes migration SQL; read snapshots must be owner-attested local
// raw HTTP bytes, not SDK-decoded/JSON.stringify values.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {dualReaderHash} from './tutorial-dual-reader-batch.mjs';
import {verifyOwnerBatchProof} from './tutorial-lossless-owner-proof.mjs';
import {validateNextBatchApproval} from './tutorial-lossless-next-batch.mjs';
import {validateNativeSchemaReceipt,nativePublishPatchSha256} from './tutorial-lossless-native-schema.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex');
const hashOk=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const slugOk=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/.test(x);
const revisionOk=x=>Number.isSafeInteger(x)&&x>=1&&x<=2147483647;
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=msg=>{throw Error(msg);};
const listShape=['format','mode','ack','snapshotSha256','checkedAt','requestHeader','cacheControl','vary','verifiedByOwner'];
const detailShape=[...listShape,'rpc','lessonId'];
const visibilityShape=['format','mode','phase','reviewSha256','checkedAt','publishedIds','hiddenIds','verifiedByOwner'];
const requiredVary=['accept','prefer','range','origin','x-erdene-tutorial-reader'];
const safeVary=vary=>{
 if(!Array.isArray(vary)||!vary.every(x=>typeof x==='string'))return false;
 const here=vary.map(x=>x.trim().toLowerCase());
 return here.length===1&&here[0]==='*'||!here.includes('*')&&requiredVary.every(x=>here.includes(x));
};
const timestamp=(value,now,age=86400000)=>{
 if(typeof value!=='string'||!/(?:Z|[+-]\d\d:\d\d)$/.test(value))fail('Receipt timestamp must include timezone.');
 const t=Date.parse(value);
 if(!Number.isFinite(t)||t>now+300000||now-t>age)fail('Receipt is stale or future-dated.');
 return t;
};
const utf8=raw=>{
 if(typeof raw==='string')return raw;
 if(!(raw instanceof Uint8Array))fail('Raw HTTP response bytes required.');
 return new TextDecoder('utf-8',{fatal:true}).decode(raw);
};
function checkedReceipt(input,{dialect,rpc,id,earliest,latest,now}){
 if(!keys(input,['raw','receipt']))fail('Exact raw public response and receipt required.');
 const r=input.receipt,detail=rpc==='get_published_tutorial';
 const canonical=dialect==='canonical',name='owner-'+dialect+'-public-'+(detail?'detail':'response');
 if(!keys(r,detail?detailShape:listShape)||r.format!==1||r.mode!==name||
  r.ack!==(canonical?'canonical-v1':'legacy')||r.requestHeader!==(canonical?'canonical-v1':null)||
  r.cacheControl!=='no-store'||!safeVary(r.vary)||r.verifiedByOwner!==true||
  (detail&&(r.rpc!==rpc||r.lessonId!==id))||!hashOk(r.snapshotSha256))
  fail('Public receipt does not attest the exact reader mode, no-store, Vary, or endpoint.');
 const t=timestamp(r.checkedAt,now);
 if(t<earliest||t>latest)fail('Public capture is outside the verified phase.');
 const raw=utf8(input.raw);
 if(sha(input.raw)!==r.snapshotSha256)fail('Raw public response byte digest differs.');
 return {raw,receipt:r,receiptSha256:dualReaderHash(r),snapshotSha256:r.snapshotSha256};
}
function checkedVisibility(receipt,{review,phase,earliest,latest,now}){
 if(!keys(receipt,visibilityShape)||receipt.format!==1||receipt.mode!=='owner-public-catalog-visibility'||
   receipt.phase!==phase||receipt.reviewSha256!==review.reviewSha256||receipt.verifiedByOwner!==true)
  fail('Exact owner-attested visibility manifest required.');
 const t=timestamp(receipt.checkedAt,now);
 if(t<earliest||t>latest)fail('Visibility manifest is outside the verified phase.');
 const pub=receipt.publishedIds,hidden=receipt.hiddenIds;
 if(!Array.isArray(pub)||!pub.length||!Array.isArray(hidden)||!pub.every(slugOk)||!hidden.every(slugOk)||
   new Set(pub).size!==pub.length||new Set(hidden).size!==hidden.length||
   pub.some(id=>hidden.includes(id))||!pub.includes(review.lessonId))fail('Visibility manifest IDs overlap, are malformed, or omit reviewed lesson.');
 return {publishedIds:pub,hiddenIds:[...hidden].sort(),receiptSha256:dualReaderHash(receipt)};
}
// SQL extracts and hashes exact body::text. Never pass a JSON-parsed body back
// into PostgreSQL. Explicit ordinality preserves list order.
const rowFields=`jsonb_typeof(row)='object' and jsonb_typeof(row->'body')='object'
 and jsonb_typeof(row->'revision')='number' and jsonb_typeof(row#>'{body,id}')='string'
 and jsonb_typeof(row#>'{body,order}')='number' as shape,
 row#>>'{body,id}' as id,row->>'revision' as revision,row#>>'{body,order}' as "order",
 encode(sha256(convert_to((row->'body')::text,'UTF8')),'hex') as hash`;
function checkedRow(r){
 const revision=Number(r.revision),order=Number(r.order);
 if(!r.shape||!slugOk(r.id)||!/^\d+$/.test(r.revision)||!revisionOk(revision)||
   !/^\d+$/.test(r.order)||!Number.isSafeInteger(order)||order<1||!hashOk(r.hash))fail('Malformed public envelope or authoritative revision/order.');
 return {id:r.id,revision,order,pgBodySha256:r.hash};
}
async function listRows(db,text){
 const {rows:[shape]}=await db.query('select $1::text is json array with unique keys as valid',[text]);
 if(!shape.valid)fail('Expected exact raw public list.');
 const {rows}=await db.query(`select ${rowFields},row-ARRAY['body','revision']='{}'::jsonb
  and (select count(*) from json_each(rawrow))=2 as fields
  from json_array_elements($1::text::json) with ordinality e(rawrow,ord)
  cross join lateral (select rawrow::jsonb as row) r order by ord`,[text]);
 const ids=new Set();
 return rows.map(r=>{if(!r.fields||ids.has(r.id))fail('Duplicate or malformed public list envelope.');ids.add(r.id);return checkedRow(r);});
}
async function detailRow(db,text,hidden=false){
 const {rows:[shape]}=await db.query('select $1::text is json with unique keys as valid, jsonb_typeof($1::text::jsonb) type',[text]);
 if(hidden){if(!shape.valid||shape.type!=='null')fail('Known hidden lesson is exposed by public detail.');return null;}
 if(!shape.valid||shape.type!=='object')fail('Reviewed public detail is absent or malformed.');
 const {rows:[r]}=await db.query(`select ${rowFields},
  row-ARRAY['body','revision','updatedAt']='{}'::jsonb and jsonb_typeof(row->'updatedAt')='string'
  and (select count(*) from json_each($1::text::json))=3 as fields,row->>'updatedAt' as "updatedAt"
  from (select $1::text::jsonb as row) q`,[text]);
 if(!r.fields||typeof r.updatedAt!=='string'||!/(?:Z|[+-]\d\d:\d\d)$/.test(r.updatedAt)||!Number.isFinite(Date.parse(r.updatedAt)))
  fail('Malformed public detail metadata.');
 return {...checkedRow(r),updatedAt:r.updatedAt};
}
function parity(a,b){
 if(!same(a.map(({id,revision,order})=>[id,revision,order]),b.map(({id,revision,order})=>[id,revision,order])))
  fail('Reader dialect list IDs/order/revisions disagree.');
}
async function checkedBundle(db,bundle,{review,phase,earliest,latest,now}){
 if(!keys(bundle,['visibility','canonicalList','legacyList','details'])||!Array.isArray(bundle.details))
  fail('Expected complete raw list/detail verification bundle.');
 const manifest=checkedVisibility(bundle.visibility,{review,phase,earliest,latest,now});
 const options={earliest,latest,now};
 const canonList=checkedReceipt(bundle.canonicalList,{...options,dialect:'canonical',rpc:'get_tutorials'});
 const legacyList=checkedReceipt(bundle.legacyList,{...options,dialect:'legacy',rpc:'get_tutorials'});
 const canonical=await listRows(db,canonList.raw),legacy=await listRows(db,legacyList.raw);
 parity(canonical,legacy);
 if(!same(canonical.map(x=>x.id),manifest.publishedIds))fail('Public catalog differs from the owner visibility manifest.');
 if(canonical.some(x=>manifest.hiddenIds.includes(x.id)))fail('Known hidden lesson appears in public list.');
 const expected=new Set([review.lessonId,...manifest.hiddenIds]),seen=new Set(),detailDigests=[];
 let targetDetail;
 for(const d of bundle.details){
  if(!keys(d,['lessonId','canonical','legacy'])||!expected.has(d.lessonId)||seen.has(d.lessonId))
   fail('Unexpected, duplicate or malformed public detail capture.');
  seen.add(d.lessonId);
  const hidden=d.lessonId!==review.lessonId;
  const c=checkedReceipt(d.canonical,{...options,dialect:'canonical',rpc:'get_published_tutorial',id:d.lessonId});
  const l=checkedReceipt(d.legacy,{...options,dialect:'legacy',rpc:'get_published_tutorial',id:d.lessonId});
  const cRow=await detailRow(db,c.raw,hidden),lRow=await detailRow(db,l.raw,hidden);
  if(!hidden){
   const {updatedAt:ct,...cr}=cRow,{updatedAt:lt,...lr}=lRow;
   if(!same(cr,canonical.find(x=>x.id===review.lessonId))||!same(lr,legacy.find(x=>x.id===review.lessonId))||ct!==lt)
    fail('Public list/detail raw digest, identity, revision, order or detail metadata disagree.');
   targetDetail={canonical:c,legacy:l,updatedAt:ct};
  }
  detailDigests.push({id:d.lessonId,canonical:c.receiptSha256,legacy:l.receiptSha256});
 }
 if(seen.size!==expected.size||!targetDetail)fail('Missing reviewed or known-hidden public detail captures.');
 const summary={publicLessons:canonical.length,hiddenLessons:manifest.hiddenIds.length,
   visibilityReceiptSha256:manifest.receiptSha256,canonicalListSnapshotSha256:canonList.snapshotSha256,
   legacyListSnapshotSha256:legacyList.snapshotSha256,canonicalListReceiptSha256:canonList.receiptSha256,
   legacyListReceiptSha256:legacyList.receiptSha256,
   detailsReceiptSha256:dualReaderHash(detailDigests.sort((a,b)=>a.id.localeCompare(b.id)))};
 return {manifest,canonical,legacy,targetDetail,summary,canonList};
}
function exactTarget(before,after,review,direction){
 const prior=before.find(r=>r.id===review.lessonId),current=after.find(r=>r.id===review.lessonId);
 if(!prior||!current||prior.revision!==review.revision||prior.pgBodySha256!==review.beforePgSha256||
   current.revision!==review.revision+(direction==='rollback'?2:1)||prior.order!==current.order)
  fail('Reviewed target source or expected authoritative post revision differs.');
 return current;
}
export async function verifyLosslessNextBatch({db,review,approval,schemaReceipt,ownerHistoryProof,direction,pre,post,now=Date.now()}){
 if(!['apply','rollback'].includes(direction)||review?.format!==1||review.mode!=='raw-jsonb-next-batch-review-only'||
  !slugOk(review.lessonId)||!revisionOk(review.revision)||review.revision>2147483645||!hashOk(review.beforePgSha256)||
  !hashOk(review.afterPgSha256)||review.beforePgSha256===review.afterPgSha256||!hashOk(review.reviewSha256))
  fail('Exact reviewed raw next-batch source/target/revision required.');
 if(review.schemaProfile!=='native-table-publish'||review.schemaPatchSha256!==nativePublishPatchSha256||
  !hashOk(review.schemaReceiptSha256)||!schemaReceipt||dualReaderHash(schemaReceipt)!==review.schemaReceiptSha256)
  fail('Exact native-table-publish schema receipt/profile bound to the approved review required.');
 const {reviewSha256,...rest}=review;
 if(dualReaderHash(rest)!==reviewSha256)fail('Review digest differs.');
 // The original approved review is immutable evidence. Its captures must
 // have been fresh at approval, not necessarily on a much later rollback.
 const approvalAt=timestamp(approval?.approvedAt,now,Number.POSITIVE_INFINITY);
 const sourceReceipts=[pre?.canonicalList?.receipt,pre?.details?.find(x=>x.lessonId===review.lessonId)?.canonical?.receipt];
 const schemaNotAfter=Math.min(approvalAt,...sourceReceipts.map(r=>Date.parse(r?.checkedAt)));
 validateNativeSchemaReceipt(schemaReceipt,{now:approvalAt,notAfter:schemaNotAfter});
 const notBefore=Math.max(Date.parse(schemaReceipt.checkedAt),...sourceReceipts.map(r=>Date.parse(r?.checkedAt)));
 validateNextBatchApproval(review,approval,{now:approvalAt,notBefore});
 const {metadataReceiptSha256,hostedAckReceiptSha256,canonicalListReceiptSha256,canonicalDetailReceiptSha256,schemaReceiptSha256}=review;
 if(![metadataReceiptSha256,hostedAckReceiptSha256,canonicalListReceiptSha256,canonicalDetailReceiptSha256,schemaReceiptSha256].every(hashOk)||
   review.receiptsSha256!==dualReaderHash({metadataReceiptSha256,hostedAckReceiptSha256,canonicalListReceiptSha256,canonicalDetailReceiptSha256,schemaReceiptSha256}))
  fail('Review receipt set digest differs.');
 const owner=verifyOwnerBatchProof({review,proof:ownerHistoryProof,phase:direction,now});
 const ownerAt=timestamp(owner.checkedAt,now);
 if(ownerAt<approvalAt)fail('Owner execution proof predates approval.');
 const a=await checkedBundle(db,pre,{review,phase:'preapply',earliest:approvalAt-86400000,latest:approvalAt,now:approvalAt});
 const b=await checkedBundle(db,post,{review,phase:direction,earliest:ownerAt,latest:now+300000,now});
 // Reuse the exact approved canonical source list and detail, not a
 // lookalike later snapshot with a different raw body representation.
 if(a.canonList.snapshotSha256!==review.canonicalListSnapshotSha256||a.canonList.receiptSha256!==review.canonicalListReceiptSha256||
   a.targetDetail.canonical.snapshotSha256!==review.canonicalDetailSnapshotSha256||
   a.targetDetail.canonical.receiptSha256!==review.canonicalDetailReceiptSha256)
  fail('Pre-apply canonical captures do not match the exact approved review.');
 if(!same(a.manifest.publishedIds,b.manifest.publishedIds)||!same(a.manifest.hiddenIds,b.manifest.hiddenIds))
  fail('Unexpected public visibility or catalog ordering change.');
 for(const dialect of ['canonical','legacy']){
  const nonTarget=rows=>rows.filter(x=>x.id!==review.lessonId);
  if(!same(nonTarget(a[dialect]),nonTarget(b[dialect])))fail('Unexpected non-reviewed public lesson digest or revision change.');
 }
 const canonical=exactTarget(a.canonical,b.canonical,review,direction),legacy=exactTarget(a.legacy,b.legacy,review,direction);
 const expected=direction==='apply'?review.afterPgSha256:review.beforePgSha256;
 if(canonical.pgBodySha256!==expected||legacy.pgBodySha256!==review.beforePgSha256)
  fail('Post-commit exact raw canonical/legacy lesson digest differs.');
 if(owner.pgBodySha256!==canonical.pgBodySha256||owner.revision!==canonical.revision||owner.reviewSha256!==review.reviewSha256)
  fail('Owner execution proof and public canonical source differ.');
 if(Date.parse(b.targetDetail.updatedAt)<Date.parse(a.targetDetail.updatedAt))fail('Public detail updatedAt went backwards.');
 const result={format:1,mode:'verified-lossless-next-batch-public',direction,lessonId:review.lessonId,reviewSha256,
  approvalSha256:dualReaderHash(approval),schemaProfile:review.schemaProfile,schemaPatchSha256:review.schemaPatchSha256,schemaReceiptSha256,ownerProofSha256:owner.proofSha256,revision:canonical.revision,
  canonicalPgBodySha256:canonical.pgBodySha256,legacyPgBodySha256:legacy.pgBodySha256,
  pre:a.summary,post:b.summary,unchangedPublicLessons:b.canonical.length-1,hiddenAbsenceBothModes:true,exactBodyText:true,
  checkedAt:new Date(now).toISOString()};
 return {...result,verificationSha256:dualReaderHash(result)};
}
function loadBundle(spec,prefix){
 if(!keys(spec,['visibility','canonicalList','legacyList','details'])||!Array.isArray(spec.details))fail('Invalid bundle file specification.');
 const from=path=>{if(typeof path!=='string'||!path)fail('Bundle entries require explicit local file paths.');return readFileSync(resolve(prefix,path));};
 const json=path=>JSON.parse(from(path));
 const response=x=>{
  if(!keys(x,['raw','receipt']))fail('Invalid capture file specification.');
  return {raw:from(x.raw),receipt:json(x.receipt)};
 };
 return {visibility:json(spec.visibility),canonicalList:response(spec.canonicalList),legacyList:response(spec.legacyList),
   details:spec.details.map(x=>{
    if(!keys(x,['lessonId','canonical','legacy']))fail('Invalid detail file specification.');
    return {lessonId:x.lessonId,canonical:response(x.canonical),legacy:response(x.legacy)};
   })};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [command,reviewFile,approvalFile,schemaFile,ownerProofFile,bundleFile,...excess]=process.argv.slice(2);
 const db=new PGlite();
 try{
  if(command!=='--verify'||!reviewFile||!approvalFile||!schemaFile||!ownerProofFile||!bundleFile||excess.length)
   fail('Usage: --verify REVIEW APPROVAL SCHEMA_RECEIPT OWNER_HISTORY_PROOF BUNDLE_SPEC');
  const json=path=>JSON.parse(readFileSync(path));
  const spec=json(bundleFile),prefix=dirname(resolve(bundleFile));
  if(!keys(spec,['direction','pre','post']))fail('Invalid verification file specification.');
  const result=await verifyLosslessNextBatch({db,review:json(reviewFile),approval:json(approvalFile),schemaReceipt:json(schemaFile),ownerHistoryProof:json(ownerProofFile),
   direction:spec.direction,pre:loadBundle(spec.pre,prefix),post:loadBundle(spec.post,prefix)});
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
 }catch(e){console.error(String(e.message).slice(0,300));process.exitCode=1;}finally{await db.close();}
}
