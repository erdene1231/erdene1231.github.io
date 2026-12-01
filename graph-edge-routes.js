import {withEdgeCurve} from './graph-edge-curves.js?v=158';
import {nodeBoundary} from './graph-node-geometry.js?v=158';
// Unset styles inherit the graph-wide setting used by legacy documents.
export const edgeModes=Object.freeze({
  forward:{label:'Нэг чиглэлтэй (→)',symbol:'→',start:false,end:true},
  reverse:{label:'Эсрэг чиглэлтэй (←)',symbol:'←',start:true,end:false},
  both:{label:'Хоёр чиглэлтэй (↔)',symbol:'↔',start:true,end:true},
  none:{label:'Чиглэлгүй (—)',symbol:'—',start:false,end:false},
});
export function edgeMode(graph,i){
  const direction=graph.edgeStyles?.[i]?.direction;
  return typeof direction==='string'&&Object.hasOwn(edgeModes,direction)?edgeModes[direction]:edgeModes[graph.directed?'forward':'none'];
}
export const edgeTitle=(graph,i)=>graph.edges[i].join(' '+edgeMode(graph,i).symbol+' ');

// Screen-space curves shared by the editor and tutorial reader. Canonical endpoint
// ordering separates reverse edges as well as parallel edges, without changing IDs.
export function edgeRoutes(graph,pts,frame) {
  const groups=new Map(),indexOf=new Map(graph.nodes.map((n,i)=>[n.id,i]));
  const keys=graph.edges.map(([a,b],i)=>{const u=indexOf.get(a),v=indexOf.get(b);
    const key=Math.min(u,v)+':'+Math.max(u,v);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);return key;});
  const routes=graph.edges.map(([from,to],i)=>{
    const u=indexOf.get(from),v=indexOf.get(to),a=pts[u],b=pts[v],list=groups.get(keys[i]),rank=list.indexOf(i);
    if (u===v) {
      const ry=a.ry||18, r=a.rx+14+10*rank, span=a.rx*.6,side=a.y>75?-1:1,dy=a.precise?(a.boxed?(a.corner>0&&span>a.rx-a.corner?ry-a.corner+Math.sqrt(Math.max(0,a.corner**2-(span-a.rx+a.corner)**2)):ry):ry*.8):(ry+2),sy=a.y+side*dy,cy=sy+side*(28+10*rank);
      return {d:`M ${a.x-span} ${sy} C ${a.x-r} ${cy} ${a.x+r} ${cy} ${a.x+span} ${sy}`,
        controls:[{x:a.x-r,y:cy},{x:a.x+r,y:cy}],x:a.x,y:(sy+3*cy)/4,startTip:{x:a.x-span,y:sy},startAngle:Math.atan2(sy-cy,r-span),tip:{x:a.x+span,y:sy},angle:Math.atan2(sy-cy,span-r)};
    }
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
    const offset=(rank-(list.length-1)/2)*32*(u<v?1:-1);
    const cx=(a.x+b.x)/2-offset*dy/len,cy=(a.y+b.y)/2+offset*dx/len;
    const boundary=(p,qx,qy)=>{const xx=qx-p.x,yy=qy-p.y;
      if(p.precise)return nodeBoundary(p,xx,yy);
      const ry=p.ry||18;
      const scale=(p.boxed?Math.max(Math.abs(xx)/(p.rx+3),Math.abs(yy)/(ry+3)):Math.hypot(xx/p.rx,yy/ry))||1;
      return {x:p.x+xx/scale,y:p.y+yy/scale};};
    const start=boundary(a,cx,cy),end=boundary(b,cx,cy);
    // If two vertex outlines meet or overlap, clip onto the outside lane
    // instead of leaving the entire edge buried between the node bodies.
    if((end.x-start.x)*dx/len+(end.y-start.y)*dy/len<5){
      const ang=Math.hypot(dx,dy)>1e-7?Math.atan2(dy,dx):u<v?0:Math.PI;
      const side=offset>0?1:-1,nx=-Math.sin(ang)*side,ny=Math.cos(ang)*side;
      const raise=Math.max(a.rx,a.ry??18,b.rx,b.ry??18)*.85+15+Math.abs(offset)*.35;
      const l=boundary(a,a.x+nx*raise,a.y+ny*raise),r=boundary(b,b.x+nx*raise,b.y+ny*raise);
      const c1={x:l.x+nx*raise,y:l.y+ny*raise},c2={x:r.x+nx*raise,y:r.y+ny*raise};
      return {d:`M ${l.x} ${l.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${r.x} ${r.y}`,
        nodePorts:[a,b],controls:[c1,c2],x:(l.x+3*c1.x+3*c2.x+r.x)/8,y:(l.y+3*c1.y+3*c2.y+r.y)/8,
        startTip:l,tip:r,startAngle:Math.atan2(l.y-c1.y,l.x-c1.x),angle:Math.atan2(r.y-c2.y,r.x-c2.x)};
    }
    return {d:`M ${start.x} ${start.y} Q ${cx} ${cy} ${end.x} ${end.y}`,
      nodePorts:[a,b],controls:[{x:cx,y:cy}],x:(start.x+2*cx+end.x)/4,y:(start.y+2*cy+end.y)/4,startTip:start,startAngle:Math.atan2(start.y-cy,start.x-cx),tip:end,angle:Math.atan2(end.y-cy,end.x-cx)};
  });
  return frame?routes.map((r,i)=>withEdgeCurve(r,graph.edgeStyles?.[i]?.curve,frame)):routes;
}
