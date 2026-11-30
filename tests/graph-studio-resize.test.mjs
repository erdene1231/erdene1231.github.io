import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeResizeTarget,resizeHandleNames,resizeFromDelta} from '../graph-studio-resize.js';
import {angleBetweenPathHandles,validPathGeometry} from '../graph-vector-path.js';
const near=(a,b,t=1e-5)=>assert(Math.abs(a-b)<t,[a,b]);
const make=(shapes,nodes=[],opts={})=>makeResizeTarget({shapes:shapes.map((s,i)=>[i,s]),nodes,...opts});
const rs=(target,handle,x,y,lock=false)=>resizeFromDelta(target,handle,x,y,lock);
test('free sides/corners pivot at opposite extents, enforce minimums and keep content and style',()=>{
 const table={type:'table',x:15,y:20,w:20,h:30,rows:[['A']],merges:[]};
 const r={type:'rect',x:15,y:20,w:20,h:30,width:2.6,stroke:'#123456',radius:40,text:'sample',textColor:'#314159'};
 const t=make([r]);
 assert.deepEqual(resizeHandleNames(t,false),['nw','n','ne','e','se','s','sw','w']);
 assert.deepEqual(resizeHandleNames(t,true),['nw','ne','se','sw']);
 assert.deepEqual(rs(t,'e',12,25).shapes[0][1],{...r,w:32});
 assert.deepEqual(rs(t,'nw',-5,-8).shapes[0][1],{...r,x:10,y:12,w:25,h:38});
 assert.deepEqual(rs(make([table]),'se',6,8).shapes[0][1],{...table,w:26,h:38});
 const min=rs(t,'se',-1000,-1000).shapes[0][1];assert.equal(min.w,1);assert.equal(min.h,1);
 const max=rs(t,'nw',-1000,-1000,true).shapes[0][1];near(max.w/max.h,r.w/r.h);assert(max.x>=0&&max.y>=0);
 assert.equal(rs(t,'se',0,0).changed,false);
});
test('handles scale source geometry on tall boards, without underflow for thin data bounds',()=>{
 const shape={type:'bar',x:40,y:20,w:12,h:.2,series:[]};
 const target=make([shape],[],{minHeight:.02,aspect:.2});
 const sized=rs(target,'se',10,10,true).shapes[0][1];
 near(sized.w/shape.w,sized.h/shape.h);
 const small=rs(target,'s',0,-1000).shapes[0][1];near(small.h,.02);
});
test('normalize visible linked angles under free affine scaling; uniform scaling keeps old angle and vector attributes',()=>{
 const line={type:'line',x1:7,y1:15,x2:32,y2:40,width:3,arrow:'both',dash:'dash'};
 const p={type:'path',closed:true,width:3,stroke:'#940f05',dash:'dot',points:[
  {x:35,y:25,ix:24,iy:19,ox:48,oy:27,linked:true,handleAngle:219},{x:50,y:61,ix:59,iy:48}]};
 const aspect=.7;const t=make([p,line],[],{aspect});
 const a=rs(t,'se',9,0).shapes;
 assert(a[0][1].points[0].linked);assert(a[0][1].closed);assert(validPathGeometry(a[0][1]));
 assert.notEqual(a[0][1].points[0].handleAngle,p.points[0].handleAngle);
 near(angleBetweenPathHandles(a[0][1].points[0],aspect),a[0][1].points[0].handleAngle);
 assert.equal(a[1][1].arrow,line.arrow);assert.equal(a[1][1].width,line.width);
 const b=rs(t,'sw',-9,10,true).shapes[0][1];near(b.points[0].handleAngle,p.points[0].handleAngle);
 assert.equal(b.points[1].iy!==undefined,true);assert.equal(b.points[1].ox,undefined);
 const flat={type:'path',points:[{x:24,y:24},{x:24,y:58}]};
 assert.deepEqual(resizeHandleNames(make([flat]),false),['n','s']);
 assert.equal(rs(make([flat]),'s',0,5).shapes[0][1].points[1].y,63);
 const point={type:'path',points:[{x:24,y:24},{x:24,y:24}]};
 assert.equal(make([point]),null);
});
const node=(id,x,y,form='rect')=>({id,x,y,rx:5,ry:5,height:70,width:70,form,node:{id,label:id,x,y,form,radius:14,...(form==='rect'?{height:70}:{}),size:70}});
test('node-only box geometry resizes, mixed graph membership moves positions not node pixels',()=>{
 const n=node('a',20,35);
 const resized=rs(make([],[n]),'e',10,0).nodes[0][1];
 assert.equal(resized.radius,14);assert.equal(resized.size,140);assert.equal(resized.height,70);near(resized.x,25);
 const mixed=rs(make([{type:'text',x:75,y:65,text:'label',size:20}],[n,node('b',35,51)]),'se',10,15);
 assert.equal(mixed.nodes[1][1].size,70);assert.equal(mixed.nodes[1][1].height,70);
 assert.equal(mixed.shapes[0][1].size,20);assert(mixed.shapes[0][1].x>75&&mixed.shapes[0][1].y>65);
});
