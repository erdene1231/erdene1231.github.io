import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeTablePublishDatabase} from './tutorial-native-table-publish-database.mjs';
import {assertLocalNativeSchema} from '../tools/tutorial-lossless-native-schema.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {planGraphHeight} from '../graph-height.js';
import {dualReaderHash} from '../tools/tutorial-dual-reader-batch.mjs';
import {pgBodyHash} from '../tools/tutorial-visual-batch.mjs';
import {bytesSha256} from '../tools/tutorial-dual-reader-rollout.mjs';
import {rawPublicSnapshotRows,pgJsonbAt,pgJsonbSet} from '../tools/tutorial-jsonb-reconciliation.mjs';
import {createLosslessCohort,createLosslessBatchReview,maxLosslessPositions,assertCompletedPilotAnchor,parseLosslessCohortArgs} from '../tools/tutorial-lossless-cohort.mjs';

let now,checkedAt,hostedAt;
const manifestSha256='b'.repeat(64),vary=['Accept','Prefer','Range','Origin','x-erdene-tutorial-reader'];
const table={type:'table',headers:['MN','$n$'],rows:[['$x$','3']]};
const graph=(width,height)=>({type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:30,y:40}],edges:[],artboard:{width,height}});
const mn=i=>['sections',0,'blocks',i],en=i=>['translations','en','sections',0,'blocks',i];
const at=(body,path)=>path.reduce((x,k)=>x[k],body);
const position=(path,before,after)=>({path,before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after),
 kind:before.type==='table'?'semantic-table':'artboard'});
const edition=blocks=>({title:'Edition',summary:'Old unrelated summary',sections:[{title:'Table section',blocks},
 {title:'Other section',blocks:[{type:'p',text:'Unrelated prose'},graph(560,560)]}]});
const body=(id,blocks=[structuredClone(table)],enBlocks=[])=>({id,levelKey:'beginner',order:1,category:'Test',
 ...edition(blocks),metadata:{precise:'HUGE_NUMBER',scale:'DECIMAL_SCALE'},translations:{en:edition(enBlocks)}});
const rawBytes=rows=>JSON.stringify(rows).replaceAll('"HUGE_NUMBER"','9007199254740993').replaceAll('"DECIMAL_SCALE"','1.23000')
 .replaceAll('"SCALED_FONT"','12.0000');
const ack=()=>({format:1,mode:'hosted-reader-ack-probe',checkedAt:hostedAt,origin:'https://erdeneclub.com',
 cases:['get_tutorials','get_published_tutorial'].flatMap(rpc=>['GET','POST'].flatMap(method=>['absent','wrong','canonical-v1'].map(requestMode=>
 ({rpc,method,requestMode,status:200,ack:requestMode==='canonical-v1'?'canonical-v1':'legacy',cacheControl:'no-store',vary:[...vary]}))))});
const receipt=(raw,rows)=>({format:1,mode:'owner-canonical-public-response',ack:'canonical-v1',snapshotSha256:bytesSha256(raw),checkedAt,
 requestHeader:'canonical-v1',cacheControl:'no-store',vary:[...vary],verifiedByOwner:true});

