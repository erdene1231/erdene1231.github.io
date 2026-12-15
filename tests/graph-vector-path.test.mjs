import test from 'node:test';
import assert from 'node:assert/strict';
import {validPathGeometry,togglePathHandles,pathData,pathPreset,pathHandles,movePath,movePathHandle,splitPathSegment,nearestPathSegment,removePathPoint,angleBetweenPathHandles,linkPathPoint,normalizeHandleAngle} from '../graph-vector-path.js';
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

test('close by dragging previews a joined curve, preserves anchor identity and can cancel',()=>{
  const output=[],draft=createPenDraft({paint(){},say(){},add:s=>output.push(s)});
  const anchors=[{x:30,y:25},{x:75,y:50},{x:40,y:75}];
  anchors.forEach((a,i)=>{draft.start(a,a,100,i*1000);draft.up(false,false,a,i*1000+2);});
  const start={x:31,y:25};
  assert.equal(draft.start(start,start,8,5000),true);
  assert.equal(draft.preview().closing,true);
  assert.equal(output.length,0);
  draft.move(start,{x:45,y:30});
  assert.deepEqual(draft.preview().points[0],{...anchors[0],linked:true,ix:16,iy:20,ox:44,oy:30});
  draft.up(true,true,start,5100);
  assert.deepEqual(draft.preview().points,anchors);assert.equal(draft.preview().closing,false);
  // Larger touch hit area targets the existing anchor, not a duplicate.
  assert.equal(draft.start(start,start,14,6000,'touch'),true);
  draft.move(start,{x:45,y:30});draft.up(false,true,start,6100);
  assert.equal(output.length,1);assert.equal(output[0].closed,true);
  assert.equal(output[0].points.length,3);assert.match(pathData(output[0]),/C [^Z]+ 30 25 Z$/);
  assert.equal(angleBetweenPathHandles(output[0].points[0]),180);
});
test('linked handles keep any clockwise angle in viewport coordinates while retaining both lengths',()=>{
  const aspect=2.6,p={x:50,y:50,ox:55,oy:50,ix:46,iy:57};
  const fixed=(angle,a,b,key='out:0')=>{
    const l=linkPathPoint(p,true,8,3,{angle,aspect});
    const doc={type:'path',closed:true,points:[l,{x:65,y:53}]};
    assert.equal(validPathGeometry(doc),true);
    const moved=movePathHandle(doc,key,a,b,aspect).points[0];
    const error=Math.abs(normalizeHandleAngle(angleBetweenPathHandles(moved,aspect)-angle+180)-180);
    assert.ok(error<.00008,{angle,moved,error});
    const prefix=key==='out:0'?'i':'o',len=q=>Math.hypot((q[prefix+'x']-q.x)*aspect,q[prefix+'y']-q.y);
    assert.ok(Math.abs(len(l)-len(moved))<.00001);
    return moved;
  };
  for(const angle of [0,38.14,90,180,225,359.99]){fixed(angle,56,41);fixed(angle,45,57,'in:0');}
  const moved=fixed(38.14,53,60),unlocked=linkPathPoint(moved,false);
  assert.equal(unlocked.handleAngle,38.14);assert.ok(!('linked' in unlocked));
  assert.equal(movePathHandle({points:[unlocked]},'out:0',54,62,aspect,{independent:true}).points[0].ix,unlocked.ix);
  assert.equal(linkPathPoint(unlocked,true,8,3,{aspect}).handleAngle,38.14);
  const bounded=linkPathPoint({...p,x:99.5,y:45,ix:86,iy:45,ox:100,oy:45},true,8,3,{angle:135,aspect});
  const clipped=movePathHandle({points:[bounded]},'in:0',97,68,aspect).points[0];
  assert.ok(Object.values(clipped).filter((_,i)=>i<6).every(Number.isFinite));
  assert.ok(Math.abs(angleBetweenPathHandles(clipped,aspect)-135)<.0002);
  for(const handleAngle of [-1,360,Infinity,'90'])assert.equal(validPathGeometry({points:[{...p,handleAngle},{x:5,y:5}]}),false);
  const doc={type:'diagram',kind:'graph',nodes:[{id:'1',label:'1'}],edges:[],shapes:[{type:'path',points:[moved,p]}]};
  const split=splitGraphForLibrary(doc);assert.equal(restoreTutorialGraph(split.document,split.tutorialFields).shapes[0].points[0].handleAngle,38.14);
});

