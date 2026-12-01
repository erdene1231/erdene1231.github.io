import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {dualReaderHash} from '../tools/tutorial-dual-reader-batch.mjs';
import {pgBodyHash} from '../tools/tutorial-visual-batch.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {pilotLessonId,createPilotReview,emitPilot,checkedRawDetail} from '../tools/tutorial-jsonb-pilot.mjs';

const sha=v=>createHash('sha256').update(v).digest('hex');
const now=Date.parse('2026-12-01T11:00:00Z'),ts=d=>new Date(now+d).toISOString();
const manifestSha256='a'.repeat(64),vary=['Accept','Prefer','Range','Origin','x-erdene-tutorial-reader'];
const at=(body,path)=>path.reduce((o,k)=>o[k],body),clone=structuredClone;
const table={type:'table',headers:['A','$n$'],rows:[['$x$','2']]};
const sections=()=>[{title:'Unrelated',blocks:[{type:'p',text:'Synthetic prose'}]},
 {title:'Visual',blocks:[{type:'p',text:'Before'},{type:'p',text:'Leading'},clone(table),{type:'p',text:'After'}]}];
const historical={id:pilotLessonId,title:'Synthetic fixture only',summary:'Test',level:'Beginner',levelKey:'beginner',order:1,
 extraNumeric:12.34,sections:sections(),translations:{en:{title:'Synthetic EN',sections:sections()}}};
const paths=[['sections',1,'blocks',2],['translations','en','sections',1,'blocks',2]];
function sourceText(body=historical,number='12.3400'){return JSON.stringify(body).replace('"extraNumeric":12.34','"extraNumeric":'+number);}
function listBytes(body=historical,number='12.3400',revision=6){return Buffer.from('[{"body":'+sourceText(body,number)+',"revision":'+revision+'}]');}
function detailBytes(body=historical,number='12.3400',revision=6){return Buffer.from('{"body":'+sourceText(body,number)+',"revision":'+revision+',"updatedAt":"2026-12-01T11:00:00Z"}');}
const hosted=()=>({format:1,mode:'hosted-reader-ack-probe',checkedAt:ts(-60000),origin:'https://erdeneclub.com',cases:
 ['get_tutorials','get_published_tutorial'].flatMap(rpc=>['GET','POST'].flatMap(method=>['absent','wrong','canonical-v1'].map(requestMode=>
 ({rpc,method,requestMode,status:200,ack:requestMode==='canonical-v1'?'canonical-v1':'legacy',cacheControl:'no-store',vary}))))});
const listReceipt=bytes=>({format:1,mode:'owner-canonical-public-response',ack:'canonical-v1',snapshotSha256:sha(bytes),checkedAt:ts(0),requestHeader:'canonical-v1',cacheControl:'no-store',vary,verifiedByOwner:true});
const detailReceipt=bytes=>({...listReceipt(bytes),mode:'owner-canonical-public-detail',rpc:'get_published_tutorial',lessonId:pilotLessonId});
async function fixture(db){
 const historicalSnapshot=listBytes(),freshSnapshot=listBytes(),rawDetail=detailBytes(),target=clone(historical);
 const positions=paths.map(path=>{const before=at(historical,path),after=asSemanticTable(before);at(target,path.slice(0,-1))[path.at(-1)]=after;
 return {path,before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after),kind:'semantic-table'};});
 const oldPlan={id:pilotLessonId,revision:6,positions,beforeSha256:dualReaderHash(historical),afterSha256:dualReaderHash(target),
 beforePgSha256:await pgBodyHash(db,historical),afterPgSha256:await pgBodyHash(db,target)};
 const raw=await db.query(`select encode(sha256(convert_to($1::jsonb::text,'UTF8')),'hex') digest`,[sourceText()]);
 const metadataReceipt={format:1,mode:'owner-metadata-preflight',historicalManifestSha256:manifestSha256,checkedAt:ts(0),
 rows:[{id:pilotLessonId,revision:6,published:true,pgBodySha256:raw.rows[0].digest,hasActiveDraft:false}]};
 assert.notEqual(oldPlan.beforePgSha256,metadataReceipt.rows[0].pgBodySha256);
 return {db,now,manifest:{format:1,mode:'dual-reader-review-only',snapshotSha256:sha(historicalSnapshot),plans:[oldPlan]},manifestSha256,
 historicalSnapshot,freshSnapshot,rawDetail,metadataReceipt,canonicalReceipt:listReceipt(freshSnapshot),detailReceipt:detailReceipt(rawDetail),hostedReceipt:hosted()};
}
const approvalFor=summary=>({format:1,mode:'owner-approved-raw-jsonb-pilot',approvedAt:ts(0),lessonId:summary.lessonId,revision:summary.revision,
 beforePgSha256:summary.beforePgSha256,afterPgSha256:summary.afterPgSha256,reviewSha256:summary.reviewSha256});

