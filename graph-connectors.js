import {enhanceGraphMath} from './graph-math-label.js?v=149';
import {nodeBoundary,nodeGeometry,hasResponsiveNodeGeometry} from './graph-node-geometry.js?v=164';

// Decorative connectors follow drawing objects without changing graph topology.
export const MAX_CONNECTORS=100;
const own=(o,k)=>Object.hasOwn(o,k);
const inRange=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const includes=(...values)=>v=>values.includes(v);
const validProperties={
  stroke:v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v),
  width:v=>inRange(v,1,12),
  arrowSize:v=>inRange(v,4,36),
  arrowhead:includes('open','solid'),
  direction:includes('none','forward','reverse','both'),
  route:includes('auto','elbow'),
  dash:includes('solid','dash','dot'),
  labelSize:v=>inRange(v,8,96),
  label:v=>typeof v==='string'&&v.length<=100,
};
export function validateConnectors(graph){
  if(!own(graph,'connectors'))return true;
  const list=graph.connectors, count=graph.shapes?.length??0;
  const ids=new Set((graph.nodes??[]).map(n=>n.id));
  const validEnd=i=>typeof i==='string'?ids.has(i):Number.isInteger(i)&&i>=0&&i<count;
  if(!Array.isArray(list)||list.length>MAX_CONNECTORS||Array.from(list).some(c=>
    !c||typeof c!=='object'||Array.isArray(c)||!own(c,'from')||!own(c,'to')||
    !validEnd(c.from)||!validEnd(c.to)||c.from===c.to||(typeof c.from==='string'&&typeof c.to==='string')||
    Object.entries(c).some(([key,v])=>key!=='from'&&key!=='to'&&(!own(validProperties,key)||!validProperties[key](v)))))
    throw Error('Дүрс хоорондын холбоосын тохиргоо буруу.');
  return true;
}

export const isVertexEndpoint=end=>typeof end==='string';
export const connectorVisible=(graph,c)=>!graph.shapesOnly||(!isVertexEndpoint(c.from)&&!isVertexEndpoint(c.to));
const identity=end=>end;

// The array order is the z-order; remapping must be atomic with a reorder/delete.
// Keep endpoint types distinct: numeric-looking node IDs are still strings.
export function remapConnectors(graph,mapShape=identity,mapNode=identity){
  if(!graph.connectors)return;
  const map=end=>isVertexEndpoint(end)?mapNode(end):mapShape(end);
  const gone=end=>end===undefined||end===null||end<0&&!isVertexEndpoint(end);
  graph.connectors=graph.connectors.flatMap(c=>{
    const from=map(c.from),to=map(c.to);
    return gone(from)||gone(to)?[]:[{...c,from,to}];
  });
  if(!graph.connectors.length)delete graph.connectors;
}
const NS='http://www.w3.org/2000/svg';
const svg=(tag,attrs={},text)=>{
  const el=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
  if(text!==undefined)el.textContent=text;
  return el;
};
const px=(p,f)=>({x:f.x+f.w*p.x/100,y:f.y+f.h*p.y/100});
const cubic=(a,b,c,d,t)=>{
  const m=1-t;
  return {x:m*m*m*a.x+3*m*m*t*b.x+3*m*t*t*c.x+t*t*t*d.x,
    y:m*m*m*a.y+3*m*m*t*b.y+3*m*t*t*c.y+t*t*t*d.y};
};
function sampledPath(shape,frame){
  if(!shape.points?.length)return [];
  const points=shape.points;const outline=[px(points[0],frame)];
  const n=points.length-(shape.closed?0:1);
  for(let i=0;i<n;i++){
    const a=points[i],b=points[(i+1)%points.length];
    if(a.ox!==undefined||b.ix!==undefined){
      const o=a.ox===undefined?a:{x:a.ox,y:a.oy},j=b.ix===undefined?b:{x:b.ix,y:b.iy};
      for(let jn=1;jn<=12;jn++)outline.push(px(cubic(a,o,j,b,jn/12),frame));
    }else outline.push(px(b,frame));
  }
  return outline;
}
function boundary(shape,frame){
  const k=frame.scale??1;
  let outline=[],ellipse=false;
  if(shape.type==='path')outline=sampledPath(shape,frame);
  else if(shape.type==='line'||shape.type==='brace'){
    outline=[px({x:shape.x1,y:shape.y1},frame),px({x:shape.x2,y:shape.y2},frame)];
  }else if(shape.type==='text'){
    const {x,y}=px(shape,frame),size=(shape.size??14)*k;
    const width=Math.min(frame.w,size*Math.max(1,[...shape.text].length)*.54);
    outline=[{x:x-width/2,y:y-size/2},{x:x+width/2,y:y+size/2}];
  }else{
    outline=[px(shape,frame),px({x:shape.x+shape.w,y:shape.y+shape.h},frame)];
    ellipse=shape.type==='pie';
  }
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const p of outline){left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);}
  const x=(left+right)/2,y=(top+bottom)/2,rx=Math.max(1,(right-left)/2),ry=Math.max(1,(bottom-top)/2);
  return {x,y,rx,ry,ellipse,outline:shape.type==='path'&&shape.closed?outline:null};
}
const cross=(x,y,a,b)=>x*b-y*a;
function port(p,towards,fallback){
  let dx=towards.x-p.x,dy=towards.y-p.y;
  if(Math.hypot(dx,dy)<.001){dx=fallback;dy=0;}
  if(p.node)return nodeBoundary(p,dx,dy);
  if(p.outline?.length){
    let outer=-1;
    for(let i=1;i<p.outline.length;i++){
      const a=p.outline[i-1],b=p.outline[i],sx=b.x-a.x,sy=b.y-a.y;
      const d=cross(dx,dy,sx,sy);if(Math.abs(d)<1e-9)continue;
      const vx=a.x-p.x,vy=a.y-p.y;
      const t=cross(vx,vy,sx,sy)/d,u=cross(vx,vy,dx,dy)/d;
      if(t>=0&&u>=-1e-9&&u<=1+1e-9)outer=Math.max(outer,t);
    }
    if(outer>=0)return {x:p.x+dx*outer,y:p.y+dy*outer};
  }
  const t=p.ellipse?Math.hypot(dx/p.rx,dy/p.ry):Math.max(Math.abs(dx)/p.rx,Math.abs(dy)/p.ry);
  return {x:p.x+dx/t,y:p.y+dy/t};
}

