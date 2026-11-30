// Node body geometry is in design pixels on an artboard and CSS pixels on a
// responsive graph. Nodes with no responsive opt-in keep their historic pills.
export function nodeGeometry(n) {
  const form=n.form??'circle',size=n.size??36,rx=size/2;
  const ry=(form==='rect'||form==='frame'?(n.height??size):size)/2;
  return {rx,ry,boxed:form!=='circle',form,size,
    ...(form==='rect'?{corner:Math.min(rx,ry,n.radius??0)}:{})};
}
export const hasResponsiveNodeGeometry=n=>n.form!=='frame'&&(n.form!==undefined||n.size!==undefined);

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
  if(!hasResponsiveNodeGeometry(n))return;
  const {form,rx,ry,corner}=nodeGeometry(n);
  item.dataset.nodeForm=form;
  if(form==='rect')item.dataset.corner=String(corner);
  Object.assign(item.style,{width:2*rx+'px',height:2*ry+'px',minWidth:'0',minHeight:'0',
    maxWidth:'none',maxHeight:'none',padding:'0',boxSizing:'border-box',borderRadius:form==='circle'?'50%':(corner??0)+'px',
    display:'grid',alignItems:'center',justifyItems:'center',lineHeight:'1.1',overflow:'hidden'});
  item.title=n.label;
}
