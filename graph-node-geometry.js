import {graphMathRuns} from './graph-math-label.js?v=149';

// Node body geometry is in design pixels on an artboard and CSS pixels on a
// responsive graph. Nodes with no responsive opt-in keep their historic pills.
export function nodeGeometry(n) {
  const form=n.form??'circle',size=n.size??36,rx=size/2;
  const ry=(form==='rect'||form==='frame'?(n.height??size):size)/2;
  return {rx,ry,boxed:form!=='circle',form,size,
    ...(form==='rect'?{corner:Math.min(rx,ry,n.radius??0)}:{})};
}
export const hasResponsiveNodeGeometry=n=>n.form!=='frame'&&(n.form!==undefined||n.size!==undefined);

// Derive the value's lettering from the same dimensions as the vertex body.
// Unedited/auto-sized vertices and labels outside the body keep their style.
export function vertexLabelSize(n,base,label=n.label){
  if(n.labelSize!==undefined)return n.labelSize;
  if(n.size===undefined&&n.height===undefined)return base;
  const {rx,ry}=nodeGeometry(n),w=2*rx,h=2*ry;
  // Count visible symbols, not TeX syntax such as \frac, braces or spacing
  // commands. Keep ordinary text on its unchanged, allocation-light path.
  const source=label??'';
  const shown=source.includes('$')?graphMathRuns(source).map(r=>r.text??r.tex
    .replace(/\\(?:frac|dfrac|tfrac|left|right|mathrm|mathbf|mathit|operatorname|text)(?![A-Za-z])/g,'')
    .replace(/\\[A-Za-z]+/g,'x').replace(/\\[,;! ]|[\s{}_^]/g,'')).join(''):source;
  const glyphs=Array.from(shown);
  const widthUnits=glyphs.reduce((sum,ch)=>sum+(/[MW@%]/.test(ch)?1:/[^\x00-\u04ff]/.test(ch)?1.1:.72),0);
  return Math.min(base*Math.sqrt(w*h)/36,h*.72,(w*.80)/Math.max(1,widthUnits));
}

// Ray intersection with an actual circular or rounded-rectangle boundary,
// not its enclosing box (particularly visible on a diagonal arrow).
export function nodeBoundary(p,dx,dy) {
  const len=Math.hypot(dx,dy);
  if(!len)return {x:p.x,y:p.y};
  const u=dx/len,v=dy/len,ux=Math.abs(u),uy=Math.abs(v);
  if(!p.boxed){
    const d=1/Math.hypot(u/p.rx,v/p.ry);
    return {x:p.x+u*d,y:p.y+v*d};
  }
  let t=Math.min(ux?p.rx/ux:Infinity,uy?p.ry/uy:Infinity);
  const r=Math.min(p.rx,p.ry,p.corner??0),a=p.rx-r,b=p.ry-r;
  if(r>0&&t*ux>a&&t*uy>b){
    const perpendicular=ux*b-uy*a;
    t=ux*a+uy*b+Math.sqrt(Math.max(0,r*r-perpendicular*perpendicular));
  }
  return {x:p.x+u*t,y:p.y+v*t};
}

export function styleResponsiveReaderNode(item,n){
  if(n.fill!==undefined)item.style.background=n.fill==='none'?'transparent':n.fill;
  if(n.stroke!==undefined)item.style.borderColor=n.stroke==='none'?'transparent':n.stroke;
  if(n.strokeWidth!==undefined)item.style.borderWidth=n.strokeWidth+'px';
  if(!hasResponsiveNodeGeometry(n)){
    if(n.labelSize!==undefined)item.style.fontSize=n.labelSize+'px';
    return;
  }
  const {form,rx,ry,corner}=nodeGeometry(n);
  item.dataset.nodeForm=form;
  if(form==='rect')item.dataset.corner=String(corner);
  Object.assign(item.style,{width:2*rx+'px',height:2*ry+'px',minWidth:'0',minHeight:'0',
    maxWidth:'none',maxHeight:'none',padding:'0',boxSizing:'border-box',borderRadius:form==='circle'?'50%':(corner??0)+'px',
    display:'grid',alignItems:'center',justifyItems:'center',lineHeight:'1.1',overflow:'hidden',
    fontSize:vertexLabelSize(n,14)+'px'});
  item.title=n.label;
}

// An explicitly authored value size remains an override, but scales with
// the node body. Automatic values continue to derive their size at render.
export function resizeExplicitVertexLabel(n,{width,height,labelSize}){
  if(labelSize===undefined)return;
  const after=nodeGeometry(n);
  const scale=Math.sqrt((after.rx*2/width)*(after.ry*2/height));
  n.labelSize=Math.max(8,Math.min(96,Math.round(labelSize*scale*1000)/1000));
}
