// Owner-only, offline generation/verification of a metadata SELECT. This tool
// does not connect to production, read private draft bodies, or execute SQL.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {dualReaderHash} from './tutorial-dual-reader-batch.mjs';
import {protectedIds} from './tutorial-visual-batch.mjs';
import {nativePublishPatchSha256,nativeSchemaExactPredicate} from './tutorial-lossless-native-schema.mjs';

const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const fields=(v,list)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===list.length&&list.every(k=>Object.hasOwn(v,k));
const validPath=p=>Array.isArray(p)&&(p.length===4||p.length===6&&p[0]==='translations'&&p[1]==='en')&&p.at(-4)==='sections'&&p.at(-2)==='blocks'&&Number.isInteger(p.at(-3))&&p.at(-3)>=0&&p.at(-3)<80&&Number.isInteger(p.at(-1))&&p.at(-1)>=0&&p.at(-1)<100;
const steps={preflight:0,apply:1,rollback:2};
function validTime(value,now){
 const n=typeof value==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(value)?Date.parse(value):NaN;
 if(!Number.isFinite(n)||n>now+300000||now-n>86400000)throw Error('Owner proof is stale, future-dated or missing an explicit timezone.');
}
export function checkedOwnerProofReview(review){
 if(!review||review.format!==1||review.mode!=='raw-jsonb-next-batch-review-only'||
   review.schemaProfile!=='native-table-publish'||review.schemaPatchSha256!==nativePublishPatchSha256||!hash(review.schemaReceiptSha256)||
   typeof review.lessonId!=='string'||!/^[a-z0-9-]{1,80}$/.test(review.lessonId)||protectedIds.has(review.lessonId)||review.lessonId==='string-hashing'||
   !Number.isSafeInteger(review.revision)||review.revision<1||review.revision>2147483645||
   ![review.beforePgSha256,review.afterPgSha256,review.reviewSha256,review.positionsSha256].every(hash)||
   review.beforePgSha256===review.afterPgSha256||!Array.isArray(review.positions)||review.positions.length<1||review.positions.length>8||
   review.positions.some(p=>!fields(p,['path','kind','sourcePgSha256','canonicalPgSha256','contextSha256','nativeInversePgSha256'])||!validPath(p.path)||
    p.kind!=='semantic-table'||![p.sourcePgSha256,p.canonicalPgSha256,p.contextSha256].every(hash)||p.sourcePgSha256===p.canonicalPgSha256||p.nativeInversePgSha256!==p.sourcePgSha256)||
   new Set(review.positions.map(p=>JSON.stringify(p.path))).size!==review.positions.length)
  throw Error('Exact, nonprotected small next-batch review required.');
 const {reviewSha256,...rest}=review;
 if(dualReaderHash(rest)!==reviewSha256||dualReaderHash(review.positions)!==review.positionsSha256)throw Error('Review/position digest differs.');
 return review;
}
const phaseStep=phase=>{
 if(!Object.hasOwn(steps,phase))throw Error('Choose preflight, apply or rollback proof.');
 return steps[phase];
};
// Only a metadata SELECT. Explicit known public candidate ID, two future
// history revision slots, owner-only overlay digest, and draft existence only.
// Hidden/missing current row discloses no body digest.
export function ownerBatchProofQuery(review,phase){
 checkedOwnerProofReview(review);phaseStep(phase);
 const id=review.lessonId,r=review.revision;
 const digest=expr=>`pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to((${expr})::text,'UTF8')),'hex')`;
 return `-- Read-only exact owner verification. Never select a draft or history body.
with current_row as (
 select c.revision,c.published,case when c.published then ${digest('c.body')} end as body_hash
 from public.tutorial_catalog c where c.id='${id}'
), reviewed_history as (
 select h.revision,h.actor_id is null as actor_null,
  ${digest('h.previous_body')} as previous_hash,${digest('h.new_body')} as new_hash
 from public.tutorial_changes h where h.tutorial_id='${id}' and h.revision in (${r+1},${r+2})
), reviewed_overlays as (
 select m.path,m.source_revision,${digest('m.source_block')} as source_hash,${digest('m.canonical_block')} as canonical_hash
 from study_private.tutorial_reader_legacy_blocks m where m.tutorial_id='${id}'
)
select pg_catalog.jsonb_build_object(
 'format',1,'mode','owner-lossless-next-batch-history-proof','phase','${phase}',
 'reviewSha256','${review.reviewSha256}','lessonId','${id}',
 'schemaProfile','native-table-publish','schemaPatchSha256','${review.schemaPatchSha256}',
 'schemaReceiptSha256','${review.schemaReceiptSha256}','currentSchemaExact',${nativeSchemaExactPredicate()},
 'checkedAt',pg_catalog.to_char(pg_catalog.clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'unimpersonatedOwner',current_user='postgres' and auth.uid() is null,
 'current',(select pg_catalog.jsonb_build_object('revision',revision,'published',published,'pgBodySha256',body_hash) from current_row),
 'hasActiveDraft',exists(select 1 from public.tutorial_drafts d where d.tutorial_id='${id}'),
 'history',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('revision',revision,'actorIsNull',actor_null,
   'previousPgSha256',previous_hash,'newPgSha256',new_hash) order by revision) from reviewed_history),'[]'::jsonb),
 'overlays',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('path',path,'sourceRevision',source_revision,
   'sourcePgSha256',source_hash,'canonicalPgSha256',canonical_hash) order by path) from reviewed_overlays),'[]'::jsonb)
) as receipt;
`;
}
// The owner retains this visibility receipt privately. It exposes no hidden
// bodies, only the catalog IDs necessary to prove absence through public RPCs.
// Existing reader order may contain ties. Read the existing public RPC in
// this same read-only statement and crosscheck its ID set against catalog
// publication flags; never invent a tie-breaking rule.
export function ownerVisibilityQuery(review,phase){
 checkedOwnerProofReview(review);
 if(!['preapply','apply','rollback'].includes(phase))throw Error('Choose preapply, apply or rollback visibility proof.');
 return `-- Read-only visibility metadata; never select a hidden or draft body.
with published_ids as (
 select c.id from public.tutorial_catalog c where c.published
), reader_ids as materialized (
 select r#>>'{body,id}' as id,ord from pg_catalog.jsonb_array_elements(public.get_tutorials()) with ordinality as t(r,ord)
), hidden_ids as (
 select c.id from public.tutorial_catalog c where not c.published
)
select pg_catalog.jsonb_build_object(
 'format',1,'mode','owner-public-catalog-visibility','phase','${phase}',
 'reviewSha256','${review.reviewSha256}',
 'checkedAt',pg_catalog.to_char(pg_catalog.clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'publishedIds',coalesce((select pg_catalog.jsonb_agg(id order by ord) from reader_ids),'[]'::jsonb),
 'hiddenIds',coalesce((select pg_catalog.jsonb_agg(id order by id) from hidden_ids),'[]'::jsonb),
 'verifiedByOwner',${nativeSchemaExactPredicate()}
   and (select pg_catalog.count(*) from reader_ids)=(select pg_catalog.count(*) from published_ids)
   and (select pg_catalog.count(*) from reader_ids)=(select pg_catalog.count(distinct id) from reader_ids)
   and not exists(select id from reader_ids except select id from published_ids)
   and not exists(select id from published_ids except select id from reader_ids)
) as receipt;
`;
}
function sortedPaths(rows){return [...rows].sort((a,b)=>JSON.stringify(a.path).localeCompare(JSON.stringify(b.path)));}
export function verifyOwnerBatchProof({review,proof,phase,now=Date.now()}){
 checkedOwnerProofReview(review);const n=phaseStep(phase);
 if(!fields(proof,['format','mode','phase','reviewSha256','lessonId','schemaProfile','schemaPatchSha256','schemaReceiptSha256','currentSchemaExact','checkedAt','unimpersonatedOwner','current','hasActiveDraft','history','overlays'])||
   proof.format!==1||proof.mode!=='owner-lossless-next-batch-history-proof'||proof.phase!==phase||proof.reviewSha256!==review.reviewSha256||
   proof.lessonId!==review.lessonId||proof.schemaProfile!==review.schemaProfile||proof.schemaPatchSha256!==review.schemaPatchSha256||
   proof.schemaReceiptSha256!==review.schemaReceiptSha256||proof.currentSchemaExact!==true||proof.unimpersonatedOwner!==true||proof.hasActiveDraft!==false||
   !fields(proof.current,['revision','published','pgBodySha256'])||proof.current.published!==true||
   !Array.isArray(proof.history)||!Array.isArray(proof.overlays))throw Error('Expected exact native-publish schema, unimpersonated owner proof and no active draft; fail closed.');
 validTime(proof.checkedAt,now);
 const expectedHash=n===1?review.afterPgSha256:review.beforePgSha256;
 if(proof.current.revision!==review.revision+n||proof.current.pgBodySha256!==expectedHash)throw Error('Exact current published revision/body hash differs.');
 const history=[];
 if(n>=1)history.push({revision:review.revision+1,actorIsNull:true,previousPgSha256:review.beforePgSha256,newPgSha256:review.afterPgSha256});
 if(n===2)history.push({revision:review.revision+2,actorIsNull:true,previousPgSha256:review.afterPgSha256,newPgSha256:review.beforePgSha256});
 if(!isDeepStrictEqual(proof.history,history))throw Error('Exact history count, revision, source/target or null owner actor differs.');
 const expected=n===1?review.positions.map(p=>({path:p.path.map(String),sourceRevision:review.revision,
  sourcePgSha256:p.sourcePgSha256,canonicalPgSha256:p.canonicalPgSha256})):[];
 if(!isDeepStrictEqual(sortedPaths(proof.overlays),sortedPaths(expected)))throw Error('Exact overlay count, path, source revision or raw block digest differs.');
 return {format:1,mode:'verified-owner-lossless-history',phase,lessonId:review.lessonId,revision:proof.current.revision,
  pgBodySha256:expectedHash,reviewSha256:review.reviewSha256,schemaPatchSha256:review.schemaPatchSha256,schemaReceiptSha256:review.schemaReceiptSha256,checkedAt:proof.checkedAt,
  historyCount:history.length,overlayCount:expected.length,proofSha256:dualReaderHash(proof)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [command,reviewPath,phase,proofPath,...etc]=process.argv.slice(2);
 try{
  if(etc.length||!((['--query','--visibility'].includes(command)&&reviewPath&&phase&&!proofPath)||(command==='--verify'&&reviewPath&&phase&&proofPath)))
   throw Error('Usage: --query REVIEW preflight|apply|rollback; --visibility REVIEW preapply|apply|rollback; --verify REVIEW PHASE PRIVATE_OWNER_PROOF');
  const review=JSON.parse(readFileSync(reviewPath));
  if(command==='--query')process.stdout.write(ownerBatchProofQuery(review,phase));
  else if(command==='--visibility')process.stdout.write(ownerVisibilityQuery(review,phase));
  else process.stdout.write(JSON.stringify(verifyOwnerBatchProof({review,phase,proof:JSON.parse(readFileSync(proofPath))}),null,2)+'\n');
 }catch(error){console.error(error.message);process.exitCode=1;}
}
