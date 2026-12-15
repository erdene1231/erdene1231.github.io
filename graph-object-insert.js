import {boundPathControl} from './graph-vector-path.js?v=156';
import {hasNeutralDrawingPlaceholder} from './graph-layer-order.js?v=165';
import {scaleEdgeCurve} from './graph-edge-curves.js?v=164';
import {splitGraphForLibrary} from './graph-format.js?v=168';
import {validateExtendedBlock} from './tutorial-blocks.js?v=168';
import {nodeGeometry} from './graph-node-geometry.js?v=164';
import {artboardDimensions} from './graph-height.js?v=164';
import {graphPoint} from './graph-studio-layout.js?v=165';
import {maxGraphNodes} from './graph-limits.js?v=130';
import {MAX_GRAPH_GROUPS,isGraphObject,groupRefs} from './graph-groups.js?v=165';

const size=items=>items?.length??0;
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const round=n=>Math.round(n*1e6)/1e6;
// v135's vertical display span in units per active board width.
const heightSpan=graph=>graph.artboard?.heightUnits??(graph.artboard?100*graph.artboard.height/graph.artboard.width:100);
const minHeight=graph=>graph.artboard?.heightUnits===undefined?1:10/graph.artboard.heightUnits;
const idKey=r=>JSON.stringify(r);
const transient=s=>'Нэмэх графын '+s+' одоогийн самбарын багтаамжаас хэтэрлээ.';
const inBoard=v=>Number.isFinite(v)&&v>=0&&v<=100;
const pointRows=s=>{
 if(s.type==='path')return s.points.flatMap(p=>[[p.x,p.y],...[['ix','iy'],['ox','oy']].flatMap(keys=>keys.every(k=>inBoard(p[k]))?[keys.map(k=>p[k])]:[])]);
 if(s.type==='line'||s.type==='brace')return [[s.x1,s.y1],[s.x2,s.y2]];
 return [[s.x,s.y],[s.x+(s.w??0),s.y+(s.h??0)]];
};
const sourcePoints=doc=>[...doc.nodes.map((n,i)=>{const p=graphPoint(n,i,doc.nodes.length);return [p.x,p.y];}),
 ...(doc.shapes??[]).flatMap(pointRows)];
