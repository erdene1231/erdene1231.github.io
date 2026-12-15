// Serializable numeric geometry, not author-provided SVG markup. Anchors stay within the board. Tangents may extend into the pasteboard.
export const MAX_PATH_POINTS=128;
const has=(o,k)=>Object.hasOwn(o,k);
const finite=v=>Number.isFinite(v)&&v>=0&&v<=100;
const bounded=v=>Math.max(0,Math.min(100,Math.round(v*1e6)/1e6));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const MIN_PATH_CONTROL=-400,MAX_PATH_CONTROL=500;
export const boundPathControl=v=>clamp(Math.round(v*1e6)/1e6,MIN_PATH_CONTROL,MAX_PATH_CONTROL);
const controlValid=v=>Number.isFinite(v)&&v>=MIN_PATH_CONTROL&&v<=MAX_PATH_CONTROL;
const pointKeys=new Set(['x','y','ix','iy','ox','oy','linked','handleAngle']);
export function validPathGeometry(s){
  return Array.isArray(s.points)&&s.points.length>=2&&s.points.length<=MAX_PATH_POINTS&&
    (!has(s,'closed')||typeof s.closed==='boolean')&&Array.from(s.points).every(p=>
      p&&typeof p==='object'&&(Object.getPrototypeOf(p)===Object.prototype||Object.getPrototypeOf(p)===null)&&
      has(p,'x')&&has(p,'y')&&has(p,'ix')===has(p,'iy')&&has(p,'ox')===has(p,'oy')&&
      Object.keys(p).every(k=>pointKeys.has(k)&&(k==='linked'?typeof p[k]==='boolean':k==='handleAngle'?Number.isFinite(p[k])&&p[k]>=0&&p[k]<360:(k==='x'||k==='y'?finite(p[k]):controlValid(p[k])))));
}
const xy=(x,y)=>({x:bounded(x),y:bounded(y)});
const controlXY=(x,y)=>({x:boundPathControl(x),y:boundPathControl(y)});
const control=(p,k)=>({x:p[k+'x']??p.x,y:p[k+'y']??p.y});
const lerp=(p,q,t)=>({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
const between=(p,q,t)=>{const a=lerp(p,q,t);return xy(a.x,a.y);};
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
  let minX=-Infinity,maxX=Infinity,minY=-Infinity,maxY=Infinity;
  for(const p of points)for(const k of ['', 'i','o'])if(has(p,k+'x')){
    const low=k?MIN_PATH_CONTROL:0,high=k?MAX_PATH_CONTROL:100;
    minX=Math.max(minX,low-p[k+'x']);maxX=Math.min(maxX,high-p[k+'x']);
    minY=Math.max(minY,low-p[k+'y']);maxY=Math.min(maxY,high-p[k+'y']);
  }
  dx=clamp(dx,minX,maxX);dy=clamp(dy,minY,maxY);
  return points.map(p=>{const n={...p};for(const k of ['', 'i','o'])if(has(p,k+'x')){
    const bound=k?boundPathControl:bounded;
    n[k+'x']=bound(p[k+'x']+dx);n[k+'y']=bound(p[k+'y']+dy);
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
function tangentDirection(p,v,angle,outside=false){
  let {x,y}=v;
  if(angle===180&&!outside){
    const xEdge=p.x<=EPS||p.x>=100-EPS,yEdge=p.y<=EPS||p.y>=100-EPS;
    // At a straight edge the only two-sided 180° tangent follows the edge.
    // At a corner let a handle park at the anchor until it can reappear.
    if(xEdge&&!yEdge)x=0;
    if(yEdge&&!xEdge)y=0;
  }
  return unit({x,y});
}
function reach(p,u,aspect,outside=false){
  const ux=u.x/aspect,uy=u.y;
  const lo=outside?MIN_PATH_CONTROL:0,hi=outside?MAX_PATH_CONTROL:100;
  return Math.min(ux>EPS?(hi-p.x)/ux:ux<-EPS?(lo-p.x)/ux:Infinity,
    uy>EPS?(hi-p.y)/uy:uy<-EPS?(lo-p.y)/uy:Infinity);
}
function linkedPair(p,out,inLength,outLength,aspect,angle,symmetric=false,outside=false){
  const next={...p,linked:true};
  if(angle===180)delete next.handleAngle;else next.handleAngle=angle;
  if(!out)return ctrl(ctrl(next,'i',p),'o',p);
  // Positive angles turn clockwise from out toward in on the SVG canvas.
  const into=rotate(out,angle);
  const im=reach(p,into,aspect,outside),om=reach(p,out,aspect,outside);
  const i=symmetric&&im>0&&om>0?Math.min(inLength,im,om):Math.min(inLength,im);
  const o=symmetric&&im>0&&om>0?Math.min(outLength,im,om):Math.min(outLength,om);
  const coord=outside?controlXY:xy;
  return ctrl(ctrl(next,'i',coord(p.x+into.x*i/aspect,p.y+into.y*i)),'o',coord(p.x+out.x*o/aspect,p.y+out.y*o));
}
function opposite(direction,angle,draggingIn){return rotate(direction,draggingIn?-angle:angle);}
export function movePathHandle(s,key,x,y,aspect=1,{independent=false,pairedLength=false}={}){
  const m=/^(anchor|in|out):(\d+)$/.exec(key);if(!m)return s;
  const i=Number(m[2]),p=s.points[i];if(!p)return s;
  const points=s.points.slice();aspect=ratio(aspect);
  if(m[1]==='anchor')points[i]=shift([p],x-p.x,y-p.y)[0];
  else{
    const draggingIn=m[1]==='in',k=draggingIn?'i':'o',other=draggingIn?'o':'i',target=controlXY(x,y);
    const both=has(p,'ix')&&has(p,'ox');
    if(independent&&!pairedLength){
      const next=ctrl(p,k,target);
      const angle=angleBetweenPathHandles(next,aspect);
      if(p.linked===true&&angle!==null){
        if(Math.abs(angle-180)<1e-5)delete next.handleAngle;
        else next.handleAngle=angle;
      }
      points[i]=next;
    }else if(p.linked===true||both){
      const angle=p.linked===true?handleAngle(p):angleBetweenPathHandles(p,aspect)??180,d=vector(p,target,aspect),u=tangentDirection(p,d,angle,true);
      const previous=vector(p,control(p,k),aspect),partner=vector(p,control(p,other),aspect);
      if(u){
        let dragged=Math.abs(d.x*u.x+d.y*u.y);
        let kept=has(p,other+'x')?length(partner):(length(previous)||dragged);
        if(pairedLength&&both){
          const old=length(previous),opposed=opposite(u,angle,draggingIn);
          const delta=Math.max(-Math.min(old,kept),Math.min(dragged-old,reach(p,u,aspect,true)-old,reach(p,opposed,aspect,true)-kept));
          dragged=old+delta;kept+=delta;
        }
        points[i]=draggingIn?linkedPair(p,opposite(u,angle,true),dragged,kept,aspect,angle,false,true):
          linkedPair(p,u,kept,dragged,aspect,angle,false,true);
      }else if(length(d)<=EPS&&pairedLength&&both){
        const into=tangentDirection(p,previous,angle,true),away=tangentDirection(p,partner,angle,true);
        const out=draggingIn?(away??(into&&opposite(into,angle,true))):
          (into??(away&&opposite(away,angle,true)));
        const common=Math.min(length(previous),length(partner));
        points[i]=draggingIn?linkedPair(p,out,length(previous)-common,length(partner)-common,aspect,angle,false,true):
          linkedPair(p,out,length(partner)-common,length(previous)-common,aspect,angle,false,true);
      }else if(length(d)<=EPS){
        // Zero length has no angle of its own. The remaining handle holds
        // the direction and parked controls can expand on a future drag.
        const prevDir=tangentDirection(p,previous,angle,true),oppDir=tangentDirection(p,partner,angle,true);
        const out=draggingIn?(oppDir??(prevDir&&opposite(prevDir,angle,true))):
          (prevDir??(oppDir&&opposite(oppDir,angle,true)));
        points[i]=draggingIn?linkedPair(p,out,0,length(partner),aspect,angle,false,true):
          linkedPair(p,out,length(partner),0,aspect,angle,false,true);
      }else points[i]=p;
      if(p.linked!==true&&points[i]!==p){
        delete points[i].linked;
        if(has(p,'linked'))points[i].linked=p.linked;
        if(has(p,'handleAngle'))points[i].handleAngle=p.handleAngle;else delete points[i].handleAngle;
      }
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
  const outside=['ix','iy','ox','oy'].some(k=>has(p,k)&&!finite(p[k]));
  const to=tangentDirection(p,o,angle,outside),ti=tangentDirection(p,i,angle,outside);
  const u=to??(ti&&opposite(ti,angle,true))??tangentDirection(p,fallback,angle,outside);
  const old=length(o)||length(i)||length(fallback);
  return linkedPair(p,u,length(i)||old,length(o)||old,aspect,angle,false,outside);
}
export function cornerPoint(p){return {x:p.x,y:p.y};}
export const hasPathHandles=p=>has(p,'ix')||has(p,'ox');
export function pathTangentDelta(s,index){
  const p=s.points[index];
  const prev=s.points[index-1]??(s.closed?s.points.at(-1):p);
  const next=s.points[index+1]??(s.closed?s.points[0]:p);
  let dx=(next.x-prev.x)/6,dy=(next.y-prev.y)/6;
  const xEdge=p.x===0||p.x===100,yEdge=p.y===0||p.y===100;
  if(xEdge&&yEdge){
    // Both opposing handles cannot extend outside a corner. Aim along the
    // adjacent segment so at least the interior side is reachable.
    const neighbor=s.points[index+1]??(s.closed?s.points[0]:prev);
    const sign=neighbor===prev&&!s.closed?-1:1;
    dx=(neighbor.x-p.x)*sign/3;dy=(neighbor.y-p.y)*sign/3;
  }
  if(xEdge&&!yEdge&&Math.abs(dy)<.05)return [0,4];
  if(yEdge&&!xEdge&&Math.abs(dx)<.05)return [4,0];
  if(Math.hypot(dx,dy)<.05)return [4,0];
  return [dx,dy];
}
export function togglePathHandles(s,index){
  const p=s.points[index];
  if(!p)return s;
  const points=s.points.slice();
  points[index]=hasPathHandles(p)?cornerPoint(p):smoothPoint(p,...pathTangentDelta(s,index));
  return {...s,points};
}
function segment(s,i){
  if(!Number.isInteger(i)||i<0||i>=s.points.length||(!s.closed&&i===s.points.length-1))return null;
  const j=(i+1)%s.points.length,a=s.points[i],b=s.points[j];
  return {a,b,j,curved:has(a,'ox')||has(b,'ix')};
}
function subdivide(a,b,c,d,t){
  const l=lerp(a,b,t),r=lerp(c,d,t),e=lerp(b,c,t),li=lerp(l,e,t),ri=lerp(e,r,t);
  return {l,r,li,ri,mid:lerp(li,ri,t)};
}
const cubic=(a,b,c,d,t)=>subdivide(a,b,c,d,t).mid;
export function splitPathSegment(s,i,t=.5){
  const seg=segment(s,i);
  if(!seg||s.points.length>=MAX_PATH_POINTS||!Number.isFinite(t)||t<=EPS||t>=1-EPS)return s;
  const points=s.points.slice(),{a,b,j,curved}=seg;
  let mid;
  if(curved){
    // De Casteljau subdivision keeps the original silhouette and tangents.
    const {l,r,li,ri,mid:m}=subdivide(a,control(a,'o'),control(b,'i'),b,t);
    if(!finite(m.x)||!finite(m.y))return s; // Inserting still requires an on-board anchor.
    mid=ctrl(ctrl({...xy(m.x,m.y),linked:true},'i',controlXY(li.x,li.y)),'o',controlXY(ri.x,ri.y));
    points[i]=ctrl(a,'o',controlXY(l.x,l.y));points[j]=ctrl(b,'i',controlXY(r.x,r.y));
  }else{
    // Newly inserted straight-line anchors still need two movable controls.
    // Collinear, in-range controls keep both new segments exactly straight.
    mid=between(a,b,t);
    mid=ctrl(ctrl({...mid,linked:true},'i',between(mid,a,1/3)),'o',between(mid,b,1/3));
  }
  points.splice(i+1,0,mid);return {...s,points};
}
// Compare in screen proportions, not the square storage coordinate space.
export function nearestPathSegment(s,x,y,aspect=1){
  aspect=ratio(aspect);
  const distance=p=>((p.x-x)*aspect)**2+(p.y-y)**2;
  let best=null;
  function candidate(i,t,point){
    const d2=distance(point);
    if(!best||d2<best.distance**2)best={index:i,t,point,distance:Math.sqrt(d2)};
  }
  for(let i=0;i<s.points.length;i++){
    const seg=segment(s,i);if(!seg)continue;
    const {a,b,curved}=seg;
    if(!curved){
      const dx=(b.x-a.x)*aspect,dy=b.y-a.y,den=dx*dx+dy*dy;
      const t=den?clamp(((x-a.x)*aspect*dx+(y-a.y)*dy)/den,0,1):0;
      candidate(i,t,lerp(a,b,t));continue;
    }
    const u=control(a,'o'),v=control(b,'i'),at=t=>cubic(a,u,v,b,t);
    // A cubic can loop, so refine every sampled local minimum rather than
    // assuming a single nearest point. Endpoints are candidates too.
    const n=48,ds=Array.from({length:n+1},(_,j)=>distance(at(j/n)));
    candidate(i,0,a);candidate(i,1,b);
    for(let j=0;j<=n;j++)if(ds[j]<=(ds[j-1]??Infinity)&&ds[j]<=(ds[j+1]??Infinity)){
      let lo=Math.max(0,j-1)/n,hi=Math.min(n,j+1)/n;
      for(let k=0;k<23;k++){
        const l=(2*lo+hi)/3,r=(lo+2*hi)/3;
        if(distance(at(l))<=distance(at(r)))hi=r;else lo=l;
      }
      const t=(lo+hi)/2;candidate(i,t,at(t));
    }
  }
  return best;
}
export function removePathPoint(s,index){
  // A closed linear path needs three points to enclose a region; a curved
  // loop can already be saved with two. Use the existing model's two-point
  // floor for both so editing never silently opens a closed curve.
  if(!Number.isInteger(index)||index<0||index>=s.points.length||s.points.length<=2)return s;
  const points=s.points.slice(),n=points.length,p=points[index];
  if(s.closed||(index>0&&index<n-1)){
    const aIndex=(index+n-1)%n,bIndex=(index+1)%n,a=points[aIndex],b=points[bIndex];
    const d=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y),incoming=control(p,'i'),outgoing=control(p,'o');
    const il=d(p,incoming),ol=d(p,outgoing),t=il/(il+ol);
    if((has(a,'ox')||has(b,'ix'))&&t>.00001&&t<.99999){
      // Undo an untouched subdivision without altering the silhouette, but
      // never force a fit when the user has reshaped either child curve.
      const l=control(a,'o'),r=control(b,'i'),u=lerp(a,l,1/t),v=lerp(b,r,1/(1-t));
      const lu=controlXY(u.x,u.y),rv=controlXY(v.x,v.y),child=subdivide(a,lu,rv,b,t);
      if(d(child.l,l)<.00004&&d(child.r,r)<.00004&&d(child.li,incoming)<.00004&&
        d(child.ri,outgoing)<.00004&&d(child.mid,p)<.00004){
        points[aIndex]=ctrl(a,'o',lu);points[bIndex]=ctrl(b,'i',rv);
      }
    }
  }
  points.splice(index,1);return {...s,points};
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
