import {artboardDimensions} from './graph-height.js?v=164';
import {nodeGeometry,hasResponsiveNodeGeometry} from './graph-node-geometry.js?v=164';

// Work in screen pixels so that "overlap" means the same thing on a tall phone
// and a wide desktop. Only normalized positions leave the solver.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const angleStep = Math.PI * (3 - Math.sqrt(5));

export function graphPoint(node, index, count) {
  const angle = 2 * Math.PI * index / Math.max(count, 1) - Math.PI / 2;
  return {x: node.x ?? 50 + 38 * Math.cos(angle), y: node.y ?? 50 + 35 * Math.sin(angle)};
}

function orient(a, b, c) {
  return (b.x-a.x) * (c.y-a.y) - (b.y-a.y) * (c.x-a.x);
}
function crossing(p, [a,b], [c,d]) {
  if (a === c || a === d || b === c || b === d) return false;
  return orient(p[a],p[b],p[c]) * orient(p[a],p[b],p[d]) < 0 &&
         orient(p[c],p[d],p[a]) * orient(p[c],p[d],p[b]) < 0;
}
function forCrossings(p, edges, visit) {
  for (let i=0; i<edges.length; ++i)
    for (let j=i+1; j<edges.length; ++j)
      if (crossing(p, edges[i], edges[j])) visit(edges[i], edges[j]);
}

