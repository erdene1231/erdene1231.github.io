import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {inspectArtboardCompatibility,classifyArtboardReaderCompatibility} from '../tools/tutorial-artboard-compatibility.mjs';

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
  assert.equal(review.compatibilityPolicy.baseline,'v150 (a91afab)');
  assert.deepEqual(review.compatibilityCounts,{
    'deferred/height-outside-v150-range':{mn:1,en:1},
    'deferred/padding-required':{mn:1,en:1},
    'deferred/legacy-responsive':{mn:1,en:1},
    'deferred/protected-source':{mn:2,en:2}
  });
  assert.equal(review.compatibilityReview.length,2);
  assert.equal(review.compatibilityReview[0].positions.length,6);
  assert.equal(review.compatibilityReview[1].protected,true);
  const [plan]=review.plans,source=snapshot[0].body;
  assert.equal(plan.id,'fixture-graph');assert.equal(plan.revision,17);
  assert.equal(plan.positions.length,4);assert.equal(plan.beforeSha256,digest(source));
  const target=structuredClone(source);
  for(const {path,before,after,beforeSha256,afterSha256,kind,heightUnits,compatibility} of plan.positions){
   assert.deepEqual(valueAt(source,path),before);assert.equal(digest(before),beforeSha256);assert.equal(digest(after),afterSha256);
   assert.equal(after.artboard.heightUnits,heightUnits);
   assert.deepEqual(after.edges,before.edges);
   assert.equal(after.nodes[0].label,before.nodes[0].label);
   assert.equal(compatibility.status,'deferred');
   if(kind==='exact')assert.equal(heightUnits,61.8);
   else {assert.equal(kind,'padded');assert.equal(heightUnits,50);assert.equal(after.nodes[0].y,56);}
   valueAt(target,path.slice(0,-1))[path.at(-1)]=structuredClone(after);
  }
  assert.equal(plan.afterSha256,digest(target));
  for(const {path,before} of plan.positions)valueAt(target,path.slice(0,-1))[path.at(-1)]=structuredClone(before);
  assert.deepEqual(target,source);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('exact integer legacy board candidates add only one field, preserve design geometry and all content',()=>{
 for(const [w,h,units] of [[560,560,100],[500,600,120],[240,1200,500]]){
  const source={...at(w,h),artboard:{width:w,height:h,font:'serif',fontSize:24},
    nodes:[{...graph.nodes[0],id:'a',label:'$x^2$',annotation:'MN/EN',color:'#112233',size:48,labelSize:21},
      {id:'b',label:'$y$',x:77,y:12}],edges:[['a','b'],['a','a']],
    edgeStyles:[{direction:'forward',label:'$w$',width:2,arrowhead:'open'}],
    caption:'unchanged',key:'stable'};
  const original=structuredClone(source),review=inspectArtboardCompatibility(source);
  assert.equal(review.plan.kind,'exact');assert.equal(review.plan.heightUnits,units);
  assert.equal(review.compatibility.status,'legacy-safe-candidate');
  const expected={...source,artboard:{...source.artboard,heightUnits:units}};
  assert.deepEqual(review.plan.document,expected);
  assert.deepEqual(source,original);
  assert.equal(classifyArtboardReaderCompatibility(source,expected).status,'legacy-safe-candidate');
  for(const changed of [
    {...expected,caption:'changed'},
    {...expected,nodes:expected.nodes.map((n,i)=>i?{...n,y:n.y+0.000001}:n)},
    {...expected,artboard:{...expected.artboard,heightUnits:units+.1}},
    {...expected,artboard:{...expected.artboard,fontSize:25}},
    {...expected,artboard:{...expected.artboard,width:w+1}},
    {...expected,layerOrder:[['graph',0]]}
  ])assert.equal(classifyArtboardReaderCompatibility(source,changed).reasonCode,'candidate-mismatch');
  assert.equal(classifyArtboardReaderCompatibility(source,expected,{protectedSource:true}).reasonCode,'protected-source');
 }
});
test('old reader contract defers short, padded, fractional, hidden/managed, semantic/fixed, unknown and malformed diagrams',()=>{
 const safe=at(560,560),canonical={...safe,artboard:{...safe.artboard,heightUnits:100}};
 const cases=[
  [at(500,200),'padding-required'],[at(800,480),'height-outside-v150-range'],
  [at(500,309),'height-outside-v150-range'],[at(400,402),'fractional-height'],
  [graph,'legacy-responsive'],[canonical,'already-canonical'],
  [{...canonical,artboard:{...canonical.artboard,heightUnits:50}},'existing-v150-incompatible-height'],
  [{...safe,lessonGrid:{version:1,kind:'table'}},'semantic-projection'],
  [{...safe,layers:[{name:'main',members:[['node','a']]}]},'managed-layers'],
  [{...safe,layers:[{name:'hidden',hidden:true,locked:true,members:[['node','a']]}]},'managed-layers'],
  [{...safe,nodes:[{...graph.nodes[0],fixed:true}]},'fixed-vertices'],
  [{...safe,nodes:[{...graph.nodes[0],fixed:false}]},'fixed-vertices'],
  [{...safe,layerOrder:[['graph',0]]},'authored-visibility-or-stack'],
  [{...safe,shapesOnly:true},'authored-visibility-or-stack'],
  [{...safe,shapesOnly:false},'authored-visibility-or-stack'],
  [{...safe,shapes:[]},'non-topology-drawing'],
  [{...safe,shapes:[{type:'rect',x:10,y:15,w:8,h:3,text:'$T$'}]},'non-topology-drawing'],
  [{...safe,connectors:[]},'non-topology-drawing'],
  [{...safe,futureMetadata:{visible:false}},'unknown-legacy-fields'],
  [{...safe,nodes:[{...graph.nodes[0],future:true}]},'unknown-legacy-fields'],
  [{...safe,artboard:{width:0,height:560}},'malformed-diagram'],
  [{...safe,artboard:null},'malformed-diagram'],
  [{...safe,nodes:[{...graph.nodes[0],y:101}]},'malformed-diagram'],
  [{...safe,nodes:null},'malformed-diagram']
 ];
 for(const [source,code] of cases){
  const before=structuredClone(source),review=inspectArtboardCompatibility(source);
  assert.equal(review.compatibility.status,'deferred',JSON.stringify(source));
  assert.equal(review.compatibility.reasonCode,code,JSON.stringify(source));
  assert.equal(classifyArtboardReaderCompatibility(source,review.plan.document).reasonCode,code);
  assert.deepEqual(source,before);
 }
});
test('inventory retains broad review but emits only structurally safe annotations and defers malformed full lessons',()=>{
 const safe=at(560,560),bad={...safe,nodes:[{...graph.nodes[0],y:101}]};
 const snapshot=[lesson('integer-fixture',[safe,at(400,402)]),lesson('malformed-lesson',[safe,bad])];
 const original=JSON.stringify(snapshot),dir=mkdtempSync(join(tmpdir(),'graph-compat-inventory-'));
 try{
  const path=join(dir,'snapshot.json');writeFileSync(path,original);
  const review=JSON.parse(execFileSync(process.execPath,['tools/tutorial-artboard-inventory.mjs',path],{cwd:root}));
  assert.equal(readFileSync(path,'utf8'),original);
  assert.equal(review.plans.length,1);
  assert.equal(review.plans[0].positions.length,4);
  const candidates=review.plans[0].positions.filter(x=>x.compatibility.status==='legacy-safe-candidate');
  assert.equal(candidates.length,2);
  assert(candidates.every(x=>x.heightUnits===100&&x.afterSha256===digest(x.after)));
  assert.deepEqual(review.compatibilityCounts,{
    'legacy-safe-candidate/exact-v150-schema-and-geometry':{mn:1,en:1},
    'deferred/fractional-height':{mn:1,en:1},
    'deferred/invalid-source-lesson':{mn:1,en:1},
    'deferred/malformed-diagram':{mn:1,en:1}
  });
  const malformed=review.compatibilityReview.find(x=>x.id==='malformed-lesson');
  assert.equal(malformed.positions.length,4);assert(malformed.positions.every(x=>x.compatibility.status==='deferred'));
  assert.equal(malformed.beforeSha256,digest(snapshot[1].body));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
