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
    item('pie',[{...base,label:' '}]),item('pie',[{...base,label:'🙂'.repeat(97)}]),item('pie',[{...base,bad:'key'}]),item('pie',[{...base,color:'url(#x)'}])])assert.throws(()=>validateGraphShapes(graph([c])));
  for(const c of [item('pie',[{...base,label:'🙂'.repeat(96),value:1e-20}]),item('bar',[{...base,value:0}]),item('bar',[{...base,value:-1e9}])])assert(validDataShape(c));
});
test('strict table bounds; only rectangular nonempty matrices and fully contained nonoverlapping spans',()=>{
  const table=box('table');
  for(const data of [{rows:[[]]},{rows:[['a'],['b','c']]},{rows:[Array(31).fill('')]},{rows:Array(21).fill([''])},{rows:[Array(2)]},{rows:[['x'.repeat(161)]]},
    {merges:[[0,0,0,2]]},{merges:[[0,0,1,1]]},{merges:[[-1,0,2,1]]},{merges:[[2,1,2,2]]},{merges:[[0,0,2,1],[1,0,1,2]]},{merges:[[0,0,1,2,3]]},{bad:1}])assert(!validDataShape({...table,...data}),JSON.stringify(data));
  assert(validDataShape({...table,rows:[['🙂'.repeat(160)]]}));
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
test('bounded chart/table typography and optional displayed value round-trip without changing chart geometry',()=>{
  const table={...box('table'),cellFontSizes:{'0,1':8,'2,2':96,'0,0':18.5}};
  const chart=type=>({...box(type),series:[{label:'$x_i$',value:2,color:'#223344',labelSize:25,valueSize:16.5,valueText:'$2^{1}$'}]});
  const doc=graph([table,chart('pie'),chart('bar')]),split=splitGraphForLibrary(doc);
  assert.deepEqual(restoreTutorialGraph(split.document,split.tutorialFields),canonicalGraphDiagram(doc));
  for(const s of doc.shapes)assert(validDataShape(s));
  const v=chart('pie').series[0],seriesWith=props=>({...chart('pie'),series:[{...v,...props}]});
  for(const bad of [7.9,96.1,null,'12',NaN,Infinity])for(const name of ['valueSize','labelSize'])assert(!validDataShape(seriesWith({[name]:bad})));
  for(const bad of [null,23,' ','🙂'.repeat(97)])assert(!validDataShape(seriesWith({valueText:bad})));
  assert(validDataShape(seriesWith({valueText:'🙂'.repeat(96)})));
  assert(!validDataShape(seriesWith({value:'$2$'})));
  assert(!validDataShape({...chart('bar'),cellFontSizes:{}}));
  for(const map of [null,[],new Date(),{'0,0':7},{'1,2':'16'},{'3,0':9},{'0,3':9},{'00,1':9},{'1,0\n':9},{'-1,0':9},JSON.parse('{"__proto__":12}')])assert(!validDataShape({...table,cellFontSizes:map}));
  assert(validDataShape({...table,cellFontSizes:Object.assign(Object.create(null),{'0,2':96})}));
  assert.deepEqual(unmergeAt(mergeRange(table,[0,0,2,2]),1,1),table);
  assert.deepEqual(sizedTable(table,2,2).cellFontSizes,{'0,0':18.5,'0,1':8});
  assert.deepEqual(sizedTable(table,10,10).cellFontSizes,table.cellFontSizes);
  assert(!Object.hasOwn(sizedTable({...table,cellFontSizes:{'1,1':16}},1,1),'cellFontSizes'));
});

test('rich grids round trip as a single editable shape, preserve hidden cells, clamp parallel fields on shrink',async()=>{
  const {asTable}=await import('../tutorial-graph-studio.js');
  const rows=Array.from({length:20},()=>Array(30).fill('•'));
  const colLabels=rows[0].map((_,c)=>'$x_{'+c+'}$'),g={type:'diagram',kind:'dp',caption:'Example',key:'keep',rows,colLabels,
    highlights:['19:29','0:1'],gridPresentation:{colors:[{row:19,col:29,color:'#aBcDef'}],merges:[{row:0,col:0,rowSpan:1,colSpan:2}],
      fontSizes:[{row:19,col:29,size:30}]}},a=asTable(g);
  assert(a);assert.equal(a.key,'keep');assert.equal(a.caption,g.caption);assert.equal(a.shapes.length,1);
  const s={...a.shapes[0],colLabelFontSizes:{29:22}};a.shapes[0]=s;
  assert.deepEqual(s.cellColors,{'19,29':'#aBcDef'});assert.deepEqual(s.rows,rows);assert.deepEqual(s.colLabels,colLabels);
  assert.deepEqual(s.cellHighlights,['19,29','0,1']);assert.deepEqual(s.merges,[[0,0,1,2]]);
  const lib=splitGraphForLibrary(a);assert.deepEqual(restoreTutorialGraph(lib.document,lib.tutorialFields),canonicalGraphDiagram(a));
  assert.deepEqual(sizedTable(s,20,30),s);
  const small=sizedTable(s,11,12);assert.deepEqual(small.cellHighlights,['0,1']);assert.equal(small.colLabels.length,12);
  for(const key of ['cellColors','colLabelFontSizes','cellFontSizes'])assert(!Object.hasOwn(small,key));
  for(const v of [{cellColors:{'0,0':'red'}},{cellColors:{'19,30':'#abcdef'}},{cellColors:{'010,0':'#123456'}},
    {cellHighlights:['0,0','0,0']},{cellHighlights:[null]},{cellHighlights:['20,0']},{colLabels:['one']},
    {colLabels:[...colLabels.slice(0,-1),11]},{colLabelFontSizes:{'00':20}},{colLabelFontSizes:{'1':7.9}}])
    assert(!validDataShape({...s,...v}),JSON.stringify(v));
  const {colLabels:unused,...noHeaders}=s;assert(!validDataShape(noHeaders));
  for(const patch of [{segmentTree:{}},{rowLabels:['unknown']},{highlights:['01:0']},{highlights:['0,1']},{caption:'x',rows:[['not','same']],gridPresentation:{merges:g.gridPresentation.merges}}])
    assert.equal(asTable({...g,...patch}),null);
});

test('inserting and deleting a track remaps table text, spans and cell typography without changing the input',async()=>{
  const {editTableTrack}=await import('../graph-table-structure.js');
  const t={...box('table'),merges:[[0,0,2,2]],cellColors:{'0,1':'#123456'},cellHighlights:['1,1'],
    cellFontSizes:{'1,1':24},colLabels:['A','B','C'],colLabelFontSizes:{'1':32}};
  const original=structuredClone(t);
  const row=editTableTrack(t,'row',1,1);
  assert.deepEqual(row.rows[1],['','','']);assert.deepEqual(row.merges,[[0,0,3,2]]);
  assert.deepEqual(row.cellHighlights,['2,1']);assert.deepEqual(row.cellFontSizes,{'2,1':24});
  assert.deepEqual(editTableTrack(row,'row',1,-1),t);
  const column=editTableTrack(t,'column',1,1);
  assert.deepEqual(column.merges,[[0,0,2,3]]);
  assert.deepEqual(column.colLabels,['A','','B','C']);assert.deepEqual(column.colLabelFontSizes,{'2':32});
  assert.deepEqual(column.cellColors,{'0,2':'#123456'});assert.deepEqual(column.cellHighlights,['1,2']);
  assert.deepEqual(editTableTrack(column,'column',1,-1),t);
  const removed=editTableTrack(t,'column',1,-1);
  assert.deepEqual(removed.merges,[[0,0,2,1]]);assert.deepEqual(removed.rows[1],['1','3']);
  assert.deepEqual(removed.cellHighlights,[]);assert.deepEqual(removed.colLabels,['A','C']);
  assert(validDataShape(removed));assert.deepEqual(t,original);
  assert.deepEqual(editTableTrack(removed,'row',1,-1).merges,[]);
  assert.deepEqual(editTableTrack(t,'row',0,1).merges,[[1,0,2,2]]);
  assert.deepEqual(editTableTrack(t,'column',3,1).colLabels,['A','B','C','']);
  for(const [axis,n,delta] of [['row',3,-1],['column',-1,1],['invalid',0,1]])assert.equal(editTableTrack(t,axis,n,delta),null);
  assert.equal(editTableTrack(sizedTable(t,1,1),'row',0,-1),null);
  assert.equal(editTableTrack(sizedTable(t,20,30),'column',4,1),null);
});

test('unmerge a selected row or column without unmerging a partially selected neighbor',async()=>{
  const {unmergeTableRange}=await import('../graph-table-structure.js');
  const t={...sizedTable(box('table'),3,5),merges:[[0,0,1,2],[0,2,1,2],[0,4,2,1]]};
  assert.deepEqual(unmergeTableRange(t,[0,0,1,5]),{...t,merges:[[0,4,2,1]]});
  assert.deepEqual(unmergeTableRange(t,[0,4,3,1]),{...t,merges:[[0,0,1,2],[0,2,1,2]]});
  assert.equal(unmergeTableRange(t,[2,0,1,5]),null);
});