// A bounded, translation-invariant spring layout. No point is attracted to the
// canvas center. Connected free components retain their own centroid unless
// constrained by a pin, nearby collision or a wall. Releasing a drag does not
// return to a historical origin: the component's new center is its anchor.
// Positions are solved in physical pixels, and only 0–100 coordinates leave
// the solver (also on tall artboards).
export function createForceLayout(graph, width=800, height=480, {geometric=true,restLength}={}) {
  const {nodes}=graph,n=nodes.length;
  const w=Number.isFinite(width)&&width>0?width:800,h=Number.isFinite(height)&&height>0?height:480;
  const p=nodes.map((node,i)=>{const at=graphPoint(node,i,n);return {x:at.x*w/100,y:at.y*h/100};});
  const velocity=p.map(()=>({x:0,y:0})),force=p.map(()=>({x:0,y:0}));
  const pins=new Map(),index=new Map(nodes.map((v,i)=>[v.id,i]));
  const explicitPins=new Map(nodes.flatMap((v,i)=>v.fixed===true?[[v.id,graphPoint(v,i,n)]]:[]));
  const native=graph.artboard&&artboardDimensions(graph.artboard);
  const scale=native?Math.min(w/native.width,h/native.height):1;
  const boxes=nodes.map(node=>native||hasResponsiveNodeGeometry(node)?nodeGeometry(node):null);
  const radius=nodes.map(({label=''},i)=>boxes[i]?boxes[i].rx*scale:Math.max(18,10+Math.min(14,[...label].length)*3.6));
  const vertical=boxes.map(b=>b?b.ry*scale:18);
  // Parallel/reverse edges share one spring; loops do not attract their own vertex.
  const seen=new Set(),edges=[],adj=nodes.map(()=>[]);
  for(const [from,to] of graph.edges||[]){
    let a=index.get(from),b=index.get(to);
    if(a===undefined||b===undefined||a===b)continue;
    if(a>b)[a,b]=[b,a];
    const key=a*n+b;if(seen.has(key))continue;seen.add(key);
    edges.push([a,b]);adj[a].push(b);adj[b].push(a);
  }
  const component=Array(n).fill(-1),groups=[];
  for(let i=0;i<n;++i){
    if(component[i]!==-1)continue;
    const id=groups.length,group=[i];groups.push(group);component[i]=id;
    for(let k=0;k<group.length;++k)for(const j of adj[group[k]])if(component[j]===-1){component[j]=id;group.push(j);}
  }
  // Edge rest length depends on its own component and the available board
  // width, not the height of a very long board or remote components.
  const maxRest=Math.min(178,w*.40,h*.80),minRest=Math.min(72,maxRest);
  const targets=groups.map(g=>Number.isFinite(restLength)&&restLength>0?restLength:clamp(Math.sqrt(w*h/g.length)*.92,minRest,maxRest));
  const cap=Math.max(1,Math.min(18,maxRest*.16)),external=new Set();
  const push=(i,x,y)=>{force[i].x+=x;force[i].y+=y;};
  const markExternal=(i,j)=>{if(component[i]!==component[j]){external.add(component[i]);external.add(component[j]);}};
  const direction=(dx,dy,d,i,j)=>{
    if(d>1e-7)return {x:dx/d,y:dy/d};
    const angle=(1+i*257+j)*angleStep;return {x:Math.cos(angle),y:Math.sin(angle)};
  };
  const clearance=(i,j,ux,uy)=>{
    const padding=seen.has(i*n+j)?16:24;
    const horizontal=radius[i]+radius[j]+padding,verticalGap=vertical[i]+vertical[j]+padding;
    return 1/Math.hypot(ux/horizontal,uy/verticalGap);
  };
  function rest(a,b){return Math.max(targets[component[a]],Math.max(radius[a]+radius[b],vertical[a]+vertical[b])+18);}
  // Local, finite-range collisions (including vertex/edge clearance) instead
  // of unbounded inverse-distance repulsion. A remote disconnected component
  // receives no force even when two vertices are dragged together elsewhere.
  function energy(points,applyForces=false){
    let score=0;
    for(let i=0;i<n;++i)for(let j=i+1;j<n;++j){
      const dx=points[j].x-points[i].x,dy=points[j].y-points[i].y,d=Math.hypot(dx,dy);
      const u=direction(dx,dy,d,i,j),gap=clearance(i,j,u.x,u.y),overlap=Math.max(0,gap-d);
      if(!overlap)continue;
      score+=125*(overlap/gap)**2;
      if(applyForces){
        const s=Math.min(cap,overlap*.72);
        push(i,-u.x*s,-u.y*s);push(j,u.x*s,u.y*s);markExternal(i,j);
      }
    }
    for(const [a,b] of edges){
      const dx=points[b].x-points[a].x,dy=points[b].y-points[a].y,d2=dx*dx+dy*dy,d=Math.sqrt(d2);
      const target=rest(a,b),u=direction(dx,dy,d,a,b);
      score+=4*((d-target)/target)**2;
      if(applyForces){
        const strength=clamp((d-target)*.16,-cap,cap);
        push(a,strength*u.x,strength*u.y);push(b,-strength*u.x,-strength*u.y);
      }
      if(d<1e-7)continue;
      for(let i=0;i<n;++i){
        if(i===a||i===b)continue;
        const rx=points[i].x-points[a].x,ry=points[i].y-points[a].y,t=(rx*dx+ry*dy)/d2;
        if(t<=0||t>=1)continue;
        const ex=rx-t*dx,ey=ry-t*dy,away=Math.hypot(ex,ey);
        const side=(i+a+b)%2?1:-1,ux=away>1e-7?ex/away:-dy/d*side,uy=away>1e-7?ey/away:dx/d*side;
        const gap=1/Math.hypot(ux/(radius[i]+11),uy/(vertical[i]+11)),overlap=Math.max(0,gap-away);
        if(!overlap)continue;
        score+=60*(overlap/gap)**2;
        if(applyForces){
          const s=Math.min(cap*.6,overlap*.45);
          push(i,ux*s,uy*s);push(a,-(1-t)*ux*s,-(1-t)*uy*s);push(b,-t*ux*s,-t*uy*s);markExternal(i,a);
        }
      }
    }
    if(!applyForces)forCrossings(points,edges,()=>{score+=24;});
    return score;
  }
  function applyPins(positions){
    // Explicit position overrides are supplied anew each step. On release the
    // previous drag velocity is already zero, so there is no impulse or snap.
    pins.clear();
    for(const [id,at] of new Map([...explicitPins,...positions])){
      const i=index.get(id);if(i===undefined)continue;
      pins.set(i,at);p[i].x=at.x*w/100;p[i].y=at.y*h/100;
      velocity[i].x=velocity[i].y=0;
    }
  }
  function step(positions=new Map(),heat=1){
    applyPins(positions);if(n<2)return;
    heat=clamp(Number.isFinite(heat)?heat:1,0,1);
    external.clear();force.forEach(f=>{f.x=f.y=0;});energy(p,true);
    for(let i=0;i<n;++i){
      if(pins.has(i))continue;
      const f=force[i],v=velocity[i];
      v.x=(v.x+.42*heat*f.x)*.65;v.y=(v.y+.42*heat*f.y)*.65;
    }
    for(const [id,group] of groups.entries()){
      const free=group.filter(i=>!pins.has(i));if(!free.length)continue;
      // A free component's own current centroid acts as its local anchor. Only
      // remove numerical drift, never translate its absolute position or undo
      // a nearby cross-component collision. A pin lets the component follow it.
      if(free.length===group.length&&!external.has(id)){
        const mean=free.reduce((sum,i)=>({x:sum.x+velocity[i].x/free.length,y:sum.y+velocity[i].y/free.length}),{x:0,y:0});
        for(const i of free){velocity[i].x-=mean.x;velocity[i].y-=mean.y;}
      }
      const maxStep=Math.min(12,targets[id]*.12,1+11*heat),fastest=Math.max(.0001,...free.map(i=>Math.hypot(velocity[i].x,velocity[i].y)));
      const factor=Math.min(1,maxStep/fastest);
      for(const i of free){
        const v=velocity[i];v.x*=factor;v.y*=factor;
        const x=p[i].x+v.x,y=p[i].y+v.y;
        p[i].x=clamp(x,0,w);p[i].y=clamp(y,0,h);
        if(p[i].x!==x)v.x=0;if(p[i].y!==y)v.y=0;
      }
    }
  }
  function uncross(){
    // Only compare swaps of floating vertices in the *same* connected
    // component. This cannot translate it or reposition a disconnected graph.
    // Studio interpolates the chosen result rather than jumping to it.
    const best=p.map(pt=>({...pt})),pairs=[],used=new Set();
    forCrossings(best,edges,([a,b],[c,d])=>{
      for(const i of [a,b])for(const j of [c,d]){
        const key=Math.min(i,j)*n+Math.max(i,j);
        if(pairs.length<12&&component[i]===component[j]&&!pins.has(i)&&!pins.has(j)&&!used.has(key)){
          pairs.push([i,j]);used.add(key);
        }
      }
    });
    let value=energy(best),choice=null;
    for(const [i,j] of pairs){
      [best[i],best[j]]=[best[j],best[i]];
      const v=energy(best);if(v<value-1e-6){value=v;choice=[i,j];}
      [best[i],best[j]]=[best[j],best[i]];
    }
    if(!choice)return null;
    const [i,j]=choice;[best[i],best[j]]=[best[j],best[i]];
    return best;
  }
  function settledTarget(){
    // Never introduce a geometry guide with an absolute canvas anchor. For a
    // small graph, a bounded local uncrossing is optional; larger graphs and
    // live drags keep their physical result.
    return read(geometric&&n>1&&!pins.size?uncross()||p:p);
  }
  function read(points=p){return points.map(({x,y},i)=>pins.has(i)?{...pins.get(i)}:{x:clamp(100*x/w,0,100),y:clamp(100*y/h,0,100)});}
  return {step,read:()=>read(),settledTarget};
}

