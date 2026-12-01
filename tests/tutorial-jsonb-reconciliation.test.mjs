import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {planGraphHeight} from '../graph-height.js';
import {dualReaderHash} from '../tools/tutorial-dual-reader-batch.mjs';
import {pgBodyHash} from '../tools/tutorial-visual-batch.mjs';
import {bytesSha256 as sha} from '../tools/tutorial-dual-reader-rollout.mjs';
import {createRawLessonReview,rawPublicSnapshotRows,pgJsonbAt,pgJsonbSet,pgJsonbText,rawVisualContext,validateRawOwnerApproval} from '../tools/tutorial-jsonb-reconciliation.mjs';

const now=Date.parse('2026-12-01T10:00:00Z'),checkedAt=new Date(now).toISOString(),manifestSha256='a'.repeat(64);
const vary=['Accept','Prefer','Range','Origin','x-erdene-tutorial-reader'];
const mn=['sections',0,'blocks',1],en=['translations','en','sections',0,'blocks',1];
const get=(o,p)=>p.reduce((x,k)=>x[k],o);
const toRaw=x=>JSON.stringify(x).replaceAll('"AMBIGUOUS_INTEGER"','9007199254740993').replaceAll('"DECIMAL_SCALE"','1.23000')
 .replaceAll('"FRACTION_SCALE"','0.100000000000000000001').replaceAll('"NEIGHBOR_SCALE"','2.500').replaceAll('"FONT_SCALE"','12.0000').replaceAll('"GRAPH_X_SCALE"','30.00000');
const table={type:'table',headers:['MN','$n$'],rows:[['$x$','3']]};
const graph=(width,height)=>({type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:30,y:40}],edges:[],artboard:{width,height}});
const edition=title=>({title,summary:'Unrelated summary',sections:[{key:'s',title:'Section',blocks:[{type:'p',text:'Previous',decimal:'NEIGHBOR_SCALE'},
 structuredClone(table),{type:'p',text:'Next'}]},{title:'Other section',blocks:[{type:'p',text:'Unrelated',decimal:'FRACTION_SCALE'}]}]});
const makeBody=id=>({id,levelKey:'beginner',order:1,category:'Test',...edition('MN lesson'),translations:{en:edition('EN lesson')},
 metadata:{integer:'AMBIGUOUS_INTEGER',decimal:'DECIMAL_SCALE',fraction:'FRACTION_SCALE'}});
const position=(path,before,after)=>({path,before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after),kind:before.type==='table'?'semantic-table':'artboard'});
async function fixture(db,{withPad=false,withSemanticPrecision=false,withArtboard=false}={}){
 const rawBody=makeBody('raw-demo');
 if(withPad)rawBody.sections[0].blocks.push(graph(800,200));
 if(withArtboard){const g=graph(800,480);g.nodes[0].x='GRAPH_X_SCALE';rawBody.sections[0].blocks.push(g);}
 if(withSemanticPrecision){rawBody.sections[0].blocks[1].gridPresentation={fontSizes:[{row:0,col:0,size:'FONT_SCALE'}]};}
 const historicalSnapshot=toRaw([{body:rawBody,revision:14}]);
 const old=JSON.parse(historicalSnapshot)[0].body;
 const positions=[mn,en].map(path=>position(path,get(old,path),asSemanticTable(get(old,path))));
 if(withPad||withArtboard){const path=['sections',0,'blocks',3],before=get(old,path);positions.push(position(path,before,planGraphHeight(before).document));}
 const after=structuredClone(old);
 for(const p of positions)get(after,p.path.slice(0,-1))[p.path.at(-1)]=p.after;
 const manifest={mode:'dual-reader-review-only',snapshotSha256:sha(historicalSnapshot),plans:[{id:'raw-demo',revision:14,
  beforeSha256:dualReaderHash(old),afterSha256:dualReaderHash(after),beforePgSha256:await pgBodyHash(db,old),afterPgSha256:await pgBodyHash(db,after),positions}]};
 const history=(await rawPublicSnapshotRows(db,historicalSnapshot,manifest.snapshotSha256)).get('raw-demo');
 return {db,manifest,historicalSnapshot,manifestSha256,now,history,lessonId:'raw-demo'};
}
async function fresh(fix,raw=fix.historicalSnapshot,{active=false,metadataHash,revision}={}){
 const current=(await rawPublicSnapshotRows(fix.db,raw,sha(raw))).get(fix.lessonId);
 const metadataReceipt={format:1,mode:'owner-metadata-preflight',checkedAt,historicalManifestSha256:manifestSha256,rows:[{id:fix.lessonId,
  revision:revision??current.revision,published:true,pgBodySha256:metadataHash??current.pgBodySha256,hasActiveDraft:active}]};
 const canonicalReceipt={format:1,mode:'owner-canonical-public-response',ack:'canonical-v1',snapshotSha256:sha(raw),checkedAt,requestHeader:'canonical-v1',
  cacheControl:'no-store',vary,verifiedByOwner:true};
 return {...fix,freshSnapshot:raw,metadataReceipt,canonicalReceipt};
}
function approval(review){return {format:1,mode:'owner-approved-raw-jsonb-plan',approvedAt:checkedAt,lessonId:review.lessonId,
 revision:review.revision,beforePgSha256:review.beforePgSha256,canonicalSnapshotSha256:review.canonicalSnapshotSha256,
 contextSha256:review.contextSha256,reviewSha256:review.reviewSha256};}

