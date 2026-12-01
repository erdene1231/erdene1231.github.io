// Portable diagram geometry stays normalized. This optional teaching scale
// only changes the drawing aspect and the coordinates shown to the author.
import {scaleEdgeCurve,validEdgeCurve} from './graph-edge-curves.js?v=150';
export const MIN_CANVAS_HEIGHT=100,MAX_CANVAS_HEIGHT=1000;
export const graphHeightUnits=graph=>graph.artboard?.heightUnits??100;
// Existing fixed-aspect artboards have known dimensions. Use their real
// vertical span for resize math, while their historic inspector stays 0–100.
export const canvasGeometrySpan=board=>board?board.heightUnits??100*board.height/board.width:100;
export const validCanvasHeight=value=>Number.isInteger(value)&&value>=MIN_CANVAS_HEIGHT&&value<=MAX_CANVAS_HEIGHT;
export const artboardDimensions=({width,height,heightUnits})=>({width,height:heightUnits===undefined?height:width*heightUnits/100});
export const normalizedHeightMinimum=heightUnits=>heightUnits===undefined?1:10/heightUnits;
export const toHeightUnits=(y,heightUnits)=>y*heightUnits/100;
export const fromHeightUnits=(y,heightUnits)=>y*100/heightUnits;
const round=(n,digits)=>Math.round(n*10**digits)/10**digits;
export const displayHeight=(y,heightUnits)=>round(toHeightUnits(y,heightUnits),2);
export const storedY=(y,heightUnits)=>round(Math.max(0,Math.min(100,y)),heightUnits===100?2:6);

// Resize the canvas, not its artwork. Fixed legacy graphs preserve their
// physical aspect; responsive legacy graphs use their displayed 0–100 span.
export function rebaseGraphHeight(graph,targetBoard,position) {
  const sourceHeight=canvasGeometrySpan(graph.artboard),targetHeight=canvasGeometrySpan(targetBoard);
  if(targetHeight===sourceHeight)return graph;
  const ratio=sourceHeight/targetHeight,min=normalizedHeightMinimum(targetBoard?.heightUnits);
  let clipped=false;
  const move=y=>{
    const v=y*ratio;
    if(v>100+1e-6)clipped=true;
    return round(Math.min(100,v),6);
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
        ...(p.iy===undefined?{}:{iy:move(p.iy)}),...(p.oy===undefined?{}:{oy:move(p.oy)})}))};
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