// Used by deterministic layout tests and nonanimated consumers.
export function settleGraph(graph,width=800,height=480,pinnedId=null){
  const sim=createForceLayout(graph,width,height),pins=new Map();
  const ids=pinnedId instanceof Set?pinnedId:new Set([pinnedId]);
  graph.nodes.forEach((n,i)=>{if(n.fixed||ids.has(n.id))pins.set(n.id,graphPoint(n,i,graph.nodes.length));});
  for(let i=0;i<100;i++)sim.step(pins,Math.max(.40,1-i/130));
  return sim.settledTarget();
}

// Teaching layouts produce positions only; never reverse an edge or reorder the
// source arrays (per-edge styles and tutorial highlights are indexed by them).
export function teachingLayout(graph, kind, width, height, rootId) {
  const {nodes,edges}=graph, n=nodes.length;
  if(n===0)return [];
  if(n===1)return [{x:50,y:50}];
  const rounded=(x,y)=>({x:Math.round(clamp(x,5,95)*100)/100,y:Math.round(clamp(y,5,95)*100)/100});
  if(kind==='circle'){
    const w=width>0?width:800,h=height>0?height:480,r=.37*Math.min(w,h);
    return nodes.map((_,i)=>{
      const a=i*2*Math.PI/n-Math.PI/2;
      return rounded(50+100*r/w*Math.cos(a),50+100*r/h*Math.sin(a));
    });
  }
  if(kind!=='tree')throw new Error('Unknown graph layout');
  // A BFS spanning forest gives every vertex a level even on cyclic,
  // disconnected or mixed-direction input. All original edges remain drawn.
  const index=new Map(nodes.map((v,i)=>[v.id,i])),adj=nodes.map(()=>new Set());
  for(const [a,b] of edges){const i=index.get(a),j=index.get(b);if(i!==j&&i!==undefined&&j!==undefined){adj[i].add(j);adj[j].add(i);}}
  const order=nodes.map((_,i)=>i),root=index.get(rootId);
  if(root!==undefined)order.unshift(root);
  const children=nodes.map(()=>[]),level=nodes.map(()=>-1),slots=[],xs=Array(n);
  let maxDepth=0;
  for(const start of order){
    if(level[start]!==-1)continue;
    const queue=[start];level[start]=0;
    for(let k=0;k<queue.length;k++){
      const p=queue[k];
      for(const u of adj[p]){
        if(level[u]!==-1)continue;
        level[u]=level[p]+1;maxDepth=Math.max(maxDepth,level[u]);
        children[p].push(u);queue.push(u);
      }
    }
    // Rank leaves left to right; center each parent over its outer children.
    const place=v=>{
      const kids=children[v];
      if(!kids.length){xs[v]=slots.length;slots.push(v);return;}
      kids.forEach(place);xs[v]=(xs[kids[0]]+xs[kids.at(-1)])/2;
    };
    if(slots.length)slots.push(null);
    place(start);
  }
  return xs.map((x,i)=>rounded(slots.length===1?50:10+80*x/(slots.length-1),maxDepth?12+76*level[i]/maxDepth:50));
}

// Isolate a topology before the solver computes springs or collisions. Keep
// the locations shown on the full canvas even for legacy implicit positions.
export function createLayerForceLayout(graph,scope,width,height,options){
  const indices=new Map(graph.nodes.map((n,i)=>[n.id,i]));
  const nodes=scope.nodes.map(n=>({...n,...graphPoint(n,indices.get(n.id),graph.nodes.length)}));
  const edgeLength=scope.forceLength;
  const restLength=Number.isFinite(edgeLength)&&edgeLength>=1&&edgeLength<=100?width*edgeLength/100:undefined;
  return createForceLayout({nodes,artboard:graph.artboard,edges:scope.edges.map(({u,v})=>[u,v])},width,height,{...options,restLength});
}
