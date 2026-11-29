// Topology-only layout guides. These never modify graph IDs, styles or positions.
// The Force solver decides whether the guide fits without adding visual clutter.
const TAU=2*Math.PI;
const range=n=>Array.from({length:n},(_,i)=>i);
const angles=count=>range(count).map(i=>-Math.PI/2+TAU*i/count);
const bound=(points,key)=>[Math.min(...points.map(p=>p[key])),Math.max(...points.map(p=>p[key]))];

function treeGuide(nodes,adj,points){
  const n=nodes.length;
  function eccentricity(root){
    let far=0,depthSum=0;
    function visit(v,from,depth){
      far=Math.max(far,depth);depthSum+=depth;
      for(const u of adj[v])if(u!==from)visit(u,v,depth+1);
    }
    visit(root,-1,0);return far*n+depthSum/n;
  }
  let root=nodes.findIndex(node=>['үндэс','root'].includes(node.annotation?.trim().toLowerCase()));
  if(root<0)root=range(n).sort((a,b)=>eccentricity(a)-eccentricity(b)||a-b)[0];
  const children=Array.from({length:n},()=>[]),leaves=Array(n).fill(0);
  const around=i=>Math.atan2(points[i].y-points[root].y,points[i].x-points[root].x);
  function size(v,from){
    children[v]=adj[v].filter(u=>u!==from).sort((a,b)=>around(a)-around(b)||a-b);
    const count=children[v].reduce((sum,u)=>sum+size(u,v),0);
    return leaves[v]=Math.max(1,count);
  }
  size(root,-1);
  const radial=Array(n),layers=Array(n);
  let slot=0;
  function place(v,depth,start,span){
    const theta=start+span/2;
    radial[v]={x:depth*Math.cos(theta),y:depth*Math.sin(theta)};
    // Dampen exceptionally wide branches while still leaving room for their
    // descendants. Equal subtrees get identical mirrored angular sectors.
    const weights=children[v].map(u=>Math.sqrt(leaves[u]));
    const sum=weights.reduce((a,b)=>a+b,0);
    const cursor=start;
    let offset=0;
    children[v].forEach((u,i)=>{
      const share=span*weights[i]/sum;
      place(u,depth+1,cursor+offset+share*.04,share*.92);offset+=share;
    });
    if(!children[v].length)layers[v]={x:slot++,y:depth};
    else layers[v]={x:(layers[children[v][0]].x+layers[children[v].at(-1)].x)/2,y:depth};
  }
  place(root,0,0,children[root].length===1?TAU*.43:TAU);
  return [
    {shape:radial,rotation:angles(24),factor:.66},
    // A legible fallback if the mobile viewport is too cramped for radial sectors.
    {shape:layers,rotation:[0,Math.PI/2,-Math.PI/2,Math.PI],factor:.63,bias:14},
  ];
}

const centerOf=(points,i)=>{const [lo,hi]=bound(points,i);return (lo+hi)/2;};
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}

