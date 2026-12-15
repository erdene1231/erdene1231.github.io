import test from 'node:test';
import assert from 'node:assert/strict';
import {drawDataShape,seedDataShape,sizedTable,tableTrackLayout,validDataShape} from '../graph-data-shapes.js';
import {editTableTrack,resizeTableBoundary} from '../graph-table-structure.js';

const base=seedDataShape('table',{x:10,y:10,w:60,h:60});
const f={x:0,y:0,w:100,h:100};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,[a,b]);

test('legacy geometry is equal; a divider changes exactly its two neighboring tracks',()=>{
  assert.deepEqual(tableTrackLayout(base,f).cols,[10,30,50,70]);
  let changed=resizeTableBoundary(base,'column',1,1/6);
  assert.deepEqual(changed.columnWidths,[1.5,.5,1]);
  assert.deepEqual(tableTrackLayout(changed,f).cols,[10,40,50,70]);
  assert.equal(changed.w,base.w);
  changed=resizeTableBoundary(changed,'row',2,-1/6);
  assert.deepEqual(changed.rowHeights,[1,.5,1.5]);
  assert.deepEqual(tableTrackLayout(changed,f).rows,[10,30,40,70]);
  assert.equal(changed.h,base.h);
  assert.equal(resizeTableBoundary(base,'row',3,.2),null);
  assert.equal(resizeTableBoundary(base,'row',1,NaN),null);
  assert.equal(resizeTableBoundary(base,'row',1,0),null);
  const clamped=resizeTableBoundary(base,'row',1,90);
  close(clamped.rowHeights[1],.12);
  close(clamped.rowHeights[0]+clamped.rowHeights[1],2);
});

test('validity, track insert/delete, JSON round-trip and merged geometry including headers',()=>{
  const table={...base,colLabels:['A','B','C'],columnWidths:[1.5,1,.5],rowHeights:[.5,1,1.5],merges:[[0,0,1,2]]};
  assert.equal(validDataShape(JSON.parse(JSON.stringify(table))),true);
  for(const sizes of [null,[],[1,1],[1,0,1],[1,NaN,1],[1,'2',1],[1,1,1e10],Array(3)])
    assert.equal(validDataShape({...table,rowHeights:sizes}),false);
  const inserted=editTableTrack(table,'column',1,1);
  assert.deepEqual(inserted.columnWidths,[1.5,1,1,.5]);
  assert.deepEqual(inserted.merges,[[0,0,1,3]]);
  assert.deepEqual(editTableTrack(inserted,'column',1,-1),table);
  assert.deepEqual(sizedTable(table,2,2).rowHeights,[.5,1]);
  assert.deepEqual(sizedTable(table,4,4).columnWidths,[1.5,1,.5,1]);
  const mockSvg=(tag,attrs,text)=>({tag,attrs,text,children:[],setAttribute(k,v){this.attrs[k]=v;},append(...nodes){this.children.push(...nodes);}});
  const g=mockSvg('g',{});
  drawDataShape(g,table,f,'black',mockSvg,n=>n);
  const merged=g.children.find(n=>n.attrs['data-cell']==='0,0').children[0].attrs;
  assert.equal(merged.x,10);close(merged.y,25);close(merged.width,50);close(merged.height,7.5);
  const next=g.children.find(n=>n.attrs['data-cell']==='0,2').children[0].attrs;
  close(next.x,60);close(next.width,10);
  close(g.children.find(n=>n.attrs['data-col-label']===0).attrs.x,25);
});

test('a tutorial table is lossless until author opts into a custom divider layout',async()=>{
  const {asSemanticTable}=await import('../tutorial-graph-studio.js');
  const {compactNativeLessonGrid}=await import('../tutorial-native-grid.js');
  const {splitGraphForLibrary,restoreTutorialGraph}=await import('../graph-format.js');
  const semantic={type:'table',headers:['Head','$x$'],rows:[['$y$','$y$'],['1','2']],
    gridPresentation:{merges:[{row:0,col:0,rowSpan:1,colSpan:2}],fontSizes:[{row:-1,col:1,size:21}]}};
  const graph=asSemanticTable(semantic);
  assert.deepEqual(compactNativeLessonGrid(graph),semantic);
  const edited={...graph,shapes:[resizeTableBoundary(graph.shapes[0],'column',1,.2)]};
  const split=splitGraphForLibrary(edited),roundtrip=restoreTutorialGraph(split.document,split.tutorialFields);
  assert.deepEqual(roundtrip,edited);
  // Compact view cannot display Studio geometry; it must not cover the custom vector layout.
  assert.equal(compactNativeLessonGrid(roundtrip),null);
  delete roundtrip.shapes[0].columnWidths;
  assert.deepEqual(compactNativeLessonGrid(roundtrip),semantic);
});
