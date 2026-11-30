import test from 'node:test';
import assert from 'node:assert/strict';
import {validPathGeometry,pathData,pathPreset,pathHandles,movePath,movePathHandle,splitPathSegment} from '../graph-vector-path.js';
import {validateGraphShapes} from '../graph-shapes.js';
import {splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
const shape={type:'path',closed:true,points:[{x:5,y:10,ox:15,oy:15},{x:40,y:30,ix:38,iy:10},{x:70,y:50}],stroke:'none',fill:'#fedcba'};
test('only bounded typed geometry is accepted',()=>{
  assert.equal(validPathGeometry(shape),true);assert.doesNotThrow(()=>validateGraphShapes({shapes:[shape]}));
  for(const addition of [{x:5},{x:-1,y:12},{x:0,y:NaN},{x:0,y:0,ix:5},{x:0,y:0,ox:1,oy:0,meta:'not numeric'}]){
    assert.throws(()=>validateGraphShapes({shapes:[{...shape,points:[...shape.points,addition]}]}));
  }
  assert.equal(validPathGeometry({...shape,closed:'true'}),false);
  assert.equal(validPathGeometry({...shape,points:Array(129).fill(shape.points[0])}),false);
  assert.equal(validPathGeometry({...shape,points:new Array(3)}),false);
  assert.throws(()=>validateGraphShapes({shapes:[{...shape,d:'raw markup'}]}));
});
test('readers draw cubic controls and literal closure; local moves preserve vectors',()=>{
  assert.equal(pathData(shape),'M 5 10 C 15 15 38 10 40 30 L 70 50 Z');
  const translated=movePath(shape,100,100);
  assert.deepEqual(translated.points[0],{x:35,y:60,ox:45,oy:65});
  const edited=movePathHandle(shape,'anchor:1',42,31);
  assert.deepEqual(edited.points[1],{x:42,y:31,ix:40,iy:11});
  assert.equal(pathHandles(edited).length,5);
  assert.deepEqual(movePathHandle(edited,'in:1',50,60).points[1],{x:42,y:31,ix:50,iy:60});
});
test('splitting a cubic preserves its position curve at arbitrary parameters',()=>{
  const pts=shape.points,s=splitPathSegment(shape,0),a=pts[0],b=pts[1];
  function at(a,b,t,key){const d=1-t;return d*d*d*a[key]+3*d*d*t*(a['o'+key]??a[key])+3*d*t*t*(b['i'+key]??b[key])+t*t*t*b[key];}
  for(let i=0;i<=40;i++)for(const key of ['x','y']){const t=i/40,j=t>.5?1:0;
    assert.ok(Math.abs(at(a,b,t,key)-at(s.points[j],s.points[j+1],2*t-j,key))<.0001);}
  assert.equal(splitPathSegment({...shape,closed:false},2).points.length,3);
  assert.equal(splitPathSegment(shape,2).points.length,4);
});
test('ellipse / triangle are editable native paths, retained by tutorial and library round-trip',()=>{
  for (const mode of ['ellipse','triangle']){
    const p=pathPreset(mode,{x:85,y:70},{x:5,y:4});assert.equal(validPathGeometry(p),true);assert.equal(p.closed,true);
    const g={type:'diagram',kind:'graph',nodes:[{id:'1',label:'1'}],edges:[],shapes:[shape,p],shapesOnly:true};
    const split=splitGraphForLibrary(g),restored=restoreTutorialGraph(split.document,split.tutorialFields);assert.deepEqual(restored.shapes,g.shapes);
  }
});
import {createPenDraft} from '../graph-studio-pen.js';
test('multistep drafts discard canceled gestures, undo locally and publish a single document edit',()=>{
  const added=[];const d=createPenDraft({paint(){},say(){},add:s=>added.push(s)});
  function tap(at,close=Infinity){if(d.start(at,at,close,2000+d.count()*1000))d.up(false,false,at,2000+d.count()*1000);}
  tap({x:10,y:10});d.start({x:20,y:10},{x:150,y:12},100,10000);d.move({x:20,y:10},{x:24,y:16});d.up(false,true,{},10100);
  assert.equal(d.count(),2);d.back();assert.equal(d.count(),1);d.back(true);
  d.start({x:30,y:80},{x:200,y:15},100,13000);d.up(true,true,{},13100);assert.equal(d.count(),2);
  assert.equal(added.length,0);d.finish(true);assert.equal(d.count(),0);assert.equal(added.length,1);
  assert.equal(added[0].points[1].ix,16);assert.equal(added[0].points[1].oy,16);d.finish();assert.equal(added.length,1);
});
