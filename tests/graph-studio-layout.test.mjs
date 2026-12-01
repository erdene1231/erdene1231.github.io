import {test} from 'node:test';
import assert from 'node:assert/strict';
import {graphPoint,settleGraph,createForceLayout,createLayerForceLayout} from '../graph-studio-layout.js';

const fixture = (points, links=[])=>({
  nodes:points.map(([x,y],i)=>({id:String(i+1),label:'V'+i,x,y})),
  edges:links.map(([a,b])=>[String(a),String(b)])
});
const orient=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function crosses([a,b,c,d]) {
  return orient(a,b,c)*orient(a,b,d)<0 && orient(c,d,a)*orient(c,d,b)<0;
}
function separation(p,width=800,height=480) {
  return Math.min(...p.flatMap((a,i)=>p.slice(i+1).map(b=>Math.hypot((a.x-b.x)*width/100,(a.y-b.y)*height/100))));
}
function edgeDistance(p, a, b) {
  const dx=b.x-a.x, dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));
  return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}

test('native radial defaults respect independently specified axes',()=>{
  assert.deepEqual(graphPoint({x:17},0,4),{x:17,y:15});
  assert.deepEqual(graphPoint({y:22},1,4),{x:88,y:22});
  assert.deepEqual(settleGraph({nodes:[],edges:[]}),[]);
  assert.deepEqual(settleGraph(fixture([[42,66]])),[{x:42,y:66}]);
});
test('coincident vertices separate deterministically without moving the pin or changing topology',()=>{
  const g=fixture(Array.from({length:8},()=>[43.125,51.75]),[[1,2],[2,3],[2,2],[3,2],[3,4],[4,5],[5,6],[6,7],[7,8]]);
  const original=structuredClone(g), p=settleGraph(g,800,480,'2');
  assert.deepEqual(p[1],{x:43.125,y:51.75});
  assert.ok(separation(p)>45,`gap: ${separation(p)} px`);
  assert.deepEqual(g,original);
  assert.deepEqual(settleGraph(g,800,480,'2'),p);
});
test('uncrosses crossed links in a drawn four-cycle',()=>{
  const g=fixture([[20,20],[80,80],[80,20],[20,80]],[[1,2],[3,4],[1,3],[2,4]]);
  assert.ok(crosses(g.nodes));
  const p=settleGraph(g,720,440);
  assert.equal(crosses(p),false);
  assert.equal(crosses([p[0],p[2],p[1],p[3]]),false);
});
test('moves an unrelated node off the interior of an edge',()=>{
  const g=fixture([[25,50],[75,50],[50,50]],[[1,2]]);
  const p=settleGraph(g,800,480,'1').map(({x,y})=>({x:x*8,y:y*4.8}));
  assert.ok(edgeDistance(p[2],p[0],p[1])>25);
});
test('bounds normalized points and finishes at the document limit, including on mobile',()=>{
  const g=fixture(Array.from({length:30},(_,i)=>[i%2?5:95,50]),[]);
  for (let i=0; i<30 && g.edges.length<100; ++i)
    for (let j=i+1;j<30 && g.edges.length<100; ++j) g.edges.push([String(i+1),String(j+1)]);
  const start=performance.now();
  for (const [w,h] of [[320,390],[800,480],[0,0]]) {
    const p=settleGraph(g,w,h);
    assert.ok(p.length===30 && p.every(({x,y})=>x>=0&&x<=100&&y>=0&&y<=100));
  }
  assert.ok(performance.now()-start<4000, 'bounded relaxation for maximum 30/100 inputs');
});

test('force preserves all pinned positions during group moves',()=>{
  const graph={nodes:[
    {id:'a',label:'A',x:40,y:40},{id:'b',label:'B',x:60,y:60},
    {id:'c',label:'C',x:40,y:40}],edges:[['a','c'],['b','c']]};
  const out=settleGraph(graph,650,440,new Set(['a','b']));
  assert.deepEqual(out[0],{x:40,y:40});
  assert.deepEqual(out[1],{x:60,y:60});
  assert.notDeepEqual(out[2],{x:40,y:40});
});

