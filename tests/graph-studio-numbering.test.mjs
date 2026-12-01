import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nextGraphNodeId,removeGraphItems} from '../graph-studio-numbering.js';
import {graphPoint} from '../graph-studio-layout.js';
import {parseWeightedEdgeList} from '../graph-edge-list.js';
import {validateExtendedBlock} from '../tutorial-blocks.js';

const set=(...items)=>new Set(items);
const ids=(...values)=>values.map(id=>({id,label:id}));

test('new vertex takes the highest existing decimal ID plus one, not number of nodes or a custom label',()=>{
  assert.equal(nextGraphNodeId(ids('8','0','4','00012','goal','-144','2.6')),'13');
  assert.equal(nextGraphNodeId([{id:'S',label:'900'},{id:'B',label:'7'}]),'1');
  assert.equal(nextGraphNodeId(ids('000')),'1');
  for(const base of [0,1]){
    const g=parseWeightedEdgeList(`3 1\n${base} ${base+1} 12`,{base});
    assert.equal(nextGraphNodeId(g.nodes),String(base+3));
  }
});

test('imported large numbers remain exact without leaking into JSON as BigInt or creating invalid IDs',()=>{
  assert.equal(nextGraphNodeId(ids('90071992547409925','90071992547409927')),'90071992547409928');
  assert.equal(nextGraphNodeId(ids('0'.repeat(49)+'9')),'10');
  const upper='9'.repeat(50);
  assert.equal(nextGraphNodeId(ids(upper,String(BigInt(upper)-1n))),null);
  assert.equal(nextGraphNodeId(ids(String(BigInt(upper)-1n))),upper);
});

test('mixed multidelete compacts by old decimal order and atomically maps labels, arrows, weights, and highlights',()=>{
  const original={
    type:'diagram',kind:'graph',directed:true,caption:'Forest',key:'original-key',
    nodes:[{id:'10',label:'10',x:88,y:49},{id:'start',label:'start',x:14,y:15,annotation:'BFS',annotationDx:-9},
      {id:'2',label:'2'},{id:'0002',label:'0002'},{id:'3',label:'99',color:'#aaccff',x:30,y:35},{id:'end',label:'End'},{id:'0',label:'0'}],
    edges:[['start','10'],['2','3'],['start','10'],['start','start'],['0','start'],['10','3'],['end','10']],
    edgeStyles:[
      {label:'8',color:'#ffab43',direction:'both',labelDx:8,labelDy:-17},
      {label:'7',color:'#aabbcc',direction:'reverse'},
      {label:'9',direction:'none'},{label:'loop',direction:'forward'},{label:'removed'},{label:'removed explicitly'},
    ],
    highlights:['start','2','4','0002','0','10'],
  };
  const snapshot=structuredClone(original);
  const result=removeGraphItems(original,set('0','2'),set(5));
  assert.ok(validateExtendedBlock(result));
  assert.deepEqual(result.nodes.map(n=>n.id),['3','4','1','2','5']);
  assert.deepEqual(result.nodes.map(n=>n.label),['3','start','1','99','End']);
  assert.equal(result.nodes[1].annotation,'BFS');
  for(const [i,old] of [0,1,3,4,5].entries())
    assert.deepEqual(graphPoint(result.nodes[i],i,5),graphPoint(original.nodes[old],old,7));
  assert.deepEqual(result.edges,[['4','3'],['4','3'],['4','4'],['5','3']]);
  assert.deepEqual(result.edgeStyles,[original.edgeStyles[0],original.edgeStyles[2],original.edgeStyles[3]]);
  assert.deepEqual(result.highlights,['4','1','3']);
  assert.equal(result.caption,original.caption);
  assert.equal(result.key,original.key);
  assert.deepEqual(original,snapshot);
  assert.equal(nextGraphNodeId(result.nodes),'6');
});

test('numeric ties and nonnumeric IDs are stable and custom numeric labels are unchanged',()=>{
  const graph={type:'diagram',kind:'tree',nodes:[...ids('008','01','8','x','90071992547409920001','90071992547409920000','y','3'),
      {id:'m',label:'8'}],edges:[]};
  const next=removeGraphItems(graph,set('01'),set());
  assert.deepEqual(next.nodes.map(n=>n.id),['2','3','6','5','4','7','1','8']);
  assert.deepEqual(next.nodes.map(n=>n.label),['2','3','x','5','4','y','1','8']);
});

test('edge-only deletion does not renumber old IDs or otherwise touch geometry, labels, and highlights',()=>{
  const graph={type:'diagram',kind:'graph',nodes:ids('0','7','7x'),edges:[['0','7'],['7','7'],['7','7x']],
    highlights:['0','7'],edgeStyles:[{direction:'both'}, {direction:'none',label:'loop'}]};
  const next=removeGraphItems(graph,set(),set(0));
  assert.deepEqual(next,{...graph,edges:[['7','7'],['7','7x']],edgeStyles:[{direction:'none',label:'loop'}]});
  assert.ok(validateExtendedBlock(next));
  assert.deepEqual(removeGraphItems(graph,set('0','7','7x'),set(0)),{...graph,nodes:[],edges:[],highlights:[],edgeStyles:[]});
  assert.equal(removeGraphItems(graph,set(),set()),graph);
});