function fallbackVertexBounds(graph,frame){
  const scale=frame.scale??1,nodes=graph.nodes??[];
  return new Map(nodes.map((n,i)=>{
    const angle=2*Math.PI*i/nodes.length-Math.PI/2;
    const point=px({x:n.x??50+38*Math.cos(angle),y:n.y??50+35*Math.sin(angle)},frame);
    const g=graph.artboard||hasResponsiveNodeGeometry(n)?nodeGeometry(n):
      {rx:Math.max(18,Math.min(80,10+[...n.label].length*3.6)),ry:18,corner:18,boxed:true};
    return [n.id,{...point,rx:g.rx*scale,ry:g.ry*scale,corner:(g.corner??0)*scale,boxed:g.boxed}];
  }));
}

export function connectorRoutes(graph,frame,nodeBounds){
  const bounds=new Map(),pairs=new Map(),links=graph.connectors||[];
  const vertex=links.some(c=>isVertexEndpoint(c.from)||isVertexEndpoint(c.to))&&!graph.shapesOnly?
    nodeBounds??fallbackVertexBounds(graph,frame):new Map();
  const get=end=>{
    if(!isVertexEndpoint(end)){
      if(!bounds.has(end)&&graph.shapes?.[end])bounds.set(end,boundary(graph.shapes[end],frame));
      return bounds.get(end);
    }
    const point=vertex.get(end);
    return point?{...point,node:true}:undefined;
  };
  // Encode typed endpoints as a JSON pair, avoiding collisions such as
  // the first shape (0) and a vertex named "0".
  const before=(a,b)=>typeof a===typeof b?a<b:!isVertexEndpoint(a);
  const keys=links.map(({from,to},i)=>{
    const forward=before(from,to),key=JSON.stringify(forward?[from,to]:[to,from]);
    if(!pairs.has(key))pairs.set(key,[]);pairs.get(key).push(i);return {key,forward};
  });
  return links.map((c,i)=>{
    if(!connectorVisible(graph,c))return null;
    const {from,to}=c,a=get(from),b=get(to),{key,forward}=keys[i],group=pairs.get(key);
    if(!a||!b)return null;
    const vx=b.x-a.x,vy=b.y-a.y,distance=Math.hypot(vx,vy);
    const offset=(group.indexOf(i)-(group.length-1)/2)*24*(forward?1:-1)*(frame.scale??1);
    const center={x:(a.x+b.x)/2-offset*vy/(distance||1),y:(a.y+b.y)/2+offset*(distance?vx/distance:1)};
    if(c.route==='elbow'){
      const horizontal=Math.abs(vx)>=Math.abs(vy),turn=horizontal?(a.x+b.x)/2+offset:(a.y+b.y)/2+offset;
      const first=horizontal?{x:turn,y:a.y}:{x:a.x,y:turn};
      const last=horizontal?{x:turn,y:b.y}:{x:b.x,y:turn};
      const start=port(a,first,1),end=port(b,last,-1);
      return {start,end,first,last,x:(first.x+last.x)/2,y:(first.y+last.y)/2,
        startAngle:Math.atan2(start.y-first.y,start.x-first.x),endAngle:Math.atan2(end.y-last.y,end.x-last.x)};
    }
    const start=port(a,center,1),end=port(b,center,-1);
    return {start,end,center,x:(start.x+2*center.x+end.x)/4,y:(start.y+2*center.y+end.y)/4,
      startAngle:Math.atan2(start.y-center.y,start.x-center.x),endAngle:Math.atan2(end.y-center.y,end.x-center.x)};
  });
}
export function describeConnector(graph,c,language){
  const en=language==='en';
  const name=endpoint=>{
    if(isVertexEndpoint(endpoint))return graph.nodes.find(n=>n.id===endpoint)?.label??endpoint;
    const s=graph.shapes[endpoint];
    return s.text||((en?'Shape ':'Дүрс ')+(endpoint+1));
  };
  const symbol={none:'—',forward:'→',reverse:'←',both:'↔'}[c.direction??'none'];
  return name(c.from)+' '+symbol+' '+name(c.to)+(c.label?' : '+c.label:'');
}
export function arrowPath({x,y},angle,length,style='solid'){
  const dx=Math.cos(angle),dy=Math.sin(angle),half=length*.46;
  const pt=(along,across)=>`${x-dx*along-dy*across} ${y-dy*along+dx*across}`;
  return style==='open'?`M ${pt(length,-half)} L ${x} ${y} L ${pt(length,half)}`:
    `M ${x} ${y} L ${pt(length,-half)} L ${pt(length,half)} Z`;
}
export function renderConnectors(graph,frame,{selected=null,editor=false,ink='currentColor',resolveColor=(color)=>color??ink,nodeBounds}={}){
  const layer=svg('g',{class:'graph-connectors'});
  if(!graph.connectors?.length)return layer;
  const k=frame.scale??1;
  connectorRoutes(graph,frame,nodeBounds).forEach((r,i)=>{
    if(!r)return;
    const s=graph.connectors[i],w=(s.width??1.6)*k,color=resolveColor(s.stroke),open=s.arrowhead==='open';
    const d=r.first?`M ${r.start.x} ${r.start.y} L ${r.first.x} ${r.first.y} L ${r.last.x} ${r.last.y} L ${r.end.x} ${r.end.y}`:`M ${r.start.x} ${r.start.y} Q ${r.center.x} ${r.center.y} ${r.end.x} ${r.end.y}`;
    const g=svg('g',{'data-connector':i,class:'graph-connector'+(editor?' gs-edge':'')+(selected===i?' gs-active':'')});
    if(editor)g.append(svg('path',{d,class:'gs-edge-hit','vector-effect':'non-scaling-stroke'}));
    const body=svg('path',{d,class:'graph-connector-body',fill:'none',stroke:color,'stroke-width':w+(selected===i?1.6:0)});
    if(s.dash==='dash')body.setAttribute('stroke-dasharray',`${w*4} ${w*2.5}`);
    if(s.dash==='dot'){body.setAttribute('stroke-dasharray',`0 ${w*2.5}`);body.setAttribute('stroke-linecap','round');}
    g.append(body);
    const length=(s.arrowSize??Math.max(8,(s.width??1.6)*2.8))*k;
    const head=(p,angle,side)=>g.append(svg('path',{class:'graph-connector-arrow','data-arrow-end':side,
      d:arrowPath(p,angle,length,s.arrowhead),fill:open?'none':color,stroke:open?color:'none','stroke-width':w,
      'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'}));
    if(s.direction==='reverse'||s.direction==='both')head(r.start,r.startAngle,'start');
    if(s.direction==='forward'||s.direction==='both')head(r.end,r.endAngle,'end');
    if(s.label)g.append(enhanceGraphMath(svg('text',{x:r.x,y:r.y-6*k,'text-anchor':'middle','font-size':(s.labelSize??12)*k,fill:color},s.label),s.label));
    layer.append(g);
  });
  return layer;
}
