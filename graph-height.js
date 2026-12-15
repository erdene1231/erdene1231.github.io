import {boundPathControl,MIN_PATH_CONTROL,MAX_PATH_CONTROL} from './graph-vector-path.js?v=156';
// Storage remains normalized 0–100 in both axes. Authored canvas coordinates
// are width=100 units and height=10–1000 units. The legacy width/height fields
// are design-pixel reference dimensions, not editable canvas units.
import {scaleEdgeCurve,validEdgeCurve} from './graph-edge-curves.js?v=164';
export const MIN_CANVAS_HEIGHT=10,MAX_CANVAS_HEIGHT=1000;
export const DEFAULT_CANVAS_HEIGHT=100;
// New documents use a compact design-pixel reference so ordinary vertex
// lettering and bodies remain legible and reachable at a phone's fitted width.
// Imported author-specific design dimensions are never rewritten.
export const defaultCanvasBoard=()=>({width:320,height:320,heightUnits:DEFAULT_CANVAS_HEIGHT,font:'sans',fontSize:18});
export const defaultCanvasVertex=()=>({size:48,labelSize:18,fill:'none'});
// The exact old aspect may be fractional. Do not round it: rounding changes
// the ratio and stretches a previously published figure.
export const canvasGeometrySpan=board=>board?board.heightUnits??100*board.height/board.width:100;
export const graphHeightUnits=graph=>canvasGeometrySpan(graph.artboard);
export const validCanvasHeight=value=>Number.isFinite(value)&&value>=MIN_CANVAS_HEIGHT&&value<=MAX_CANVAS_HEIGHT;
export const MIN_CONTENT_SCALE=.0001;
export const artboardDimensions=board=>{
  const scale=board.contentScale??1,width=board.width/scale;
  return {width,height:board.heightUnits===undefined?board.height/scale:width*board.heightUnits/100};
};
export const normalizedHeightMinimum=(heightUnits,scale=1)=>heightUnits===undefined?scale:10*scale/heightUnits;
export const normalizedWidthMinimum=board=>board?.contentScale??1;
export const toHeightUnits=(y,heightUnits)=>y*heightUnits/100;
export const fromHeightUnits=(y,heightUnits)=>y*100/heightUnits;
const defaultPosition=(n,i,count)=>{
  const angle=2*Math.PI*i/Math.max(count,1)-Math.PI/2;
  return {x:n.x??50+38*Math.cos(angle),y:n.y??50+35*Math.sin(angle)};
};
const round=(n,digits)=>Math.round(n*10**digits)/10**digits;
export const displayHeight=(y,heightUnits)=>round(toHeightUnits(y,heightUnits),2);
export const storedY=(y,heightUnits)=>round(Math.max(0,Math.min(100,y)),heightUnits===100?2:6);

// Resize the canvas, not its artwork. Fixed legacy graphs preserve their
// physical aspect; responsive legacy graphs use their displayed 0–100 span.
export function rebaseGraphHeight(graph,targetBoard,position=defaultPosition) {
  const sourceHeight=canvasGeometrySpan(graph.artboard),targetHeight=canvasGeometrySpan(targetBoard);
  if(targetHeight===sourceHeight)return graph;
  const ratio=sourceHeight/targetHeight,min=normalizedHeightMinimum(targetBoard?.heightUnits,targetBoard?.contentScale);
  let clipped=false;
  const move=y=>{
    const v=y*ratio;
    if(v>100+1e-6)clipped=true;
    return round(Math.min(100,v),6);
  };
  const moveControl=v=>{
    const n=v*ratio;
    if(n<MIN_PATH_CONTROL||n>MAX_PATH_CONTROL||(v>=0&&v<=100&&n>100+1e-6))clipped=true;
    return boundPathControl(n);
  };
  const nodes=graph.nodes.map((n,i)=>({...n,y:move(n.y??position(n,i,graph.nodes.length).y)}));
  const next={...graph,nodes};
  if(graph.edgeStyles?.some(e=>e.curve))next.edgeStyles=graph.edgeStyles.map(e=>{
    if(!e.curve)return e;
    const curve=scaleEdgeCurve(e.curve,1,ratio);if(!validEdgeCurve(curve))clipped=true;
    return {...e,curve};
  });
  if(graph.shapes)next.shapes=graph.shapes.map(s=>{
    if(s.type==='path'){
      return {...s,points:s.points.map(p=>({...p,y:move(p.y),
        ...(p.iy===undefined?{}:{iy:moveControl(p.iy)}),...(p.oy===undefined?{}:{oy:moveControl(p.oy)})}))};
    }
    if(s.type==='line'||s.type==='brace')return {...s,y1:move(s.y1),y2:move(s.y2)};
    if(s.h===undefined)return {...s,y:move(s.y)};
    move(s.y+s.h);
    const h=round(s.h*ratio,6);
    if(h<min-1e-6)clipped=true;
    return {...s,y:move(s.y),h:targetBoard?.heightUnits===undefined&&h<1?1:h};
  });
  return clipped?null:next;
}

