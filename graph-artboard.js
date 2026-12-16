import {edgeWeightMetrics,vertexNoteMetrics} from './graph-text-metrics.js?v=218';
import {enhanceGraphMath} from './graph-math-label.js?v=149';
import {graphLayerPlan,usesLayerPaint,paintGraphLayers} from './graph-layer-order.js?v=165';
import {imageDescription} from './graph-raster-image.js?v=156';
import {isDataShape,dataDescription} from './graph-data-shapes.js?v=157';
// Opt-in, resolution-independent drawing surface for ordinary graph documents.
// Coordinates stay normalized in storage; all geometry, strokes and lettering
// share one design-pixel space in the Studio and in the reader.
import {renderConnectors,connectorVisible,describeConnector} from './graph-connectors.js?v=164';
import {withEdgeCurve,validEdgeCurve} from './graph-edge-curves.js?v=164';
import {edgeMode, edgeRoutes} from './graph-edge-routes.js?v=164';
import {shapeElement} from './graph-shapes.js?v=165';
import {graphPoint} from './graph-studio-layout.js?v=165';

import {artboardDimensions,canvasGeometrySpan,validCanvasHeight,MIN_CONTENT_SCALE} from './graph-height.js?v=164';
import {nodeGeometry,nodeBoundary,vertexLabelSize} from './graph-node-geometry.js?v=164';

