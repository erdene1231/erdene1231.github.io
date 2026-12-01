import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

// Independent offline reconciliation of parent-supplied metadata counts.
// Never fetch a live lesson, query drafts, or infer the unknown draft slug.
const raw=p=>readFileSync(new URL('../audit/'+p,import.meta.url));
const digest=v=>createHash('sha256').update(v).digest('hex');
const unpack=bytes=>JSON.parse(gunzipSync(bytes));
const pathKey=(id,p)=>id+'/'+p.path.join('/');
const driftIds=new Set(['bfs','combinatorics','geometry','kmp','lazy-segment-tree',
 'lca','paths-circuits','probability','scc','sweep-line','tree-basics']);
const protectedIds=new Set(['sorting','segment-tree','complexity','binary-search','monotonic-stack']);
const metadata={matching:{lessons:54,positions:294},activeDraft:{lessons:1,positions:6},drift:{lessons:11,positions:104}};

test('offline rollout cohort reconciliation excludes all drift, anonymous active-draft count and padded holds',()=>{
 const activeArtifact=raw('tutorial-dual-reader/dual-reader-review.json.gz');
 const tables=raw('tutorial-visual-inventory/public-review.json.gz');
 const boards=raw('tutorial-visual-inventory/artboard-review.json.gz');
 const safe=raw('tutorial-reader-compatibility/legacy-safe-artboard.json');
 const inventory=JSON.parse(raw('tutorial-reader-compatibility/inventory.json'));
 const plan=unpack(activeArtifact);
 assert.equal(digest(activeArtifact),'99651fb4a480bb9f23b05b8af53a7cf3997482a73d96c0767376cd87208a005a');
 assert.equal(plan.snapshotSha256,inventory.snapshot.sourceSha256);
 assert.equal(plan.sourceArtifacts.semanticSha256,digest(tables));
 assert.equal(plan.sourceArtifacts.artboardSha256,digest(boards));
 assert.equal(plan.sourceArtifacts.excludedExactSafeSha256,digest(safe));
 const historical=new Map();
 for(const [artifact,type] of [[tables,'semantic'],[boards,'artboard']])for(const group of unpack(artifact).plans){
  for(const p of group.positions){
   const key=pathKey(group.id,p);
   assert(!historical.has(key));
   historical.set(key,{group,p,type:type==='artboard'?p.kind:type});
  }
 }
 const deferred=new Set(inventory.positions.filter(p=>p.status==='deferred').map(p=>pathKey(p.id,p)));
 const seen=new Set(),stats=new Map();
 let all=0;
 for(const group of plan.plans){
  assert(!protectedIds.has(group.id));assert(!stats.has(group.id));
  const counts={semantic:0,exact:0,padded:0,total:0};
  for(const p of group.positions){
   const key=pathKey(group.id,p),h=historical.get(key);
   assert(h&&deferred.has(key)&&!seen.has(key));seen.add(key);
   assert.equal(h.group.revision,group.revision);
   assert.equal(h.group.beforeSha256,group.beforeSha256);
   assert.equal(h.p.beforeSha256,p.beforeSha256);assert.equal(h.p.afterSha256,p.afterSha256);
   assert(['semantic','exact','padded'].includes(h.type));
   counts[h.type]++;counts.total++;all++;
  }
  stats.set(group.id,counts);
 }
 assert.equal(stats.size,66);assert.equal(all,404);assert.deepEqual(seen,deferred);
 const summarize=records=>[...records].reduce((a,[,b])=>({lessons:a.lessons+1,
  positions:a.positions+b.total,semantic:a.semantic+b.semantic,
  exact:a.exact+b.exact,padded:a.padded+b.padded}),
 {lessons:0,positions:0,semantic:0,exact:0,padded:0});
 const drift=[...stats].filter(([id])=>driftIds.has(id));
 const remainder=[...stats].filter(([id])=>!driftIds.has(id));
 assert.deepEqual(summarize(drift),{...metadata.drift,semantic:78,exact:14,padded:12});
 assert.deepEqual(summarize(remainder),{lessons:55,positions:300,semantic:298,exact:0,padded:2});
 const padding=remainder.filter(([,n])=>n.padded>0);
 assert.equal(padding.length,1);assert.equal(padding[0][0],'matrices');
 assert.deepEqual(padding[0][1],{semantic:0,exact:0,padded:2,total:2});
 // The active-draft identity is deliberately NOT known. All possible
 // six-position plans in this remainder have the same non-padded shape.
 // Prove aggregate count invariance without choosing or publishing an ID.
 const sixPositionPlans=remainder.filter(([,n])=>n.total===metadata.activeDraft.positions);
 assert(sixPositionPlans.length>0);
 for(const [,n] of sixPositionPlans)assert.deepEqual(n,{semantic:6,exact:0,padded:0,total:6});
 assert.equal(remainder.length-metadata.activeDraft.lessons,metadata.matching.lessons);
 assert.equal(summarize(remainder).positions-metadata.activeDraft.positions,metadata.matching.positions);
 const nonPadded=summarize(remainder.filter(([,n])=>n.padded===0));
 assert.deepEqual({lessons:nonPadded.lessons-metadata.activeDraft.lessons,
  positions:nonPadded.positions-metadata.activeDraft.positions,
  semantic:nonPadded.semantic-metadata.activeDraft.positions,exact:nonPadded.exact,padded:nonPadded.padded},
 {lessons:53,positions:292,semantic:292,exact:0,padded:0});
});
