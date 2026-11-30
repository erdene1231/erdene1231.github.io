import test from 'node:test';
import assert from 'node:assert/strict';
import {markNativeLessonGrid,compactNativeLessonGrid} from '../tutorial-native-grid.js';
import {splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
const rows=[['$x$','2'],['A','B']];
const graph={type:'diagram',kind:'graph',shapesOnly:true,nodes:[{id:'1',label:'1',x:50,y:50}],edges:[],edgeStyles:[],
  artboard:{width:240,height:160},shapes:[{type:'table',x:10,y:10,w:80,h:80,rows,merges:[]}]};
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
    g=>g.artboard.width++,g=>g.artboard.font='serif',g=>g.artboard.heightUnits=110,g=>g.shapes[0].rotation=20,g=>g.layerOrder=[['shape',0]],
    g=>g.lessonGrid.version=4,g=>g.lessonGrid.frame.pop(),g=>g.lessonGrid.fixedCells='true',g=>g.lessonGrid.foo=123];
  for(const mutate of mutations){const g=structuredClone(original);mutate(g);assert.equal(compactNativeLessonGrid(g),null);}
  assert.equal(compactNativeLessonGrid(null),null);assert.equal(compactNativeLessonGrid({lessonGrid:{}}),null);
});
