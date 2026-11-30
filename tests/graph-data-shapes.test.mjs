import test from 'node:test';
import assert from 'node:assert/strict';
import {newShape,resizeShape,translateShape,validateGraphShapes} from '../graph-shapes.js';
import {validDataShape,mergeRange,unmergeAt,cellRange,spanAt,sizedTable,dataDescription} from '../graph-data-shapes.js';
import {canonicalGraphDiagram,splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
const box=type=>newShape(type,{x:34,y:55},{x:10,y:12});
const graph=shapes=>({type:'diagram',kind:'graph',nodes:[{id:'x',label:'x'}],edges:[],shapesOnly:true,shapes});
test('chart and table are native single shapes; the canonical tutorial/library formats round trip',()=>{
  const shapes=['pie','bar','table'].map(type=>{
    const s=box(type);assert(validDataShape(s));assert.equal(s.w,24);assert.equal(s.h,43);assert.equal(s.x,10);
    for(const a of [translateShape(s,1000,1000),resizeShape(s,'ne',100,0)])assert(validDataShape(a));
    return s;
  });
  const source={...graph(shapes),key:'retain'};const split=splitGraphForLibrary(source);
  assert.deepEqual(restoreTutorialGraph(split.document,split.tutorialFields),canonicalGraphDiagram(source));
});
test('bounded chart data: reject unsafe keys, invalid input, sparse data; accept zero/negative bars and single nonzero pies',()=>{
  const pie=box('pie'),bar=box('bar'),base=pie.series[0];const item=(type,series)=>({...box(type),series});
  for(const c of [new Date(),{...pie,extra:1},{...pie,y:-.1},{...bar,w:100, x:.1},{...pie,series:[]},{...pie,series:Array(13).fill(base)},{...pie,series:Array(2)},
    item('pie',[{...base,value:-1}]),item('pie',[{...base,value:0}]),item('bar',[{...base,value:1e9+1}]),item('bar',[{...base,value:NaN}]),
    item('pie',[{...base,label:' '}]),item('pie',[{...base,label:'🙂'.repeat(33)}]),item('pie',[{...base,bad:'key'}]),item('pie',[{...base,color:'url(#x)'}])])assert.throws(()=>validateGraphShapes(graph([c])));
  for(const c of [item('pie',[{...base,label:'🙂'.repeat(32),value:1e-20}]),item('bar',[{...base,value:0}]),item('bar',[{...base,value:-1e9}])])assert(validDataShape(c));
});
test('strict table bounds; only rectangular nonempty matrices and fully contained nonoverlapping spans',()=>{
  const table=box('table');
  for(const data of [{rows:[[]]},{rows:[['a'],['b','c']]},{rows:[Array(11).fill('')]},{rows:Array(11).fill([''])},{rows:[Array(2)]},{rows:[['x'.repeat(65)]]},
    {merges:[[0,0,0,2]]},{merges:[[0,0,1,1]]},{merges:[[-1,0,2,1]]},{merges:[[2,1,2,2]]},{merges:[[0,0,2,1],[1,0,1,2]]},{merges:[[0,0,1,2,3]]},{bad:1}])assert(!validDataShape({...table,...data}),JSON.stringify(data));
  assert(validDataShape({...table,rows:[['🙂'.repeat(64)]]}));
});
test('non-destructive merge, expand over complete cells, reject partial overlap, resize after merge',()=>{
  const t=box('table'),orig=structuredClone(t);
  const s=mergeRange(t,cellRange(t,[1,1],[0,0]));assert.deepEqual(s.merges,[[0,0,2,2]]);assert.deepEqual(spanAt(s,1,1),[0,0,2,2]);
  assert.equal(mergeRange(s,[0,1,1,2]),null);assert.equal(mergeRange(s,[0,0,2,2]),null);
  const z=mergeRange(s,cellRange(s,[0,2],[1,1]));assert.deepEqual(z.merges,[[0,0,2,3]]);
  assert.deepEqual(unmergeAt(z,1,1),t);
  assert.deepEqual(sizedTable(z,2,2).merges,[]);assert.deepEqual(sizedTable(z,4,4).merges,z.merges);
  assert.deepEqual(sizedTable(z,4,4).rows.at(-1),['','','','']);
  assert.deepEqual(t,orig);assert.equal(dataDescription(s),'A | C; 3; 4 | 5 | 6');
});
