// Free transforms change geometry only; corner scaling can also scale the design metrics.
import {resizeExplicitVertexLabel} from './graph-node-geometry.js?v=164';
import {angleBetweenPathHandles,boundPathControl} from './graph-vector-path.js?v=156';

const own=(o,key)=>Object.hasOwn(o,key);
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const round=n=>Math.round(n*1e6)/1e6;
const pct=n=>round(clamp(n,0,100));
const EPS=1e-7;
const isBox=s=>Number.isFinite(s?.w)&&Number.isFinite(s?.h);
const endShape=s=>s.type==='line'||s.type==='brace';
const pathPrefixes=['','i','o'];
const point=(x,y)=>({x,y});
const wide=b=>b.right-b.left,tall=b=>b.bottom-b.top;

function shapePoints(s){
  if(s.type==='path')return s.points.flatMap(p=>pathPrefixes.flatMap(k=>own(p,k+'x')&&(!k||[p[k+'x'],p[k+'y']].every(v=>v>=0&&v<=100))?[point(p[k+'x'],p[k+'y'])]:[]));
  if(endShape(s))return [point(s.x1,s.y1),point(s.x2,s.y2)];
  if(isBox(s))return [point(s.x,s.y),point(s.x+s.w,s.y+s.h)];
  return [point(s.x,s.y)];
}

