import {connectorVisible} from './graph-connectors.js?v=134';
// Marquee selection is view-only. Resolve actual rendered object boxes in CSS pixels,
// so the same rule applies under pan, zoom, responsive sizes and fixed artboards.
const OBJECTS=[
  ['g[data-shape]', 'shape', 'shape'],['g[data-node]', 'node', 'node'],
  ['g[data-edge]','edge','edge'],['g[data-connector]','connector','connector']
];
const ns='http://www.w3.org/2000/svg';

export const rectangle=(a,b)=>({left:Math.min(a.x,b.x),top:Math.min(a.y,b.y),
  right:Math.max(a.x,b.x),bottom:Math.max(a.y,b.y)});

export function contained(box,rect){
  // SVG stroke widths and subpixel rounding differ between renderers. A tiny
  // tolerance avoids excluding objects whose true edge coincides with the box.
  return box.left>=rect.left-.5&&box.right<=rect.right+.5&&box.top>=rect.top-.5&&box.bottom<=rect.bottom+.5;
}
export function marqueeObjects(figure,rect){
  const result=[];
  for(const [selector,type,key] of OBJECTS)for(const obj of figure.querySelectorAll(selector)){
    const boxes=[...obj.children].filter(el=>!(el.localName==='title'||el.localName==='desc'||
      el.matches('.gs-shape-hit,.gs-edge-hit,.gs-artboard-frame-hit,[data-shape-handle]'))).map(el=>el.getBoundingClientRect());
    if(!boxes.length)continue;
    if(boxes.every(b=>contained(b,rect)))result.push(type==='node'?{type,id:obj.dataset[key]}:{type,i:Number(obj.dataset[key])});
  }
  return result;
}
export function startMarquee(stage,point){
  const el=document.createElementNS(ns,'rect');el.setAttribute('class','gs-marquee');el.setAttribute('aria-hidden','true');
  el.setAttribute('pointer-events','none');stage.append(el);
  function move(p){
    const rect=rectangle(point,p),s=stage.getBoundingClientRect();
    for(const [key,value] of Object.entries({x:rect.left-s.left,y:rect.top-s.top,width:rect.right-rect.left,height:rect.bottom-rect.top}))el.setAttribute(key,value);
    return rect;
  }
  move(point);return {move,end:()=>el.remove()};
}

// Move all selected movable items by the largest common safe displacement.
// Each shape implementation retains ownership of its own geometric bounds.
const origin=s=>s.type==='path'?s.points[0]:s.x!==undefined?s:{x:s.x1,y:s.y1};
export function moveSelection(nodePairs,shapePairs,dx,dy,translateShape,round=(_,v)=>Math.round(v*100)/100){
  const restrict=(d,other)=>d>0?Math.min(d,Math.max(0,other)):Math.max(d,Math.min(0,other));
  let x=dx,y=dy;
  for(const [,p] of nodePairs){x=restrict(x,x>0?100-p.x:-p.x);y=restrict(y,y>0?100-p.y:-p.y);}
  for(const [,s] of shapePairs){
    const t=origin(translateShape(s,x,y)),o=origin(s);
    x=restrict(x,t.x-o.x);y=restrict(y,t.y-o.y);
  }
  for(const [n,p] of nodePairs){n.x=round('x',p.x+x);n.y=round('y',p.y+y);}
  return shapePairs.map(([i,s])=>[i,translateShape(s,x,y)]);
}

export function removeDecorationSelection(graph,shapes,connectors,remap){
  if(!shapes.size&&!connectors.size)return graph;
  const next={...graph},ids=new Map();
  if(graph.connectors)next.connectors=graph.connectors.filter((_,i)=>!connectors.has(i));
  if(graph.shapes&&shapes.size)next.shapes=graph.shapes.filter((_,i)=>{
    if(shapes.has(i))return false;ids.set(i,ids.size);return true;
  });
  if(shapes.size)remap(next,i=>ids.get(i)??-1);
  if(next.connectors&&!next.connectors.length)delete next.connectors;
  return next;
}

export function createLayers(parent,{graph,shapeTitle,connectorTitle,edgeTitle,visibleGroup,groupTitle,selected,pick,step}){
  const make=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const details=make('details','gs-layers'),summary=make('summary','','Давхарга'),body=make('div','gs-layer-list');
  details.append(summary,body);parent.append(details);
  // Keeps the label editor's focus stable: rendering is lazy and signatures
  // ignore all positions/styles that do not alter rows or their order.
  let signature='';
  const grouped=()=>{
    const g=graph(),groups=[];
    const bundles=(g.groups??[]).flatMap((_,i)=>visibleGroup(i)?[[{type:'group',i},groupTitle(i)]]:[]);
    if(bundles.length)groups.push(['Бүлгүүд',bundles]);
    if(!g.shapesOnly&&g.nodes.length)groups.push(['Оройнууд',g.nodes.map(n=>[{type:'node',id:n.id},n.label])]);
    if(!g.shapesOnly&&g.edges.length)groups.push(['Ирмэгүүд',g.edges.map((_,i)=>[{type:'edge',i},edgeTitle(g,i)])]);
    const links=g.connectors?.flatMap((c,i)=>connectorVisible(g,c)?[[{type:'connector',i},connectorTitle(c,i)]]:[]);
    if(links?.length)groups.push(['Холбоосууд',links]);
    if(g.shapes?.length)groups.push(['Дүрсүүд',g.shapes.map((s,i)=>[{type:'shape',i},shapeTitle(s,i)])]);
    return groups;
  };
  function refresh(){
    if(!details.open)return;
    const groups=grouped(),sig=JSON.stringify(groups.map(([name,rows])=>[name,rows.map(([o,t])=>[o,t,selected(o)])]));
    if(sig===signature)return;signature=sig;
    const frag=document.createDocumentFragment();frag.append(make('p','gs-layer-note','Урд талын объект эхэнд харагдана. Дүрс, холбоосын дарааллыг бүлэг дотор нь солино.'));
    for(const [name,rows] of groups){
      const head=make('h4','gs-layer-kind',name);frag.append(head);
      [...rows].reverse().forEach(([obj,title],rank)=>{
        const row=make('div','gs-layer-row'),index=rows.length-1-rank;
        const select=make('button','gs-layer-select',title||'∅');select.type='button';select.title=title;select.dataset.layerType=obj.type;
        select.dataset.layerId=obj.type==='node'?obj.id:String(obj.i);
        if(obj.type==='node'||obj.type==='edge')select.dataset.siteNoTranslate='';
        select.setAttribute('aria-pressed',String(selected(obj)));
        select.onclick=()=>{pick(obj);focus(obj);};
        row.append(select);
        if(obj.type==='shape'||obj.type==='connector'){
          for(const [dir,icon,label] of [[1,'↑','Нэг давхаргаар урагшлуулах'],[-1,'↓','Нэг давхаргаар хойшлуулах']]){
            const b=make('button','gs-layer-step',icon);b.type='button';b.setAttribute('aria-label',label);b.title=label;
            b.disabled=dir===1?index===rows.length-1:index===0;b.onclick=()=>{step(obj,dir);focus({...obj,i:obj.i+dir});};row.append(b);
          }
        }
        frag.append(row);
      });
    }
    body.replaceChildren(frag);
  }
  function focus(obj){[...body.querySelectorAll('[data-layer-type]')].find(el=>el.dataset.layerType===obj.type&&el.dataset.layerId===String(obj.id??obj.i))?.focus({preventScroll:true});}
  details.ontoggle=refresh;
  return {refresh};
}