test('exact two-position raw pilot binds both RPCs, owner and postinstall receipts; paired SQL only after explicit approval',async()=>{
 const db=new PGlite();try{
  const args=await fixture(db),{summary,plan}=await createPilotReview(args),approval=approvalFor(summary);
  assert.equal(summary.positions.length,2);assert.equal(summary.beforePgSha256,args.metadataReceipt.rows[0].pgBodySha256);
  assert.match(plan.beforeBodyText,/12\.3400/);assert.match(plan.afterBodyText,/12\.3400/);
  assert(!JSON.stringify(summary).includes('Synthetic fixture'));assert(!JSON.stringify(summary).includes('hasActiveDraft'));
  const forward=await emitPilot({...args,approval,direction:'apply'}),inverse=await emitPilot({...args,approval,direction:'rollback'});
  for(const sql of [forward,inverse]){assert.match(sql,/jsonb_set/);assert(sql.includes(summary.beforePgSha256));assert(sql.includes(summary.afterPgSha256));assert(sql.includes(summary.reviewSha256));}
  await assert.rejects(emitPilot({...args,direction:'apply'}),/explicit owner approval/i);
  await assert.rejects(emitPilot({...args,approval:{...approval,afterPgSha256:'f'.repeat(64)},direction:'rollback'}),/approval/i);
  await assert.rejects(emitPilot({...args,approval:{...approval,approvedAt:ts(-30000)},direction:'apply'}),/predates/i);
 }finally{await db.close();}
});

test('numeric-scale detail mismatch, stale/legacy acknowledgement, wrong revision and active draft hold the pilot',async()=>{
 const db=new PGlite();try{
  const args=await fixture(db),scaleChanged=detailBytes(historical,'12.34'),revisionChanged=detailBytes(historical,'12.3400',7);
  assert.deepEqual(JSON.parse(scaleChanged),JSON.parse(args.rawDetail));
  await assert.rejects(createPilotReview({...args,rawDetail:scaleChanged,detailReceipt:detailReceipt(scaleChanged)}),/list\/detail\/current owner metadata disagree/);
  await assert.rejects(createPilotReview({...args,rawDetail:revisionChanged,detailReceipt:detailReceipt(revisionChanged)}),/disagree/);
  await assert.rejects(createPilotReview({...args,hostedReceipt:null}),/acknowledg/i);
  await assert.rejects(createPilotReview({...args,metadataReceipt:{...args.metadataReceipt,checkedAt:ts(-120000)}}),/post-install/);
  await assert.rejects(checkedRawDetail({...args,detailReceipt:{...args.detailReceipt,ack:'legacy'}}),/canonical detail receipt/);
  await assert.rejects(checkedRawDetail({...args,detailReceipt:{...args.detailReceipt,snapshotSha256:'b'.repeat(64)}}),/canonical detail receipt/);
  const noDraft={...args.metadataReceipt,rows:[{...args.metadataReceipt.rows[0],hasActiveDraft:true}]};
  await assert.rejects(createPilotReview({...args,metadataReceipt:noDraft}));
 }finally{await db.close();}
});
