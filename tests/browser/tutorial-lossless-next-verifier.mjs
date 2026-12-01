// Real SDK -> raw local HTTP -> actual dual-reader SQL, owner proof and
// generated paired migration, all inside one synthetic PGlite fixture.
// Run explicitly: node tests/browser/tutorial-lossless-next-verifier.mjs
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createClient} from '@supabase/supabase-js';
import {nativeTablePublishDatabase} from '../tutorial-native-table-publish-database.mjs';
import {assertLocalNativeSchema,nativePublishPatchSha256} from '../../tools/tutorial-lossless-native-schema.mjs';
import {asSemanticTable} from '../../tutorial-graph-studio.js';
import {pgBodyHash} from '../../tools/tutorial-visual-batch.mjs';
import {dualReaderHash,losslessLessonBatch} from '../../tools/tutorial-jsonb-lossless-batch.mjs';
import {prepareLosslessLessonPlan} from '../../tools/tutorial-jsonb-reconciliation.mjs';
import {createNextBatchReview,emitNextBatch} from '../../tools/tutorial-lossless-next-batch.mjs';
import {ownerBatchProofQuery} from '../../tools/tutorial-lossless-owner-proof.mjs';
import {verifyLosslessNextBatch} from '../../tools/verify-tutorial-lossless-next-batch.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex'),stamp=()=>new Date().toISOString();
const target='synthetic-lossless-verify-target',neighbor='synthetic-lossless-verify-neighbor',hidden='synthetic-lossless-verify-hidden';
const selector='x-erdene-tutorial-reader',ack='x-erdene-tutorial-reader-mode';
const revision=7,manifestSha256='a'.repeat(64);
const table={type:'table',headers:['State'],rows:[['Synthetic cell']]};
const body=(lessonId,order,num)=>({id:lessonId,title:'Synthetic title '+order,summary:'Synthetic summary '+order,levelKey:'beginner',order,
 extraNumeric:num,sections:[{title:'Synthetic MN',blocks:[table]}],
 translations:{en:{title:'Synthetic EN',sections:[{title:'English section',blocks:[table]}]}}});