test('circle uses equal pixel radii on wide and tall canvases, even at the native 30-node limit',async()=>{
  const {teachingLayout}=await import('../graph-studio-layout.js');
  for(const [w,h] of [[1030,480],[320,510]]){
    const graph=fixture(Array.from({length:30},()=>[10,20]));
    const result=teachingLayout(graph,'circle',w,h);
    assert.equal(new Set(result.map(p=>p.x+','+p.y)).size,30);
    for(const p of result){
      assert.ok(p.x>=5&&p.x<=95&&p.y>=5&&p.y<=95);
      assert.ok(Math.abs(Math.hypot((p.x-50)*w/100,(p.y-50)*h/100)-.37*Math.min(w,h))<.07);
    }
  }
});

test('BFS tree layout follows the selected root across a cycle, isolates components and preserves styled topology',async()=>{
  const {teachingLayout}=await import('../graph-studio-layout.js');
  const graph={...fixture(Array.from({length:7},()=>[10,20]),[[1,2],[2,3],[3,1],[3,3],[3,4],[5,6],[2,1]]),
    directed:true,edgeStyles:[{direction:'both',label:'w'}],highlights:['2']};
  const old=structuredClone(graph),r=teachingLayout(graph,'tree',900,500,'2');
  assert.equal(r[1].y,12);
  assert.ok(r[0].y===r[2].y&&r[0].y>r[1].y&&r[3].y>r[2].y);
  assert.ok(r[4].x>Math.max(...r.slice(0,4).map(p=>p.x))&&r[6].x>r[5].x);
  assert.deepEqual(graph,old);
  assert.deepEqual(r,teachingLayout(graph,'tree',0,0,'2'));
  assert.equal(new Set(r.map(p=>p.x+','+p.y)).size,7);
  assert.deepEqual(teachingLayout(fixture([[8,9]]),'tree',1,2),[{x:50,y:50}]);
});

test('animated force separates vertices frame by frame and follows live 0/100 pins',()=>{
  const g=fixture([[50,50],[50,50],[50,50],[50,50]],[[1,2],[1,1],[2,1],[2,3],[3,4]]);
  const a=createForceLayout(g,420,360);
  const init=a.read(),pins=new Map([['1',{x:0,y:100}]]);
  for(let i=0;i<8;i++)a.step(pins,.8);
  const moving=a.read();
  assert.deepEqual(moving[0],{x:0,y:100});
  assert.ok(moving.slice(1).some((p,i)=>Math.hypot(p.x-init[i+1].x,p.y-init[i+1].y)>2));
  const closest=separation(moving,420,360);
  assert.ok(closest>24, `visible separation before cooling: ${closest.toFixed(1)}px`);
  pins.set('1',{x:100,y:0});
  a.step(pins);
  assert.deepEqual(a.read()[0],{x:100,y:0});
  assert.deepEqual(g.nodes[0],{id:'1',label:'V0',x:50,y:50});
});

const centroid=points=>Object.fromEntries(['x','y'].map(k=>[
  k,points.reduce((sum,p)=>sum+p[k],0)/points.length,
]));
const pixelGap=(a,b,w,h)=>Math.hypot((a.x-b.x)*w/100,(a.y-b.y)*h/100);
const edgeLengths=(graph,points,w,h)=>{
  const idx=new Map(graph.nodes.map((n,i)=>[n.id,i]));
  return graph.edges.map(([a,b])=>pixelGap(points[idx.get(a)],points[idx.get(b)],w,h));
};
function countCrossings(graph,points){
  const idx=new Map(graph.nodes.map((n,i)=>[n.id,i]));
  return graph.edges.reduce((sum,edge,i)=>sum+graph.edges.slice(i+1).filter(other=>{
    const keys=[...edge,...other];
    return new Set(keys).size===4&&crosses(keys.map(id=>points[idx.get(id)]));
  }).length,0);
}

