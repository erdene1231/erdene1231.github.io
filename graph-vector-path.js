// Serializable numeric geometry, not author-provided SVG markup. All anchor
// and control coordinates use the same 0–100 graph space in every renderer.
export const MAX_PATH_POINTS=128;
const has=(o,k)=>Object.hasOwn(o,k);
const finite=v=>Number.isFinite(v)&&v>=0&&v<=100;
const bounded=v=>Math.max(0,Math.min(100,Math.round(v*1e6)/1e6));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const pointKeys=new Set(['x','y','ix','iy','ox','oy','linked','handleAngle']);
export function validPathGeometry(s){
  return Array.isArray(s.points)&&s.points.length>=2&&s.points.length<=MAX_PATH_POINTS&&
    (!has(s,'closed')||typeof s.closed==='boolean')&&Array.from(s.points).every(p=>
      p&&typeof p==='object'&&(Object.getPrototypeOf(p)===Object.prototype||Object.getPrototypeOf(p)===null)&&
      has(p,'x')&&has(p,'y')&&has(p,'ix')===has(p,'iy')&&has(p,'ox')===has(p,'oy')&&
      Object.keys(p).every(k=>pointKeys.has(k)&&(k==='linked'?typeof p[k]==='boolean':k==='handleAngle'?Number.isFinite(p[k])&&p[k]>=0&&p[k]<360:finite(p[k]))));
}
const xy=(x,y)=>({x:bounded(x),y:bounded(y)});
const control=(p,k)=>({x:p[k+'x']??p.x,y:p[k+'y']??p.y});
const avg=(p,q)=>xy((p.x+q.x)/2,(p.y+q.y)/2);
const ctrl=(p,k,a)=>({...p,[k+'x']:a.x,[k+'y']:a.y});
export function pathData(path,px=x=>x,py=y=>y){
  const p=path.points;if(!p.length)return '';
  const pos=v=>px(v.x)+' '+py(v.y),seg=(a,b)=>has(a,'ox')||has(b,'ix')?
    ' C '+pos(control(a,'o'))+' '+pos(control(b,'i'))+' '+pos(b):' L '+pos(b);
  let data='M '+pos(p[0]);for(let i=1;i<p.length;i++)data+=seg(p[i-1],p[i]);
  if(path.closed){if(has(p.at(-1),'ox')||has(p[0],'ix'))data+=seg(p.at(-1),p[0]);data+=' Z';}
  return data;
}
// The point numbers are stable until the user inserts/removes an anchor.
export function pathHandles(path){
  const out=[];path.points.forEach((p,i)=>{
    for(const [prefix,part] of [['i','in'],['o','out']])if(has(p,prefix+'x'))
      out.push({key:part+':'+i,...control(p,prefix),anchor:p,tangent:true});
  });
  path.points.forEach((p,i)=>out.push({key:'anchor:'+i,x:p.x,y:p.y}));
  return out;
}
function shift(points,dx,dy){
  let xlo=100,xhi=0,ylo=100,yhi=0;
  for(const p of points)for(const k of ['', 'i','o'])if(has(p,k+'x')){
    xlo=Math.min(xlo,p[k+'x']);xhi=Math.max(xhi,p[k+'x']);ylo=Math.min(ylo,p[k+'y']);yhi=Math.max(yhi,p[k+'y']);
  }
  dx=clamp(dx,-xlo,100-xhi);dy=clamp(dy,-ylo,100-yhi);
  return points.map(p=>{const n={...p};for(const k of ['', 'i','o'])if(has(p,k+'x')){
    n[k+'x']=bounded(p[k+'x']+dx);n[k+'y']=bounded(p[k+'y']+dy);
  }return n;});
}
export const movePath=(s,dx,dy)=>({...s,points:shift(s.points,dx,dy)});
const EPS=1e-6;
const ratio=a=>Number.isFinite(a)&&a>0?a:1;
const vector=(p,q,a)=>({x:(q.x-p.x)*a,y:q.y-p.y});
const length=u=>Math.hypot(u.x,u.y);
const unit=u=>{const m=length(u);return m>EPS?{x:u.x/m,y:u.y/m}:null;};
const radians=degrees=>degrees*Math.PI/180;
const rotate=(u,degrees)=>{
  // Trigonometric error must not offset exact 180° or 0° joins.
  if(degrees===180||degrees===-180)return {x:-u.x,y:-u.y};
  if(degrees===0)return u;
  const cos=Math.cos(radians(degrees)),sin=Math.sin(radians(degrees));
  return {x:u.x*cos-u.y*sin,y:u.x*sin+u.y*cos};
};
export function normalizeHandleAngle(value){const remainder=value%360;return remainder<0?remainder+360:remainder||0;}
const handleAngle=p=>p.handleAngle??180;
function tangentDirection(p,v,angle){
  let {x,y}=v;
  if(angle===180){
    const xEdge=p.x<=EPS||p.x>=100-EPS,yEdge=p.y<=EPS||p.y>=100-EPS;
    // At a straight edge the only two-sided 180° tangent follows the edge.
    // At a corner let a handle park at the anchor until it can reappear.
    if(xEdge&&!yEdge)x=0;
    if(yEdge&&!xEdge)y=0;
  }
  return unit({x,y});
}
function reach(p,u,aspect){
  const ux=u.x/aspect,uy=u.y;
  return Math.min(ux>EPS?(100-p.x)/ux:ux<-EPS?-p.x/ux:Infinity,
    uy>EPS?(100-p.y)/uy:uy<-EPS?-p.y/uy:Infinity);
}
function linkedPair(p,out,inLength,outLength,aspect,angle,symmetric=false){
  const next={...p,linked:true};
  if(angle===180)delete next.handleAngle;else next.handleAngle=angle;
  if(!out)return ctrl(ctrl(next,'i',p),'o',p);
  // Positive angles turn clockwise from out toward in on the SVG canvas.
  const into=rotate(out,angle);
  const im=reach(p,into,aspect),om=reach(p,out,aspect);
  const i=symmetric&&im>0&&om>0?Math.min(inLength,im,om):Math.min(inLength,im);
  const o=symmetric&&im>0&&om>0?Math.min(outLength,im,om):Math.min(outLength,om);
  return ctrl(ctrl(next,'i',xy(p.x+into.x*i/aspect,p.y+into.y*i)),'o',xy(p.x+out.x*o/aspect,p.y+out.y*o));
}
function opposite(direction,angle,draggingIn){return rotate(direction,draggingIn?-angle:angle);}
export function movePathHandle(s,key,x,y,aspect=1){
  const m=/^(anchor|in|out):(\d+)$/.exec(key);if(!m)return s;
  const i=Number(m[2]),p=s.points[i];if(!p)return s;
  const points=s.points.slice();aspect=ratio(aspect);
  if(m[1]==='anchor')points[i]=shift([p],x-p.x,y-p.y)[0];
  else{
    const draggingIn=m[1]==='in',k=draggingIn?'i':'o',other=draggingIn?'o':'i',target=xy(x,y);
    if(p.linked===true){
      const angle=handleAngle(p),d=vector(p,target,aspect),u=tangentDirection(p,d,angle);
      const previous=vector(p,control(p,k),aspect),partner=vector(p,control(p,other),aspect);
      if(u){
        const dragged=Math.abs(d.x*u.x+d.y*u.y);
        const kept=length(partner)||length(previous)||dragged;
        points[i]=draggingIn?linkedPair(p,opposite(u,angle,true),dragged,kept,aspect,angle):
          linkedPair(p,u,kept,dragged,aspect,angle);
      }else if(length(d)<=EPS){
        // Zero length has no angle of its own. The remaining handle holds
        // the direction and parked controls can expand on a future drag.
        const prevDir=tangentDirection(p,previous,angle),oppDir=tangentDirection(p,partner,angle);
        const out=draggingIn?(oppDir??(prevDir&&opposite(prevDir,angle,true))):
          (prevDir??(oppDir&&opposite(oppDir,angle,true)));
        points[i]=draggingIn?linkedPair(p,out,0,length(partner),aspect,angle):
          linkedPair(p,out,length(partner),0,aspect,angle);
      }else points[i]=p;
    }else points[i]=ctrl(p,k,target);
  }
  return {...s,points};
}
// Point-symmetric 180° handles while authoring. A common length cap avoids
// changing a smooth join's direction near the edge of the artboard.
export function smoothPoint(p,dx,dy){
  const u=tangentDirection(p,{x:dx,y:dy},180);
  if(!u)return p;
  const n=Math.abs(dx*u.x+dy*u.y);
  return linkedPair(p,u,n,n,1,180,true);
}
export function angleBetweenPathHandles(p,aspect=1){
  aspect=ratio(aspect);
  const o=vector(p,control(p,'o'),aspect),i=vector(p,control(p,'i'),aspect);
  if(length(o)<=EPS||length(i)<=EPS)return null;
  return normalizeHandleAngle((Math.atan2(i.y,i.x)-Math.atan2(o.y,o.x))*180/Math.PI);
}
export function linkPathPoint(p,enabled,dx,dy,{angle=handleAngle(p),aspect=1}={}){
  if(!enabled){const {linked,...unlinked}=p;return unlinked;}
  aspect=ratio(aspect);angle=normalizeHandleAngle(angle);
  const o=vector(p,control(p,'o'),aspect),i=vector(p,control(p,'i'),aspect),fallback={x:dx*aspect,y:dy};
  const to=tangentDirection(p,o,angle),ti=tangentDirection(p,i,angle);
  const u=to??(ti&&opposite(ti,angle,true))??tangentDirection(p,fallback,angle);
  const old=length(o)||length(i)||length(fallback);
  return linkedPair(p,u,length(i)||old,length(o)||old,aspect,angle);
}
export function cornerPoint(p){return {x:p.x,y:p.y};}
export function splitPathSegment(s,i){
  if(s.points.length>=MAX_PATH_POINTS||i<0||i>=s.points.length||(!s.closed&&i===s.points.length-1))return s;
  const points=s.points.slice(),j=(i+1)%points.length,a=points[i],b=points[j];
  let mid=avg(a,b);
  if(has(a,'ox')||has(b,'ix')){
    // De Casteljau subdivision preserves the drawn curve exactly.
    const u=control(a,'o'),v=control(b,'i'),l=avg(a,u),r=avg(v,b),e=avg(u,v),li=avg(l,e),ri=avg(e,r);
    mid=ctrl(ctrl({...avg(li,ri),linked:true},'i',li),'o',ri);
    points[i]=ctrl(a,'o',l);points[j]=ctrl(b,'i',r);
  }
  points.splice(i+1,0,mid);return {...s,points};
}
export function pathPreset(type,a,b){
  const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),w=Math.abs(a.x-b.x),h=Math.abs(a.y-b.y),cx=x+w/2,cy=y+h/2;
  if(type==='ellipse'){
    const k=.5522847498307936;
    return {type:'path',closed:true,points:[
      smoothPoint(xy(cx,y),w*k/2,0),smoothPoint(xy(x+w,cy),0,h*k/2),
      smoothPoint(xy(cx,y+h),-w*k/2,0),smoothPoint(xy(x,cy),0,-h*k/2)]};
  }
  return {type:'path',closed:true,points:[xy(cx,y),xy(x+w,y+h),xy(x,y+h)]};
}