async function scenario(db,schemaReceipt){
 const tables=()=>[structuredClone(table)],paired=id=>body(id,tables(),tables());
 const many=body('limit-demo',Array.from({length:9},()=>structuredClone(table)));
 const scale=paired('precision-demo');scale.sections[0].blocks[0].gridPresentation={fontSizes:[{row:0,col:0,size:'SCALED_FONT'}]};
 const incompatible=paired('inverse-held');incompatible.sections[0].blocks[0].key=1;
 const mathHeld=paired('math-inverse-held');mathHeld.sections[0].blocks[0].rows[0][0]='$x\\$y$';
 const styled=paired('styled-pair');styled.sections[0].blocks[0].gridPresentation={colors:[{row:0,col:1,color:'#258f82'}],
  fontSizes:[{row:-1,col:0,size:16.5},{row:0,col:1,size:14}]};
 const docs=[paired('b-pair'),paired('a-pair'),body('single-demo'),styled,paired('draft-hidden'),paired('string-hashing'),
  body('mixed-padding',[structuredClone(table),graph(800,200)]),body('mixed-artboard',[structuredClone(table),graph(800,480)]),incompatible,mathHeld,many,scale,paired('ordinary-drift'),paired('kmp'),paired('mismatch-demo'),
  paired('already-native'),paired('unpublished-demo')];
 const historicalSnapshot=rawBytes(docs.map(body=>({body,revision:14})));
 const history=JSON.parse(historicalSnapshot),plans=[];
 for(const {body,revision} of history){
  const positions=[];
  for(const [path,doc] of [[mn,body],[en,body.translations.en]]){
   for(const [index,b] of doc.sections[0].blocks.entries()){
    if(b.type==='table')positions.push(position(path(index),b,asSemanticTable(b)));
    if(b.type==='diagram')positions.push(position(path(index),b,planGraphHeight(b).document));
   }
  }
  const next=structuredClone(body);
  for(const p of positions)at(next,p.path.slice(0,-1))[p.path.at(-1)]=p.after;
  plans.push({id:body.id,revision,beforeSha256:dualReaderHash(body),afterSha256:dualReaderHash(next),
   beforePgSha256:await pgBodyHash(db,body),afterPgSha256:await pgBodyHash(db,next),positions});
 }
 const manifest={format:1,mode:'dual-reader-review-only',snapshotSha256:bytesSha256(historicalSnapshot),plans};
 const currentDocs=docs.filter(b=>b.id!=='unpublished-demo').map(b=>({body:structuredClone(b),revision:14}));
 for(const item of currentDocs){
  if(['ordinary-drift','kmp'].includes(item.body.id)){item.revision=15;item.body.summary='Unrelated edited summary';}
  if(item.body.id==='kmp')item.body.sections[1].blocks[1]=planGraphHeight(item.body.sections[1].blocks[1]).document;
  if(item.body.id==='already-native'){item.revision=15;item.body.sections[0].blocks[0]=asSemanticTable(item.body.sections[0].blocks[0]);}
 }
 const freshSnapshot=rawBytes(currentDocs),current=await rawPublicSnapshotRows(db,freshSnapshot,bytesSha256(freshSnapshot));
 const metadataReceipt={format:1,mode:'owner-metadata-preflight',checkedAt,historicalManifestSha256:manifestSha256,rows:plans.map(p=>{
  const r=current.get(p.id);return {id:p.id,revision:r?.revision??null,published:!!r,pgBodySha256:p.id==='mismatch-demo'?p.beforePgSha256:r?.pgBodySha256??null,
   hasActiveDraft:p.id==='draft-hidden'};})};
 return {db,manifest,manifestSha256,historicalSnapshot,freshSnapshot,metadataReceipt,canonicalReceipt:receipt(freshSnapshot),hostedReceipt:ack(),schemaReceipt,now,currentDocs};
}
async function revised(fixture,currentDocs){
 const freshSnapshot=rawBytes(currentDocs),current=await rawPublicSnapshotRows(fixture.db,freshSnapshot,bytesSha256(freshSnapshot));
 const metadataReceipt=structuredClone(fixture.metadataReceipt);
 for(const row of metadataReceipt.rows){if(row.published&&row.id!=='mismatch-demo')row.pgBodySha256=current.get(row.id).pgBodySha256;}
 return {...fixture,freshSnapshot,metadataReceipt,canonicalReceipt:receipt(freshSnapshot)};
}