// Shrink the old canvas as a single unit. Normalized Y stays the same
// because the canvas becomes equally shorter; normalized X shrinks. Design
// pixels scale together, including default text, arrowheads and strokes.
export function fitGraphHeight(graph,board,{overflows=false,position=defaultPosition}={}){
  const from=canvasGeometrySpan(graph.artboard),to=canvasGeometrySpan(board);
  const ordinary=overflows&&to<from?null:rebaseGraphHeight(graph,board,position);
  if(ordinary)return {document:{...ordinary,artboard:board},scaled:false};
  if(to>=from)return null;
  const factor=to/from,contentScale=(graph.artboard?.contentScale??1)*factor;
  if(contentScale<MIN_CONTENT_SCALE)return null;
  const x=v=>round(v*factor,8);
  const nodes=graph.nodes.map((n,i)=>{const p=position(n,i,graph.nodes.length);return {...n,x:x(n.x??p.x),y:n.y??p.y};});
  const document={...graph,nodes,artboard:{...board,contentScale}};
  if(graph.edgeStyles?.some(e=>e.curve))document.edgeStyles=graph.edgeStyles.map(e=>e.curve?
    {...e,curve:scaleEdgeCurve(e.curve,factor,1)}:e);
  if(graph.shapes)document.shapes=graph.shapes.map(s=>{
    if(s.type==='path')return {...s,points:s.points.map(p=>({...p,x:x(p.x),
      ...(p.ix===undefined?{}:{ix:x(p.ix)}),...(p.ox===undefined?{}:{ox:x(p.ox)})}))};
    if(s.type==='line'||s.type==='brace')return {...s,x1:x(s.x1),x2:x(s.x2)};
    return {...s,x:x(s.x),...(s.w===undefined?{}:{w:x(s.w)})};
  });
  return {document,scaled:true};
}

// Read-only migration planner. It never changes the supplied diagram or
// invokes storage. Responsive legacy HTML has non-proportional CSS heights,
// so equivalence at all screen widths cannot be proved; keep its old reader.
// Preserve compact semantic grids on read and skip automatic changes to them:
// their metadata deliberately checks the original geometry.
export function planGraphHeight(graph){
  const board=graph.artboard;
  if(!board)return {kind:'legacy-responsive',heightUnits:null,reason:'Responsive legacy layout has no single width-relative aspect.'};
  if(board.heightUnits!==undefined){
    return validCanvasHeight(board.heightUnits)?
      {kind:'canonical',heightUnits:board.heightUnits,document:graph}:
      {kind:'blocked',heightUnits:null,reason:'Invalid authored canvas height.'};
  }
  const span=canvasGeometrySpan(board);
  if(!Number.isFinite(span)||span<=0||span>MAX_CANVAS_HEIGHT)
    return {kind:'blocked',heightUnits:null,reason:'Legacy aspect cannot fit the allowed canvas without cropping.'};
  const migrationMinimum=50;
  const heightUnits=Math.max(migrationMinimum,span),target={...board,heightUnits};
  if(graph.lessonGrid)return {kind:'blocked',heightUnits,reason:'Semantic lesson grid: preserve the existing compact projection until intentional resize.'};
  if(span<migrationMinimum){
    const nodes=new Map((graph.nodes??[]).map((n,i,list)=>[n.id,n.y??defaultPosition(n,i,list.length).y]));
    const flip=(graph.edges??[]).some(([u,v])=>u===v&&nodes.get(u)>50&&nodes.get(u)*span/100<=heightUnits/2);
    if(flip)return {kind:'blocked',heightUnits,reason:'Padding would reverse an automatic self-loop; preserve the original geometry.'};
  }
  const document=rebaseGraphHeight(graph,target);
  if(!document)return {kind:'blocked',heightUnits,reason:'Artwork cannot be rebased without clipping or invalid geometry.'};
  return {kind:span<migrationMinimum?'padded':'exact',heightUnits,
    document:{...document,artboard:target},
    ...(span<migrationMinimum?{reason:'Bottom padding preserves the original artwork and design-pixel scale.'}:{})};
}