test('Force lays out a crossed cycle near its own centroid instead of the canvas center',()=>{
  const g=fixture([[14,18],[25,60],[21,34],[65,67],[16,18]],[[1,4],[4,2],[2,5],[5,3],[3,1]]);
  for(const [w,h] of [[860,390],[390,660]]){
    const before=centroid(g.nodes),p=settleGraph(g,w,h),mid=centroid(p);
    assert.ok(pixelGap(before,mid,w,h)<2,JSON.stringify({before,mid}));
    assert.ok(separation(p,w,h)>45);
    assert.ok(countCrossings(g,p)<=countCrossings(g,g.nodes));
    assert.deepEqual(settleGraph(g,w,h),p);
  }
});

test('Force settles an explicitly fixed star leaf, without sending the star to the canvas center',()=>{
  const g=fixture([[13,13],[61,27],[30,24],[26,34],[20,56],[16,24]],[[1,2],[1,3],[1,4],[1,5],[1,6]]);
  g.nodes[1].fixed=true;
  const w=860,h=390,p=settleGraph(g,w,h),mid=centroid(p),lengths=edgeLengths(g,p,w,h);
  assert.deepEqual(p[1],{x:61,y:27});
  assert.ok(Math.hypot(mid.x-50,mid.y-50)>6);
  assert.ok(Math.max(...lengths)/Math.min(...lengths)<1.1,JSON.stringify(lengths));
  assert.ok(separation(p,w,h)>45);
});

test('Force preserves the asymmetric rooted tree’s center on wide and phone canvases, subject to boundaries',()=>{
  const g=fixture([[38,53],[31,16],[17,40],[47,35],[46,66],[24,61],[34,64],[62,47],[67,75],[45,80],[32,87],[57,88],[54,73]],
    [[2,3],[2,1],[1,7],[7,6],[2,4],[4,5],[5,10],[10,11],[4,8],[8,9],[9,12],[12,13]]);
  g.nodes[1].annotation='Үндэс';const original=structuredClone(g);
  for(const [w,h] of [[860,390],[348,326]]){
    const p=settleGraph(g,w,h),mid=centroid(p),length=edgeLengths(g,p,w,h);
    assert.ok(pixelGap(mid,centroid(g.nodes),w,h)<3);
    assert.ok(countCrossings(g,p)<=countCrossings(g,g.nodes));
    assert.ok(Math.max(...length)/Math.min(...length)<1.40);
    assert.ok(separation(p,w,h)>45);
  }
  const p=settleGraph(g,860,390,'2');
  assert.deepEqual(p[1],{x:31,y:16});
  assert.deepEqual(g,original);
});

test('Force moves connected vertices smoothly, keeps clear generic drawings non-crossing and component center local',()=>{
  const quad=fixture([[12,20],[76,22],[40,84],[43,42]],[[1,2],[2,3],[3,1],[1,4],[2,4],[3,4]]);
  const q=settleGraph(quad,860,450);
  assert.ok(pixelGap(centroid(q),centroid(quad.nodes),860,450)<3);
  assert.equal(countCrossings(quad,q),0);
});

test('Force holds off-center equilibrium, follows an explicit or temporary pin, isolates remote components and respects 50/100/1000 heights',()=>{
  for(const units of [50,100,1000]){
    const w=480,h=w*units/100,rest=178,dx=100*rest/w;
    const g=fixture([[14,20],[14+dx,20],[14,85],[14+dx,85]],[[1,2],[3,4]]);
    g.artboard={width:800,height:480,heightUnits:units};
    const a=createForceLayout(g,w,h,{geometric:false}),before=a.read();
    const err=(u,v)=>pixelGap(u,v,w,h);
    for(let i=0;i<120;i++)a.step();
    assert.ok(a.read().every((p,i)=>err(p,before[i])<1e-6),`off-center drift ${units}`);
    // Hold vertex 1 near vertex 2; the neighbor must respond, with bounded
    // per-step movement, without ejecting the independent distant component.
    const held={x:before[1].x-2,y:before[1].y},pins=new Map([['1',held]]);
    for(let i=0;i<12;i++){
      const prior=a.read();a.step(pins);
      const now=a.read();assert.deepEqual(now[0],held);
      assert.ok(now.slice(1).every((p,j)=>err(p,prior[j+1])<=12+1e-8));
    }
    const dragged=a.read();
    assert.ok(err(dragged[1],before[1])>12);
    assert.ok(dragged.slice(2).every((p,j)=>err(p,before[j+2])<1e-6));
    // Release the temporary hold. No lasting pin, no motion to the original
    // center; both floating endpoints seek a natural edge spacing.
    for(let i=0;i<120;i++)a.step();
    const released=a.read();assert.ok(err(released[0],held)>1);
    assert.ok(Math.abs(err(released[0],released[1])-rest)<1);
    assert.ok(released.every(p=>p.x>=0&&p.x<=100&&p.y>=0&&p.y<=100));
    assert.ok(released.slice(2).every((p,j)=>err(p,before[j+2])<1e-6));
    const finalCenter=centroid(released.slice(0,2));
    for(let i=0;i<60;i++)a.step();
    assert.ok(err(finalCenter,centroid(a.read().slice(0,2)))<1e-6);
    // A saved lock is honored even without live pins from a caller.
    g.nodes[0].fixed=true;const persisted=createForceLayout(g,w,h);
    for(let i=0;i<80;i++)persisted.step();
    assert.deepEqual(persisted.read()[0],{x:14,y:20});
  }
});

