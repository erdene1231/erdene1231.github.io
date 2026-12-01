import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {planGraphHeight} from '../graph-height.js';
import {validateTutorial} from '../tutorial-model.js';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {dualReaderHash} from '../tools/tutorial-dual-reader-batch.mjs';
import {pgBodyHash} from '../tools/tutorial-visual-batch.mjs';
import {createFreshLessonReview,validateFreshOwnerApproval,visualContext,emitFreshReviewed} from '../tools/tutorial-dual-reader-rollout.mjs';

// Deliberately synthetic lesson content at the same public ID/revision and
// path shape as historical KMP. No actual lesson or private draft is used.
const copy=structuredClone;
const byteHash=bytes=>createHash('sha256').update(bytes).digest('hex');
const at=(body,path)=>path.reduce((value,key)=>value[key],body);
const put=(body,path,value)=>{at(body,path.slice(0,-1))[path.at(-1)]=copy(value);};
const localized=path=>[path,['translations','en',...path]];
const squares=localized(['sections',2,'blocks',1]);
const tables=localized(['sections',3,'blocks',50]);
const graph={type:'diagram',kind:'graph',artboard:{width:560,height:560},
 nodes:[{id:'a',label:'$x$',x:15,y:25},{id:'b',label:'$y$',x:65,y:45}],
 edges:[['a','b']],edgeStyles:[{direction:'forward',label:'$w$'}]};
const table=locale=>({type:'table',headers:[locale==='mn'?'Синтетик':'Synthetic','$x^2$'],
 rows:[[locale==='mn'?'Мөр':'Row','$1$'],['$b$','$2$']],key:'synthetic-'+locale});
const paragraph=text=>({type:'p',text});
const lessonSections=locale=>[
 {title:'Synthetic independent section',blocks:[paragraph('Original broad context '+locale)]},
 {title:'Synthetic second section',blocks:[paragraph('Keep intact '+locale)]},
 {title:'Synthetic previously converted canvas',blocks:[paragraph('Square '+locale),copy(graph)]},
 {title:'Synthetic target context '+locale,blocks:[...Array.from({length:50},(_,i)=>paragraph('Context '+i+' '+locale)),table(locale),paragraph('Following '+locale)]}
];
const historicalBody=()=>({id:'kmp',title:'Synthetic KMP, not lesson content',summary:'Synthetic original',
 category:'Synthetic',levelKey:'beginner',level:'Анхан шат',order:1,related:[],prerequisiteIds:[],
 sections:lessonSections('mn'),translations:{en:{title:'Synthetic original EN',summary:'Synthetic original EN',sections:lessonSections('en')}}});

async function fixture(db){
 const source=historicalBody(),fresh=copy(source);
 for(const path of squares)put(fresh,path,planGraphHeight(at(fresh,path)).document);
 fresh.summary='Synthetic later summary';
 fresh.translations.en.summary='Synthetic later EN summary';
 fresh.sections[0].blocks[0].text='Unrelated retained Mongolian edit';
 fresh.translations.en.sections[0].blocks[0].text='Unrelated retained English edit';
 const positions=tables.map(path=>{const before=at(source,path),after=asSemanticTable(before);
  return {path,before,after,kind:'semantic-table',beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after)};
 });
 const historicalTarget=copy(source);
 for(const p of positions)put(historicalTarget,p.path,p.after);
 const plan={id:'kmp',revision:14,positions,beforeSha256:dualReaderHash(source),afterSha256:dualReaderHash(historicalTarget),
  beforePgSha256:await pgBodyHash(db,source),afterPgSha256:await pgBodyHash(db,historicalTarget)};
 validateTutorial(source);validateTutorial(fresh);assert.equal(needsGraphWriter(fresh),false);
 assert.equal(planGraphHeight(graph).document.artboard.heightUnits,100);
 return {source,fresh,historicalTarget,plan,positions};
}

