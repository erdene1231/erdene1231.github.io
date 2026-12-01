import test from 'node:test';
import assert from 'node:assert/strict';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {planGraphHeight} from '../graph-height.js';
import {dualReaderHash,dualReaderLessonBatch} from '../tools/tutorial-dual-reader-batch.mjs';
import {bytesSha256,prepareFirstCohort,createFreshLessonReview,visualContext,validateOwnerMetadataReceipt,
 validateHostedReaderAck,validateFreshOwnerApproval,emitFirstCohort,emitFreshReviewed} from '../tools/tutorial-dual-reader-rollout.mjs';

const now=Date.parse('2026-12-01T09:00:00Z'),checkedAt=new Date(now).toISOString(),manifestSha256='a'.repeat(64);
const vary=['Accept','Prefer','Range','Origin','x-erdene-tutorial-reader'];
const fakeDb={query:async(_sql,[body])=>({rows:[{hash:dualReaderHash(body)}]})};
const table={type:'table',headers:['MN','$n$'],rows:[['$x$','3']]};
const graph=(width,height)=>({type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:30,y:40}],edges:[],artboard:{width,height}});
const path=(index,section=0)=>['sections',section,'blocks',index];
const at=(o,p)=>p.reduce((x,k)=>x[k],o);
const body=(id,blocks)=>({id,title:'Lesson',summary:'Old summary',category:'Test',levelKey:'beginner',level:'Анхан шат',order:1,
 related:[],prerequisiteIds:[],sections:[{title:'Exact section',key:'section-key',blocks:structuredClone(blocks)},{title:'Unrelated',blocks:[{type:'p',text:'Old prose'}]}]});
const pos=(path,before,after)=>({path,before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after),kind:before.type==='table'?'semantic-table':'artboard'});
const replace=(source,positions)=>{
 const copy=structuredClone(source);
 for(const p of positions)at(copy,p.path.slice(0,-1))[p.path.at(-1)]=structuredClone(p.after);
 return copy;
};
const plan=(source,positions)=>{
 const after=replace(source,positions);
 return {id:source.id,revision:14,beforeSha256:dualReaderHash(source),afterSha256:dualReaderHash(after),
  beforePgSha256:dualReaderHash(source),afterPgSha256:dualReaderHash(after),positions};
};
const md=(source,plan,extra={})=>({id:source.id,revision:plan.revision,published:true,pgBodySha256:dualReaderHash(source),hasActiveDraft:false,...extra});
const receipt=rows=>({format:1,mode:'owner-metadata-preflight',checkedAt,historicalManifestSha256:manifestSha256,rows});
const ack=()=>({format:1,mode:'hosted-reader-ack-probe',checkedAt,origin:'https://erdeneclub.com',
 cases:['get_tutorials','get_published_tutorial'].flatMap(rpc=>['GET','POST'].flatMap(method=>['absent','wrong','canonical-v1'].map(requestMode=>
  ({rpc,method,requestMode,status:200,ack:requestMode==='canonical-v1'?'canonical-v1':'legacy',cacheControl:'no-store',vary:[...vary]}))))});