export function preferredForceShape(nodes,edges,points,pinPoints,w,h,radii,rest){
  const n=nodes.length;
  if(n<2||pinPoints.size>1)return null;
  const adj=nodes.map(()=>[]);
  for(const [a,b] of edges){adj[a].push(b);adj[b].push(a);}
  adj.forEach(a=>a.sort((a,b)=>a-b));
  const seen=new Set([0]),queue=[0];
  for(let i=0;i<queue.length;i++)for(const v of adj[queue[i]])if(!seen.has(v)){seen.add(v);queue.push(v);}
  if(seen.size!==n)return null;
  let guides=[];
  const isTree=edges.length===n-1;
  if(isTree&&adj.every(list=>list.length<=2)){
    const shape=Array(n);
    let at=adj.findIndex(list=>list.length===1),prev=-1;
    for(let i=0;i<n;i++){
      shape[at]={x:i,y:0};
      const next=adj[at].find(v=>v!==prev);prev=at;at=next;
    }
    guides=[{shape,rotation:[0,Math.PI,Math.PI/2,-Math.PI/2],factor:.76}];
  }else if(isTree&&adj.some(list=>list.length===n-1)){
    const hub=adj.findIndex(list=>list.length===n-1),shape=Array(n);
    const at=i=>Math.atan2(points[i].y-points[hub].y,points[i].x-points[hub].x);
    const order=adj[hub].slice().sort((a,b)=>at(a)-at(b)||a-b);
    shape[hub]={x:0,y:0};
    order.forEach((v,i)=>{const theta=TAU*i/order.length;shape[v]={x:Math.cos(theta),y:Math.sin(theta)};});
    guides=[{shape,rotation:angles(48),factor:.90,centered:true}];
  }else if(edges.length===n&&adj.every(list=>list.length===2)){
    const shape=Array(n);
    let at=0,prev=-1;
    for(let i=0;i<n;i++){
      const theta=TAU*i/n;
      shape[at]={x:Math.cos(theta),y:Math.sin(theta)};
      const next=adj[at].find(v=>v!==prev);prev=at;at=next;
    }
    const rotation=angles(60),factor=.68/(2*Math.sin(Math.PI/n));
    guides=[{shape,rotation,factor,centered:true},{shape:shape.map(p=>({x:p.x,y:-p.y})),rotation,factor,centered:true}];
  }else if(isTree){
    guides=treeGuide(nodes,adj,points);
  }
  if(!guides.length)return null;
  const [pin,pinned]=pinPoints.entries().next().value??[];
  // Use a shared margin so a long label doesn't distort a geometrically equal
  // orbit. The live solver can still choose its denser fallback when needed.
  const mx=Math.min(w*.2,Math.max(...radii)+8),my=Math.min(h*.2,28);
  let best=null,bestCost=Infinity;
  for(const {shape,rotation,factor,bias=0,centered=false} of guides){
    const orientations=[...rotation];
    if(!pinned&&centered){
      // Include the nearest continuous angle, so reapplying Force to a
      // settled orbit doesn't rotate it by a grid step.
      const cos=shape.reduce((sum,v,i)=>sum+v.x*points[i].x+v.y*points[i].y,0);
      const sin=shape.reduce((sum,v,i)=>sum+v.x*points[i].y-v.y*points[i].x,0);
      orientations.push(Math.atan2(sin,cos));
    }
    if(pinned&&centered&&Math.hypot(shape[pin].x,shape[pin].y)>.001)
      orientations.push(Math.atan2(pinned.y-h/2,pinned.x-w/2)-Math.atan2(shape[pin].y,shape[pin].x));
    for(const theta of orientations){
      const c=Math.cos(theta),s=Math.sin(theta),r=shape.map(p=>({x:c*p.x-s*p.y,y:s*p.x+c*p.y}));
      const cx=centered?0:centerOf(r,'x'),cy=centered?0:centerOf(r,'y');
      const preferred=rest*factor;
      let maxScale=preferred*(pinned?1.5:1);
      const origin=pinned?r[pin]:{x:cx,y:cy};
      const anchor=pinned??{x:w/2,y:h/2};
      for(const [i,v] of r.entries()){
        if(i===pin)continue;
        for(const [key,lo,hi] of [['x',mx,w-mx],['y',my,h-my]]){
          const d=v[key]-origin[key];
          if(d>1e-7)maxScale=Math.min(maxScale,(hi-anchor[key])/d);
          else if(d<-1e-7)maxScale=Math.min(maxScale,(lo-anchor[key])/d);
          else if(anchor[key]<lo||anchor[key]>hi)maxScale=0;
        }
      }
      if(maxScale<5)continue;
      const scales=[maxScale];
      if(pinned){
        const vx=r[pin].x-cx,vy=r[pin].y-cy,d2=vx*vx+vy*vy;
        if(d2>.001){
          const centerScale=((pinned.x-w/2)*vx+(pinned.y-h/2)*vy)/d2;
          scales.push(Math.max(maxScale*.55,Math.min(maxScale,centerScale)));
        }
      }
      for(const scale of scales){
        const candidate=r.map((p,i)=>i===pin?{...pinned}:{x:anchor.x+scale*(p.x-origin.x),y:anchor.y+scale*(p.y-origin.y)});
        let crowding=0,tooTight=false;
        for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
          const a=candidate[i],b=candidate[j];
          // Penalize visual node overlap without treating capsule widths as
          // their height; the renderer uses a constant 36px capsule height.
          const dx=(a.x-b.x)/(radii[i]+radii[j]+8),dy=(a.y-b.y)/43;
          const gap=Math.hypot(dx,dy);
          crowding+=Math.max(0,1.18-gap)**2;
          if(gap<1||distance(a,b)<45)tooTight=true;
        }
        if(tooTight)continue;
        const drift=candidate.reduce((sum,p,i)=>sum+distance(p,points[i]),0)/n;
        const dx=anchor.x+(cx-origin.x)*scale-w/2,dy=anchor.y+(cy-origin.y)*scale-h/2;
        const cost=bias+drift*.14+Math.hypot(dx,dy)*1.6+125*crowding+Math.abs(preferred-scale)*.36;
        if(cost<bestCost){bestCost=cost;best=candidate;}
      }
    }
  }
  return best;
}