async function assertRebasedTarget(db,f,reviewedPlan){
 assert.equal(reviewedPlan.id,'kmp');assert.equal(reviewedPlan.revision,15);
 assert.equal(reviewedPlan.beforeSha256,dualReaderHash(f.fresh));
 assert.equal(reviewedPlan.beforePgSha256,await pgBodyHash(db,f.fresh));
 assert.notEqual(reviewedPlan.beforePgSha256,f.plan.beforePgSha256);
 assert.deepEqual(reviewedPlan.positions.map(p=>p.path),tables);
 const exactCurrentTarget=copy(f.fresh);
 for(const p of reviewedPlan.positions){
  const old=f.positions.find(q=>JSON.stringify(q.path)===JSON.stringify(p.path));
  assert.deepEqual(p.before,old.before);assert.deepEqual(p.after,old.after);
  put(exactCurrentTarget,p.path,p.after);
 }
 validateTutorial(exactCurrentTarget);
 assert.equal(reviewedPlan.afterSha256,dualReaderHash(exactCurrentTarget));
 assert.equal(reviewedPlan.afterPgSha256,await pgBodyHash(db,exactCurrentTarget));
 assert.notEqual(reviewedPlan.afterPgSha256,f.plan.afterPgSha256);
 for(const path of squares)assert.deepEqual(at(exactCurrentTarget,path),at(f.fresh,path));
 assert.deepEqual(exactCurrentTarget.sections[0],f.fresh.sections[0]);
 assert.deepEqual(exactCurrentTarget.translations.en.sections[0],f.fresh.translations.en.sections[0]);
 assert.equal(exactCurrentTarget.summary,f.fresh.summary);
 assert.equal(exactCurrentTarget.translations.en.summary,f.fresh.translations.en.summary);
 const exactInverse=copy(exactCurrentTarget);
 for(const p of reviewedPlan.positions)put(exactInverse,p.path,p.before);
 assert.deepEqual(exactInverse,f.fresh); // never rollback to stale revision 14 body
}

async function reviewInputs(db,f,fresh=f.fresh){
 const clock=new Date('2026-12-01T12:00:00.000Z'),now=clock.getTime();
 const historicalSnapshot=Buffer.from(JSON.stringify([{body:f.source,revision:14}]));
 const freshSnapshot=Buffer.from(JSON.stringify([{body:fresh,revision:15}]));
 const manifest={format:1,mode:'dual-reader-review-only',snapshotSha256:byteHash(historicalSnapshot),
  counts:{semantic:2,artboard:0,excludedSafe:2,lessons:1},plans:[f.plan]};
 const manifestSha256=byteHash(JSON.stringify(manifest));
 const row={id:'kmp',revision:15,published:true,pgBodySha256:await pgBodyHash(db,fresh),hasActiveDraft:false};
 const metadataReceipt={format:1,mode:'owner-metadata-preflight',checkedAt:clock.toISOString(),
  historicalManifestSha256:manifestSha256,rows:[row]};
 const vary=['accept','prefer','range','origin','x-erdene-tutorial-reader'];
 const canonicalReceipt={format:1,mode:'owner-canonical-public-response',ack:'canonical-v1',
  snapshotSha256:byteHash(freshSnapshot),checkedAt:clock.toISOString(),requestHeader:'canonical-v1',
  cacheControl:'no-store',vary,verifiedByOwner:true};
 const hostedReceipt={format:1,mode:'hosted-reader-ack-probe',checkedAt:new Date(now-60000).toISOString(),
  origin:'https://erdeneclub.com',cases:['get_tutorials','get_published_tutorial'].flatMap(rpc=>
   ['GET','POST'].flatMap(method=>['absent','wrong','canonical-v1'].map(requestMode=>({rpc,method,requestMode,
    status:200,ack:requestMode==='canonical-v1'?'canonical-v1':'legacy',cacheControl:'no-store',vary}))))};
 return {manifest,historicalSnapshot,freshSnapshot,metadataReceipt,manifestSha256,lessonId:'kmp',db,now,canonicalReceipt,hostedReceipt};
}
const approvalFor=(review,now)=>({format:1,mode:'owner-approved-fresh-dual-reader-plan',approvedAt:new Date(now).toISOString(),
 lessonId:review.lessonId,revision:review.revision,beforePgSha256:review.beforePgSha256,
 canonicalSnapshotSha256:review.canonicalSnapshotSha256,contextSha256:review.contextSha256,reviewSha256:review.reviewSha256});

test('synthetic KMP new revision is legacy-safe before re-review; target sources unchanged, squares already converted',async()=>{
 const db=new PGlite();
 try{
  const f=await fixture(db),{source,fresh,positions,plan}=f;
  assert.equal(plan.revision,14);
  assert.notEqual(await pgBodyHash(db,fresh),plan.beforePgSha256);
  for(const p of positions)assert.deepEqual(at(fresh,p.path),p.before);
  for(const path of squares){
   assert.deepEqual(at(fresh,path),planGraphHeight(at(source,path)).document);
   assert.equal(at(fresh,path).artboard.heightUnits,100);
  }
  // Independent expected re-review result assembled exclusively from the
  // fresh synthetic body, never from the previous historical whole body.
  const expected=copy(fresh);
  for(const p of positions)put(expected,p.path,p.after);
  await assertRebasedTarget(db,f,{id:'kmp',revision:15,positions,
   beforeSha256:dualReaderHash(fresh),afterSha256:dualReaderHash(expected),
   beforePgSha256:await pgBodyHash(db,fresh),afterPgSha256:await pgBodyHash(db,expected)});
 }finally{await db.close();}
});

