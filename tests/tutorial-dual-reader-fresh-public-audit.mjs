// Optional metadata-only comparison of two already supplied public snapshots.
// No network/database connection except isolated in-process PGlite hashing;
// no private bodies, draft lookup, candidate plan, approval or SQL emitter.
// node tests/tutorial-dual-reader-fresh-public-audit.mjs HISTORICAL FRESH
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {isDeepStrictEqual} from 'node:util';
import {PGlite} from '@electric-sql/pglite';
import {dualReaderHash} from '../tools/tutorial-dual-reader-batch.mjs';
import {visualContext} from '../tools/tutorial-dual-reader-rollout.mjs';
import {planGraphHeight} from '../graph-height.js';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {validateTutorial} from '../tutorial-model.js';

const sha=v=>createHash('sha256').update(v).digest('hex');
const artifact=p=>readFileSync(new URL('../audit/'+p,import.meta.url));
const at=(body,path)=>path.reduce((x,k)=>x?.[k],body);
const hash=v=>v===undefined?null:dualReaderHash(v);
const expectedDrift=new Set(['bfs','combinatorics','geometry','kmp','lazy-segment-tree','lca','paths-circuits','probability','scc','sweep-line','tree-basics']);
const protectedIds=new Set(['sorting','segment-tree','complexity','binary-search','monotonic-stack']);
const freshSha='7cab24ca791046078fd9245a0657f479092fa1b281bffdbbb2767f92f4a39163';

function records(raw){
 const rows=JSON.parse(raw),map=new Map();
 assert(Array.isArray(rows),'Expected a public RPC catalog array');
 for(const r of rows){assert(typeof r.body?.id==='string'&&Number.isSafeInteger(r.revision)&&!map.has(r.body.id),'Duplicate or malformed public row');map.set(r.body.id,r);}
 return map;
}
async function pgDigests(db,rows){
 // PostgreSQL JSONB text conversion exactly matches the migration guard;
 // batched locally for both source snapshots, no emitted migration SQL.
 const q=await db.query(`select value#>>'{body,id}' id,
  encode(sha256(convert_to((value->'body')::text,'UTF8')),'hex') as hash
  from jsonb_array_elements($1::jsonb)`,[[...rows.values()]]);
 return new Map(q.rows.map(x=>[x.id,x.hash]));
}
const tally=()=>({positions:0,sourceExact:0,sourceMissing:0,sourceChanged:0,contextExact:0,contextChanged:0,
 paddedHeld:0,contextEligibleNonPadding:0,sourceDriftNonPadding:0,contextDriftNonPadding:0,existingIncompatibleNonPadding:0});
const add=(to,from)=>{for(const k of Object.keys(to))to[k]+=from[k];};