const owns=(o,k)=>Object.hasOwn(o,k);
const nodePaint=v=>v==='none'||typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
const bounded=(v,lo,hi)=>Number.isFinite(v)&&lo<=v&&v<=hi;
const validIf=(o,k,f)=>!owns(o,k)||f(o[k]);
const allowedArtboardKeys=new Set(['width','height','font','fontSize','heightUnits','contentScale']);
export function validateArtboardStyle(graph) {
  if(owns(graph,'artboard')){
    const a=graph.artboard;
    if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!allowedArtboardKeys.has(k))||
       !owns(a,'width')||!owns(a,'height')||!Number.isInteger(a.width)||!Number.isInteger(a.height)||
       !bounded(a.width,240,1600)||!bounded(a.height,160,1200)||!validIf(a,'heightUnits',validCanvasHeight)||
       !validIf(a,'contentScale',v=>bounded(v,MIN_CONTENT_SCALE,1))||!validIf(a,'font',v=>v==='sans'||v==='serif')||!validIf(a,'fontSize',v=>bounded(v,8,72)))
      throw Error('Самбарын хэмжээ эсвэл үсгийн тохиргоо буруу.');
  }
  for(const n of graph.nodes||[])if(!validIf(n,'fixed',v=>typeof v==='boolean')||!validIf(n,'fill',nodePaint)||!validIf(n,'stroke',nodePaint)||!validIf(n,'strokeWidth',v=>bounded(v,0,12))||!validIf(n,'form',v=>v==='circle'||v==='square'||v==='frame'||v==='rect')||!validIf(n,'size',v=>bounded(v,8,200))
    ||!validIf(n,'labelSize',v=>bounded(v,8,96))||!validIf(n,'annotationSize',v=>bounded(v,8,96))
    ||!validIf(n,'height',v=>(n.form==='frame'||n.form==='rect')&&bounded(v,8,320))
    ||!validIf(n,'radius',v=>n.form==='rect'&&bounded(v,0,100)))
    throw Error('Оройн хэлбэр эсвэл хэмжээ буруу.');
  for(const e of graph.edgeStyles||[])if(e&&!validIf(e,'curve',validEdgeCurve))throw Error('Ирмэгийн муруйн цэгүүд буруу.');
  for(const e of graph.edgeStyles||[])if(e&&(!validIf(e,'labelSize',v=>bounded(v,8,96))||!validIf(e,'width',v=>bounded(v,1,12))||!validIf(e,'arrowhead',v=>v==='open'||v==='solid')||!validIf(e,'arrowSize',v=>bounded(v,4,36))))
    throw Error('Ирмэгийн өргөн эсвэл сумны хэлбэр буруу.');
  return true;
}
export function artboardFrame(board,{x=0,y=0,w,h},{widthFirst=false}={}){
  const {width,height}=artboardDimensions(board);
  const scale=widthFirst?w/width:Math.min(w/width,h/height);
  return {x:x+(w-width*scale)/2,y:widthFirst?y:y+(h-height*scale)/2,w:width*scale,h:height*scale,scale};
}
export function artboardNodePoint(graph,i,preview){
  const n=graph.nodes[i],p=preview??graphPoint(n,i,graph.nodes.length),a=artboardDimensions(graph.artboard);
  return {x:p.x*a.width/100,y:p.y*a.height/100,...nodeGeometry(n)};
}
function framePort(frame,other){
  const dx=other.x-frame.x,dy=other.y-frame.y;
  if(Math.abs(dy)>1e-9)return {x:frame.x,y:frame.y+Math.sign(dy)*frame.ry};
  return {x:frame.x+(dx<0?-1:1)*frame.rx,y:frame.y};
}
function outlinePoint(p,near){
  const dx=near.x-p.x,dy=near.y-p.y;
  return nodeBoundary(p,dx,dy);
}
function frameRoute(old,a,b){
  const p=a.form==='frame'?framePort(a,b):a,q=b.form==='frame'?framePort(b,a):b;
  // Recover the quadratic's offset from the legacy route so parallel edges
  // remain separate, but round the new path around exact frame ports.
  const cx=2*old.x-(old.startTip.x+old.tip.x+a.x+b.x-p.x-q.x)/2;
  const cy=2*old.y-(old.startTip.y+old.tip.y+a.y+b.y-p.y-q.y)/2;
  const control={x:cx,y:cy};
  const start=a.form==='frame'?p:outlinePoint(a,control),end=b.form==='frame'?q:outlinePoint(b,control);
  return {d:`M ${start.x} ${start.y} Q ${cx} ${cy} ${end.x} ${end.y}`,
    controls:[control],x:(start.x+2*cx+end.x)/4,y:(start.y+2*cy+end.y)/4,startTip:start,tip:end,
    startAngle:Math.atan2(start.y-cy,start.x-cx),angle:Math.atan2(end.y-cy,end.x-cx)};
}
export function artboardRoutes(graph,points=graph.nodes.map((_,i)=>artboardNodePoint(graph,i))){
  // Legacy pill/HTML nodes have a 3px clearance on rectangular intersections.
  // An artboard meets the *actual* square exactly, including touching cells.
  const pts=points.map(p=>p.form==='rect'?{...p,precise:true}:p.boxed?{...p,rx:p.rx-3,ry:p.ry-3}:p);
  const routes=edgeRoutes(graph,pts),indices=new Map(graph.nodes.map((n,i)=>[n.id,i])),counts=new Map();
  const midpoint=artboardDimensions(graph.artboard).height/2;
  for(const [i,[from,to]] of graph.edges.entries()){
    const a=points[indices.get(from)],b=points[indices.get(to)];
    if(from!==to){
      if(a.form==='frame'||b.form==='frame')routes[i]=frameRoute(routes[i],a,b);
      continue;
    }
    const p=a,rank=counts.get(from)||0;counts.set(from,rank+1);
    const sign=p.y>midpoint?-1:1,dy=p.ry*(p.boxed?1:.8);
    const dx=p.rx*.6,loopY=p.corner>0&&dx>p.rx-p.corner?p.ry-p.corner+Math.sqrt(Math.max(0,p.corner**2-(dx-p.rx+p.corner)**2)):dy,sy=p.y+sign*loopY,cy=sy+sign*(p.ry+22+12*rank),span=p.rx+20+12*rank;
    const startTip={x:p.x-dx,y:sy},tip={x:p.x+dx,y:sy};
    routes[i]={d:`M ${startTip.x} ${sy} C ${p.x-span} ${cy} ${p.x+span} ${cy} ${tip.x} ${sy}`,
      controls:[{x:p.x-span,y:cy},{x:p.x+span,y:cy}],x:p.x,y:(sy+3*cy)/4,startTip,tip,startAngle:Math.atan2(sy-cy,span-dx),angle:Math.atan2(sy-cy,dx-span)};
  }
  const {width:w,height:h}=artboardDimensions(graph.artboard);
  return routes.map((r,i)=>{
    const [a,b]=graph.edges[i];
    if(a!==b)r.nodePorts=[points[indices.get(a)],points[indices.get(b)]];
    return withEdgeCurve(r,graph.edgeStyles?.[i]?.curve,{w,h});
  });
}
export function artboardArrowPath({x,y},angle,width=2,style='solid',arrowSize){
  const len=arrowSize??Math.max(8,2.8*width),half=len*.46,dx=Math.cos(angle),dy=Math.sin(angle);
  const pos=(along,across)=>(x-along*dx-across*dy)+' '+(y-along*dy+across*dx);
  return style==='open'?`M ${pos(len,-half)} Q ${pos(len*.73,0)} ${x} ${y} Q ${pos(len*.73,0)} ${pos(len,half)}`:
    `M ${x} ${y} L ${pos(len,-half)} L ${pos(len,half)} Z`;
}