function sceneTransform(source,destination){
 const pts=sourcePoints(source),x=pts.map(p=>p[0]),y=pts.map(p=>p[1]);
 const l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y),w=r-l,h=b-t;
 // Preserve local aspect in tall canvases. The diagram's native geometry may
 // scale down to 42 units, but existing native data boxes keep their minimum.
 const ratio=heightSpan(source)/heightSpan(destination);
 const minimum=(source.shapes??[]).reduce((best,s)=>s.w===undefined?best:Math.max(best,1/s.w,minHeight(destination)/(s.h*ratio)),0);
 const fit=Math.min(1,100/Math.max(w,1e-6),100/Math.max(h*ratio,1e-6));
 if(minimum>fit+1e-7)throw Error('Графын дүрсний хэмжээг алдагдуулахгүйгээр самбарт багтаах боломжгүй.');
 const dims=destination.artboard?artboardDimensions(destination.artboard):{width:600,height:320};
 const points=source.nodes.map((n,i)=>graphPoint(n,i,source.nodes.length)),geo=source.nodes.map(nodeGeometry);
 let spacing=0;
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
   const dx=(points[j].x-points[i].x)*dims.width/100,dy=(points[j].y-points[i].y)*dims.height*ratio/100;
   const d=Math.hypot(dx,dy);if(d<1e-6)continue;
   const a=geo[i],b=geo[j],x=a.rx+b.rx+9,y=a.ry+b.ry+9;
   spacing=Math.max(spacing,1/Math.hypot(dx/x,dy/y));
 }
 const sy=Math.min(fit,Math.max(minimum,spacing,42/Math.max(w,h*ratio,42))),width=w*sy,height=h*sy*ratio;
 const tall=destination.artboard?.heightUnits;
 const first=tall?Math.min(27,40*100/tall):72,second=tall?Math.min(72,110*100/tall):27;
 const candidates=[[75,first],[25,first],[75,second],[25,second],[50,first],[50,50],[50,80]];
 const drawn=sourcePoints(destination);
 const score=(left,top)=>drawn.reduce((n,[x,y])=>{
  const d=Math.hypot(Math.max(left-x,0,x-left-width),Math.max(top-y,0,y-top-height));
  return n+Math.max(0,12-d)**2;
 },0);
 const spots=candidates.map(([x,y])=>[clamp(x-width/2,0,100-width),clamp(y-height/2,0,100-height)]);
 const [left,top]=spots.reduce((a,b)=>score(...b)<score(...a)?b:a);
 return {x:(n,control=false)=>control?boundPathControl(left+(n-l)*sy):round(clamp(left+(n-l)*sy,0,100)),y:(n,control=false)=>control?boundPathControl(top+(n-t)*sy*ratio):round(clamp(top+(n-t)*sy*ratio,0,100)),scale:sy,scaleY:sy*ratio,minHeight:minHeight(destination)};
}
function putShape(s,{x,y,scale,scaleY,minHeight}){
 if(s.type==='path')return {...s,points:s.points.map(p=>({...p,x:x(p.x),y:y(p.y),
   ...(p.ix===undefined?{}:{ix:x(p.ix,true),iy:y(p.iy,true)}),...(p.ox===undefined?{}:{ox:x(p.ox,true),oy:y(p.oy,true)})}))};
 if(s.type==='line'||s.type==='brace')return {...s,x1:x(s.x1),y1:y(s.y1),x2:x(s.x2),y2:y(s.y2)};
 if(s.w===undefined)return {...s,x:x(s.x),y:y(s.y)};
 return {...s,x:x(s.x),y:y(s.y),w:round(Math.max(1,s.w*scale)),h:round(Math.max(minHeight,s.h*scaleY))};
}

export const needsTopologyReveal=graph=>!!graph.shapesOnly&&!hasNeutralDrawingPlaceholder(graph);

