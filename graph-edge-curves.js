import {nodeBoundary} from './graph-node-geometry.js?v=164';

// Interior anchors use normalized offsets from the chord joining the live node
// ports. Translation of either/both nodes never detaches or strands the curve.
// Handle offsets are relative to their anchor. A point's t orders the segments
// and preserves the exact weight-label position when a cubic is subdivided.
export const MAX_EDGE_ANCHORS=64;
const limit=1000,partKeys=['t','x','y','ix','iy','ox','oy'],keys=['sx','sy','ex','ey','points'];
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(s=>Object.hasOwn(o,s));
const finite=n=>Number.isFinite(n)&&Math.abs(n)<=limit;
export function validEdgeCurve(curve){
 if(!exact(curve,keys)||!keys.slice(0,4).every(k=>finite(curve[k]))||!Array.isArray(curve.points)||
    !curve.points.length||curve.points.length>MAX_EDGE_ANCHORS)return false;
 let last=0;for(const p of curve.points){
   if(!exact(p,partKeys)||!partKeys.every(k=>finite(p[k]))||p.t<=last||p.t>=1)return false;
   last=p.t;
 }return true;
}
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const vec=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const plus=(p,v)=>({x:p.x+v.x,y:p.y+v.y});
const mul=(p,k)=>({x:p.x*k,y:p.y*k});
const dot=(a,b)=>a.x*b.x+a.y*b.y;
const magnitude=p=>Math.hypot(p.x,p.y);
const unit=p=>magnitude(p)>1e-8?mul(p,1/magnitude(p)):null;
const weighted=(a,b,t)=>({x:(1-t)*a.x+t*b.x,y:(1-t)*a.y+t*b.y});
function split([a,b,c,d],t){
 const ab=lerp(a,b,t),bc=lerp(b,c,t),cd=lerp(c,d,t),e=lerp(ab,bc,t),f=lerp(bc,cd,t),q=lerp(e,f,t);
 return [[a,ab,e,q],[q,f,cd,d]];
}
const at=([a,b,c,d],t)=>{const u=1-t;return {x:u**3*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t**3*d.x,y:u**3*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t**3*d.y};};
const screen=(p,f)=>({x:p.x*f.w/100,y:p.y*f.h/100});
const round=v=>Math.round(v*1e8)/1e8;
const units=(v,f)=>({x:round(v.x*100/f.w),y:round(v.y*100/f.h)});
const pair=(p,k)=>({x:p[k+'x'],y:p[k+'y']});
const assign=(p,k,v)=>{p[k+'x']=v.x;p[k+'y']=v.y;};
function baseSegments({startTip:a,tip:d,controls}){
 const [b,c]=controls;
 return [[a,c?b:lerp(a,b,2/3),c??lerp(d,b,2/3),d]];
}
function finishJoin(node,anchor,inner,oldTip,oldHandle){
 if(node.form==='frame')return {tip:oldTip,handle:oldHandle,inner};
 const aim=unit(vec(anchor,node));if(!aim)return {tip:oldTip,handle:oldHandle,inner};
 const approach=unit(vec(inner,node))??aim;
 // Face toward the control without letting a long interior handle turn the
 // very first segment backwards. Clip the port to the real node outline.
 const radial=unit(plus(mul(aim,.52),mul(approach,.48)))??aim;
 const tip=nodeBoundary({...node,ry:node.ry??18},radial.x,radial.y);
 const chord=vec(anchor,tip),axis=unit(chord);if(!axis||dot(chord,aim)<=0)return {tip:oldTip,handle:oldHandle,inner};
 const length=magnitude(chord),distance=dot(vec(inner,tip),axis);
 // Keep the inner tangent direction intact, shortening only an overshooting
 // handle. The first/last polynomial is then monotone along this join.
 const next=distance<length*.2?lerp(anchor,inner,length*.8/(length-distance)):inner;
 const along=dot(vec(next,tip),axis),side=unit(vec(next,tip))??axis;
 const tangent=unit(plus(mul(axis,.66),mul(side,.34)))??axis;
 const handle=plus(tip,mul(tangent,Math.min(length*.33,along*.67/Math.max(.25,dot(tangent,axis)))));
 return {tip,handle,inner:next};
}
const hooked=(tip,anchor,handle)=>{
 const chord=vec(anchor,tip),axis=unit(chord);
 return !!axis&&dot(vec(handle,tip),axis)<magnitude(chord)*.08;
};
export function edgeCurveGeometry(base,curve,frame){
 const a=base.curveOrigin?.startTip??base.startTip,d=base.curveOrigin?.tip??base.tip;
 if(!curve)return {segments:baseSegments(base),times:[0,1],points:[]};
 const points=curve.points.map(p=>{
   const anchor=plus(weighted(a,d,p.t),screen(p,frame));
   return {anchor,in:plus(anchor,screen(pair(p,'i'),frame)),out:plus(anchor,screen(pair(p,'o'),frame))};
 });
 let start={tip:a,handle:plus(a,screen(pair(curve,'s'),frame))},end={tip:d,handle:plus(d,screen(pair(curve,'e'),frame))};
 const handlePoints=points.map(p=>({...p}));
 const before=points[0],after=points.at(-1);
 if(base.nodePorts&&(hooked(a,before.anchor,before.in)||hooked(d,after.anchor,after.out))){
   start=finishJoin(base.nodePorts[0],before.anchor,before.in,a,start.handle);
   end=finishJoin(base.nodePorts[1],after.anchor,after.out,d,end.handle);
   before.in=start.inner;after.out=end.inner;
 }
 const joins=[{anchor:start.tip,out:start.handle},...points,{anchor:end.tip,in:end.handle}];
 return {points,handlePoints,times:[0,...curve.points.map(p=>p.t),1],segments:joins.slice(1).map((v,i)=>[joins[i].anchor,joins[i].out,v.in,v.anchor])};
}
export function withEdgeCurve(base,curve,frame){
 if(!curve||!frame)return base;
 const {segments,times,points,handlePoints}=edgeCurveGeometry(base,curve,frame);
 const a=segments[0][0],z=segments.at(-1)[3],seg=Math.max(0,times.findIndex(t=>t>=.5)-1);
 const mid=at(segments[seg],(.5-times[seg])/(times[seg+1]-times[seg]));
 const angle=(p,points,fallback)=>{const q=points.find(q=>dist(q,p)>1e-8);return q?Math.atan2(p.y-q.y,p.x-q.x):fallback;};
 return {...base,...mid,startTip:a,tip:z,curveOrigin:base.curveOrigin??{startTip:base.startTip,tip:base.tip},d:'M '+a.x+' '+a.y+segments.map(s=>' C '+s.slice(1).map(v=>v.x+' '+v.y).join(' ')).join(''),
   startAngle:angle(a,segments[0].slice(1),base.startAngle),angle:angle(z,segments.at(-1).slice(0,3).reverse(),base.angle),curvePoints:points,curveHandlePoints:handlePoints};
}
function closest(segments,q){
 let winner=null;
 segments.forEach((s,i)=>{
   const value=t=>dist(at(s,t),q),n=32,ss=Array.from({length:n+1},(_,k)=>value(k/n));
   // Refine every local minimum, including the endpoints of a loop segment.
   for(let k=0;k<=n;k++){
     if(k&&ss[k]>ss[k-1]||k<n&&ss[k]>ss[k+1])continue;
     let l=Math.max(0,(k-1)/n),r=Math.min(1,(k+1)/n);
     for(let j=0;j<25;j++){const u=(2*l+r)/3,v=(l+2*r)/3;if(value(u)<=value(v))r=v;else l=u;}
     const t=(l+r)/2,score=value(t);if(!winner||score<winner.score)winner={i,t,score};
   }
 });return winner;
}
function writeControl(curve,seg,side,v){
 if(side==='start'){
   if(!seg)assign(curve,'s',v);else assign(curve.points[seg-1],'o',v);
 }else if(seg===curve.points.length)assign(curve,'e',v);else assign(curve.points[seg],'i',v);
}
export function insertEdgeAnchor(base,curve,frame,q,maxDistance=Infinity){
 if(curve?.points.length>=MAX_EDGE_ANCHORS)return null;
 const {segments,times}=edgeCurveGeometry(base,curve,frame);
 // Keyboard insertion bisects the widest remaining interval. Unlike the
 // label midpoint this remains usable even after a point is already at t=.5.
 const widest=times.slice(1).reduce((best,h,i)=>h-times[i]>times[best+1]-times[best]?i:best,0);
 const hit=q?closest(segments,q):{i:widest,t:.5,score:0};
 if(!hit||hit.score>maxDistance)return null;
 const {i,t}=hit,lo=times[i],hi=times[i+1],time=round(lo+(hi-lo)*t);
 if(time<=lo+1e-7||time>=hi-1e-7||t<1e-4||t>1-1e-4)return null;
 const [l,r]=split(segments[i],t),anchor=l[3];
 const next=curve?structuredClone(curve):{sx:0,sy:0,ex:0,ey:0,points:[]};
 writeControl(next,i,'start',units(vec(l[1],l[0]),frame));writeControl(next,i,'end',units(vec(r[2],r[3]),frame));
 const p={t:time,...units(vec(anchor,weighted(base.curveOrigin?.startTip??base.startTip,base.curveOrigin?.tip??base.tip,time)),frame)};
 assign(p,'i',units(vec(l[2],anchor),frame));assign(p,'o',units(vec(r[1],anchor),frame));
 next.points.splice(i,0,p);return validEdgeCurve(next)?{curve:next,index:i}:null;
}
export function removeEdgeAnchor(base,curve,frame,index){
 if(!curve||!curve.points[index])return curve;
 if(curve.points.length===1)return undefined;
 const {segments,times}=edgeCurveGeometry(base,curve,frame),l=segments[index],r=segments[index+1];
 const u=(times[index+1]-times[index])/(times[index+2]-times[index]);
 const a=l[0],d=r[3],b=lerp(a,l[1],1/u),c=lerp(d,r[2],1/(1-u));
 const [left,right]=split([a,b,c,d],u),next=structuredClone(curve);
 next.points.splice(index,1);
 // If the two pieces still describe a split of one cubic, restore its original
 // geometry. On an edited corner, retain the two surviving neighbors' handles.
 if(left.every((p,i)=>dist(p,l[i])<1e-4)&&right.every((p,i)=>dist(p,r[i])<1e-4)){
   writeControl(next,index,'start',units(vec(b,a),frame));writeControl(next,index,'end',units(vec(c,d),frame));
 }
 return validEdgeCurve(next)?next:curve;
}
export const hasEdgeHandles=p=>p.ix!==0||p.iy!==0||p.ox!==0||p.oy!==0;
export function toggleEdgeHandles(route,curve,frame,index){
 const p=curve?.points[index];if(!p)return curve;
 // Edge handles have always been required offsets. A zero offset has exactly
 // the geometry of an absent control, including when read by older versions.
 let x=0,y=0;
 if(!hasEdgeHandles(p)){
   const {points}=edgeCurveGeometry(route,curve,frame);
   const prev=points[index-1]?.anchor??route.startTip,after=points[index+1]?.anchor??route.tip;
   let delta=units(vec(after,prev),frame);
   if(Math.hypot(delta.x,delta.y)<.05)delta=units(vec(after,points[index].anchor),frame);
   x=round(delta.x/6);y=round(delta.y/6);
   if(!x&&!y)x=4;
 }
 const points=curve.points.slice();
 points[index]={...p,ix:x?-x:0,iy:y?-y:0,ox:x,oy:y};
 return {...curve,points};
}
export function dragEdgeAnchor(curve,index,part,delta,frame,independent,pairedLength=false){
 const next=structuredClone(curve),p=next.points[index];if(!p)return curve;
 if(part==='anchor'){const v=units(delta,frame);p.x=round(p.x+v.x);p.y=round(p.y+v.y);}
 else{
   const k=part==='in'?'i':'o',other=k==='i'?'o':'i';
   const a=screen(pair(p,k),frame),b=plus(a,delta),v=screen(pair(p,other),frame);
   const old=Math.hypot(a.x,a.y),nextSize=Math.hypot(b.x,b.y),partner=Math.hypot(v.x,v.y);
   if(pairedLength&&old>1e-8&&partner>1e-8){
     const change=Math.max(-Math.min(old,partner),nextSize-old),angle=nextSize>1e-8?Math.atan2(b.y,b.x)-Math.atan2(a.y,a.x):0;
     const c=Math.cos(angle),s=Math.sin(angle),rescale=(q,len,target)=>({x:(q.x*c-q.y*s)*target/len,y:(q.x*s+q.y*c)*target/len});
     assign(p,k,units(rescale(a,old,old+change),frame));
     assign(p,other,units(rescale(v,partner,partner+change),frame));
   }else{
     assign(p,k,units(b,frame));
     if(!independent&&old>1e-8&&nextSize>1e-8){
       const angle=Math.atan2(b.y,b.x)-Math.atan2(a.y,a.x),c=Math.cos(angle),s=Math.sin(angle);
       assign(p,other,units({x:v.x*c-v.y*s,y:v.x*s+v.y*c},frame));
     }
   }
 }
 return validEdgeCurve(next)?next:curve;
}
export function scaleEdgeCurve(curve,sx,sy){
 const p={...curve,points:curve.points.map(p=>({...p}))};
 for(const [target,prefixes] of [[p,['s','e']],...p.points.map(q=>[q,['','i','o']])])
   for(const k of prefixes){target[k+'x']=round(target[k+'x']*sx);target[k+'y']=round(target[k+'y']*sy);}
 return p;
}