// Shared local PG instance avoids starting multiple WASM engines concurrently.
test('raw PostgreSQL review preserves exact scaled/large numeric tokens, unrelated edits, two editions, and inverse',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await t.test('raw stability fixes normalized digest discrepancy without broadening first cohort; exact raw hashes and inverse',async()=>{
  const f=await fixture(db,{withPad:true}),a=await fresh(f),r=await createRawLessonReview(a);
  assert.equal(r.state,'raw-source-exact');assert.notEqual(r.historicalRawPgSha256,r.historicalNormalizedPgSha256);
  assert.equal(r.plan.positions.length,2);assert.deepEqual(r.plan.positions.map(p=>p.path),[mn,en]);
  assert.equal(r.held.length,1);assert.equal(r.held[0].reason,'padding-held');
  assert.equal(r.plan.beforePgSha256,f.history.pgBodySha256);assert.equal(r.plan.beforeBodyText,f.history.bodyText);
  for(const text of [r.plan.beforeBodyText,r.plan.afterBodyText]){
   assert.match(text,/9007199254740993/);assert.match(text,/1\.23000/);assert.match(text,/0\.100000000000000000001/);assert.match(text,/2\.500/);
  }
  assert.equal(await pgJsonbAt(db,r.plan.beforeBodyText,['metadata']),await pgJsonbAt(db,r.plan.afterBodyText,['metadata']));
  assert.equal(await pgJsonbAt(db,r.plan.beforeBodyText,['sections',0,'blocks',3]),await pgJsonbAt(db,r.plan.afterBodyText,['sections',0,'blocks',3]));
  let inverse=r.plan.afterBodyText;
  for(const p of [...r.plan.positions].reverse()){
   assert.equal(await pgJsonbAt(db,inverse,p.path),p.canonicalPgText);assert.equal(sha(p.sourcePgText),p.sourcePgSha256);
   inverse=await pgJsonbSet(db,inverse,p.path,p.sourcePgText);
  }
  assert.equal(inverse,r.plan.beforeBodyText);assert.equal(sha(inverse),r.plan.beforePgSha256);
  assert.equal(validateRawOwnerApproval(r,approval(r),{now,metadataReceipt:a.metadataReceipt,canonicalReceipt:a.canonicalReceipt}),true);
  const tampered=structuredClone(r);tampered.plan.afterBodyText=tampered.plan.afterBodyText.replace('1.23000','1.23');
  assert.throws(()=>validateRawOwnerApproval(tampered,approval(r),{now}),/digest differs/);
  assert.throws(()=>validateRawOwnerApproval(r,{...approval(r),beforePgSha256:'0'.repeat(64)},{now}),/Explicit owner approval/);
 });
 await t.test('fresh drift retains untouched numeric scale and summary; neighboring numeric-only change holds just its edition',async()=>{
  const f=await fixture(db),changed=f.historicalSnapshot.replace('"revision":14','"revision":15')
   .replace('Unrelated summary','Edited new summary').replace('2.500','2.50');
  const r=await createRawLessonReview(await fresh(f,changed));
  assert.equal(r.state,'raw-source-drift');assert.equal(r.revision,15);assert.deepEqual(r.plan.positions.map(p=>p.path),[en]);
  assert.deepEqual(r.held.map(p=>[p.path,p.reason]),[[mn,'context-drift']]);
  assert.match(r.plan.afterBodyText,/Edited new summary/);assert.match(r.plan.afterBodyText,/2\.50[,}]/);
  assert.equal(await pgJsonbAt(db,r.plan.beforeBodyText,mn),await pgJsonbAt(db,r.plan.afterBodyText,mn));
  assert.notDeepEqual(await rawVisualContext(db,f.history.bodyText,mn),await rawVisualContext(db,r.plan.beforeBodyText,mn));
  assert.deepEqual(await rawVisualContext(db,f.history.bodyText,en),await rawVisualContext(db,r.plan.beforeBodyText,en));
  const moved=f.historicalSnapshot.replace('"revision":14','"revision":15').replace('"text":"Previous"','"text":"Moved precedent"');
  assert.equal((await createRawLessonReview(await fresh(f,moved))).held[0].reason,'context-drift');
 });
 await t.test('metadata mismatch/draft/ack/byte digest hold or fail closed; raw source precision in transformed table held',async()=>{
  const f=await fixture(db),wrong=await fresh(f,f.historicalSnapshot,{metadataHash:f.manifest.plans[0].beforePgSha256});
  let r=await createRawLessonReview(wrong);assert.equal(r.plan,null);assert.equal(r.state,'owner-metadata-mismatch');
  r=await createRawLessonReview(await fresh(f,f.historicalSnapshot,{revision:15}));assert.equal(r.plan,null);assert.equal(r.state,'owner-metadata-mismatch');
  r=await createRawLessonReview(await fresh(f,f.historicalSnapshot,{active:true}));assert.equal(r.plan,null);assert.equal(r.state,'active-draft');
  const a=await fresh(f);await assert.rejects(createRawLessonReview({...a,canonicalReceipt:{...a.canonicalReceipt,ack:'legacy'}}),/canonical public response/i);
  await assert.rejects(createRawLessonReview({...a,historicalSnapshot:a.historicalSnapshot+' '}),/digest differs/);
  await assert.rejects(createRawLessonReview({...a,lessonId:'sorting'}),/unprotected/);
  const precise=await fixture(db,{withSemanticPrecision:true}),review=await createRawLessonReview(await fresh(precise));
  assert.deepEqual(review.plan.positions.map(p=>p.path),[en]);assert.equal(review.held[0].reason,'source-review-precision-mismatch');
  const sourceChanged=precise.historicalSnapshot.replace('"size":12.0000','"size":12.000').replace('"revision":14','"revision":15');
  const changed=await createRawLessonReview(await fresh(precise,sourceChanged));
  assert.equal(changed.held[0].reason,'source-or-path-drift');
 });
 await t.test('exact legacy artboard preserves old coordinate tokens; only the new height value added',async()=>{
  const f=await fixture(db,{withArtboard:true}),r=await createRawLessonReview(await fresh(f));
  const p=r.plan.positions.find(p=>p.kind==='artboard');assert.ok(p);assert.match(p.sourcePgText,/30\.00000/);assert.match(p.canonicalPgText,/30\.00000/);
  assert.equal(await pgJsonbAt(db,p.sourcePgText,['nodes']),await pgJsonbAt(db,p.canonicalPgText,['nodes']));
  assert.equal(await pgJsonbAt(db,p.canonicalPgText,['artboard','heightUnits']),'60');
 });
 await t.test('PG raw parser handles exact canonical text and rejects duplicate, malformed/unsupported raw snapshots',async()=>{
  const raw='[{"body":{"id":"example","x":1.000,"n":9007199254740993},"revision":1}]';
  const rows=await rawPublicSnapshotRows(db,raw,sha(raw));assert.equal(rows.get('example').bodyText,await pgJsonbText(db,'{"id":"example","x":1.000,"n":9007199254740993}'));
  for(const invalid of ['{}','[{"body":{"id":"example"},"revision":1.0}]','[{"body":{"id":"example"},"revision":1,"extra":5}]',
    raw.slice(0,-1)+','+raw.slice(1),'[{"body":{"id":"example","x":1,"x":2},"revision":1}]'])await assert.rejects(rawPublicSnapshotRows(db,invalid,sha(invalid)));
 });
});