export function makeResizeTarget({shapes,nodes,minHeight=1,minWidth=1,aspect=1,topology=false,scaleArtwork=false,textBounds=[],limits=[0,Infinity]}){
  const singleNode=!topology&&nodes.length===1&&!shapes.length?nodes[0]:null;
  const points=singleNode?[
    point(singleNode.x-singleNode.rx,singleNode.y-singleNode.ry),
    point(singleNode.x+singleNode.rx,singleNode.y+singleNode.ry),
  ]:[...shapes.flatMap(([,s])=>shapePoints(s)),...textBounds,...nodes.flatMap(n=>scaleArtwork||topology?[point(n.x-n.rx,n.y-n.ry),point(n.x+n.rx,n.y+n.ry)]:[point(n.x,n.y)])];
  const box={left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
  for(const {x,y} of points){
    box.left=Math.min(box.left,x);box.right=Math.max(box.right,x);
    box.top=Math.min(box.top,y);box.bottom=Math.max(box.bottom,y);
  }
  if(!points.length||wide(box)<EPS&&tall(box)<EPS)return null;
  return {box,shapes,nodes,singleNode,aspect,minHeight,minWidth,scaleArtwork,limits};
}
const cursor={nw:'nwse-resize',se:'nwse-resize',ne:'nesw-resize',sw:'nesw-resize',n:'ns-resize',s:'ns-resize',w:'ew-resize',e:'ew-resize'};
export function resizeHandleNames(target,lock){
  const x=wide(target.box)>EPS,y=tall(target.box)>EPS;
  if(x&&y)return lock?['nw','ne','se','sw']:['nw','n','ne','e','se','s','sw','w'];
  // A zero-width/height path has no perpendicular geometry to rescale.
  return x?['w','e']:['n','s'];
}
function axisFactor(value,old,low,high){return clamp(value/old,Math.min(low,high),high);}

export function resizeFromDelta(target,handle,dx,dy,lockAspect=false){
  const {box,shapes,nodes,singleNode,aspect,minHeight,minWidth,scaleArtwork,limits}=target;
  const px=handle.includes('w')?-1:handle.includes('e')?1:0;
  const py=handle.includes('n')?-1:handle.includes('s')?1:0;
  const w=wide(box),h=tall(box),ax=px<0?box.right:px>0?box.left:(box.left+box.right)/2;
  const ay=py<0?box.bottom:py>0?box.top:(box.top+box.bottom)/2;
  const domain=singleNode?{left:Math.min(box.left,0),top:Math.min(box.top,0),right:Math.max(100,box.right),bottom:Math.max(100,box.bottom)}
    :{left:0,top:0,right:100,bottom:100};
  const available=(left,right,origin,dir)=>dir<0?origin-left:dir>0?right-origin:2*Math.min(origin-left,right-origin);
  const maxX=w>EPS?available(domain.left,domain.right,ax,px)/w:Infinity;
  const maxY=h>EPS?available(domain.top,domain.bottom,ay,py)/h:Infinity;
  let minX=w>EPS?Math.min(1,1e-4/w):1,minY=h>EPS?Math.min(1,1e-4/h):1;
  for(const [,s] of shapes)if(isBox(s)){minX=Math.max(minX,minWidth/s.w);minY=Math.max(minY,minHeight/s.h);}
  let sx=1,sy=1;
  const roundNode=singleNode&&(singleNode.form==='square'||singleNode.form==='circle');
  let mx=maxX,my=maxY;
  if(singleNode){
    minX=Math.max(minX,8/singleNode.width);minY=Math.max(minY,8/singleNode.height);
    mx=Math.min(mx,200/singleNode.width);my=Math.min(my,(roundNode?200:320)/singleNode.height);
  }
  if((lockAspect||roundNode)&&w>EPS&&h>EPS){
    // Find the closest point on the original diagonal in screen/design units.
    const x=px*w*aspect,y=py*h;
    const scaled=1+((dx*aspect)*x+dy*y)/(x*x+y*y);
    const least=Math.max(Math.min(1,minX),Math.min(1,minY),limits[0]);
    sx=sy=clamp(scaled,least,Math.max(least,Math.min(mx,my,limits[1])));
  }else{
    if(px&&w>EPS)sx=axisFactor(w+px*dx,w,minX,mx);
    if(py&&h>EPS)sy=axisFactor(h+py*dy,h,minY,my);
  }
  if(lockAspect&&scaleArtwork&&!(w>EPS&&h>EPS)){
    sx=sy=clamp(w>EPS?sx:sy,limits[0],limits[1]);
  }
  const unchanged=Math.abs(sx-1)<EPS&&Math.abs(sy-1)<EPS;
  const x=(n,control=false)=>sx===1?n:(control?boundPathControl:pct)(ax+sx*(n-ax)),y=(n,control=false)=>sy===1?n:(control?boundPathControl:pct)(ay+sy*(n-ay));
  return {changed:!unchanged,scaleX:sx,scaleY:sy,shapes:shapes.map(([i,s])=>{
    if(unchanged)return [i,s];
    const next=resizeShape(s,x,y,sx,sy,aspect,minHeight,minWidth);
    if(scaleArtwork&&s.type!=='image')next.visualScale=(s.visualScale??1)*sx;
    return [i,next];
  }),
    nodes:nodes.map(n=>{
      const out={...n.node,x:x(n.x),y:y(n.y)};
      if(scaleArtwork&&!unchanged&&n.scaleFields){
        if(n.legacy){out.form='rect';out.radius=18;}
        for(const [key,[v]] of Object.entries(n.scaleFields))out[key]=v*sx;
      }else if(singleNode&&!unchanged){
        if(n.legacy){out.form='rect';out.radius=18;}
        out.size=round(clamp(n.width*sx,8,200));
        if(!roundNode)out.height=round(clamp(n.height*sy,8,320));
        resizeExplicitVertexLabel(out,{width:n.width,height:n.height,labelSize:n.node.labelSize});
      }
      return [n.id,unchanged?n.node:out];
    })};
}

function resizeShape(s,x,y,sx,sy,aspect,minHeight,minWidth){
  if(s.type==='path')return {...s,points:s.points.map(p=>{
    const next={...p};for(const k of pathPrefixes)if(own(p,k+'x')){
      next[k+'x']=x(p[k+'x'],!!k);next[k+'y']=y(p[k+'y'],!!k);
    }
    // Non-uniform affine scaling changes a non-straight handle angle. Keep
    // linkage but store the angle of the transformed controls for future edits.
    if(p.linked&&Math.abs(sx-sy)>EPS){
      const angle=angleBetweenPathHandles(next,aspect);
      if(angle!==null){
        if(Math.abs(angle-180)<1e-4)delete next.handleAngle;
        else next.handleAngle=angle;
      }
    }
    return next;
  })};
  if(endShape(s))return {...s,x1:x(s.x1),y1:y(s.y1),x2:x(s.x2),y2:y(s.y2)};
  if(isBox(s))return {...s,x:x(s.x),y:y(s.y),
    w:sx===1?s.w:round(Math.min(100-x(s.x),Math.max(minWidth,s.w*sx))),
    h:sy===1?s.h:round(Math.min(100-y(s.y),Math.max(minHeight,s.h*sy)))};
  return {...s,x:x(s.x),y:y(s.y)};
}
const NS='http://www.w3.org/2000/svg';
function svg(tag,attrs){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;}

export function scaleLimits(fields){
  let low=0,high=Infinity;
  for(const [value,min,max] of fields){
    if(value>0)low=Math.max(low,Math.min(1,min/value));
    if(value!==0)high=Math.min(high,Math.max(1,max/Math.abs(value)));
  }
  return [low,high];
}

export function resizeOverlay(target,frame,zoom,lock){
  const {box}=target,x=v=>frame.x+v*frame.w/100,y=v=>frame.y+v*frame.h/100;
  const cx=x((box.left+box.right)/2),cy=y((box.top+box.bottom)/2);
  const r=4.5/zoom,hit=10/zoom,extent=15/zoom;
  // Separate small handles visually without altering the drag's true pivot.
  const rx=Math.max((x(box.right)-x(box.left))/2,extent),ry=Math.max((y(box.bottom)-y(box.top))/2,extent);
  const out=svg('g',{class:'gs-object-resize-box','aria-hidden':'true'});
  out.append(svg('rect',{class:'gs-object-resize-outline',x:cx-rx,y:cy-ry,width:2*rx,height:2*ry,'vector-effect':'non-scaling-stroke'}));
  for(const key of resizeHandleNames(target,lock)){
    const hx=cx+(key.includes('w')?-rx:key.includes('e')?rx:0),hy=cy+(key.includes('n')?-ry:key.includes('s')?ry:0);
    const handle=svg('g',{'data-object-resize-handle':key,cursor:cursor[key]});
    handle.append(svg('rect',{x:hx-hit,y:hy-hit,width:2*hit,height:2*hit,fill:'transparent','pointer-events':'all'}),
      svg('rect',{class:'gs-object-resize-mark',x:hx-r,y:hy-r,width:2*r,height:2*r,rx:r*.2,'vector-effect':'non-scaling-stroke','pointer-events':'none'}));
    out.append(handle);
  }
  return out;
}
