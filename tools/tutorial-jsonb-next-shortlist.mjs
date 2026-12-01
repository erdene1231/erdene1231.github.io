// Read-only pre-pilot candidate ranking against owner-supplied public bytes.
// Usage: node tools/tutorial-jsonb-next-shortlist.mjs HISTORICAL RAW_LIST OWNER_METADATA HOSTED_ACK [POSTPILOT_RAW_LIST]
// No network, detail fetch, approval, executable SQL or stored lesson bodies.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {PGlite} from '@electric-sql/pglite';
import {dualReaderHash,loadRecordedDualReaderPlan,recordedDualReaderPlanSha256} from './tutorial-dual-reader-batch.mjs';
import {validateHostedReaderAck,validateOwnerMetadataReceipt} from './tutorial-dual-reader-rollout.mjs';
import {rawPublicSnapshotRows,pgJsonbAt,pgJsonbSet,pgJsonbText,rawVisualContext,prepareLosslessLessonPlan} from './tutorial-jsonb-reconciliation.mjs';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {validateTutorial} from '../tutorial-model.js';
import {protectedIds} from './tutorial-visual-batch.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex');
const freshSha='7cab24ca791046078fd9245a0657f479092fa1b281bffdbbb2767f92f4a39163';
const postPilotSha='491b9dcbde18727d1065c9c4e6ce9af58f3d180b5fab335db55597f07803e06c';
const excluded=new Set([...protectedIds,'string-hashing','kmp']);
const maxSuggestions=3;
const compare=(a,b)=>a.cells-b.cells||a.id.localeCompare(b.id,'en');
const ordinary=(p)=>p.kind==='semantic-table'&&p.before?.type==='table'&&!p.before.gridPresentation;
const twoLocales=positions=>{
 if(positions.length!==2)return false;
 const mn=positions.find(x=>x.path[0]==='sections'),en=positions.find(x=>x.path[0]==='translations'&&x.path[1]==='en');
 return mn&&en&&isDeepStrictEqual(mn.path,en.path.slice(2));
};
const currentExactReceipt=(row,current)=>row?.published===true&&row.revision===current?.revision&&row.pgBodySha256===current?.pgBodySha256;
const rankCells=p=>p.positions.reduce((n,v)=>n+v.before.headers.length*(1+v.before.rows.length),0);

async function verify(db,review,old,current){
 validateTutorial(JSON.parse(current.bodyText));
 const rawPlan=await prepareLosslessLessonPlan(db,current.bodyText,{id:review.id,revision:current.revision,positions:review.positions});
 assert.equal(rawPlan.beforePgSha256,current.pgBodySha256);assert.equal(rawPlan.positions.length,2);
 assert.equal(sha(rawPlan.beforeBodyText),rawPlan.beforePgSha256);assert.equal(sha(rawPlan.afterBodyText),rawPlan.afterPgSha256);
 let inverse=rawPlan.afterBodyText;
 const positions=[];
 for(const p of [...rawPlan.positions].reverse()){
  const historySource=await pgJsonbAt(db,old.bodyText,p.path),currentSource=await pgJsonbAt(db,current.bodyText,p.path);
  assert(historySource!==null&&historySource===currentSource&&historySource===p.sourcePgText,'Exact raw source changed');
  assert.equal(currentSource,await pgJsonbText(db,JSON.stringify(p.before)),'Source serialization differs');
  assert.equal(await pgJsonbAt(db,rawPlan.afterBodyText,p.path),p.canonicalPgText,'Raw target differs');
  const oldContext=await rawVisualContext(db,old.bodyText,p.path),currentContext=await rawVisualContext(db,current.bodyText,p.path);
  assert(oldContext!==null&&isDeepStrictEqual(oldContext,currentContext)&&isDeepStrictEqual(currentContext,p.context),'Masked raw context changed');
  assert.equal(dualReaderHash(currentContext),p.contextSha256);
  assert.equal(await pgJsonbAt(db,inverse,p.path),p.canonicalPgText);
  inverse=await pgJsonbSet(db,inverse,p.path,p.sourcePgText);
  positions.unshift({path:p.path,kind:p.kind,sourcePgSha256:p.sourcePgSha256,canonicalPgSha256:p.canonicalPgSha256,
   contextSha256:p.contextSha256,maskedContext:currentContext,historicalSourceAndContextExact:true});
 }
 assert(inverse===current.bodyText,'Exact raw inverse differs');
 return {id:review.id,revision:current.revision,positionCount:2,cells:rankCells(review),
  beforePgSha256:rawPlan.beforePgSha256,afterPgSha256:rawPlan.afterPgSha256,inversePgSha256:sha(inverse),
  historicalRawPgSha256:old.pgBodySha256,historicalNormalizedPgSha256:review.beforePgSha256,
  exactInverseVerified:true,maskedContextSha256:dualReaderHash(positions.map(p=>({path:p.path,contextSha256:p.contextSha256}))),positions};
}

