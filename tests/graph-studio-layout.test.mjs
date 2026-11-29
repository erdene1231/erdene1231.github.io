import {test} from 'node:test';
import assert from 'node:assert/strict';
import {graphPoint,settleGraph,createForceLayout} from '../graph-studio-layout.js';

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