const ink='var(--graph-art-ink, #111111)',paper='var(--graph-art-paper, #ffffff)';
export function artboardColor(value,fallback=ink){
  if(!value)return fallback;
  switch(value.toLowerCase()){
    case 'none':return 'none';
    case '#000000':return ink;
    case '#ffffff':return paper;
    default:return value;
  }
}
// Fixed, non-theme fills remain the author's color. Choose a legible default
// label on those fills even when the rest of the drawing switches to dark ink.
export function artboardTextColor(fill,explicit){
  if(explicit)return artboardColor(explicit);
  if(!fill||fill==='none'||fill.toLowerCase()==='#ffffff')return ink;
  if(fill.toLowerCase()==='#000000')return paper;
  const [r,g,b]=[1,3,5].map(i=>parseInt(fill.slice(i,i+2),16)/255)
    .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return (.2126*r+.7152*g+.0722*b)>.179?'#101010':'#ffffff';
}
// Presentation only: never replace the saved six-digit color with a CSS token.
export function artboardShapePresentation(s){
  const colors={...s};
  if(s.stroke)colors.stroke=artboardColor(s.stroke);
  if(s.fill)colors.fill=artboardColor(s.fill);
  if(s.textColor||(s.fill&&s.fill!=='none'))colors.textColor=artboardTextColor(s.fill==='none'?undefined:s.fill,s.textColor);
  return colors;
}
const NS='http://www.w3.org/2000/svg';
function svg(tag,attrs={},text){
  const el=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
  if(text!==undefined)el.textContent=text;
  return el;
}
const textAt=(x,y,fill,text,attrs={})=>enhanceGraphMath(svg('text',{x,y,'text-anchor':'middle','dominant-baseline':'central',fill,...attrs},text),text);
let number=0;
export function renderGraphArtboard(graph,options={}){
  const {font='sans',fontSize=16,heightUnits}=graph.artboard,{width,height}=artboardDimensions(graph.artboard);
  const root=svg('svg',{class:'graph-artboard-view',viewBox:`0 0 ${width} ${height}`,width,height,
    preserveAspectRatio:'xMidYMid meet',role:'img','font-size':fontSize,
    'font-family':font==='serif'?'"Times New Roman", Georgia, serif':'system-ui, sans-serif',
    'data-canvas-height':heightUnits??canvasGeometrySpan(graph.artboard)});
  const nonce=++number,lang=options.lang??document.documentElement?.lang,en=lang==='en',
    name=options.label||graph.caption||(en?'Diagram':'Диаграмм'),title=svg('title',{id:'graph-art-title-'+nonce},name);
  const points=graph.nodes.map((_,i)=>artboardNodePoint(graph,i)),high=new Set(graph.highlights||[]);
  const descriptions=[], layer=svg('g',{class:'artboard-shapes'});
  const {resolve}=graphLayerPlan(graph);
  const visible=(kind,id)=>{
    const ref=resolve(kind,id);
    return ref[0]!=='layer'||!graph.layers[ref[1]].hidden;
  };
  if(!graph.shapesOnly){
    const vertices=graph.nodes.filter(n=>visible('node',n.id)).map(n=>n.id+': '+n.label+(n.annotation?' ('+n.annotation+')':''));
    const links=graph.edges.flatMap(([u,v],i)=>visible('edge',i)?[u+' '+edgeMode(graph,i).symbol+' '+v+(graph.edgeStyles?.[i]?.label?': '+graph.edgeStyles[i].label:'')]:[]);
    if(vertices.length)descriptions.push((en?'Vertices: ':'Орой: ')+vertices.join('; '));
    if(links.length)descriptions.push((en?'Edges: ':'Ирмэг: ')+links.join('; '));
  }
  const connectors=(graph.connectors??[]).filter((c,i)=>visible('connector',i)&&connectorVisible(graph,c)).map(c=>describeConnector(graph,c,lang));
  if(connectors.length)descriptions.push((en?'Connectors: ':'Холбоос: ')+connectors.join('; '));
  const written=(graph.shapes||[]).filter((_,i)=>visible('shape',i)).map(s=>isDataShape(s.type)?dataDescription(s):s.type==='image'?imageDescription(s,en):s.text).filter(Boolean);
  if(written.length)descriptions.push((en?'Labels: ':'Тэмдэглэгээ: ')+written.join('; '));
  const desc=svg('desc',{id:'graph-art-desc-'+nonce},descriptions.join('. '));
  root.setAttribute('aria-labelledby',title.id);root.setAttribute('aria-describedby',desc.id);
  const ordered=usesLayerPaint(graph);
  root.append(title,desc);
  // Ordered painting moves visible objects out of temporary containers.
  // Keep those containers detached so hidden objects cannot still be painted.
  if(!ordered)root.append(layer);
  (graph.shapes||[]).forEach((s,i)=>{
    const el=shapeElement(artboardShapePresentation(s),{x:0,y:0,w:width,h:height,metricsScale:graph.artboard.contentScale,scaleStrokeWithTransform:true},ink);
    el.setAttribute('data-shape-index',String(i));
    layer.append(el);
  });
  const connectorLayer=graph.connectors?.length?renderConnectors(graph,{x:0,y:0,w:width,h:height},
    {ink,resolveColor:artboardColor,nodeBounds:new Map(points.map((p,i)=>[graph.nodes[i].id,p]))}):svg('g',{});
  if(!ordered&&graph.connectors?.length)root.append(connectorLayer);
  const frames=svg('g',{class:'artboard-frames'}),edges=svg('g',{class:'artboard-edges'}),nodes=svg('g',{class:'artboard-nodes'}),labels=svg('g',{class:'artboard-labels'});
  const nodesById=new Map(graph.nodes.map(n=>[n.id,n]));
  if(!graph.shapesOnly)artboardRoutes(graph,points).forEach((r,i)=>{
    const s=graph.edgeStyles?.[i]||{},mode=edgeMode(graph,i),color=artboardColor(s.color),weight=s.width??1.6,
      arrowhead=s.arrowhead??'solid',g=svg('g',{'data-graph-edge':i});
    g.append(svg('path',{class:'artboard-edge',d:r.d,fill:'none',stroke:color,'stroke-width':weight}));
    const head=(tip,angle,side)=>g.append(svg('path',{class:'artboard-arrow','data-arrow-end':side,
      d:artboardArrowPath(tip,angle,weight,arrowhead,s.arrowSize),fill:arrowhead==='open'?'none':color,
      stroke:arrowhead==='open'?color:'none','stroke-width':weight,'stroke-linejoin':'round','stroke-linecap':'round'}));
    if(mode.start)head(r.startTip,r.startAngle,'start');if(mode.end)head(r.tip,r.angle,'end');
    if(s.label&&!s.hideLabel){
      const [from,to]=graph.edges[i].map(id=>nodesById.get(id));
      const {size,dy}=edgeWeightMetrics(s,from,to,fontSize);
      labels.append(textAt(r.x+(s.labelDx??0),r.y+dy,color,s.label,{'data-edge-label':i,'font-size':size}));
    }
    edges.append(g);
  });
  if(!graph.shapesOnly)graph.nodes.forEach((n,i)=>{
    const {x,y,rx:r,ry,corner,form,boxed,size}=points[i],g=svg('g',{'data-node-id':n.id});
    if(form==='frame'){
      g.setAttribute('data-node-form','frame');
      g.append(svg('rect',{x:x-r,y:y-ry,width:size,height:2*ry,fill:'none',stroke:artboardColor(n.stroke??n.color),
        'stroke-width':n.strokeWidth??1.15,class:'artboard-node-body artboard-frame-body'}));
      frames.append(g);return;
    }
    const fill=artboardColor(n.fill??n.color,high.has(n.id)?'var(--graph-art-highlight,#c5c5c5)':paper),
      attrs={fill,stroke:artboardColor(n.stroke,ink),'stroke-width':n.strokeWidth??1.15,class:'artboard-node-body'};
    g.append(boxed?svg('rect',{...attrs,x:x-r,y:y-ry,width:size,height:ry*2,...(form==='rect'?{rx:corner,ry:corner}:{})}):
      svg('circle',{...attrs,cx:x,cy:y,r}),textAt(x,y,artboardTextColor(n.fill??n.color,n.textColor),n.label,{class:'artboard-node-label','font-size':vertexLabelSize(n,fontSize)}));
    if(n.annotation){
      const {size,dy}=vertexNoteMetrics(n,fontSize);
      labels.append(textAt(x+(n.annotationDx??0),y+dy,artboardColor(n.annotationColor),n.annotation,{'data-node-note':n.id,'font-size':size}));
    }
    nodes.append(g);
  });
  if(ordered){
    const items=(source,type,key,id=Number)=>[...source.children].map(el=>[type,id(el.getAttribute(key)),el]);
    root.append(...paintGraphLayers(graph,[
      ...items(layer,'shape','data-shape-index'),...items(connectorLayer,'connector','data-connector'),
      ...items(frames,'node','data-node-id',String),...items(edges,'edge','data-graph-edge'),
      ...items(nodes,'node','data-node-id',String),
      ...[...labels.children].map(el=>el.hasAttribute('data-node-note')?['node',el.getAttribute('data-node-note'),el]:
        ['edge',+el.getAttribute('data-edge-label'),el])
    ]));
  }else if(!graph.shapesOnly){
    if(points.some(p=>p.form==='frame'))root.append(frames);
    root.append(edges,nodes,labels);
  }
  return root;
}