test('actual fresh KMP re-review requires exact canonical receipt and binds context, preserving rev15 square/prose and exact inverse',async()=>{
 const db=new PGlite();
 try{
  const f=await fixture(db),args=await reviewInputs(db,f);
  const reviewed=await createFreshLessonReview(args);
  assert.equal(reviewed.state,'source-drift');assert.equal(reviewed.approvalRequired,true);assert.deepEqual(reviewed.held,[]);
  await assertRebasedTarget(db,f,reviewed.plan);
  for(const p of reviewed.plan.positions){
   assert.deepEqual(p.context,visualContext(f.fresh,p.path));
   assert.deepEqual(p.context,visualContext(f.source,p.path));
   assert.equal(p.contextSha256,dualReaderHash(p.context));
  }
  const approval=approvalFor(reviewed,args.now);
  assert(validateFreshOwnerApproval(reviewed,approval,{now:args.now}));
  assert.throws(()=>validateFreshOwnerApproval(reviewed,{...approval,revision:14},{now:args.now}),/exact fresh lesson/);
  assert.throws(()=>validateFreshOwnerApproval(reviewed,{...approval,contextSha256:'0'.repeat(64)},{now:args.now}),/exact fresh lesson/);
  const wrongAck={...args.canonicalReceipt,ack:'legacy'};
  await assert.rejects(createFreshLessonReview({...args,canonicalReceipt:wrongAck}),/canonical public response/);
  const wrongHash={...args.metadataReceipt,rows:[{...args.metadataReceipt.rows[0],pgBodySha256:f.plan.beforePgSha256}]};
  await assert.rejects(createFreshLessonReview({...args,metadataReceipt:wrongHash}),/does not match current owner metadata PostgreSQL hash/);
  const draft={...args.metadataReceipt,rows:[{...args.metadataReceipt.rows[0],hasActiveDraft:true}]};
  const held=await createFreshLessonReview({...args,metadataReceipt:draft});
  assert.equal(held.plan,null);assert.deepEqual(held.held.map(p=>p.reason),['active-draft','active-draft']);
  // Synthetic SQL is emitted for review only, never executed on any
  // recorded or live lesson. The revision-15 source and revision-16 inverse
  // retain the new current-body PG hashes, not the stale revision-14 hashes.
  const apply=await emitFreshReviewed({...args,approval,direction:'apply'});
  const inverse=await emitFreshReviewed({...args,approval,direction:'rollback'});
  assert(apply.includes(reviewed.plan.beforePgSha256)&&apply.includes(reviewed.plan.afterPgSha256));
  assert(inverse.includes(reviewed.plan.beforePgSha256)&&inverse.includes(reviewed.plan.afterPgSha256));
  assert(!apply.includes(f.plan.beforePgSha256));assert(!inverse.includes(f.plan.beforePgSha256));
  const changed=copy(f.fresh);changed.title='Synthetic changed edition identity';
  const changedArgs=await reviewInputs(db,f,changed),titleDrift=await createFreshLessonReview(changedArgs);
  assert.deepEqual(titleDrift.held.map(p=>({path:p.path,reason:p.reason})),[{path:tables[0],reason:'context-drift'}]);
  assert.deepEqual(titleDrift.plan.positions.map(p=>p.path),[tables[1]]);
  assert.throws(()=>validateFreshOwnerApproval(titleDrift,approval,{now:args.now}),/exact fresh lesson/);
  const moved=copy(f.fresh);moved.translations.en.sections[3].blocks[49].text='Changed immediate adjacent context';
  const movingArgs=await reviewInputs(db,f,moved),neighborDrift=await createFreshLessonReview(movingArgs);
  assert.deepEqual(neighborDrift.held.map(p=>({path:p.path,reason:p.reason})),[{path:tables[1],reason:'context-drift'}]);
  assert.deepEqual(neighborDrift.plan.positions.map(p=>p.path),[tables[0]]);
 }finally{await db.close();}
});
