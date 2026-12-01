import test from 'node:test';
import assert from 'node:assert/strict';
import {graphLayerPlan, shiftedGraphLayers,validateGraphLayers,materializeGraphLayers,isLayerEditable,moveGraphLayerRows,renameLayerFolder,ungroupGraphLayers} from '../graph-layer-order.js';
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

test('editable paint layers capture legacy order once and retain empty layers through deletions',()=>{
 const g=diagram();g.layerOrder=[['group',0],['shape',0],['graph',0],['connector',0]];
 materializeGraphLayers(g,([kind,i])=>kind+' '+i);
 assert(!Object.hasOwn(g,'layerOrder'));
 assert.deepEqual(g.layers.map(row=>row.name),['group 0','shape 0','graph 0','connector 0']);
 g.layers[0].locked=true;g.layers[1].hidden=true;
 assert.deepEqual(graphLayerPlan(g).stack,[['layer',0],['layer',2],['layer',3]]);
 assert.deepEqual(graphLayerPlan(g,{includeHidden:true}).stack,[['layer',0],['layer',1],['layer',2],['layer',3]]);
 assert(!isLayerEditable(g,['layer',0])&&!isLayerEditable(g,['layer',1]));
 const next={...g,shapes:[g.shapes[1]],connectors:[]};
 remapDeletedGraphGroups(g,next,{nodes:new Set(),edges:new Set(),shapes:new Set([0]),connectors:new Set()});
 validateGraphLayers(next);assert.deepEqual(next.layers[1].members,[]);
 assert.deepEqual(next.layers[3].members,[]);assert(next.layers[1].hidden&&next.layers[0].locked);
 assert.deepEqual(graphLayerPlan(next).resolve('shape',0),['layer',0]);
 assert.deepEqual(splitGraphForLibrary(next).document.layers,next.layers);
});
test('layer validator rejects unsupported, duplicated, or absent references and competing order',()=>{
 const g=diagram(),layer=members=>({name:'Work',members});
 for(const rows of [null,[],[{}],[{...layer([]),hidden:1}],[{...layer([]),name:' '}],
  [layer([['node',3]])],[layer([['shape',99]])],[layer([['shape','0']])],[layer([['edge',0]]),layer([['edge',0]])],
  [{...layer([]),owner:'ignored'}],Array.from({length:257},()=>layer([]))])
   assert.throws(()=>validateGraphLayers({...g,layers:rows}));
 assert.throws(()=>validateGraphLayers({...g,layers:[layer([])],layerOrder:[]}));
});

test('materializing a drawing-only template never creates an authored layer for its neutral placeholder',()=>{
 const g={...diagram(),shapesOnly:true,nodes:[{id:'canvas',label:'·',x:50,y:50}],groups:[],edges:[],connectors:[]};
 materializeGraphLayers(g,([kind,i])=>kind+' '+i);
 assert.deepEqual(g.layers.map(row=>row.members),[[['shape',0]],[['shape',1]]]);
 validateGraphLayers(g);
});

test('layer drop and folder rename keep geometry and respect visual stacking',()=>{
 const doc=diagram();doc.layers=[
  {name:'a',members:[['node','a']]},
  {name:'b',folder:1,members:[['node','b']]},
  {name:'c',folder:1,members:[['node','c'],['edge',0]]},
  {name:'Shape',members:[['shape',0]]}
 ];
 assert(renameLayerFolder(doc,1,'Жишээ'));
 assert.equal(moveGraphLayerRows(doc,['layer',0],['folder',1],'inside')[1],2);
 assert.deepEqual(doc.layers.map(r=>r.name),['b','c','a','Shape']);
 assert.deepEqual(doc.layers.slice(0,3).map(r=>[r.folder,r.folderName]),Array(3).fill([1,'Жишээ']));
 assert.deepEqual(moveGraphLayerRows(doc,['layer',2],['layer',0],'below'),['layer',0]);
 assert.deepEqual(doc.layers.map(r=>r.name),['a','b','c','Shape']);
 assert.deepEqual(moveGraphLayerRows(doc,['layer',0],['folder',1],'above'),['layer',2]);
 assert.deepEqual(doc.layers.map(r=>r.name),['b','c','a','Shape']);
 assert.equal(doc.layers[2].folder,undefined);assert.equal(doc.layers[2].folderName,undefined);
 assert.equal(moveGraphLayerRows(doc,['folder',1],['layer',0],'above'),null);
 assert.deepEqual(moveGraphLayerRows(doc,['folder',1],['root',0],'above'),['folder',1]);
 assert.deepEqual(doc.layers.map(r=>r.name),['a','Shape','b','c']);
 ungroupGraphLayers(doc,1);assert(doc.layers.every(r=>!r.folderName));assert(validateGraphLayers(doc));
});
