import test from 'node:test';
import assert from 'node:assert/strict';
import {edgeCurveGeometry,insertEdgeAnchor,removeEdgeAnchor,dragEdgeAnchor,withEdgeCurve,validEdgeCurve,scaleEdgeCurve} from '../graph-edge-curves.js';
import {edgeRoutes} from '../graph-edge-routes.js';
import {artboardRoutes} from '../graph-artboard.js';
import {splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
import {rebaseGraphHeight} from '../graph-height.js';
import {composeGraphInsertion} from '../graph-object-insert.js';

const frame={w:510,h:860};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const near=(a,b,tol=2e-4)=>assert(dist(a,b)<tol,JSON.stringify({a,b,tol}));
const bez=(s,t)=>s.reduce((p,q,i)=>{const v=[(1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3][i];return {x:p.x+q.x*v,y:p.y+q.y*v};},{x:0,y:0});
function at({segments,times},time){
 const i=time===1?segments.length-1:times.findIndex(t=>t>time)-1;
 return bez(segments[i],(time-times[i])/(times[i+1]-times[i]));
}
const fixture=()=>({type:'diagram',kind:'graph',nodes:[{id:'1',label:'A',x:20,y:38},{id:'2',label:'B',x:80,y:65}],
 edges:[['1','2'],['1','2'],['2','1'],['1','1']],edgeStyles:[{label:'7',color:'#112233',width:2,direction:'both',arrowSize:12,labelDx:2}]});
const screenNodes=g=>g.nodes.map(n=>({x:n.x*frame.w/100,y:n.y*frame.h/100,rx:17,ry:14,precise:true}));
const base=edgeRoutes(fixture(),screenNodes(fixture()))[0];
const old=edgeCurveGeometry(base,null,frame);
const initial=()=>insertEdgeAnchor(base,null,frame,at(old,.36)).curve;
test('arbitrary curve split is geometrically neutral on a quadratic, parallel/reverse, frame-port and self-loop route',()=>{
 const g=fixture(),board={...g,nodes:g.nodes.map((n,i)=>i?n:{...n,form:'frame',height:80,size:120}),artboard:{width:510,height:860}};
 for(const b of [...edgeRoutes(g,screenNodes(g)),...artboardRoutes(board)]){
  const start=edgeCurveGeometry(b,null,frame),q=at(start,.37);
  const added=insertEdgeAnchor(b,null,frame,q);assert(added);const {curve}=added;assert(validEdgeCurve(curve));assert.equal(added.index,0);
  const s=edgeCurveGeometry(b,curve,frame);
  for(let j=0;j<=100;j++)near(at(s,j/100),at(start,j/100));
  near(s.points[0].anchor,q,.012);
  const render=withEdgeCurve(b,curve,frame);near(render,b);near(render.tip,b.tip);near(render.startTip,b.startTip);
  assert(Math.abs(Math.sin(render.startAngle-b.startAngle))<.00001);assert(Math.abs(Math.sin(render.angle-b.angle))<.00001);
  assert.equal(render.d.split(' C ').length,3);
 }
});
test('second split and local inverse operation retain original curve and scaled weight-label location',()=>{
 const curve=dragEdgeAnchor(initial(),0,'anchor',{x:23,y:43},frame,false),g0=edgeCurveGeometry(base,curve,frame);
 const a=insertEdgeAnchor(base,curve,frame,at(g0,.71));assert.equal(a.index,1);
 const b=insertEdgeAnchor(base,a.curve,frame,at(g0,.105));assert.equal(b.index,0);
 const c=removeEdgeAnchor(base,b.curve,frame,0),d=removeEdgeAnchor(base,c,frame,1);
 for(const each of [a.curve,b.curve,c,d]){
  const g=edgeCurveGeometry(base,each,frame);for(let j=0;j<=100;j++)near(at(g,j/100),at(g0,j/100));
  near(withEdgeCurve(base,each,frame),at(g0,.5));
 }
 assert.equal(removeEdgeAnchor(base,d,frame,0),undefined);
});
test('Alt changes only the dragged handle; normal drag keeps the current signed angle AND opposite handle length in physical coordinates',()=>{
 const c0=initial(),side=dragEdgeAnchor(c0,0,'in',{x:15,y:39},frame,true);
 assert.deepEqual([c0.points[0].ox,c0.points[0].oy],[side.points[0].ox,side.points[0].oy]);
 const delta={x:-12,y:91},linked=dragEdgeAnchor(side,0,'out',delta,frame,false);
 const props=c=>{
  const p=c.points[0],u=[p.ix*frame.w,p.iy*frame.h],v=[p.ox*frame.w,p.oy*frame.h];
  return [Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]),Math.hypot(...u)];
 };
 const a=props(side),b=props(linked);assert(Math.abs(a[0]-b[0])<1e-7);assert(Math.abs(a[1]-b[1])<1e-4);
 const q=edgeCurveGeometry(base,side,frame).points[0],r=edgeCurveGeometry(base,linked,frame).points[0];
 near(q.anchor,r.anchor);near({x:r.out.x-q.out.x,y:r.out.y-q.out.y},delta);assert(dist(r.in,q.in)>1);
});
test('strict per-curve limits, no malformed nested payloads, no last-edge flag injected into legacy graphs',()=>{
 const curve=initial(),p=curve.points[0],bad=[{...curve,extra:true},{...curve,points:[]},{...curve,sx:Infinity},{...curve,ex:1000.01},
   {...curve,points:[p,p]},{...curve,points:[{...p,t:0}]},{...curve,points:[{...p,t:1}]},{...curve,points:[{...p,foo:42}]},
   {...curve,points:[{...p,iy:null}]},{...curve,points:Array.from({length:65},(_,i)=>({...p,t:(i+1)/68}))}];
 const g=fixture();for(const q of bad){assert.equal(validEdgeCurve(q),false);assert.throws(()=>splitGraphForLibrary({...g,edgeStyles:[{curve:q}]}));}
 const {document}=splitGraphForLibrary(g);assert(document.edgeStyles.every(s=>!Object.hasOwn(s,'curve')));
 g.edgeStyles[0].curve=curve;const split=splitGraphForLibrary({...g,key:'tutorial-id'});
 assert.deepEqual(split.document.edgeStyles[0],g.edgeStyles[0]);assert.deepEqual(restoreTutorialGraph(split.document,split.tutorialFields).edgeStyles[0],g.edgeStyles[0]);
});
test('whole graph translation carries anchor too; canvas height and new-layer insertion transform offsets, not stroke/arrow/text pixels',()=>{
 const g=fixture(),curve=initial();g.edgeStyles[0].curve=curve;
 const before=edgeRoutes(g,screenNodes(g),frame)[0];
 const delta={x:19,y:64},newPts=screenNodes(g).map(v=>({...v,x:v.x+delta.x,y:v.y+delta.y}));
 const after=edgeRoutes(g,newPts,frame)[0];near(after.curvePoints[0].anchor,{x:before.curvePoints[0].anchor.x+delta.x,y:before.curvePoints[0].anchor.y+delta.y});
 const tall=rebaseGraphHeight(g,{width:500,height:500,heightUnits:200});assert.deepEqual(tall.edgeStyles[0],{...g.edgeStyles[0],curve:scaleEdgeCurve(curve,1,.5)});
 const target={type:'diagram',kind:'graph',nodes:[{id:'9',label:'z',x:0,y:0}],edges:[],artboard:{width:500,height:500,heightUnits:200}};
 const result=composeGraphInsertion(target,g,{name:'curve'}),next=result.document;
 const a=next.nodes[1],b=next.nodes[2],sx=(b.x-a.x)/60,sy=(b.y-a.y)/27;
 assert(Math.abs(next.edgeStyles[0].curve.sx-curve.sx*sx)<1e-5);assert(Math.abs(next.edgeStyles[0].curve.ey-curve.ey*sy)<1e-5);
 for(const k of ['color','width','arrowSize','label','labelDx'])assert.equal(next.edgeStyles[0][k],g.edgeStyles[0][k]);
});

