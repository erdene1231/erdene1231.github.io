import test from 'node:test';
import assert from 'node:assert/strict';
import {connectorRoutes,connectorVisible,remapConnectors,validateConnectors} from '../graph-connectors.js';
import {canonicalGraphDiagram,splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
import {removeGraphItems} from '../graph-studio-numbering.js';
import {removeDecorationSelection} from '../graph-studio-selection.js';

const fixture=()=>({
  type:'diagram',kind:'graph',
  nodes:[{id:'0',label:'Origin',x:20,y:20},{id:'2',label:'Keep',x:45,y:64},{id:'10',label:'Remove',x:80,y:80}],
  edges:[['0','2']],
  shapes:[
    {type:'bar',x:60,y:10,w:32,h:28,series:[{label:'x',color:'#3940a0',value:8}]},
    {type:'path',points:[{x:7,y:50},{x:25,y:56},{x:15,y:85}],closed:true}
  ],
  connectors:[
    {from:'0',to:0,direction:'forward'},
    {from:1,to:'2',direction:'both'},
    {from:'10',to:1,direction:'none'},
    {from:0,to:1,direction:'reverse'},
  ]
});
const frame={x:0,y:0,w:200,h:150};
test('mixed typed addresses round trip with numeric-looking vertex IDs and preserve topology',()=>{
  const g=fixture();assert(validateConnectors(g));
  assert.deepEqual(restoreTutorialGraph(splitGraphForLibrary(g).document),canonicalGraphDiagram(g));
  assert.deepEqual(g.edges,[['0','2']]);
  for(const c of [{from:'2',to:'0'},{from:'1',to:0},{from:2,to:'2'},{from:0,to:0},{from:false,to:1},{from:null,to:1}]){
    assert.throws(()=>validateConnectors({...g,connectors:[c]}));
  }
});
test('routes intersect actual responsive node outlines and retain saved connector indices when hidden',()=>{
  const g=fixture(),measured=new Map([
    ['0',{x:34,y:16,rx:7,ry:7,boxed:false}],['2',{x:80,y:96,rx:14,ry:8,corner:5,boxed:true}]
  ]);
  const [r0,r1,missing,staticRoute]=connectorRoutes(g,frame,measured);
  assert(Math.abs(Math.hypot(r0.start.x-34,r0.start.y-16)-7)<1e-8);assert(r1);assert.equal(missing,null);assert(staticRoute);
  g.shapesOnly=true;
  assert.deepEqual(g.connectors.map(c=>connectorVisible(g,c)),[false,false,false,true]);
  const hidden=connectorRoutes(g,frame,measured);assert.deepEqual(hidden,[null,null,null,staticRoute]);
  g.shapesOnly=false;
  const parallel={...g,connectors:[g.connectors[0],{from:0,to:'0'}]};
  const routes=connectorRoutes(parallel,frame,measured);
  assert.notDeepEqual(routes[0].center,routes[1].center);
});
test('atomic deletion uses original shape/node/connector selections before compacting either endpoint type',()=>{
  const g=fixture();
  const decorated=removeDecorationSelection(g,new Set(),new Set([1]),remapConnectors);
  const next=removeGraphItems(decorated,new Set(['0']),new Set());
  assert.deepEqual(next.connectors,[{from:'2',to:1,direction:'none'},{from:0,to:1,direction:'reverse'}]);
  assert.deepEqual(next.nodes.map(n=>n.id),['1','2']);assert(validateConnectors(next));
  const only=removeDecorationSelection(next,new Set([0]),new Set(),remapConnectors);
  assert.deepEqual(only.connectors,[{from:'2',to:0,direction:'none'}]);
  assert(validateConnectors(only));assert.deepEqual(g,fixture());
});
