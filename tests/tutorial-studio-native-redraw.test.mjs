import test from 'node:test';
import assert from 'node:assert/strict';
import {redrawTutorialDiagram} from '../tools/tutorial-studio-native-redraw.mjs';
import {compactNativeLessonGrid} from '../tutorial-native-grid.js';

test('legacy grids become Serif Studio drawings with the same compact rows and visible styling',()=>{
 const b={type:'diagram',kind:'array',caption:'Original',key:'original',rows:[['a','$x_i$'],['b','c']],highlights:['0:0'],
  gridPresentation:{colors:[{row:0,col:1,color:'#ffeeee'}]}};
 const r=redrawTutorialDiagram(b);
 assert.equal(r.kind,'legacy-grid');
 assert.equal(r.document.artboard.font,'serif');
 assert.deepEqual({...compactNativeLessonGrid(r.document),caption:b.caption,key:b.key},b);
});

test('the fluid redraw preserves the label, direction, anchor and visible reference coordinates',()=>{
 const b={type:'diagram',kind:'graph',caption:'A and B',directed:true,
  nodes:[{id:'1',label:'A',x:10,y:15},{id:'2',label:'B',x:50,y:65}],edges:[['1','2']],
  edgeStyles:[{label:'$w$',arrowSize:13,direction:'forward'}],
  shapes:[{type:'line',x1:0,y1:10,x2:20,y2:10,width:3}]};
 const out=redrawTutorialDiagram(b).document;
 assert.equal(out.artboard.font,'serif');
 assert.deepEqual(out.nodes.map(({id,label,x,y})=>({id,label,x,y})),[
  {id:'1',label:'A',x:18,y:22},{id:'2',label:'B',x:50,y:62}]);
 assert.deepEqual(out.edges,b.edges);
 assert.deepEqual(out.edgeStyles,b.edgeStyles);
 assert.equal(out.shapes[0].x2,26);
 assert.equal(out.caption,b.caption);
 assert.equal(redrawTutorialDiagram(out).kind,'already-native');
});