async function main(){
 const historicalRaw=readFileSync(process.argv[2]),freshRaw=readFileSync(process.argv[3]);
 const manifestRaw=artifact('tutorial-dual-reader/dual-reader-review.json.gz'),manifest=JSON.parse(gunzipSync(manifestRaw));
 const safeRaw=artifact('tutorial-reader-compatibility/legacy-safe-artboard.json'),safe=JSON.parse(safeRaw);
 assert.equal(sha(manifestRaw),'99651fb4a480bb9f23b05b8af53a7cf3997482a73d96c0767376cd87208a005a');
 assert.equal(sha(historicalRaw),manifest.snapshotSha256);assert.equal(sha(freshRaw),freshSha);
 assert.equal(sha(safeRaw),manifest.sourceArtifacts.excludedExactSafeSha256);
 const old=records(historicalRaw),now=records(freshRaw),db=new PGlite();
 try{
  // Limit comparisons to the previously reviewed ordinary public candidate
  // cohort: neither protected rows nor draft identities are queried.
  const oldSubset=new Map(),nowSubset=new Map();
  for(const p of manifest.plans){
   assert(!protectedIds.has(p.id)&&old.has(p.id)&&now.has(p.id),'Protected/missing candidate');
   oldSubset.set(p.id,old.get(p.id));nowSubset.set(p.id,now.get(p.id));
  }
  const [oldPg,newPg]=[await pgDigests(db,oldSubset),await pgDigests(db,nowSubset)];
  assert.equal(oldPg.size,66);assert.equal(newPg.size,66);
  const currentFullMatch={lessons:0,positions:0},revisionOnlyDrift={lessons:0,positions:0},bodyOnlyDrift={lessons:0,positions:0},bothDrift={lessons:0,positions:0};
  const drift=[],totals=tally(),unlistedPublicMismatch={lessons:0,positions:0};
  for(const p of manifest.plans){
   const before=old.get(p.id),fresh=now.get(p.id);
   assert(before.revision===p.revision&&hash(before.body)===p.beforeSha256&&oldPg.get(p.id)===p.beforePgSha256,'Historical full source digest differs: '+p.id);
   validateTutorial(before.body);validateTutorial(fresh.body);
   const revMatch=fresh.revision===p.revision,pgMatch=newPg.get(p.id)===p.beforePgSha256;
   const count=revMatch&&pgMatch?currentFullMatch:revMatch?bodyOnlyDrift:pgMatch?revisionOnlyDrift:bothDrift;
   count.lessons++;count.positions+=p.positions.length;
   if(!expectedDrift.has(p.id)){
    if(!(revMatch&&pgMatch)){unlistedPublicMismatch.lessons++;unlistedPublicMismatch.positions+=p.positions.length;}
    continue;
   }
   const incompatible=needsGraphWriter(fresh.body),counts=tally(),positions=[];
   for(const op of p.positions){
    assert(isDeepStrictEqual(at(before.body,op.path),op.before)&&hash(op.before)===op.beforeSha256&&hash(op.after)===op.afterSha256,'Historical exact path differs: '+p.id);
    const current=at(fresh.body,op.path),priorContext=visualContext(before.body,op.path),currentContext=visualContext(fresh.body,op.path);
    const sourceExact=isDeepStrictEqual(op.before,current),contextExact=priorContext!==null&&isDeepStrictEqual(priorContext,currentContext);
    const padded=op.before.type==='diagram'&&planGraphHeight(op.before).kind==='padded';
    counts.positions++;counts[sourceExact?'sourceExact':current===undefined?'sourceMissing':'sourceChanged']++;
    counts[contextExact?'contextExact':'contextChanged']++;
    const disposition=padded?'paddedHeld':incompatible?'existingIncompatibleNonPadding':!sourceExact?'sourceDriftNonPadding':!contextExact?'contextDriftNonPadding':'contextEligibleNonPadding';
    counts[disposition]++;
    positions.push({path:op.path,sourceSha256:op.beforeSha256,currentSha256:hash(current),
      historicalContextSha256:hash(priorContext),currentContextSha256:hash(currentContext),sourceExact,contextExact,disposition});
   }
   add(totals,counts);
   drift.push({id:p.id,historicalRevision:p.revision,currentRevision:fresh.revision,
    historicalPgSha256:p.beforePgSha256,currentPgSha256:newPg.get(p.id),revisionMatches:revMatch,bodyPgMatches:pgMatch,
    currentReaderCompatible:!incompatible,counts,positions});
  }
  assert(drift.length===11&&drift.every(p=>expectedDrift.has(p.id)),'Missing explicitly named drift lesson');
  assert.equal(totals.positions,104);
  const namedStillExact=drift.filter(p=>p.revisionMatches&&p.bodyPgMatches);
  const namedPublicDrift=drift.filter(p=>!(p.revisionMatches&&p.bodyPgMatches));
  const kmp=safe.plans.find(p=>p.id==='kmp'),oldKmp=old.get('kmp'),newKmp=now.get('kmp');
  assert(kmp&&kmp.revision===14&&oldKmp.revision===14&&kmp.positions.length===2,'Unexpected old-safe KMP plan');
  const kmpPositions=kmp.positions.map(p=>{
   assert(isDeepStrictEqual(at(oldKmp.body,p.path),p.before)&&hash(p.before)===p.beforeSha256&&hash(p.after)===p.afterSha256);
   const current=at(newKmp.body,p.path);
   return {path:p.path,approvedAfterSha256:p.afterSha256,currentSha256:hash(current),
    matchesApprovedAfter:isDeepStrictEqual(current,p.after),heightUnits:current?.artboard?.heightUnits??null};
  });
  console.log(JSON.stringify({format:1,mode:'prebootstrap-legacy-public-metadata-audit-only',
   caveat:'Historical and fresh public snapshots are supplied bytes only; no postinstall canonical acknowledgement, draft preflight, approval, plan or SQL emission.',
   historicalSnapshotSha256:sha(historicalRaw),freshSnapshotSha256:sha(freshRaw),manifestSha256:sha(manifestRaw),
   historicalCatalogRows:old.size,freshCatalogRows:now.size,reviewedLessons:66,reviewedPositions:404,
   fullCurrentMatch:currentFullMatch,revisionOnlyDrift,bodyOnlyDrift,bothDrift,unlistedPublicMismatch,
   unlistedMismatchIdentity:'not inspected, reported, or associated with any active draft',
   ownerMetadataDiscrepancy:{namedElevenStillExactInPublicFile:{lessons:namedStillExact.length,positions:namedStillExact.reduce((n,p)=>n+p.counts.positions,0)},
    namedActualPublicDrift:{lessons:namedPublicDrift.length,positions:namedPublicDrift.reduce((n,p)=>n+p.counts.positions,0)},
    disposition:'Discrepant legacy-public file is not fresh owner metadata or a postinstall canonical response. Keep previous 53/292 potential first-cohort count and all existing holds; reconcile current owner receipts before any review or emission.'},
   driftTotals:totals,drift,
   kmpSquare:{historicalRevision:oldKmp.revision,currentRevision:newKmp.revision,approvedSquareAfterPgSha256:kmp.afterPgSha256,
    currentPgSha256:newPg.get('kmp'),currentFullBodyMatchesApprovedSquareAfter:newPg.get('kmp')===kmp.afterPgSha256,positions:kmpPositions},
   activeDraftIdentity:'not queried or inferred',
   contextDispositionIsNotEligibility:true},null,2));
 }finally{await db.close();}
}
try{await main();}catch(error){console.error(error.message);process.exitCode=1;}