test('long edge handles stay smooth all the way into and out of attached vertex outlines',()=>{
 const p=[{x:510,y:80,rx:17,ry:17,precise:true},{x:92,y:275,rx:17,ry:17,precise:true}];
 const g={nodes:[{id:'3'},{id:'4'}],edges:[['3','4']]};
 const size={w:627,h:449},base=edgeRoutes(g,p)[0],a={x:430,y:230};
 const origin={x:(base.startTip.x+base.tip.x)/2,y:(base.startTip.y+base.tip.y)/2};
 const curve={sx:-20,sy:5,ex:20,ey:-5,points:[{t:.5,x:(a.x-origin.x)*100/size.w,y:(a.y-origin.y)*100/size.h,
  ix:148*100/size.w,iy:-118*100/size.h,ox:-184*100/size.w,oy:145*100/size.h}]};
 const render=withEdgeCurve(base,curve,size),geom=edgeCurveGeometry(render,curve,size);
 near(geom.points[0].anchor,a);
 near({x:dist(render.startTip,p[0]),y:dist(render.tip,p[1])},{x:17,y:17});
 assert(dist(render.startTip,base.startTip)>6&&dist(render.tip,base.tip)>3);
 for(const cubic of geom.segments){
  const [start,heel,toe,end]=cubic,chord={x:end.x-start.x,y:end.y-start.y};
  const project=q=>(q.x-start.x)*chord.x+(q.y-start.y)*chord.y;
  for(let i=0;i<100;i++)assert(project(bez(cubic,i/100))<project(bez(cubic,(i+1)/100)));
  assert(Math.abs((heel.x-start.x)*(toe.y-heel.y)-(heel.y-start.y)*(toe.x-heel.x))>.05);
 }
});

test('Ctrl stretches both handles by the same physical distance on a tall board',()=>{
 const c=initial(),x=c.points[0];
 const dx=8,dy=17,n=dragEdgeAnchor(c,0,'out',{x:dx,y:dy},frame,false,true).points[0];
 const measure=(p,k)=>Math.hypot(p[k+'x']*frame.w/100,p[k+'y']*frame.h/100);
 near({x:measure(n,'i')-measure(x,'i'),y:0},{x:measure(n,'o')-measure(x,'o'),y:0});
});