function scenario(){
 const exact=body('exact-demo',[table,graph(800,200)]),matrices=body('matrices',[graph(800,200)]),
  active=body('active-demo',[table]),kmp=body('kmp',[{type:'p',text:'Before'},table,{type:'p',text:'After'},graph(560,560)]);
 const exactPlan=plan(exact,[pos(path(0),table,asSemanticTable(table)),pos(path(1),exact.sections[0].blocks[1],planGraphHeight(exact.sections[0].blocks[1]).document)]);
 const matrixPlan=plan(matrices,[pos(path(0),matrices.sections[0].blocks[0],planGraphHeight(matrices.sections[0].blocks[0]).document)]);
 const activePlan=plan(active,[pos(path(0),table,asSemanticTable(table))]);
 const kmpPlan=plan(kmp,[pos(path(1),table,asSemanticTable(table))]);
 const currentKmp=structuredClone(kmp);currentKmp.summary='New summary';currentKmp.sections[1].blocks[0].text='New unrelated prose';
 currentKmp.sections[0].blocks[3]=planGraphHeight(kmp.sections[0].blocks[3]).document;
 const historicalSnapshot=JSON.stringify([exact,matrices,active,kmp].map(body=>({body,revision:14})));
 const manifest={mode:'dual-reader-review-only',snapshotSha256:bytesSha256(historicalSnapshot),plans:[exactPlan,matrixPlan,activePlan,kmpPlan]};
 const metadataReceipt=receipt([md(exact,exactPlan),md(matrices,matrixPlan),md(active,activePlan,{hasActiveDraft:true}),
  md(currentKmp,kmpPlan,{revision:15})]);
 const base={manifest,historicalSnapshot,metadataReceipt,manifestSha256,now,db:fakeDb};
 return {base,exact,kmp,currentKmp,kmpPlan};
}
const freshArgs=(s,current=s.currentKmp)=>{
 const freshSnapshot=JSON.stringify([{body:current,revision:15}]),metadataReceipt=structuredClone(s.base.metadataReceipt);
 metadataReceipt.rows.find(r=>r.id==='kmp').pgBodySha256=dualReaderHash(current);
 const canonicalReceipt={format:1,mode:'owner-canonical-public-response',ack:'canonical-v1',snapshotSha256:bytesSha256(freshSnapshot),checkedAt,
  requestHeader:'canonical-v1',cacheControl:'no-store',vary:[...vary],verifiedByOwner:true};
 return {...s.base,metadataReceipt,freshSnapshot,canonicalReceipt,lessonId:'kmp'};
};
const approval=review=>({format:1,mode:'owner-approved-fresh-dual-reader-plan',approvedAt:checkedAt,
 lessonId:review.lessonId,revision:review.revision,beforePgSha256:review.beforePgSha256,canonicalSnapshotSha256:review.canonicalSnapshotSha256,
 contextSha256:review.contextSha256,reviewSha256:review.reviewSha256});

