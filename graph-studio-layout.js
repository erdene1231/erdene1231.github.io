import {artboardDimensions} from './graph-height.js?v=150';
import {nodeGeometry,hasResponsiveNodeGeometry} from './graph-node-geometry.js?v=149';
import {preferredForceShape} from './graph-force-shapes.js?v=111';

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

// Live spring/repulsion dynamics authored for the Studio. Coordinates are
// evaluated in screen pixels, but all externally visible positions stay 0–100.
export function createForceLayout(graph, width=800, height=480, {geometric=true}={}) {
  const {nodes} = graph, n = nodes.length;
  const initial=nodes.map((node,i)=>graphPoint(node,i,n));
  const w=Number.isFinite(width)&&width>0?width:800;
  const h=Number.isFinite(height)&&height>0?height:480;
  const p=initial.map(({x,y})=>({x:x*w/100,y:y*h/100}));
  const pins=new Map(),velocity=p.map(()=>({x:0,y:0}));
  const source=p.map(pt=>({...pt}));
  let guide=null,guideKey;
  const native=graph.artboard&&artboardDimensions(graph.artboard);
  const scale=native?Math.min(w/native.width,h/native.height):1;
  const boxes=nodes.map(n=>hasResponsiveNodeGeometry(n)?nodeGeometry(n):null);
  const vertical=boxes.map(b=>b?b.ry*scale:18);
  const radius=nodes.map(({label=''},i)=>boxes[i]?Math.max(boxes[i].rx,boxes[i].ry)*scale:Math.max(18,10+Math.min(14,[...label].length)*3.6));
  const index = new Map(nodes.map((v,i)=>[v.id,i]));
  // Parallel/reverse edges share one attraction; loops need no spring.
  const seen = new Set(), edges = [];
  for (const [from,to] of graph.edges || []) {
    let a = index.get(from), b = index.get(to);
    if (a === undefined || b === undefined || a === b) continue;
    if (a>b) [a,b] = [b,a];
    const key = a*n+b;
    if (!seen.has(key)) {seen.add(key); edges.push([a,b]);}
  }
  const target = clamp(Math.sqrt(w*h/n)*0.92, 72, 178);
  const force = p.map(()=>({x:0, y:0}));
  function push(i, x, y) { force[i].x += x; force[i].y += y; }
  const copy = ps=>ps.map(v=>({...v}));
  // Penalize actual collisions above edge length aesthetics. Endpoints outside
  // a segment's projection are already covered by the node-node constraint.
  function energy(points, applyForces=false) {
    let score = 0;
    for (let i=0; i<n; ++i) {
      for (let j=i+1; j<n; ++j) {
        const a=points[i], b=points[j], dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy);
        const gap = radius[i]+radius[j]+12, overlap = Math.max(0, 1-d/gap);
        score += 125*overlap*overlap;
        if (applyForces) {
          // Deterministic separation even if two centers are exactly identical.
          const angle=(1+i*n+j)*angleStep;
          const ux=d>1e-6?dx/d:Math.cos(angle), uy=d>1e-6?dy/d:Math.sin(angle);
          const strength=0.045*target*target/Math.max(d,7) + gap*overlap*0.48;
          push(i,-ux*strength,-uy*strength); push(j,ux*strength,uy*strength);
        }
      }
    }
    for (const [a,b] of edges) {
      const dx=points[b].x-points[a].x, dy=points[b].y-points[a].y;
      const d2=dx*dx+dy*dy, d=Math.sqrt(d2);
      score += 0.7*Math.abs(d-target)/target;
      if (d<1e-6) continue;
      if (applyForces) {
        const s=0.115*(d-target)/d;
        push(a,s*dx,s*dy); push(b,-s*dx,-s*dy);
      }
      for (let i=0; i<n; ++i) {
        if (i===a || i===b) continue;
        const rx=points[i].x-points[a].x, ry=points[i].y-points[a].y;
        const t=(rx*dx+ry*dy)/d2;
        if (t<=0 || t>=1) continue;
        const ex=rx-t*dx, ey=ry-t*dy, clearance=radius[i]+11;
        const away=Math.hypot(ex,ey);
        if (away>=clearance) continue;
        const intrusion=1-away/clearance;
        score += 60*intrusion*intrusion;
        if (applyForces) {
          const side=(i+a+b)%2 ? 1 : -1;
          const ux=away>1e-6?ex/away:-dy/d*side, uy=away>1e-6?ey/away:dx/d*side;
          const s=clearance*intrusion*0.38;
          push(i,ux*s,uy*s); push(a,-(1-t)*ux*s,-(1-t)*uy*s); push(b,-t*ux*s,-t*uy*s);
        }
      }
    }
    if (!applyForces) forCrossings(points,edges,()=>{score+=24;});
    return score;
  }
  function center(points){
    const xs=points.map(v=>v.x),ys=points.map(v=>v.y);
    return {x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2};
  }
  function crosses(points){let count=0;forCrossings(points,edges,()=>count++);return count;}
  function clutter(points){
    let score=0;
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      const a=points[i],b=points[j];
      const gap=Math.hypot((a.x-b.x)/(radius[i]+radius[j]+8),(a.y-b.y)/(vertical[i]+vertical[j]+7));
      score+=Math.max(0,1-gap)**2;
    }
    return score;
  }
  function retarget(){
    if(!geometric)return;
    const key=JSON.stringify([...pins.entries()]);
    if(key===guideKey)return;
    guideKey=key;
    const pinned=new Map([...pins].map(([i,pt])=>[i,{x:pt.x*w/100,y:pt.y*h/100}]));
    const candidate=preferredForceShape(nodes,edges,source,pinned,w,h,radius,target);
    const box=candidate&&center(candidate);
    const offCenter=box&&Math.hypot(box.x/w-.5,box.y/h-.5);
    guide=candidate&&(!pins.size||offCenter<.14)&&crosses(candidate)<=crosses(p)&&clutter(candidate)<=Math.max(.12,clutter(p)*.82)?candidate:null;
  }
  function applyPins(positions){
    // The caller provides current drag targets; they bypass all walls and
    // rounding, including exact 0/100 positions from imported documents.
    pins.clear();
    for(const [id,pt] of positions){
      const i=index.get(id);if(i===undefined)continue;
      pins.set(i,pt);p[i].x=pt.x*w/100;p[i].y=pt.y*h/100;
      velocity[i].x=velocity[i].y=0;
    }
  }
  function step(positions,heat=1){
    applyPins(positions);
    if(n<2)return;
    retarget();
    const box=center(p),boxFactor=pins.size<2 ? .03 : .012;
    for(let i=0;i<n;i++){
      force[i].x=(w*.5-p[i].x)*.024+(w*.5-box.x)*boxFactor;
      force[i].y=(h*.5-p[i].y)*.024+(h*.5-box.y)*boxFactor;
    }
    energy(p,true);
    const maxStep=Math.min(target*.17,1+16*heat);
    for(let i=0;i<n;i++){
      if(pins.has(i))continue;
      const f=force[i],v=velocity[i];
      if(guide){
        // Preserve the live physical response while leaning toward a geometric
        // equilibrium. Finish the last few pixels in the existing easing phase.
        f.x=f.x*.27+(guide[i].x-p[i].x)*.32;
        f.y=f.y*.27+(guide[i].y-p[i].y)*.32;
      }
      v.x=(v.x+.48*heat*f.x)*.72;v.y=(v.y+.48*heat*f.y)*.72;
      const scale=Math.min(1,maxStep/Math.max(.0001,Math.hypot(v.x,v.y)));
      const mx=Math.min(w*.22,radius[i]+5),my=Math.min(h*.22,vertical[i]+5);
      const x=p[i].x+v.x*scale,y=p[i].y+v.y*scale;
      p[i].x=clamp(x,mx,w-mx);p[i].y=clamp(y,my,h-my);
      if(x!==p[i].x)v.x=0;if(y!==p[i].y)v.y=0;
    }
  }
  function uncross(){
    // Springs can settle in a local minimum (e.g. a symmetric four-cycle).
    // A bounded swap search only for actual crossings supplements them. The
    // caller animates the suggested points rather than jumping to them.
    const best=copy(p),pairs=[],used=new Set();
    forCrossings(best,edges,([a,b],[c,d])=>{
      for(const i of [a,b])for(const j of [c,d]){
        const key=Math.min(i,j)*n+Math.max(i,j);
        if(pairs.length<12&&!pins.has(i)&&!pins.has(j)&&!used.has(key)){pairs.push([i,j]);used.add(key);}
      }
    });
    if(!pairs.length)return null;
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
    if(n<2)return read();
    let best=guide&&crosses(guide)<=crosses(p)&&clutter(guide)<=Math.max(.12,clutter(p)+.08)?guide:uncross()||p;
    // For a non-template graph, retain an already legible arrangement if the
    // spring model would introduce extra crossings from a clear drawing.
    if(!guide&&clutter(source)<.08&&crosses(best)>crosses(source)&&
       [...pins].every(([i,at])=>Math.hypot(source[i].x-at.x*w/100,source[i].y-at.y*h/100)<.002))
      best=source;
    if(!pins.size&&best!==guide){
      const box=center(best);
      best=best.map(pt=>({x:pt.x+w/2-box.x,y:pt.y+h/2-box.y}));
    }else if(pins.size===1&&best!==guide){
      // A single locked node can break symmetry. Shift the free group
      // together when it improves centering without adding clutter or crossings.
      const initial=best,box=center(initial),initialClutter=clutter(initial),initialCrossings=crosses(initial);
      const off=pts=>{const c=center(pts);return Math.hypot(c.x/w-.5,c.y/h-.5);};
      let cost=off(initial);
      for(const part of [.5,1,1.5,2]){
        const moved=initial.map((pt,i)=>pins.has(i)?pt:{
          x:pt.x+part*(w/2-box.x),y:pt.y+part*(h/2-box.y)});
        const next=off(moved);
        if(next>=cost||moved.some(({x,y},i)=>!pins.has(i)&&(x<0||x>w||y<0||y>h)))continue;
        if(clutter(moved)<=initialClutter+.03&&crosses(moved)<=initialCrossings){best=moved;cost=next;}
      }
    }
    return read(best);
  }
  function read(points=p){
    return points.map(({x,y},i)=>pins.has(i)?{...pins.get(i)}:{x:clamp(100*x/w,0,100),y:clamp(100*y/h,0,100)});
  }
  return {step,read:()=>read(),settledTarget};
}

// Used by deterministic layout tests and nonanimated consumers.
export function settleGraph(graph,width=800,height=480,pinnedId=null){
  const sim=createForceLayout(graph,width,height),pins=new Map();
  const ids=pinnedId instanceof Set?pinnedId:new Set([pinnedId]);
  graph.nodes.forEach((n,i)=>{if(ids.has(n.id))pins.set(n.id,graphPoint(n,i,graph.nodes.length));});
  for(let i=0;i<64;i++)sim.step(pins,1-i/80);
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
