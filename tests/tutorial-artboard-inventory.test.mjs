import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('..',import.meta.url));
const graph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'$x$',x:15,y:70}],edges:[]};
const at=(width,height)=>({...graph,artboard:{width,height}});
const lesson=(id,blocks)=>({revision:17,body:{id,levelKey:'beginner',order:1,title:'Fixture',
 sections:[{title:'Demo',blocks}],translations:{en:{title:'Demo',sections:[{title:'Demo',blocks}]}}}});
const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?
 Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
const digest=v=>createHash('sha256').update(JSON.stringify(sorted(v))).digest('hex');
const valueAt=(obj,path)=>path.reduce((x,k)=>x[k],obj);

test('published artboard review skips protected sources, is reversible, and validates complete lesson bodies',()=>{
 const snapshot=[lesson('fixture-graph',[at(500,309),at(500,200),graph]),lesson('sorting',[at(500,200),graph])];
 const original=JSON.stringify(snapshot),dir=mkdtempSync(join(tmpdir(),'graph-height-inventory-'));
 try{
  const path=join(dir,'snapshot.json');writeFileSync(path,original);
  const review=JSON.parse(execFileSync(process.execPath,['tools/tutorial-artboard-inventory.mjs',path],{cwd:root}));
  assert.equal(readFileSync(path,'utf8'),original);
  assert.equal(review.mode,'offline-review');assert.equal(review.publicLessons,2);
  assert.deepEqual(Object.entries(review.counts).sort(),Object.entries({
    'graph/exact/in-range':{mn:1,en:1},'graph/padded/below-50':{mn:1,en:1},
    'graph/legacy-responsive/responsive':{mn:1,en:1},
    'graph/protected-padded/below-50':{mn:1,en:1},
    'graph/protected-legacy-responsive/responsive':{mn:1,en:1}
  }).sort());
  assert.equal(review.plans.length,1);
  const [plan]=review.plans,source=snapshot[0].body;
  assert.equal(plan.id,'fixture-graph');assert.equal(plan.revision,17);
  assert.equal(plan.positions.length,4);assert.equal(plan.beforeSha256,digest(source));
  const target=structuredClone(source);
  for(const {path,before,after,beforeSha256,afterSha256,kind,heightUnits} of plan.positions){
   assert.deepEqual(valueAt(source,path),before);assert.equal(digest(before),beforeSha256);assert.equal(digest(after),afterSha256);
   assert.equal(after.artboard.heightUnits,heightUnits);
   assert.deepEqual(after.edges,before.edges);
   assert.equal(after.nodes[0].label,before.nodes[0].label);
   if(kind==='exact')assert.equal(heightUnits,61.8);
   else {assert.equal(kind,'padded');assert.equal(heightUnits,50);assert.equal(after.nodes[0].y,56);}
   valueAt(target,path.slice(0,-1))[path.at(-1)]=structuredClone(after);
  }
  assert.equal(plan.afterSha256,digest(target));
  for(const {path,before} of plan.positions)valueAt(target,path.slice(0,-1))[path.at(-1)]=structuredClone(before);
  assert.deepEqual(target,source);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
