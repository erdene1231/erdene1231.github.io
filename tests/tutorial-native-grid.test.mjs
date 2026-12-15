import test from 'node:test';
import assert from 'node:assert/strict';
import {markNativeLessonGrid,compactNativeLessonGrid} from '../tutorial-native-grid.js';
import {splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
import {asSemanticTable} from '../tutorial-graph-studio.js';
const rows=[['$x$','2'],['A','B']];
const graph={type:'diagram',kind:'graph',shapesOnly:true,nodes:[{id:'1',label:'1',x:50,y:50}],edges:[],edgeStyles:[],
  artboard:{width:240,height:160},shapes:[{type:'table',x:10,y:10,w:80,h:80,rows,merges:[]}]};

const semantic={
  type:'table',key:'example-table',headers:['First','$k$'],rows:[['$x^2$','$x^2$'],['10','20']],
  gridPresentation:{
    colors:[{row:1,col:1,color:'#ff0000'},{row:1,col:0,color:'#00ccff'}],
    merges:[{row:0,col:0,rowSpan:1,colSpan:2}],
    fontSizes:[{row:1,col:0,size:24},{row:-1,col:1,size:21},{row:-1,col:0,size:16}]
  }
};
test('semantic table round-trip keeps headers, authored style order and every optional empty array',()=>{
  const {gridPresentation,...plain}=semantic;
  for(const b of [semantic,plain,{...plain,gridPresentation:{}},{...plain,gridPresentation:{colors:[],merges:[],fontSizes:[]}}]){
    const input=structuredClone(b),g=asSemanticTable(input);
    assert.ok(g);
    assert.deepEqual(compactNativeLessonGrid(g),b);
    const {document,tutorialFields}=splitGraphForLibrary(g);
    assert.equal(document.lessonGrid,undefined);
    assert.deepEqual(compactNativeLessonGrid(restoreTutorialGraph(document,tutorialFields)),b);
    // Simulate a store sorting the native maps by key.
    const shape=g.shapes[0];
    if(shape.cellColors)shape.cellColors=Object.fromEntries(Object.entries(shape.cellColors).reverse());
    shape.rows[1][1]='Updated $q$';
    assert.equal(input.rows[1][1],'20');
    const edited=structuredClone(b);edited.rows[1][1]='Updated $q$';
    assert.deepEqual(compactNativeLessonGrid(g),edited);
  }
});
test('lesson explanations do not force a semantic table back to SVG',()=>{
 const g={...asSemanticTable(semantic),captionAbove:'Before',caption:'After'};
 assert.deepEqual(compactNativeLessonGrid(g),semantic);
 const {document,tutorialFields}=splitGraphForLibrary(g);
 assert.equal(document.captionAbove,undefined);
 assert.equal(tutorialFields.captionAbove,'Before');
 assert.deepEqual(restoreTutorialGraph(document,tutorialFields),g);
});
test('semantic table eligibility rejects oversized, special and otherwise lossy source data',()=>{
  const plain={type:'table',headers:['H'],rows:[['value']]};
  for(const b of [{...plain,rows:Array.from({length:21},()=>['a'])},{...plain,headers:['a'.repeat(161)]},
    {...semantic,rows:[['x','y'],['10','20']]},{...plain,rows:[['\\(x\\)']]},
    {...plain,rows:[['a $x']]},{...plain,headers:['\\ref{t}']},
    {...plain,segmentTree:{}},{type:'image',src:'unused'},
    {type:'table',headers:Array(8).fill('H'),rows:Array.from({length:20},()=>Array(8).fill('😀'.repeat(160)))}]){
    assert.equal(asSemanticTable(b),null);
  }
  for(const edit of [g=>g.shapes[0].x++,g=>g.shapes[0].cellHighlights=['1,1'],
    g=>g.shapes[0].rows[0][1]='Covered text now differs',g=>g.shapes[0].rows[1][0]='Unmatched $',
    g=>g.lessonGrid.presentation.fontSizes=['broken']]){
    const g=asSemanticTable(semantic);edit(g);assert.equal(compactNativeLessonGrid(g),null);
  }
});
test('single native object is source of truth; migration presentation metadata never enters the private library',()=>{
  const g=markNativeLessonGrid(graph,{kind:'array'});
  assert.equal(compactNativeLessonGrid(graph),null);
  assert.deepEqual(compactNativeLessonGrid(g),{type:'diagram',kind:'array',rows});
  const {document,tutorialFields}=splitGraphForLibrary(g);
  assert.deepEqual(document,graph);assert.deepEqual(Object.keys(tutorialFields),['lessonGrid']);
  assert.deepEqual(restoreTutorialGraph(document,tutorialFields),g);
  const edited=structuredClone(g);edited.shapes[0].rows[0][0]='$y$';edited.shapes[0].cellFontSizes={'0,0':24};
  assert.deepEqual(compactNativeLessonGrid(edited).rows[0][0],'$y$');
  assert.deepEqual(compactNativeLessonGrid(edited).gridPresentation.fontSizes,[{row:0,col:0,size:24}]);
});
test('restores source grid tracks, indexed styles, hidden merged cells and all numeric axis labels',()=>{
  const t={...graph,shapes:[{...graph.shapes[0],cellColors:{'1,0':'#ccaa00'},merges:[[1,0,1,2]],
    cellHighlights:['0,0','1,0'],colLabels:['$i$','1'],colLabelFontSizes:{'0':20}}]};
  const m=markNativeLessonGrid(t,{kind:'dp',gridPresentation:{colors:[]}});
  assert.deepEqual(compactNativeLessonGrid(m),{type:'diagram',kind:'dp',rows,gridPresentation:{colors:[{row:1,col:0,color:'#ccaa00'}],
     merges:[{row:1,col:0,rowSpan:1,colSpan:2}]},highlights:['0:0','1:0'],colLabels:['$i$','1'],colLabelFontSizes:{'0':20}});
  assert.deepEqual(compactNativeLessonGrid(markNativeLessonGrid(graph,{kind:'dp',gridPresentation:{colors:[]}})).gridPresentation,{colors:[]});
});
test('manual layout, style, stack or unsupported attributes always drop the compact view rather than concealing edits',()=>{
  const original=markNativeLessonGrid(graph,{kind:'array'});
  const mutations=[g=>g.shapes[0].x++,g=>g.shapes[0].h--,g=>g.shapes.push(g.shapes[0]),g=>g.shapesOnly=false,
    g=>g.artboard.width++,g=>g.artboard.font='monospace',g=>g.artboard.heightUnits=110,g=>g.shapes[0].rotation=20,g=>g.layerOrder=[['shape',0]],
    g=>g.lessonGrid.version=4,g=>g.lessonGrid.frame.pop(),g=>g.lessonGrid.fixedCells='true',g=>g.lessonGrid.foo=123];
  for(const mutate of mutations){const g=structuredClone(original);mutate(g);assert.equal(compactNativeLessonGrid(g),null);}
  const serif=structuredClone(original);serif.artboard.font='serif';
  assert.deepEqual(compactNativeLessonGrid(serif),compactNativeLessonGrid(original));
  assert.equal(compactNativeLessonGrid(null),null);assert.equal(compactNativeLessonGrid({lessonGrid:{}}),null);
});
