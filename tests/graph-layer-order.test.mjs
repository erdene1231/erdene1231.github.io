import test from 'node:test';
import assert from 'node:assert/strict';
import {graphLayerPlan, shiftedGraphLayers,validateGraphLayers} from '../graph-layer-order.js';
import {remapDeletedGraphGroups} from '../graph-groups.js';
import {splitGraphForLibrary} from '../graph-format.js';
const diagram=()=>({type:'diagram',kind:'graph',nodes:[{id:'a',label:'A'},{id:'b',label:'B'},{id:'c',label:'C'}],
 edges:[['b','c']],shapes:[{type:'rect',x:10,y:10,w:30,h:22},{type:'rect',x:40,y:40,w:15,h:12}],
 connectors:[{from:'a',to:0}],groups:[{kind:'graph',members:[['node','b'],['node','c'],['edge',0],['shape',1]]}]});
test('a typed graph is one paint layer alongside the standalone graph, drawings and connectors',()=>{
 const g=diagram(); let {stack,resolve}=graphLayerPlan(g);
 assert.deepEqual(stack,[['shape',0],['connector',0],['graph',0],['group',0]]);
 assert.deepEqual(resolve('node','b'),['group',0]);
 assert.deepEqual(resolve('edge',0),['group',0]);
 assert.deepEqual(resolve('shape',1),['group',0]);
 g.layerOrder=shiftedGraphLayers(g,['group',0],-1);
 assert.deepEqual(g.layerOrder,[['shape',0],['connector',0],['group',0],['graph',0]]);
 assert.deepEqual(splitGraphForLibrary(g).document.layerOrder,g.layerOrder);
 g.shapesOnly=true;assert.deepEqual(graphLayerPlan(g).stack,[['shape',0],['group',0]]);
 g.layerOrder=shiftedGraphLayers(g,['shape',0],1);
 delete g.shapesOnly;
 assert.deepEqual(graphLayerPlan(g).stack,[['group',0],['connector',0],['shape',0],['graph',0]]);
});
test('deleting ungrouped shapes, linked connectors and earlier groups remaps the saved order',()=>{
 const g=diagram();g.layerOrder=[['shape',0],['connector',0],['group',0],['graph',0]];
 const next={...g,shapes:[g.shapes[1]],connectors:[]};
 remapDeletedGraphGroups(g,next,{nodes:new Set(),edges:new Set(),shapes:new Set([0]),connectors:new Set()});
 assert.deepEqual(next.layerOrder,[['group',0],['graph',0]]);
 assert.deepEqual(next.groups[0].members.at(-1),['shape',0]);validateGraphLayers(next);
 const plain={...g,groups:undefined,layerOrder:[['connector',0],['shape',0],['shape',1]]};
 const survivors={...plain,shapes:[plain.shapes[1]],connectors:[]};
 remapDeletedGraphGroups(plain,survivors,{nodes:new Set(),edges:new Set(),shapes:new Set([0]),connectors:new Set()});
 assert.deepEqual(survivors.layerOrder,[['shape',0]]);validateGraphLayers(survivors);
});
test('reference contract rejects invalid indices, duplicates and ordinary groups',()=>{
 for(const layerOrder of [null,[['group',-1]],[['shape','0']],[['node',0]],[['shape',0],['shape',0]]]){
  assert.throws(()=>validateGraphLayers({...diagram(),layerOrder}));
 }
 assert.throws(()=>validateGraphLayers({...diagram(),groups:[[["node","a"],["node","b"]]],layerOrder:[['group',0]]}));
});
