// Review-only verification of the three recorded public shortlist candidates.
// Supplied public raw bytes are function arguments only; no actual lesson
// is inserted, updated, staged, or published. No migration SQL is emitted.
// node tools/tutorial-lossless-projector-candidate-audit.mjs HISTORICAL POSTPILOT_LIST
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {nativeTablePublishDatabase} from '../tests/tutorial-native-table-publish-database.mjs';
import {loadRecordedDualReaderPlan,recordedDualReaderPlanSha256,dualReaderHash} from './tutorial-dual-reader-batch.mjs';
import {rawPublicSnapshotRows,prepareLosslessLessonPlan,pgJsonbAt,pgJsonbSet,rawVisualContext} from './tutorial-jsonb-reconciliation.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex');
const atRoot=p=>readFileSync(new URL('../'+p,import.meta.url));
const candidates=['difference-array','gcd','invariant'];
const shortlistRaw=atRoot('audit/tutorial-lossless-next-batches/shortlist-public-proof.json');
const shortlist=JSON.parse(shortlistRaw);
const postPilotSha=shortlist.postpilotVerification.canonicalListSnapshotSha256;
const signature='study_private.project_tutorial_native_semantic_table(jsonb)';

async function main(){
 const [historyPath,postPath]=process.argv.slice(2),historyRaw=readFileSync(historyPath),postRaw=readFileSync(postPath);
 const manifest=loadRecordedDualReaderPlan();
 assert.equal(sha(shortlistRaw),'b85300b863b1195972d71047fd0e4237a2d9192d1942f26257e8f1cdfe4d9c13');
 assert.equal(sha(historyRaw),manifest.snapshotSha256);assert.equal(sha(postRaw),postPilotSha);
 assert.deepEqual(shortlist.shortlist.map(p=>p.id),candidates);
 const db=await nativeTablePublishDatabase();
 try{
  const {rows:[projector]}=await db.query(`select md5(pg_get_functiondef(p.oid)) md5,p.proacl::text acl,
    p.proowner::regrole::text owner,p.provolatile::text volatility,p.prosecdef security_definer
    from pg_proc p where p.oid=$1::regprocedure`,[signature]);
  assert.deepEqual(projector,{md5:'fd4e047adc84fe793bfca31830bf81ee',acl:'{postgres=X/postgres}',owner:'postgres',volatility:'i',security_definer:false});
  const history=await rawPublicSnapshotRows(db,historyRaw,manifest.snapshotSha256),fresh=await rawPublicSnapshotRows(db,postRaw,postPilotSha);
  const catalogBefore=await db.query('select count(*)::integer count from public.tutorial_catalog');
  const results=[];
  for(const id of candidates){
   const reviewed=manifest.plans.find(p=>p.id===id),prior=history.get(id),current=fresh.get(id),expected=shortlist.shortlist.find(p=>p.id===id);
   const plan=await prepareLosslessLessonPlan(db,current.bodyText,{...reviewed,revision:current.revision});
   assert.equal(current.revision,expected.revision);assert.equal(prior.revision,current.revision);
   assert.equal(current.bodyText,prior.bodyText);assert.equal(current.pgBodySha256,expected.beforePgSha256);
   assert.equal(plan.beforePgSha256,expected.beforePgSha256);assert.equal(plan.afterPgSha256,expected.afterPgSha256);
   assert.equal(plan.positions.length,2);assert(plan.positions.every(p=>p.kind==='semantic-table'));
   let inverse=plan.afterBodyText;const positions=[];let projectionMismatchCount=0;
   for(const p of [...plan.positions].reverse()){
    const previous=expected.positions.find(x=>isDeepStrictEqual(x.path,p.path));assert(previous);
    const source=await pgJsonbAt(db,plan.beforeBodyText,p.path),target=await pgJsonbAt(db,plan.afterBodyText,p.path);
    const historical=await pgJsonbAt(db,prior.bodyText,p.path);
    const context=await rawVisualContext(db,current.bodyText,p.path);
    assert(isDeepStrictEqual(context,await rawVisualContext(db,prior.bodyText,p.path)));
    assert.equal(dualReaderHash(context),previous.contextSha256);
    assert.equal(source,p.sourcePgText);assert.equal(historical,source);assert.equal(target,p.canonicalPgText);
    assert.equal(sha(source),previous.sourcePgSha256);assert.equal(sha(target),previous.canonicalPgSha256);
    const {rows:[row]}=await db.query('select study_private.project_tutorial_native_semantic_table($1::text::jsonb)::text as projected',[target]);
    const exact=row.projected===source;if(!exact)projectionMismatchCount++;
    positions.unshift({path:p.path,sourcePgSha256:sha(source),canonicalPgSha256:sha(target),
      projectorPgSha256:row.projected===null?null:sha(row.projected),projectorMatchesRawSource:exact,contextSha256:dualReaderHash(context)});
    assert.equal(await pgJsonbAt(db,inverse,p.path),target);inverse=await pgJsonbSet(db,inverse,p.path,source);
   }
   assert.equal(inverse,current.bodyText);assert.equal(sha(inverse),expected.inversePgSha256);
   results.push({id,revision:current.revision,beforePgSha256:plan.beforePgSha256,afterPgSha256:plan.afterPgSha256,
    inversePgSha256:sha(inverse),exactInverseVerified:true,projectionMismatchCount,
    disposition:projectionMismatchCount?'hold-entire-lesson':'all-two-projector-matches-review-only',positions});
  }
  assert.deepEqual(await db.query('select count(*)::integer count from public.tutorial_catalog'),catalogBefore);
  const {rows:[overlay]}=await db.query('select count(*)::integer count from study_private.tutorial_reader_legacy_blocks');assert.equal(overlay.count,0);
  console.log(JSON.stringify({format:1,mode:'post-release-public-projector-audit-only',manifestSha256:recordedDualReaderPlanSha256,
   historicalSnapshotSha256:sha(historyRaw),postpilotPublicSnapshotSha256:sha(postRaw),shortlistEvidenceSha256:sha(shortlistRaw),
   projectorComponentSha256:sha(atRoot('supabase/proposals/tutorial-native-table-projector.sql')),
   publicationComponentSha256:sha(atRoot('supabase/proposals/tutorial-native-table-publish.sql')),projector,
   results,passedLessons:results.filter(r=>r.projectionMismatchCount===0).length,checkedPositions:results.reduce((n,r)=>n+r.positions.length,0),
   heldLessons:results.filter(r=>r.projectionMismatchCount>0).length,
   gate:'Local installed release only. Supplied public list is postpilot; old no-draft metadata is provisional. A fresh matching owner receipt, individual current canonical list/detail acknowledgement, and explicit lesson-by-lesson approval remain required. Any one projector mismatch holds the whole lesson. No SQL emitted or current production routine access.'},null,2));
 }finally{await db.close();}
}
try{await main();}catch(e){console.error(String(e.message).slice(0,300));process.exitCode=1;}