test('off-midpoint insertion preserves cubic geometry and straight points get two controls',()=>{
  const at=(a,b,t,k)=>{const d=1-t;return d*d*d*a[k]+3*d*d*t*(a['o'+k]??a[k])+3*d*t*t*(b['i'+k]??b[k])+t*t*t*b[k];};
  for(const t of [.007,.17,.73,.98]){
    const [a,b]=shape.points;
    const expected={x:at(a,b,t,'x'),y:at(a,b,t,'y')};
    const hit=nearestPathSegment(shape,expected.x,expected.y,2.7);
    assert.equal(hit.index,0);assert.ok(Math.abs(hit.t-t)<1e-5,hit);
    const result=splitPathSegment(shape,hit.index,hit.t),[l,m,r]=result.points;
    assert.ok(Math.hypot(expected.x-m.x,expected.y-m.y)<.0002);
    for(let i=0;i<=40;i++)for(const key of ['x','y']){
      const v=i/40,actual=v<=hit.t?at(l,m,v/hit.t,key):at(m,r,(v-hit.t)/(1-hit.t),key);
      assert.ok(Math.abs(actual-at(a,b,v,key))<1e-5);
    }
    assert.equal(validPathGeometry(result),true);
    const removed=removePathPoint(result,1);
    assert.equal(removed.points.length,shape.points.length);
    if(t>.01&&t<.95)for(let i=0;i<=40;i++)for(const key of ['x','y'])
      assert.ok(Math.abs(at(a,b,i/40,key)-at(removed.points[0],removed.points[1],i/40,key))<.0001);
  }
  const line={type:'path',points:[{x:8,y:40},{x:98,y:40}]};
  const hit=nearestPathSegment(line,23,43,2);
  const added=splitPathSegment(line,hit.index,hit.t);
  assert.equal(added.points[1].x,23);assert.equal(added.points[1].y,40);
  assert.ok(added.points[1].ix<23&&added.points[1].ox>23);
  assert.deepEqual(removePathPoint(added,1),line);
  assert.equal(removePathPoint(line,1),line);
  assert.equal(splitPathSegment(line,0,0),line);
});
test('Alt changes one control and the next normal drag holds the resulting angle',()=>{
  const aspect=2.3,angle=p=>angleBetweenPathHandles(p,aspect);
  const p={x:50,y:50,ox:57,oy:48,ix:46,iy:57};
  for(const linked of [false,true]){
    const initial=linked?linkPathPoint(p,true,0,0,{aspect,angle:126}):p;
    const a={type:'path',points:[initial,{x:81,y:62}]};
    const alt=movePathHandle(a,'out:0',58,58,aspect,{independent:true}),q=alt.points[0];
    assert.equal(q.ix,initial.ix);assert.equal(q.iy,initial.iy);
    assert.ok(Math.abs(angle(q)-angle(initial))>5);
    const next=movePathHandle(alt,'out:0',52,40,aspect).points[0];
    assert.ok(Math.abs(angle(next)-angle(q))<.00005);
    assert.ok(next.ix!==q.ix&&next.iy!==q.iy);
    const len=v=>Math.hypot((v.ix-v.x)*aspect,v.iy-v.y);
    assert.ok(Math.abs(len(q)-len(next))<.000005);
  }
});

test('convert existing open and closed anchors, including the closing join and board corners',()=>{
 for(const closed of [false,true]){
  const path={type:'path',closed,points:[{x:0,y:0},{x:15,y:30},{x:80,y:10},{x:100,y:100}]};
  for(const [index,anchor] of path.points.entries()){
   const smooth=togglePathHandles(path,index),p=smooth.points[index];
   assert(validPathGeometry(smooth));
   assert.deepEqual([p.x,p.y],[anchor.x,anchor.y]);
   assert(Object.hasOwn(p,'ix')&&Object.hasOwn(p,'ox'));
   assert(p.ix!==p.x||p.iy!==p.y||p.ox!==p.x||p.oy!==p.y);
   assert.deepEqual(togglePathHandles(smooth,index),path);
  }
 }
});

test('path tangent coordinates may leave the board without freeing anchors',()=>{
 const path={type:'path',points:[{x:0,y:20,ix:0,iy:10,ox:0,oy:30,linked:true},{x:60,y:60}]};
 const outside=movePathHandle(path,'out:0',-30,-40);
 assert.equal(outside.points[0].x,0);
 assert.equal(outside.points[0].y,20);
 assert.equal(outside.points[0].ox,-30);
 assert.equal(outside.points[0].oy,-40);
 assert.equal(validPathGeometry(outside),true);
 assert.equal(validPathGeometry({...outside,points:[{...outside.points[0],x:-1},outside.points[1]]}),false);
 assert.equal(validPathGeometry({...outside,points:[{...outside.points[0],ox:-401},outside.points[1]]}),false);
 const moved=movePath(outside,5,5);
 assert.equal(moved.points[0].x,5);
 assert.equal(moved.points[0].ox,-25);
});