test('Force no longer propels a floating neighbor or disconnected vertex across an 800×480 board',()=>{
  const w=800,h=480,g=fixture([[12,18],[24,18],[82,76]],[[1,2]]);
  const pins=new Map([['1',{x:12,y:18}]]),sim=createForceLayout(g,w,h,{geometric:false});
  for(let i=0;i<100;i++)sim.step(pins);
  const p=sim.read();
  assert.deepEqual(p[0],{x:12,y:18});assert.ok(Math.abs(pixelGap(p[0],p[1],w,h)-178)<1);
  assert.ok(p[1].x<40&&Math.abs(p[1].y-18)<.001);
  assert.deepEqual(p[2],{x:82,y:76});
  for(const gap of [5,.125]){ // 40px then 1px between two locked vertices
    pins.set('2',{x:12+gap,y:18});
    for(let i=0;i<100;i++)sim.step(pins);
    assert.deepEqual(sim.read(),[{x:12,y:18},{x:12+gap,y:18},{x:82,y:76}]);
  }
});

test('Force respects multiple pinned coordinates, even exactly on the frame edges',()=>{
  const g=fixture([[0,100],[41,20],[100,0],[38,87]],[[1,2],[2,3],[3,4],[4,1]]);
  const p=settleGraph(g,400,340,new Set(['1','3']));
  assert.deepEqual(p[0],{x:0,y:100});
  assert.deepEqual(p[2],{x:100,y:0});
});

test('a layer force run ignores coincident vertices and edges belonging to other layers',()=>{
  const own=fixture([[21,50],[70,50],[47,80]],[[1,2],[2,3]]);
  const scope={nodes:own.nodes,edges:own.edges.map(([u,v])=>({u,v}))};
  const extra={nodes:[...own.nodes,{id:'x',label:'X',x:21,y:50,size:100},{id:'y',label:'Y',x:46,y:50,size:120}],
    edges:[...own.edges,['x','y'],['x','2']]};
  const one=createLayerForceLayout(own,scope,800,550),two=createLayerForceLayout(extra,scope,800,550);
  const before=structuredClone(extra);
  const pins=new Map([['1',{x:28,y:51}]]);
  for(let i=0;i<75;i++){one.step(pins);two.step(pins);}
  assert.deepEqual(one.read(),two.read());
  assert.deepEqual(one.settledTarget(),two.settledTarget());
  assert.deepEqual(extra,before);
});

test('a custom target is expressed in units of the artboard width, not viewport pixels',()=>{
 const model=fixture([[25,50],[75,50]],[[1,2]]);
 const scope={nodes:model.nodes,edges:[{u:'1',v:'2'}]};
 const run=(forceLength,width)=>{
  const sim=createLayerForceLayout(model,{...scope,forceLength},width,width*.75,{geometric:false});
  for(let i=0;i<165;i++)sim.step();
  const [a,b]=sim.read();return Math.hypot(b.x-a.x,(b.y-a.y)*.75);
 };
 for(const width of [420,850]){
  const a=run(24,width),b=run(57,width);
  assert(Math.abs(a-24)<.5,a);assert(Math.abs(b-57)<.5,b);
 }
});