test('first cohort requires every metadata row, excludes draft/drift and every padded position, recalculates exact inverse and full subset hashes',async()=>{
 const s=scenario(),result=await prepareFirstCohort(s.base);
 assert.deepEqual(result.eligibleCounts,{lessons:1,positions:1});
 assert.deepEqual(result.statusCounts,{'exact-no-draft':{lessons:2,positions:3},'active-draft':{lessons:1,positions:1},'source-drift':{lessons:1,positions:1}});
 assert.equal(result.paddedHeld.length,2);
 assert.equal(result.plans[0].id,'exact-demo');
 const old=s.base.manifest.plans[0],p=result.plans[0],expected=replace(s.exact,p.positions);
 assert.notEqual(p.afterPgSha256,old.afterPgSha256);assert.equal(p.afterPgSha256,dualReaderHash(expected));
 assert.deepEqual(at(expected,path(1)),at(s.exact,path(1)));
 for(const mutate of [
  r=>r.rows.pop(),r=>r.rows.push(structuredClone(r.rows[0])),r=>r.rows[0].id='unknown',
  r=>r.rows[0].draftBody={},r=>r.rows[0].hasActiveDraft=null,r=>r.historicalManifestSha256='0'.repeat(64),
  r=>r.checkedAt='2026-11-28T09:00:00Z'
 ]){
  const bad=structuredClone(s.base.metadataReceipt);mutate(bad);
  await assert.rejects(prepareFirstCohort({...s.base,metadataReceipt:bad}));
 }
 await assert.rejects(prepareFirstCohort({...s.base,historicalSnapshot:s.base.historicalSnapshot+' '}),/byte digest differs/);
 assert.throws(()=>dualReaderLessonBatch(old,'apply'),/FRESH_OWNER_RECEIPT_REQUIRED/);
 await assert.rejects(emitFirstCohort({...s.base,lessonId:'exact-demo',direction:'apply'}),/acknowledgement/);
 for(const id of ['active-demo','kmp','matrices'])await assert.rejects(emitFirstCohort({...s.base,hostedReceipt:ack(),lessonId:id,direction:'apply'}),/held/);
 const emitted=await emitFirstCohort({...s.base,hostedReceipt:ack(),lessonId:'exact-demo',direction:'apply'});
 assert.match(emitted,/1 exact position/);assert.match(emitted,new RegExp(p.afterPgSha256));
 const inverse=await emitFirstCohort({...s.base,hostedReceipt:ack(),lessonId:'exact-demo',direction:'rollback'});
 assert.match(inverse,new RegExp(p.beforePgSha256));assert.match(inverse,/Rollback did not prune/);
 await assert.rejects(emitFirstCohort({...s.base,now:now+3*86400000,hostedReceipt:ack(),lessonId:'exact-demo',direction:'rollback'}),/stale/);
});
test('hosted acknowledgement all 12 exact response cases, no-store and required Vary or single wildcard',()=>{
 assert.equal(validateHostedReaderAck(ack(),{now}),true);
 const wildcard=ack();wildcard.cases.forEach(c=>c.vary=['*']);assert.equal(validateHostedReaderAck(wildcard,{now}),true);
 for(const mutate of [r=>r.cases.pop(),r=>r.cases.push(r.cases[0]),r=>r.cases[0].ack='canonical-v1',r=>r.cases[0].status=202,
  r=>r.cases[0].vary=['*','Origin'],r=>r.cases[0].vary=['Origin'],r=>r.cases[0].cacheControl='max-age=5',r=>r.cases[0].responseBody={},r=>r.origin='https://other.example']){
  const bad=ack();mutate(bad);assert.throws(()=>validateHostedReaderAck(bad,{now}));
 }
});
test('drifted KMP can only re-review exact unchanged source path/context in acknowledged canonical bytes; new whole hash and owner approval required',async()=>{
 const s=scenario(),args=freshArgs(s),review=await createFreshLessonReview(args);
 assert.equal(review.revision,15);assert.equal(review.state,'source-drift');assert.equal(review.plan.positions.length,1);
 assert.equal(review.plan.beforePgSha256,dualReaderHash(s.currentKmp));assert.notEqual(review.plan.beforePgSha256,s.kmpPlan.beforePgSha256);
 const after=replace(s.currentKmp,review.plan.positions);
 assert.equal(after.summary,'New summary');assert.deepEqual(after.sections[1],s.currentKmp.sections[1]);
 assert.deepEqual(at(after,path(3)),at(s.currentKmp,path(3)));assert.equal(at(after,path(3)).artboard.heightUnits,100);
 assert.equal(review.plan.afterPgSha256,dualReaderHash(after));
 assert.deepEqual(visualContext(s.kmp,path(1)),visualContext(s.currentKmp,path(1)));
 const ok=approval(review);assert.equal(validateFreshOwnerApproval(review,ok,{now}),true);
 await assert.rejects(emitFreshReviewed({...args,hostedReceipt:ack(),direction:'apply'}),/Explicit owner approval/);
 for(const field of ['revision','beforePgSha256','canonicalSnapshotSha256','contextSha256','reviewSha256']){
  const bad={...ok,[field]:field==='revision'?14:'0'.repeat(64)};
  await assert.rejects(emitFreshReviewed({...args,hostedReceipt:ack(),approval:bad,direction:'apply'}),/explicit owner approval/i);
 }
 const emitted=await emitFreshReviewed({...args,hostedReceipt:ack(),approval:ok,direction:'apply'});
 assert.match(emitted,/1 exact position/);assert.match(emitted,new RegExp(review.plan.beforePgSha256));
 await assert.rejects(createFreshLessonReview({...args,canonicalReceipt:{...args.canonicalReceipt,ack:'legacy'}}),/canonical public response/);
 await assert.rejects(createFreshLessonReview({...args,freshSnapshot:args.freshSnapshot+' '}),/byte digest differs/);
 const changed=structuredClone(s.currentKmp);changed.sections[0].blocks[0].text='Changed adjacent block';
 const contextHold=await createFreshLessonReview(freshArgs(s,changed));
 assert.equal(contextHold.plan,null);assert.equal(contextHold.held[0].reason,'context-drift');
 const moved=structuredClone(s.currentKmp);moved.sections[0].blocks.reverse();
 const pathHold=await createFreshLessonReview(freshArgs(s,moved));assert.equal(pathHold.plan,null);
 assert.equal(pathHold.held[0].reason,'source-or-path-drift');
});
