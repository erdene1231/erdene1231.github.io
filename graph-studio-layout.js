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

// A bounded relaxation, not a planarization algorithm: K5, parallel edges,
// long text, or an undersized viewport need not admit a crossing-free drawing.
// Return a fresh array; NEVER reorder IDs, endpoints, or styles in the document.
export function settleGraph(graph, width=800, height=480, pinnedId=null) {
  const {nodes} = graph, n = nodes.length;
  const initial = nodes.map((node,i)=>graphPoint(node,i,n));
  if (n < 2) return initial;
  const w = Number.isFinite(width) && width > 0 ? width : 800;
  const h = Number.isFinite(height) && height > 0 ? height : 480;
  const pinnedIds=pinnedId instanceof Set?pinnedId:new Set([pinnedId]);
  const pins=new Set(nodes.map((node,i)=>pinnedIds.has(node.id)?i:-1));
  const p = initial.map(({x,y})=>({x:x*w/100, y:y*h/100}));
  const radius = nodes.map(node=>Math.min(55, 21 + Math.max(0, (node.label || '').length-3)*2));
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
  let best = copy(p), bestScore=energy(p);
  const rounds=64;
  for (let k=0; k<rounds; ++k) {
    for (let i=0; i<n; ++i) {
      force[i].x=(w*0.5-p[i].x)*0.015;
      force[i].y=(h*0.5-p[i].y)*0.015;
    }
    energy(p,true);
    const step=1-k/(rounds*1.08), maxStep=Math.min(target*0.15, step*16+1);
    for (let i=0; i<n; ++i) {
      if (pins.has(i)) continue;
      const f=force[i], len=Math.hypot(f.x,f.y), mul=Math.min(step, maxStep/Math.max(len,1e-6));
      const mx=Math.min(w*.22,Math.max(w*.05,radius[i]+4)), my=Math.min(h*.22,Math.max(h*.05,radius[i]+4));
      p[i].x=clamp(p[i].x+f.x*mul,mx,w-mx);
      p[i].y=clamp(p[i].y+f.y*mul,my,h-my);
    }
    if ((k+1)%8===0) {
      const score=energy(p);
      if (score<bestScore) {bestScore=score; best=copy(p);}
    }
  }
  // A spring equilibrium can retain an X (e.g. symmetric four-cycle).
  // Try swaps only for endpoints of existing crossings, retaining a candidate
  // only when total drawing cost improves. Fixed budgets bound dense graphs.
  for (let pass=0; pass<2; ++pass) {
    const pairs=[], used=new Set();
    forCrossings(best,edges,([a,b],[c,d])=>{
      for (const i of [a,b]) for (const j of [c,d]) {
        const key=Math.min(i,j)*n+Math.max(i,j);
        if (pairs.length<12 && !pins.has(i) && !pins.has(j) && !used.has(key)) {
          pairs.push([i,j]); used.add(key);
        }
      }
    });
    let chosen=null, value=bestScore;
    for (const [i,j] of pairs) {
      [best[i],best[j]]=[best[j],best[i]];
      const v=energy(best);
      if (v<value-1e-6) {value=v; chosen=[i,j];}
      [best[i],best[j]]=[best[j],best[i]];
    }
    if (!chosen) break;
    const [i,j]=chosen; [best[i],best[j]]=[best[j],best[i]]; bestScore=value;
  }
  const pct=(v,s)=>clamp(Math.round(v/s*10000)/100,5,95);
  return best.map(({x,y},i)=>pins.has(i)?initial[i]:{x:pct(x,w),y:pct(y,h)});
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