test('offline lossless cohort: whole bounded lessons only, body-free ranking, fresh receipt CAS and optional explicit KMP review',async t=>{
 const db=await nativeTablePublishDatabase();t.after(()=>db.close());
 const schemaReceipt=await assertLocalNativeSchema(db);
 now=Math.max(Date.now(),Date.parse(schemaReceipt.checkedAt))+1000;checkedAt=new Date(now-1000).toISOString();hostedAt=new Date(now-2000).toISOString();
 const args=await scenario(db,schemaReceipt);
 await t.test('ingests each raw list once and ranks only complete no-draft exact lessons, never names held drafts',async()=>{
  let catalogIngestions=0,projectorCalls=0;
  const countedDb={query:(sql,params)=>{
   if(sql.includes('from jsonb_array_elements($1::text::jsonb) as t(e)'))catalogIngestions++;
   if(sql.startsWith('select study_private.project_tutorial_native_semantic_table($1::text::jsonb)::text as projected'))projectorCalls++;
   return db.query(sql,params);
  }};
  const r=await createLosslessCohort({...args,db:countedDb});
  assert.equal(catalogIngestions,2);assert.equal(projectorCalls,11);assert.deepEqual(r.eligibleCounts,{lessons:4,positions:7});
  assert.deepEqual(r.candidates.map(p=>p.lessonId),['single-demo','a-pair','b-pair','styled-pair']);
  assert.equal(r.policy.maxPositions,maxLosslessPositions);assert.equal(r.heldCounts['active-draft'].lessons,1);
  assert.equal(r.heldCounts['whole-lesson-padding-held'].positions,2);
  assert.equal(r.heldCounts['whole-lesson-nonsemantic-held'].positions,2);assert.equal(r.heldCounts['whole-lesson-native-projector-inverse-held'].positions,4);
  assert.equal(r.schemaReceiptSha256,dualReaderHash(schemaReceipt));assert.equal(r.policy.semanticTablesOnly,true);assert.equal(r.policy.exactNativeProjectorInverseRequired,true);assert.equal(r.heldCounts['position-limit'].positions,9);
  assert.equal(r.heldCounts['whole-lesson-source-review-precision-mismatch'].positions,2);
  assert.equal(r.heldCounts['source-drift'].lessons,2);assert.equal(r.heldCounts['existing-incompatible-source'].lessons,1);
  assert.equal(r.heldCounts['owner-metadata-mismatch'].lessons,1);assert.equal(r.heldCounts['not-published'].lessons,1);
  assert.equal(r.heldCounts['completed-pilot'].lessons,1);
  const serialized=JSON.stringify(r);for(const forbidden of ['draft-hidden','string-hashing','9007199254740993','1.23000','bodyText','sourcePgText','canonicalPgText','Unrelated prose'])assert.ok(!serialized.includes(forbidden),forbidden);
  const {rankingSha256,...rest}=r;assert.equal(rankingSha256,dualReaderHash(rest));
 });
 await t.test('selected lesson review returns exact whole plan, digest and lossless inverse without unrelated edits',async()=>{
  const {summary,plan}=await createLosslessBatchReview({...args,lessonId:'a-pair'});
  assert.equal(summary.lessonId,'a-pair');assert.equal(summary.positions.length,2);assert.equal(summary.planSha256,dualReaderHash(plan));
  assert.deepEqual(summary.positions.map(p=>p.path),[mn(0),en(0)]);
  assert.equal(summary.schemaReceiptSha256,dualReaderHash(schemaReceipt));
  assert.ok(summary.positions.every(p=>p.nativeInversePgSha256===p.sourcePgSha256));
  assert.match(plan.afterBodyText,/9007199254740993/);assert.match(plan.afterBodyText,/1\.23000/);
  let inverse=plan.afterBodyText;for(const p of [...plan.positions].reverse()){
   assert.equal(await pgJsonbAt(db,inverse,p.path),p.canonicalPgText);inverse=await pgJsonbSet(db,inverse,p.path,p.sourcePgText);
  }
  assert.equal(inverse,plan.beforeBodyText);
  for(const lessonId of ['draft-hidden','string-hashing','mixed-padding','mixed-artboard','inverse-held','math-inverse-held','limit-demo','precision-demo','already-native','mismatch-demo','unpublished-demo','ordinary-drift','kmp'])
   await assert.rejects(createLosslessBatchReview({...args,lessonId}),/whole lesson is held/);
  await assert.rejects(createLosslessBatchReview({...args,lessonId:'sorting'}),/unprotected/);
  await assert.rejects(createLosslessBatchReview({...args,lessonId:'a-pair',maxPositions:1}),/held/);
  await assert.rejects(createLosslessCohort({...args,maxPositions:9}),/bounded/);
 });
 await t.test('KMP rev14→15 is explicit only, keeps existing square and unrelated edit; one context change blocks whole lesson',async()=>{
  let r=await createLosslessCohort({...args,allowKmpRereview:true});
  assert.deepEqual(r.candidates.map(c=>c.lessonId),['single-demo','a-pair','b-pair','styled-pair','kmp']);
  const {summary,plan}=await createLosslessBatchReview({...args,lessonId:'kmp',allowKmpRereview:true});
  assert.equal(summary.sourceState,'explicit-kmp-rereview');assert.equal(summary.revision,15);assert.equal(plan.positions.length,2);
  assert.match(plan.afterBodyText,/Unrelated edited summary/);
  assert.equal(await pgJsonbAt(db,plan.beforeBodyText,['sections',1,'blocks',1]),await pgJsonbAt(db,plan.afterBodyText,['sections',1,'blocks',1]));
  const changed=structuredClone(args.currentDocs);changed.find(r=>r.body.id==='kmp').body.sections[0].title='Changed placement';
  const drifted=await revised(args,changed);
  r=await createLosslessCohort({...drifted,allowKmpRereview:true});assert.ok(!r.candidates.some(c=>c.lessonId==='kmp'));
  assert.equal(r.heldCounts['whole-lesson-context-drift'].positions,2);
  await assert.rejects(createLosslessBatchReview({...drifted,allowKmpRereview:true,lessonId:'kmp'}),/held/);
  const repeated=structuredClone(args.currentDocs),kmp=repeated.find(r=>r.body.id==='kmp').body;
  kmp.sections.push(structuredClone(kmp.sections[0]));
  const ambiguous=await revised(args,repeated);
  r=await createLosslessCohort({...ambiguous,allowKmpRereview:true});
  assert.ok(!r.candidates.some(c=>c.lessonId==='kmp'));assert.equal(r.heldCounts['whole-lesson-ambiguous-context'].positions,2);
  await assert.rejects(createLosslessBatchReview({...ambiguous,allowKmpRereview:true,lessonId:'kmp'}),/held/);
 });
 await t.test('completed production pilot requires exact post-pilot raw target and fresh metadata anchor',()=>{
  const id='string-hashing',digest='d40807a9e76110058bf2c12949acccf1b1d391a27398911684972d4ae8d1604f';
  const metadata=new Map([[id,{id,published:true,revision:7,pgBodySha256:digest,hasActiveDraft:false}]]),raw=new Map([[id,{id,revision:7,pgBodySha256:digest}]]);
  assert.doesNotThrow(()=>assertCompletedPilotAnchor(metadata,raw));
  const pre=new Map([[id,{id,published:true,revision:6,pgBodySha256:'a'.repeat(64),hasActiveDraft:false}]]);
  assert.throws(()=>assertCompletedPilotAnchor(pre,raw),/completed pilot/);
  assert.throws(()=>assertCompletedPilotAnchor(metadata,pre),/completed pilot/);
  assert.throws(()=>assertCompletedPilotAnchor(pre,pre),/completed pilot/);
  assert.throws(()=>assertCompletedPilotAnchor(metadata,new Map([[id,{id,revision:8,pgBodySha256:digest}]])),/completed pilot/);
 });
 await t.test('CLI has an explicit bounded opt-in and cannot print a raw lesson or plan',()=>{
  const files=['history.json','list.json','metadata.json','hosted.json','list-receipt.json','schema-receipt.json'];
  assert.deepEqual(parseLosslessCohortArgs(files),{files,allowKmpRereview:false,maxPositions:8});
  assert.deepEqual(parseLosslessCohortArgs(['--rereview-kmp','--max-positions=2',...files]),{files,allowKmpRereview:true,maxPositions:2});
  for(const flags of [['--emit'],['--max-positions=9'],['--max-positions=1','--max-positions=2'],['--rereview-kmp','--rereview-kmp']])
   assert.throws(()=>parseLosslessCohortArgs([...flags,...files]),/option/);
 });
 await t.test('actual projector inverse and exact installed schema cannot be substituted or bypassed',async()=>{
  const raw=await db.query('select study_private.project_tutorial_native_semantic_table($1::jsonb) as result',
   [args.manifest.plans.find(p=>p.id==='inverse-held').positions[0].after]);
  assert.equal(raw.rows[0].result,null); // v154 JS review accepts, actual inverse refuses non-string key
  const unsupportedMath=await db.query('select study_private.project_tutorial_native_semantic_table($1::jsonb) as result',
   [args.manifest.plans.find(p=>p.id==='math-inverse-held').positions[0].after]);
  assert.equal(unsupportedMath.rows[0].result,null);
  const styled=await createLosslessBatchReview({...args,lessonId:'styled-pair'});
  assert.ok(styled.summary.positions.every(p=>p.nativeInversePgSha256===p.sourcePgSha256));
  await assert.rejects(createLosslessCohort({...args,schemaReceipt:undefined}),/schema/i);
  await assert.rejects(createLosslessCohort({...args,schemaReceipt:{...schemaReceipt,checkedAt:new Date(Date.parse(hostedAt)-1).toISOString()}}),/schema receipt must follow/i);
  await assert.rejects(createLosslessCohort({...args,schemaReceipt:{...schemaReceipt,checkedAt:new Date(now-2*86400000).toISOString()}}),/stale|schema/i);
  await assert.rejects(createLosslessCohort({...args,schemaReceipt:{...schemaReceipt,checkedAt:new Date(now).toISOString()}}),/schema|receipt|predate/i);
  try{
   await db.exec('begin; alter function study_private.project_tutorial_native_semantic_table(jsonb) volatile;');
   await assert.rejects(createLosslessCohort(args),/schema|fingerprint|authority/i);
  }finally{await db.exec('rollback;');}
  assert.equal((await createLosslessBatchReview({...args,lessonId:'a-pair'})).plan.positions.length,2);
 });
 await t.test('receipt timestamps, acknowledgements, revision/hash and duplicate reviewed paths fail closed',async()=>{
  await assert.rejects(createLosslessCohort({...args,canonicalReceipt:{...args.canonicalReceipt,ack:'legacy'}}),/canonical public response/i);
  await assert.rejects(createLosslessCohort({...args,metadataReceipt:{...args.metadataReceipt,checkedAt:new Date(now-3000).toISOString()}}),/post-hosted-ack/);
  await assert.rejects(createLosslessCohort({...args,hostedReceipt:{...args.hostedReceipt,checkedAt:new Date(now-2*86400000).toISOString()}}),/stale/);
  await assert.rejects(createLosslessCohort({...args,freshSnapshot:args.freshSnapshot+' '}),/digest differs/);
  const duplicateRaw=args.freshSnapshot.replace('"scale":1.23000','"scale":1.23,"scale":1.23000');
  await assert.rejects(createLosslessCohort({...args,freshSnapshot:duplicateRaw,canonicalReceipt:receipt(duplicateRaw)}),/unique JSON keys/);
  const duplicate=structuredClone(args.manifest);duplicate.plans[0].positions.push(duplicate.plans[0].positions[0]);
  await assert.rejects(createLosslessCohort({...args,manifest:duplicate}),/Overlapping historical/);
  const staleRevision=structuredClone(args.metadataReceipt);staleRevision.rows.find(r=>r.id==='a-pair').revision++;
  await assert.rejects(createLosslessBatchReview({...args,metadataReceipt:staleRevision,lessonId:'a-pair'}),/held/);
 });
});