const targetBody=body(target,1,12.34),neighborBody=body(neighbor,2,23.45),hiddenBody=body(hidden,3,33.5);
const targetRaw=JSON.stringify(targetBody).replace('"extraNumeric":12.34','"extraNumeric":12.3400');
const paths=[['sections',0,'blocks',0],['translations','en','sections',0,'blocks',0]];
const get=(o,p)=>p.reduce((x,k)=>x[k],o);
const positions=b=>paths.map(path=>{const before=get(b,path),after=asSemanticTable(before);return {path,before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after)};});
const targetPositions=positions(targetBody),after=structuredClone(targetBody);
for(const p of targetPositions)get(after,p.path.slice(0,-1))[p.path.at(-1)]=p.after;
const db=await nativeTablePublishDatabase();
let server,serial=Promise.resolve(),phase='preapply';
const captured=[],wire=[];
const requiredVary=['Accept','Prefer','Range','Origin',selector];
try{
 await db.exec('delete from public.tutorial_catalog');
 for(const [doc,raw,published] of [[targetBody,targetRaw,true],[neighborBody,JSON.stringify(neighborBody),true],[hiddenBody,JSON.stringify(hiddenBody),false]])
  await db.query("insert into public.tutorial_catalog(id,body,revision,published) values($1,$2::jsonb,$3,$4)",[doc.id,raw,revision,published]);
 // Neighbor was converted previously: canonical != legacy at pre and post.
 const neighborPlan=await prepareLosslessLessonPlan(db,JSON.stringify(neighborBody),{id:neighbor,revision,positions:positions(neighborBody)});
 await db.exec(losslessLessonBatch(neighborPlan,'apply',{schemaProfile:'native-table-publish'}));
 const schemaReceipt=await assertLocalNativeSchema(db);
 async function handle(req,res){
  const url=new URL(req.url,'http://127.0.0.1'),name=url.pathname.split('/').at(-1);
  assert(req.method==='POST'&&['get_tutorials','get_published_tutorial'].includes(name));
  let content='';for await(const chunk of req)content+=chunk;const args=JSON.parse(content||'{}');
  await db.exec('begin read only; set local role anon;');
  try{
   await db.query("select set_config('request.headers',$1,true),set_config('request.jwt.claim.sub','',true),set_config('response.headers','[]',true)",[JSON.stringify(req.headers)]);
   const who=(await db.query('select current_user role,auth.uid() uid')).rows[0];assert.deepEqual(who,{role:'anon',uid:null});
   const sql=name==='get_tutorials'?'select public.get_tutorials()::text raw':"select coalesce(public.get_published_tutorial($1)::text,'null') raw";
   const {rows:[{raw}]}=await db.query(sql,name==='get_tutorials'?[]:[args.p_id]);
   const headers=Object.assign({},...JSON.parse((await db.query("select current_setting('response.headers',true) raw")).rows[0].raw));
   await db.exec('rollback');
   wire.push({phase,name,requestMode:req.headers[selector]??null,responseMode:headers['X-Erdene-Tutorial-Reader-Mode'],
    hiddenDetail:name==='get_published_tutorial'&&args.p_id===hidden,rawSha256:sha(raw)});
   res.writeHead(200,{'Content-Type':'application/json','Content-Length':Buffer.byteLength(raw),...headers});res.end(raw);
  }catch(e){await db.exec('rollback');throw e;}
 }
 server=createServer((req,res)=>{
  const run=serial.then(()=>handle(req,res));serial=run.catch(()=>{});run.catch(e=>{console.error(e);res.writeHead(500);res.end();});
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const client=createClient('http://127.0.0.1:'+server.address().port,'sb_publishable_synthetic_lossless_verify',{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
  global:{fetch:async(...args)=>{const res=await fetch(...args);captured.push({bytes:Buffer.from(await res.clone().arrayBuffer()),headers:res.headers});return res;}}
 });
 async function capture(dialect,lessonId=null){
  const marked=dialect==='canonical',detail=lessonId!==null;
  const rpc=detail?'get_published_tutorial':'get_tutorials';
  let q=detail?client.rpc(rpc,{p_id:lessonId}):client.rpc(rpc);
  if(marked)q=q.setHeader(selector,'canonical-v1');
  const reply=await q;assert.equal(reply.status,200);assert.equal(reply.error,null);
  const current=captured.pop();assert(current);
  const mode=marked?'canonical-v1':'legacy';
  assert.equal(current.headers.get(ack),mode);assert.equal(current.headers.get('cache-control'),'no-store');
  const vary=current.headers.get('vary').split(',').map(v=>v.trim());
  for(const x of requiredVary)assert(vary.some(v=>v.toLowerCase()===x.toLowerCase()));
  const receipt={format:1,mode:'owner-'+dialect+'-public-'+(detail?'detail':'response'),
   ack:mode,snapshotSha256:sha(current.bytes),checkedAt:stamp(),requestHeader:marked?'canonical-v1':null,
   cacheControl:current.headers.get('cache-control'),vary,verifiedByOwner:true,
   ...(detail?{rpc,lessonId}:{})};
  return {raw:current.bytes,receipt};
 }
 async function bundle(direction,reviewSha256=null){
  phase=direction;
  const canonicalList=await capture('canonical'),legacyList=await capture('legacy');
  const details=[];
  for(const lessonId of [target,hidden])details.push({lessonId,canonical:await capture('canonical',lessonId),legacy:await capture('legacy',lessonId)});
  return {canonicalList,legacyList,details,visibility:{format:1,mode:'owner-public-catalog-visibility',phase:direction,reviewSha256,
   checkedAt:stamp(),publishedIds:[target,neighbor],hiddenIds:[hidden],verifiedByOwner:true}};
 }
 const pre=await bundle('preapply');
 const oldPlan={id:target,revision,positions:targetPositions,beforeSha256:dualReaderHash(targetBody),afterSha256:dualReaderHash(after),
  beforePgSha256:await pgBodyHash(db,targetBody),afterPgSha256:await pgBodyHash(db,after)};
 const rawSourceHash=(await db.query("select encode(sha256(convert_to(body::text,'UTF8')),'hex') hash from public.tutorial_catalog where id=$1",[target])).rows[0].hash;
 assert.notEqual(rawSourceHash,oldPlan.beforePgSha256);
 const hostedReceipt={format:1,mode:'hosted-reader-ack-probe',checkedAt:new Date(Date.now()-60000).toISOString(),
  origin:'https://erdeneclub.com',cases:['get_tutorials','get_published_tutorial'].flatMap(rpc=>['GET','POST'].flatMap(method=>
   ['absent','wrong','canonical-v1'].map(requestMode=>({rpc,method,requestMode,status:200,ack:requestMode==='canonical-v1'?'canonical-v1':'legacy',
    cacheControl:'no-store',vary:requiredVary}))))}; // Only synthetic receipt to exercise owner approval contracts.
 const metadataReceipt={format:1,mode:'owner-metadata-preflight',checkedAt:stamp(),historicalManifestSha256:manifestSha256,
  rows:[{id:target,revision,published:true,pgBodySha256:rawSourceHash,hasActiveDraft:false}]};
 const manifest={format:1,mode:'dual-reader-review-only',snapshotSha256:sha(pre.canonicalList.raw),plans:[oldPlan]};
 const detail=pre.details[0].canonical;
 const args={db,manifest,manifestSha256,lessonId:target,historicalSnapshot:pre.canonicalList.raw,freshSnapshot:pre.canonicalList.raw,
  rawDetail:detail.raw,metadataReceipt,canonicalReceipt:pre.canonicalList.receipt,detailReceipt:detail.receipt,hostedReceipt,schemaReceipt};
 const {summary:review,plan}=await createNextBatchReview(args);
 assert.equal(review.schemaProfile,'native-table-publish');assert.equal(review.schemaPatchSha256,nativePublishPatchSha256);assert.equal(review.schemaReceiptSha256,dualReaderHash(schemaReceipt));
 assert.match(plan.beforeBodyText,/12\.3400/);assert.match(plan.afterBodyText,/12\.3400/);
 pre.visibility.reviewSha256=review.reviewSha256;
 const approval={format:1,mode:'owner-approved-raw-jsonb-next-batch-pair',approvedAt:stamp(),
  ...Object.fromEntries(['lessonId','revision','beforePgSha256','afterPgSha256','positionsSha256','receiptsSha256','schemaReceiptSha256','reviewSha256'].map(k=>[k,review[k]]))};
 const pair=await emitNextBatch({...args,approval});
 assert.equal(pair.applySha256,sha(pair.applySql));assert.equal(pair.rollbackSha256,sha(pair.rollbackSql));
 await db.exec(pair.applySql);
 async function ownerProof(direction){return (await db.query(ownerBatchProofQuery(review,direction))).rows[0].receipt;}
 const appliedOwner=await ownerProof('apply'),applyBundle=await bundle('apply',review.reviewSha256);
 const common={db,review,approval,schemaReceipt,pre};
 const applied=await verifyLosslessNextBatch({...common,direction:'apply',ownerHistoryProof:appliedOwner,post:applyBundle});
 assert.equal(applied.revision,revision+1);assert.equal(applied.canonicalPgBodySha256,plan.afterPgSha256);assert.equal(applied.legacyPgBodySha256,plan.beforePgSha256);
 assert.equal(applied.unchangedPublicLessons,1);assert.equal(applied.post.hiddenLessons,1);
 // A full body with trailing zeros normalized is semantically equal as
 // JSONB but invalid against the review's exact raw target/legacy digest.
 const clone=x=>structuredClone(x);
 const replaced=(capture,from,to)=>{
  const raw=Buffer.from(capture.raw).toString('utf8'),next=raw.replace(from,to);assert.notEqual(next,raw);
  capture.raw=Buffer.from(next);capture.receipt.snapshotSha256=sha(capture.raw);
 };
 const denied=[];
 const verifyInput={...common,direction:'apply',ownerHistoryProof:appliedOwner,post:applyBundle};
 await assert.rejects(verifyLosslessNextBatch({...verifyInput,schemaReceipt:undefined}),/schema receipt\/profile/);denied.push('missing-native-schema-receipt');
 const oldReview=structuredClone(review);
 for(const key of ['schemaProfile','schemaPatchSha256','schemaReceiptSha256','reviewSha256'])delete oldReview[key];
 const {metadataReceiptSha256,hostedAckReceiptSha256,canonicalListReceiptSha256,canonicalDetailReceiptSha256}=oldReview;
 oldReview.receiptsSha256=dualReaderHash({metadataReceiptSha256,hostedAckReceiptSha256,canonicalListReceiptSha256,canonicalDetailReceiptSha256});
 oldReview.reviewSha256=dualReaderHash(oldReview);
 const oldApproval={...approval,reviewSha256:oldReview.reviewSha256,receiptsSha256:oldReview.receiptsSha256};delete oldApproval.schemaReceiptSha256;
 await assert.rejects(verifyLosslessNextBatch({...verifyInput,review:oldReview,approval:oldApproval}),/schema receipt\/profile/);denied.push('classic-review-cannot-verify-native-schema');
 await assert.rejects(verifyLosslessNextBatch({...verifyInput,schemaReceipt:{...schemaReceipt,checkedAt:'2020-01-01T00:00:00Z'}}),/schema receipt\/profile/);denied.push('unbound-schema-receipt');
 async function reject(label,mutate,pattern){
  const post=clone(applyBundle);mutate(post);
  await assert.rejects(verifyLosslessNextBatch({...common,direction:'apply',ownerHistoryProof:appliedOwner,post}),pattern);denied.push(label);
 }
 await reject('scale-only-body-drift',post=>{
  replaced(post.canonicalList,'12.3400','12.34');replaced(post.details[0].canonical,'12.3400','12.34');
  assert.deepEqual(JSON.parse(Buffer.from(post.canonicalList.raw)),JSON.parse(applyBundle.canonicalList.raw));
 },/exact raw canonical/);
 await reject('legacy-scale-only-drift',post=>{
  replaced(post.legacyList,'12.3400','12.34');replaced(post.details[0].legacy,'12.3400','12.34');
 },/exact raw canonical/);
 await reject('stale-authoritative-revision',post=>{
  for(const cap of [post.canonicalList,post.legacyList,post.details[0].canonical,post.details[0].legacy]){
   // The neighbor shares revision 8; changing it would also be invalid.
   // Target sort first, so first occurrence is the target's envelope.
   replaced(cap,'"revision": 8','"revision": 7');
  }
 },/expected authoritative post revision differs/);
 await reject('unexpected-non-target-body-change',post=>{
  replaced(post.canonicalList,'Synthetic summary 2','Synthetic summary modified');
  replaced(post.legacyList,'Synthetic summary 2','Synthetic summary modified');
 },/Unexpected non-reviewed/);
 await reject('list-detail-mismatch',post=>replaced(post.details[0].canonical,'12.3400','12.34'),/list\/detail/);
 await reject('known-hidden-detail-exposed',post=>{
  post.details[1].legacy.raw=Buffer.from(applyBundle.details[0].legacy.raw);
  post.details[1].legacy.receipt.snapshotSha256=sha(post.details[1].legacy.raw);
 },/Known hidden/);
 await reject('known-hidden-detail-not-captured',post=>post.details.pop(),/Missing reviewed or known-hidden/);
 await reject('unexpected-catalog-order',post=>{
  // Reorder using raw strings only via simple synthetically disjoint row
  // boundaries; then set both dialect order equally incorrect.
  for(const cap of [post.canonicalList,post.legacyList]){
   const value=Buffer.from(cap.raw).toString('utf8'),i=value.indexOf('}, {"body":');
   assert(i>0);cap.raw=Buffer.from('['+value.slice(i+3,-1)+', '+value.slice(1,i+1)+']');
   cap.receipt.snapshotSha256=sha(cap.raw);
  }
 },/catalog differs/);
 await reject('invalid-ack',post=>post.canonicalList.receipt.ack='legacy',/receipt does not attest/);
 await reject('missing-cache-directive',post=>post.legacyList.receipt.cacheControl='max-age=60',/receipt does not attest/);
 await reject('missing-vary-dimension',post=>post.legacyList.receipt.vary=requiredVary.filter(x=>x!==selector),/receipt does not attest/);
 await reject('stale-capture-after-apply',post=>post.canonicalList.receipt.checkedAt='2020-01-01T00:00:00Z',/stale/);
 await reject('duplicate-envelope-key',post=>replaced(post.details[0].canonical,'"revision": 8','"revision": 8, "revision": 8'),/malformed/);
 await reject('rehashed-unbound-byte-replacement',post=>{post.canonicalList.raw=Buffer.from(Buffer.from(post.canonicalList.raw).toString('utf8')+' ');},/byte digest differs/);
 const preUnbound=clone(pre);
 preUnbound.canonicalList.raw=Buffer.from(pre.canonicalList.raw.toString('utf8')+' ');
 preUnbound.canonicalList.receipt.snapshotSha256=sha(preUnbound.canonicalList.raw);
 await assert.rejects(verifyLosslessNextBatch({...common,pre:preUnbound,direction:'apply',ownerHistoryProof:appliedOwner,post:applyBundle}),/approved review/);
 denied.push('unbound-pre-canonical-source');
 await db.exec(pair.rollbackSql);
 const rolledOwner=await ownerProof('rollback'),rollbackBundle=await bundle('rollback',review.reviewSha256);
 const rolled=await verifyLosslessNextBatch({...common,direction:'rollback',ownerHistoryProof:rolledOwner,post:rollbackBundle});
 assert.equal(rolled.revision,revision+2);assert.equal(rolled.canonicalPgBodySha256,plan.beforePgSha256);assert.equal(rolled.legacyPgBodySha256,plan.beforePgSha256);
 assert.equal(rolled.unchangedPublicLessons,1);assert.equal(wire.length,18);assert.equal(captured.length,0);
 // Exercise the exact offline CLI too, using disposable local synthetic files.
 const temp=mkdtempSync(join(tmpdir(),'synthetic-next-verifier-'));let n=0;
 const jsonFile=(name,value)=>{writeFileSync(join(temp,name),JSON.stringify(value));return name;};
 try{
  const captureFile=cap=>{const prefix='capture-'+n++;
   writeFileSync(join(temp,prefix+'.raw'),cap.raw);
   return {raw:prefix+'.raw',receipt:jsonFile(prefix+'.receipt.json',cap.receipt)};
  };
  const bundleFiles=(value,prefix)=>({visibility:jsonFile(prefix+'.visibility.json',value.visibility),
   canonicalList:captureFile(value.canonicalList),legacyList:captureFile(value.legacyList),
   details:value.details.map(x=>({lessonId:x.lessonId,canonical:captureFile(x.canonical),legacy:captureFile(x.legacy)}))});
  const bundleSpec={direction:'rollback',pre:bundleFiles(pre,'pre'),post:bundleFiles(rollbackBundle,'post')};
  for(const [name,val] of [['review.json',review],['approval.json',approval],['schema.json',schemaReceipt],['owner.json',rolledOwner],['bundle.json',bundleSpec]])jsonFile(name,val);
  const cli=spawnSync(process.execPath,['tools/verify-tutorial-lossless-next-batch.mjs','--verify',
    ...['review.json','approval.json','schema.json','owner.json','bundle.json'].map(x=>join(temp,x))],{encoding:'utf8'});
  assert.equal(cli.status,0,cli.stderr);
  const summary=JSON.parse(cli.stdout);assert.equal(summary.revision,rolled.revision);assert.equal(summary.canonicalPgBodySha256,rolled.canonicalPgBodySha256);
  assert.deepEqual(summary.pre,rolled.pre);assert.deepEqual(summary.post,rolled.post);
 }finally{rmSync(temp,{recursive:true,force:true});}
 const proof={format:1,scope:'synthetic local only; actual SQL/SDK; no hosted data or cache proof',
  sdkVersion:JSON.parse(readFileSync(new URL('../../node_modules/@supabase/supabase-js/package.json',import.meta.url),'utf8')).version,
  wireReads:wire.length,wire,applied,rolled,denied,cliVerified:true};
 const result=JSON.stringify(proof,null,2);
 for(const forbidden of [neighbor,hidden,'Synthetic title','Synthetic summary','Synthetic cell','extraNumeric','12.3400','bodyText','sourcePgText'])
  assert(!result.includes(forbidden),forbidden);
 const out=new URL('../../audit/tutorial-lossless-rebind/',import.meta.url);mkdirSync(out,{recursive:true});
 writeFileSync(new URL('synthetic-public-verifier-proof.json',out),result+'\n');
 console.log('PASS actual local native-schema-bound SDK/SQL paired apply and rollback, 18 raw public responses, hidden absence, previously mapped neighbor unchanged, '+denied.length+' deliberate invalid/stale/scale cases denied.');
}finally{if(server){await new Promise(r=>server.close(r));await serial;}await db.close();}
