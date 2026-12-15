import test from 'node:test';
import assert from 'node:assert/strict';
import {artboardDimensions,canvasGeometrySpan,graphHeightUnits,displayHeight,fromHeightUnits,rebaseGraphHeight,normalizedHeightMinimum,planGraphHeight} from '../graph-height.js';
import {artboardFrame,artboardNodePoint,validateArtboardStyle} from '../graph-artboard.js';
import {validateExtendedBlock} from '../tutorial-blocks.js';
import {splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
import {graphPoint} from '../graph-studio-layout.js';
import {newShape,resizeShape,validateGraphShapes} from '../graph-shapes.js';

const board=(heightUnits)=>({width:800,height:480,...(heightUnits===undefined?{}:{heightUnits})});
const base=()=>({type:'diagram',kind:'graph',artboard:board(100),
 nodes:[{id:'1',label:'A',x:25,y:35},{id:'2',label:'B',x:75,y:68}],edges:[['1','2']],
 shapes:[
  {type:'rect',x:10,y:20,w:36,h:1},
  {type:'pie',x:45,y:29,w:17,h:20,series:[{label:'a',value:1,color:'#5060a0'}]},
  {type:'line',x1:10,y1:99,x2:65,y2:81},
  {type:'path',closed:false,points:[{x:10,y:12,ox:13,oy:94},{x:55,y:20,ix:45,iy:80}]},
  {type:'text',x:50,y:70,text:'height'}
 ]});
const near=(given,want,tol=1e-5)=>assert.ok(Math.abs(given-want)<tol,`${given} != ${want}`);

test('canvas dimensions use 100-wide teaching units, 10 through 1000',()=>{
 assert.deepEqual(artboardDimensions(board()),{width:800,height:480});
 assert.equal(canvasGeometrySpan(board()),60);
 for(const y of [10,12.5,30,50,100,200,275,1000,66.66666666666667]){
  assert.ok(validateArtboardStyle({artboard:board(y)}));
  const a=board(y),f=artboardFrame(a,{x:20,y:27,w:340,h:500},{widthFirst:true});
  assert.deepEqual([f.x,f.y,f.w,f.h],[20,27,340,340*y/100]);
  near(displayHeight(fromHeightUnits(37.34,y),y),37.34);
  assert.equal(graphHeightUnits({artboard:a}),y);
 }
 for(const invalid of [9.9999,1001,null,'400',Infinity,-1])assert.throws(()=>validateArtboardStyle({artboard:board(invalid)}));
 assert.throws(()=>validateArtboardStyle({artboard:{...board(1000),height:2500}}));
});

test('increase and valid shrink preserve geometry, not relative spacing to the bottom',()=>{
 const original=base();
 for(const units of [100,275,1000]){
  const after={...rebaseGraphHeight(original,board(units),graphPoint),artboard:board(units)};
  near(artboardNodePoint(after,1).y,artboardNodePoint(original,1).y);
  for(const key of ['y','h'])near(displayHeight(after.shapes[0][key],units),original.shapes[0][key]);
  assert.equal(displayHeight(after.shapes[3].points[0].oy,units),94);
  assert.deepEqual(after.edges,original.edges);
  assert(validateExtendedBlock(after));
  const {document,tutorialFields}=splitGraphForLibrary(after);
  assert.deepEqual(restoreTutorialGraph(document,tutorialFields).artboard,board(units));
  const again={...rebaseGraphHeight(after,board(100),graphPoint),artboard:board(100)};
  near(again.shapes[3].points[0].oy,94);
 }
 const after={...rebaseGraphHeight(original,board(275),graphPoint),artboard:board(275)};
 after.shapes[3].points[0].oy=91;
 assert.equal(rebaseGraphHeight(after,board(100),graphPoint),null);
 assert.deepEqual(original,base());
});

test('first fixed-board conversion preserves physical proportions and a thin shape floor',()=>{
 const legacy={...base(),artboard:{width:1600,height:160},shapes:[{type:'rect',x:10,y:20,w:30,h:1}]};
 const to={...legacy.artboard,heightUnits:1000};
 const next={...rebaseGraphHeight(legacy,to,graphPoint),artboard:to};
 near(artboardNodePoint(next,1).y,artboardNodePoint(legacy,1).y);
 assert.equal(next.shapes[0].h,.01);
 assert(validateExtendedBlock(next));
 assert.throws(()=>validateGraphShapes({...next,artboard:undefined}));
 assert.equal(normalizedHeightMinimum(1000),.01);
 for(const type of ['rect','pie','bar','table']){
  const shape=newShape(type,{x:99,y:100},undefined,.01);
  assert(validateGraphShapes({shapes:[shape],artboard:{heightUnits:1000}}));
  const small=resizeShape(shape,'sw',39,100,.01);
  assert(validateGraphShapes({shapes:[small],artboard:{heightUnits:1000}}));
  assert.throws(()=>validateGraphShapes({shapes:[{...shape,y:1,h:.009998}],artboard:{heightUnits:1000}}));
 }
});

test('legacy fixed-aspect planner preserves exact fractional ratio and design pixels',()=>{
 const original={...base(),artboard:{width:600,height:425,font:'serif',fontSize:23}};
 const before=structuredClone(original),plan=planGraphHeight(original);
 assert.equal(plan.kind,'exact');assert.equal(plan.heightUnits,100*425/600);
 near(artboardDimensions(plan.document.artboard).height,425);
 assert.deepEqual(plan.document.nodes,original.nodes);
 assert.deepEqual(plan.document.shapes,original.shapes);
 assert.deepEqual(original,before);
 assert(validateExtendedBlock(plan.document));
 assert.deepEqual(splitGraphForLibrary(plan.document).document.artboard,plan.document.artboard);
});
test('too-wide legacy artboard keeps all artwork unchanged at minimum height with explicit padding plan',()=>{
 const original={...base(),artboard:{width:1600,height:160,fontSize:25}},before=structuredClone(original);
 const plan=planGraphHeight(original);assert.equal(plan.kind,'padded');
 assert.match(plan.reason,/padding/);assert.equal(plan.heightUnits,50);
 const next=plan.document;assert(validateExtendedBlock(next));assert.deepEqual(original,before);
 const [a,b]=[original,next].map(g=>artboardNodePoint(g,0));near(a.y,b.y);near(a.x,b.x);
 const originalH=artboardDimensions(original.artboard).height,nextH=artboardDimensions(next.artboard).height;
 for(const key of ['y','h'])near(original.shapes[0][key]*originalH,next.shapes[0][key]*nextH);
 near(original.shapes[3].points[0].oy*originalH,next.shapes[3].points[0].oy*nextH);
 assert.equal(planGraphHeight({...original,lessonGrid:{version:1}}).kind,'blocked');
 assert.equal(planGraphHeight({...original,artboard:undefined}).kind,'legacy-responsive');
 assert.equal(planGraphHeight({...original,artboard:{width:1,height:100}}).kind,'blocked');
});

test('legacy padding blocks an automatic self-loop with orientation tied to the old midpoint',()=>{
 const legacy={...base(),artboard:{width:1600,height:160},edges:[['2','2']],nodes:[{id:'2',label:'loop',x:40,y:78}]};
 const result=planGraphHeight(legacy);
 assert.equal(result.kind,'blocked');assert.match(result.reason,/self-loop/);
 assert.equal(planGraphHeight({...legacy,nodes:[{...legacy.nodes[0],y:30}]}).kind,'padded');
});
