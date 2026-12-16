import test from 'node:test';
import assert from 'node:assert/strict';
import {conflictingVertexLabel,nextVertexLabel,inheritedVertexStyle,graphLayerTopology,setGraphLayerIndex,readGraphLayerWeights,graphLayerDirection,setGraphLayerDirection,deletedGraphLayerRows} from '../graph-layer-topology.js';
import {parseWeightedEdgeList} from '../graph-edge-list.js';
import {artboardRoutes,artboardNodePoint} from '../graph-artboard.js';
import {composeGraphInsertion} from '../graph-object-insert.js';
import {defaultCanvasBoard} from '../graph-height.js';
import {createForceLayout} from '../graph-studio-layout.js';

test('local numbering, duplicate edges, typed text and stable IDs',()=>{
 const g={nodes:[{id:'a',label:'0',annotation:'root'},{id:'c',label:'1'},{id:'z',label:'7'}],edges:[['a','c'],['a','c']],
 layers:[{name:'A',members:[['node','a'],['node','c'],['edge',0],['edge',1]],indexBase:0},{name:'B',members:[['node','z']]}]};
 assert.equal(graphLayerTopology(g,['layer',0]).nodeText,'0 root\n1');
 setGraphLayerIndex(g,0,1);
 const top=graphLayerTopology(g,['layer',0]);assert.equal(top.nodeText,'1 root\n2');assert.equal(top.edgeText,'1 2\n1 2');
 assert.deepEqual(readGraphLayerWeights(top,'1 2 4\n1 2 test note','edges'),['4','test note']);
 assert.deepEqual(readGraphLayerWeights(top,'1 root node\n2 7','vertices'),['root node','7']);
 for(const text of ['1 2 test','1 2 3\n8 2 bad'])assert.equal(readGraphLayerWeights(top,text,'edges'),null);
 assert.deepEqual(g.edges,[['a','c'],['a','c']]);assert.equal(g.nodes[2].label,'7');
 assert.deepEqual(inheritedVertexStyle({id:'x',label:'5',stroke:'#112233',fill:'none',strokeWidth:3,size:30,fixed:true,annotation:'root',x:10}),
  {stroke:'#112233',fill:'none',strokeWidth:3,size:30});
});

test('five-node example is unfilled and keeps both edges visible after placement',()=>{
 const g=parseWeightedEdgeList('5\n1 2\n3 4',{artboard:true});
 assert(g.nodes.every(n=>n.fill==='none'));assert.deepEqual(g.edges,[['1','2'],['3','4']]);
 const dest={type:'diagram',kind:'graph',artboard:defaultCanvasBoard(),nodes:[],edges:[]};
 const placed=composeGraphInsertion(dest,g).document;
 for(const a of [g,placed]){
  const pts=a.nodes.map((_,i)=>artboardNodePoint(a,i));
  for(const [u,v] of a.edges){const p=pts[+u-1],q=pts[+v-1];assert(Math.hypot(p.x-q.x,p.y-q.y)>p.rx+q.rx+3);}
  assert(artboardRoutes(a).every(r=>Math.hypot(r.tip.x-r.startTip.x,r.tip.y-r.startTip.y)>3));
 }
});

test('unconnected near vertices make space without dragging a remote component',()=>{
 const nodes=[['a',20],['b',20.7],['c',85]].map(([id,x])=>({id,label:id,x,y:35,size:36,fill:'none'}));
 const f=createForceLayout({nodes,edges:[]},600,320,{geometric:false});
 for(let i=0;i<150;i++)f.step();
 const [a,b,c]=f.read();assert(Math.hypot((b.x-a.x)*6,(b.y-a.y)*3.2)>53);assert.equal(c.x,85);
});

test('whole-graph direction stays within its topology and does not destroy existing arrow directions or labels',()=>{
 const doc={nodes:['a','b','x','y'].map((id,i)=>({id,label:String(i+1)})),
  directed:true,edges:[['a','b'],['a','b'],['x','y']],
  edgeStyles:[{direction:'reverse',label:'A'},{direction:'none',label:'B'},{label:'Other'}],
  layers:[{name:'Layer 1',members:[['node','a'],['node','b'],['edge',0],['edge',1]]},{name:'Layer 2',members:[['node','x'],['node','y'],['edge',2]]}]};
 const one=graphLayerTopology(doc,['layer',0]),two=graphLayerTopology(doc,['layer',1]);
 assert.equal(graphLayerDirection(doc,one),'mixed');
 assert.equal(setGraphLayerDirection(doc,one,'directed'),true);
 assert.deepEqual(doc.edgeStyles,[{direction:'reverse',label:'A'},{direction:'forward',label:'B'},{label:'Other'}]);
 assert.equal(graphLayerDirection(doc,one),'directed');
 assert.equal(setGraphLayerDirection(doc,one,'directed'),false);
 assert.equal(setGraphLayerDirection(doc,one,'undirected'),true);
 assert.deepEqual(doc.edgeStyles,[{direction:'none',label:'A'},{direction:'none',label:'B'},{label:'Other'}]);
 assert.equal(graphLayerDirection(doc,one),'undirected');
 assert.equal(graphLayerDirection(doc,two),'directed');
 assert.equal(doc.directed,true);
});

test('list deletions require complete rows and distinguish identical edges by text span',()=>{
 const g={nodes:[{id:'a',label:'0'},{id:'b',label:'1',annotation:'root'},{id:'c',label:'2'}],
  edges:[['a','b'],['a','b'],['b','c']],edgeStyles:[{label:'77'},{label:'77'},{label:'last'}]};
 const scope=graphLayerTopology(g,['graph',0]);
 assert.deepEqual(deletedGraphLayerRows(scope,'0\n1 root\n2','0\n\n2',2,'vertices'),['b']);
 assert.deepEqual(deletedGraphLayerRows(scope,'0\n1 root\n2','',0,'vertices'),['a','b','c']);
 assert.equal(deletedGraphLayerRows(scope,'0\n1 root\n2','0\n1 \n2',4,'vertices'),null);
 assert.equal(deletedGraphLayerRows(scope,'0\n1 root\n2','01 root\n2',1,'vertices'),null);
 const before=scope.edgeText,after=before.replace(/\n0 1 77/,'');
 assert.deepEqual(deletedGraphLayerRows(scope,before,after,before.indexOf('\n'),'edges'),[1]);
});

test('labels compare within a graph without rewriting old files or IDs',()=>{
 const g={nodes:[{id:'a',label:'é'},{id:'b',label:'é'},{id:'c',label:'3'},{id:'d',label:'4'}],edges:[['a','b']],
 layers:[{name:'A',members:[['node','a'],['node','b'],['node','c'],['edge',0]]},{name:'B',members:[['node','d']]}]};
 const snapshot=structuredClone(g);
 assert.ok(conflictingVertexLabel(g,'a',' e\u0301 '));
 for(const value of ['','  ','É','3','4'])assert.equal(conflictingVertexLabel(g,'c',value),false);
 assert.equal(nextVertexLabel(graphLayerTopology(g,['layer',0]).nodes,3),'4');
 assert.deepEqual(g,snapshot);
 g.nodes[0].label=' 2 ';g.nodes[1].label='5';
 setGraphLayerIndex(g,0,1);
 assert.deepEqual(g.nodes.map(n=>n.label),[' 2 ','3','4','4']);
});