export function composeGraphInsertion(destination,original,{name,revealExisting=false,nativeLayer=false}={}){
 const current=hasNeutralDrawingPlaceholder(destination)?{...destination,nodes:[]}:destination;
 const source=splitGraphForLibrary(original).document;
 // A placed graph object has one destination layer. Opening the whole source
 // board preserves independent source-layer names, locking and visibility.
 if(!source.nodes.length)throw Error('Оруулах граф дор хаяж нэг оройтой байна.');
 const authored=source.layers;
 const flatTopology=authored?.length===1&&!authored[0].folder&&!authored[0].hidden&&!authored[0].locked&&
   !source.shapes?.length&&!source.connectors?.length;
 if(authored&&!flatTopology)throw Error('Өөрийн давхаргатай зургийг тусдаа самбарт нээнэ үү.');
 if(source.shapesOnly)throw Error('Зөвхөн дүрстэй зургийг графын объектоор оруулахгүй.');
 if(needsTopologyReveal(destination)&&!revealExisting)throw Error('Самбарын далд орой, ирмэгийг харуулахыг зөвшөөрнө үү.');
 if(current.nodes.length+source.nodes.length>maxGraphNodes(current))throw Error(transient('оройн тоо'));
 if(current.edges.length+source.edges.length>100)throw Error(transient('ирмэгийн тоо'));
 if(size(current.shapes)+size(source.shapes)>60)throw Error(transient('дүрсний тоо'));
 if(size(current.connectors)+size(source.connectors)>100)throw Error(transient('холбоосын тоо'));
 const next=structuredClone(current),oldNodes=next.nodes,transform=sceneTransform(source,current);
 delete next.shapesOnly;
 const actualNames=new Set(current.nodes.map(n=>n.id)),reserved=new Set(actualNames);
 source.nodes.forEach(n=>reserved.add(n.id));
 const ids=new Map();let generated=1;
 source.nodes.forEach(n=>{
  let id=n.id;
  if(actualNames.has(id)){while(reserved.has(String(generated)))generated++;id=String(generated++);}
  actualNames.add(id);ids.set(n.id,id);
 });
 // Implicit initial radial positions depend on node count. Materialize them
 // before appending so inserting an object never reflows the open drawing.
 oldNodes.forEach((n,i)=>{const p=graphPoint(n,i,oldNodes.length);if(n.x===undefined)n.x=p.x;if(n.y===undefined)n.y=p.y;});
 const edgeOffset=current.edges.length,shapeOffset=size(current.shapes),connectorOffset=size(current.connectors);
 const maps={node:v=>ids.get(v),edge:v=>edgeOffset+v,shape:v=>shapeOffset+v,connector:v=>connectorOffset+v};
 const end=v=>typeof v==='number'?maps.shape(v):maps.node(v);
 next.nodes=oldNodes.concat(source.nodes.map((n,i)=>{
  const p=graphPoint(n,i,source.nodes.length);return {...n,id:maps.node(n.id),x:transform.x(p.x),y:transform.y(p.y)};
 }));
 next.edges.push(...source.edges.map(e=>e.map(maps.node)));
 if(source.edgeStyles.length){
  next.edgeStyles??=[];while(next.edgeStyles.length<edgeOffset)next.edgeStyles.push({});
  next.edgeStyles.push(...source.edgeStyles.map(s=>s.curve?{...s,curve:scaleEdgeCurve(s.curve,transform.scale,transform.scaleY)}:s));
 }
 if(size(source.shapes))next.shapes=[...(next.shapes??[]),...source.shapes.map(s=>putShape(s,transform))];
 if(size(source.connectors))next.connectors=[...(next.connectors??[]),...source.connectors.map(c=>({...c,from:end(c.from),to:end(c.to)}))];
 if(size(source.highlights)){
  const remapped=source.highlights.flatMap(id=>ids.has(id)?[ids.get(id)]:[]);
  next.highlights=[...new Set([...(next.highlights??[]),...remapped])];
 }
 const incoming=(source.groups??[]).filter(row=>!nativeLayer||!isGraphObject(row)).map(row=>{
  const members=groupRefs(row).map(([type,v])=>[type,maps[type](v)]);
  return isGraphObject(row)?{...row,members}:members;
 });
 const graphCount=incoming.filter(isGraphObject).length;
 const covered=new Set(incoming.filter(isGraphObject).flatMap(row=>row.members.map(idKey)));
 const all=[...source.nodes.map(n=>['node',maps.node(n.id)]),...source.edges.map((_,i)=>['edge',maps.edge(i)]),
  ...(source.shapes??[]).map((_,i)=>['shape',maps.shape(i)]),...(source.connectors??[]).map((_,i)=>['connector',maps.connector(i)])];
 const loose=all.filter(ref=>!covered.has(idKey(ref)));
 const looseVertices=new Set(loose.filter(([kind])=>kind==='node').map(([,id])=>id));
 const members=loose.filter(([kind,i])=>kind!=='edge'||next.edges[i].every(id=>looseVertices.has(id)));
 const label=name?.trim()||source.caption?.trim();
 if(!nativeLayer&&members.some(r=>r[0]==='node'))incoming.push({kind:'graph',members,...(label?{name:[...label].slice(0,100).join('')}:{})});
 if(size(current.groups)+incoming.length>MAX_GRAPH_GROUPS)throw Error(transient('бүлгийн тоо'));
 const first=nativeLayer?null:(next.groups?.length??0)+(graphCount?incoming.findIndex(isGraphObject):incoming.length-1);
 if(incoming.length)next.groups=[...(next.groups??[]),...incoming];
 validateExtendedBlock(next);
 // Check the save/export limits before opening an undo step or changing draft state.
 splitGraphForLibrary(next);
 return {document:next,groupIndex:first};
}