async function main(){
 const [historicalPath,freshPath,metadataPath,hostedPath,postpilotPath]=process.argv.slice(2);
 const historical=readFileSync(historicalPath),fresh=readFileSync(freshPath),manifest=loadRecordedDualReaderPlan();
 const owner=JSON.parse(readFileSync(metadataPath)),hosted=JSON.parse(readFileSync(hostedPath));
 // Reproduction clock is pinned to supplied receipt time; these files are
 // historical pre-pilot evidence and are not current authorization.
 const receiptTime=Math.max(Date.parse(owner.checkedAt),Date.parse(hosted.checkedAt));
 assert(Number.isFinite(receiptTime));validateHostedReaderAck(hosted,{now:receiptTime});
 const meta=validateOwnerMetadataReceipt(owner,manifest,{manifestSha256:recordedDualReaderPlanSha256,now:receiptTime});
 assert(Date.parse(owner.checkedAt)>=Date.parse(hosted.checkedAt),'Metadata predates hosted acknowledgement');
 assert.equal(sha(historical),manifest.snapshotSha256);assert.equal(sha(fresh),freshSha);
 const db=new PGlite();try{
  const history=await rawPublicSnapshotRows(db,historical,manifest.snapshotSha256),current=await rawPublicSnapshotRows(db,fresh,freshSha);
  const counts={reviewed:manifest.plans.length,metadataRawFullMatches:0,draftHolds:0,ordinaryBilingualRankable:0,rawDeepReviewHolds:0};
  const candidates=[];
  for(const review of manifest.plans){
   const h=history.get(review.id),c=current.get(review.id),row=meta.get(review.id);
   if(currentExactReceipt(row,c))counts.metadataRawFullMatches++;
   if(row.hasActiveDraft){counts.draftHolds++;continue;}
   if(excluded.has(review.id)||!twoLocales(review.positions)||!review.positions.every(ordinary)||!currentExactReceipt(row,c)||
    !h||!c||h.revision!==review.revision||h.pgBodySha256!==review.beforePgSha256||c.revision!==h.revision||
    c.pgBodySha256!==h.pgBodySha256||needsGraphWriter(JSON.parse(c.bodyText)))continue;
   counts.ordinaryBilingualRankable++;
   candidates.push({id:review.id,cells:rankCells(review),review,h,c});
  }
  assert.equal(counts.metadataRawFullMatches,66);
  const ordered=candidates.sort(compare),shortlist=[];
  for(const candidate of ordered){
   // Ranking favors the smallest ordinary grid. Only actual successful
   // raw block/context/target/inverse checks make the tracked shortlist.
   try{shortlist.push(await verify(db,candidate.review,candidate.h,candidate.c));}
   catch{counts.rawDeepReviewHolds++;}
   if(shortlist.length===maxSuggestions)break;
  }
  assert(shortlist.length>=2&&shortlist.length<=4,'Insufficient independently verified small candidates');
  let postpilotVerification=null;
  if(postpilotPath){
   const bytes=readFileSync(postpilotPath);assert.equal(sha(bytes),postPilotSha);
   const after=await rawPublicSnapshotRows(db,bytes,postPilotSha);
   assert.equal(after.size,current.size);assert.equal(current.size,76);
   let nonpilotExact=0;
   for(const [id,source] of current)if(id!=='string-hashing'){
    const target=after.get(id);
    assert(target&&target.revision===source.revision&&target.pgBodySha256===source.pgBodySha256&&target.bodyText===source.bodyText,
     'Nonpilot public row changed');nonpilotExact++;
   }
   assert.equal(nonpilotExact,75);
   const beforePilot=current.get('string-hashing'),afterPilot=after.get('string-hashing');
   assert.equal(beforePilot.revision,6);assert.equal(afterPilot.revision,7);
   assert.equal(beforePilot.pgBodySha256,'6e24bbba05a07eeaf04923a61f1530ccddd7ef1a0a4d1ef3f7f6b388644d680a');
   assert.equal(afterPilot.pgBodySha256,'d40807a9e76110058bf2c12949acccf1b1d391a27398911684972d4ae8d1604f');
   for(const lesson of shortlist){const r=after.get(lesson.id);assert(r.revision===lesson.revision&&r.pgBodySha256===lesson.beforePgSha256,'Shortlist changed after pilot');}
   postpilotVerification={canonicalListSnapshotSha256:sha(bytes),catalogRows:after.size,unchangedNonPilotRawRows:nonpilotExact,
    shortlistedRowsUnchanged:shortlist.length,pilot:{beforeRevision:beforePilot.revision,afterRevision:afterPilot.revision,
     beforePgSha256:beforePilot.pgBodySha256,afterPgSha256:afterPilot.pgBodySha256},
    freshPostpilotOwnerReceiptAvailable:false};
  }
  console.log(JSON.stringify({format:1,mode:'pre-pilot-next-lesson-shortlist-review-only',
   historicalSnapshotSha256:sha(historical),canonicalListSnapshotSha256:sha(fresh),manifestSha256:recordedDualReaderPlanSha256,
   hostedAckCases:hosted.cases.length,historicalCatalogRows:history.size,currentCatalogRows:current.size,counts,
   ranking:'two same-path bilingual ordinary native-table mappings per complete lesson; smallest total grid cells, then ID tie-break; normalized historical PG hash also exactly raw hash',
   shortlist,postpilotVerification,privacy:'Only shortlist public IDs and body/source/target/context hashes; no owner receipt rows or draft-existence IDs.',
   gates:'Ranking receipt is after bootstrap and BEFORE the string-hashing pilot. An optional supplied postpilot list verifies raw public continuity only, not current no-draft metadata. This is not an approval or migration plan. After pilot verification require freshly supplied canonical list and individual lesson detail ack/raw bytes, exact current owner receipt, review/approval and all transaction guards for ONE lesson at a time. No padded, active-draft, protected, prior pilot or already incompatible source.'},null,2));
 }finally{await db.close();}
}
try{await main();}catch(e){console.error(String(e.message).slice(0,300));process.exitCode=1;}
