// Serializable numeric geometry, not author-provided SVG markup. All anchor
// and control coordinates use the same 0–100 graph space in every renderer.
export const MAX_PATH_POINTS=128;
const has=(o,k)=>Object.hasOwn(o,k);
const finite=v=>Number.isFinite(v)&&v>=0&&v<=100;
const bounded=v=>Math.max(0,Math.min(100,Math.round(v*1e6)/1e6));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const pointKeys=new Set(['x','y','ix','iy','ox','oy']);
export function validPathGeometry(s){
  return Array.isArray(s.points)&&s.points.length>=2&&s.points.length<=MAX_PATH_POINTS&&
    (!has(s,'closed')||typeof s.closed==='boolean')&&Array.from(s.points).every(p=>
      p&&typeof p==='object'&&(Object.getPrototypeOf(p)===Object.prototype||Object.getPrototypeOf(p)===null)&&
      has(p,'x')&&has(p,'y')&&has(p,'ix')===has(p,'iy')&&has(p,'ox')===has(p,'oy')&&
      Object.keys(p).every(k=>pointKeys.has(k)&&finite(p[k])));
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
export function movePathHandle(s,key,x,y){
  const m=/^(anchor|in|out):(\d+)$/.exec(key);if(!m)return s;
  const i=Number(m[2]),p=s.points[i];if(!p)return s;
  const points=s.points.slice();points[i]=m[1]==='anchor'?shift([p],x-p.x,y-p.y)[0]:ctrl(p,m[1]==='in'?'i':'o',xy(x,y));
  return {...s,points};
}
// Point-symmetric handles while authoring. Subsequent edits can move either
// handle independently to make a cusp or an asymmetric transition.
export function smoothPoint(p,dx,dy){
  return {...p,...Object.fromEntries([['ix',p.x-dx],['iy',p.y-dy],['ox',p.x+dx],['oy',p.y+dy]].map(([k,n])=>[k,bounded(n)]))};
}
export function cornerPoint(p){return {x:p.x,y:p.y};}
export function splitPathSegment(s,i){
  if(s.points.length>=MAX_PATH_POINTS||i<0||i>=s.points.length||(!s.closed&&i===s.points.length-1))return s;
  const points=s.points.slice(),j=(i+1)%points.length,a=points[i],b=points[j];
  let mid=avg(a,b);
  if(has(a,'ox')||has(b,'ix')){
    // De Casteljau subdivision preserves the drawn curve exactly.
    const u=control(a,'o'),v=control(b,'i'),l=avg(a,u),r=avg(v,b),e=avg(u,v),li=avg(l,e),ri=avg(e,r);
    mid=ctrl(ctrl(avg(li,ri),'i',li),'o',ri);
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
