import test from 'node:test';
import assert from 'node:assert/strict';
import {nodeGeometry,nodeBoundary,hasResponsiveNodeGeometry} from '../graph-node-geometry.js';
import {validateArtboardStyle,artboardRoutes,artboardNodePoint} from '../graph-artboard.js';
import {canonicalGraphDiagram,splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';

test('rectangles carry independent sizes, and radii saturate at the short half-side',()=>{
  const n={form:'rect',size:70,height:44,radius:100},g=nodeGeometry(n);
  assert.deepEqual(g,{rx:35,ry:22,boxed:true,form:'rect',size:70,corner:22});
  assert.equal(nodeGeometry({...n,radius:0}).corner,0);
  assert.equal(nodeGeometry({form:'rect',size:88}).ry,44);
  assert.equal(hasResponsiveNodeGeometry({id:'x',label:'a'}),false);
  assert.equal(hasResponsiveNodeGeometry({label:'a',size:50}),true);
});
test('no arbitrary geometry values and lossless JSON/library exchange on both surfaces',()=>{
  for(const extra of [{},{artboard:{width:900,height:500}}]){
    const g={type:'diagram',kind:'graph',...extra,nodes:[{id:'a',label:'A',x:25,y:25,form:'rect',size:105.2,height:46.5,radius:10.25}],edges:[]};
    const canonical=canonicalGraphDiagram(g);
    const {document,tutorialFields}=splitGraphForLibrary(g);
    assert.deepEqual(restoreTutorialGraph(document,tutorialFields),canonical);
    assert.deepEqual(document.nodes[0],g.nodes[0]);
  }
  for(const style of [{form:'rect',radius:-1},{form:'rect',radius:100.01},{form:'rect',radius:'8'},{radius:0},{form:'square',radius:1},{form:'circle',height:40}]){
    assert.throws(()=>validateArtboardStyle({nodes:[style]}));
  }
});
test('horizontal and diagonal arrows touch the rounded outline, including parallel and self-edges',()=>{
  const g={artboard:{width:400,height:240},nodes:[
    {id:'a',label:'A',form:'rect',size:70,height:50,radius:20,x:25,y:25},
    {id:'b',label:'B',form:'rect',size:70,height:50,radius:0,x:65,y:82}
  ],edges:[['a','b'],['b','a'],['a','a']]};
  const a=artboardNodePoint(g,0);assert.deepEqual(nodeBoundary(a,10,0),{x:a.x+35,y:a.y});
  for(const [j,r] of artboardRoutes(g).entries()){
    for(const t of j===2?[r.tip,r.startTip]:[j===0?r.startTip:r.tip]){
      const dx=Math.abs(t.x-a.x),dy=Math.abs(t.y-a.y);
      const d=Math.hypot(Math.max(0,dx-(35-20)),Math.max(0,dy-(25-20)));
      assert.ok(Math.abs(d-20)<1e-7,`expected a point on the rounded outline, radius=${d}`);
    }
  }
});
