import {validateGraphLayers} from './graph-layer-order.js?v=165';
import {validateGraphGroups} from './graph-groups.js?v=165';
import {validateConnectors} from './graph-connectors.js?v=164';
import {nodeBoundary} from './graph-node-geometry.js?v=164';
import {validateArtboardStyle} from './graph-artboard.js?v=176';
import {validateGraphShapes} from './graph-shapes.js?v=165';
import {edgeRoutes,edgeModes,edgeTitle} from './graph-edge-routes.js?v=164';
// Optional structured graph presentation; legacy pair-array edges remain unchanged.
export function validateGraphStyle(b) {
 validateGraphShapes(b);
 validateConnectors(b);
 validateGraphGroups(b);
 validateGraphLayers(b);
 const color=v=>v===undefined||(typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v));
 const label=v=>v===undefined||(typeof v==='string'&&v.length<=100);
 const offset=v=>v===undefined||(Number.isFinite(v)&&Math.abs(v)<=100);
 if(b.directed!==undefined&&typeof b.directed!=='boolean')throw Error('Чиглэлийн тохиргоо буруу.');
 for(const n of b.nodes){if(!color(n.color)||!color(n.textColor)||!color(n.annotationColor)||!label(n.annotation)||!offset(n.annotationDx)||!offset(n.annotationDy))throw Error('Оройн өнгө эсвэл тэмдэглэгээний тохиргоо буруу.');}
 if(b.edgeStyles!==undefined){if(!Array.isArray(b.edgeStyles)||b.edgeStyles.length>b.edges.length)throw Error('Ирмэгийн тохиргоо буруу.');for(const e of b.edgeStyles){if(!e||typeof e!=='object'||Array.isArray(e)||!color(e.color)||!label(e.label)||(e.hideLabel!==undefined&&typeof e.hideLabel!=='boolean')||!offset(e.labelDx)||!offset(e.labelDy)||(e.direction!==undefined&&(typeof e.direction!=='string'||!Object.hasOwn(edgeModes,e.direction))))throw Error('Ирмэгийн өнгө эсвэл шошгоны тохиргоо буруу.');}}
 validateArtboardStyle(b);
}
const expanded=new WeakSet();
export function graphControls(root,b,change,validate,repaint) {
 const studio=document.createElement('button');studio.type='button';studio.dataset.openGraphStudio='';studio.textContent='Graph Visualizer Studio';studio.title='Графыг самбар дээр зурж засах';
 const studioError=document.createElement('span');studioError.setAttribute('role','status');root.append(studio,studioError);
 studio.onclick=async()=>{try{
  validate(b);const {openTutorialGraph}=await import('./graph-studio.js?v=218');
  if(!studio.isConnected||studio.disabled)return;
  studioError.textContent='';
  openTutorialGraph(b,next=>{let applied=false;change(()=>{
   // Only replace fields the studio owns. Preserve identity and opaque metadata.
   for(const key of ['nodes','edges','edgeStyles','highlights','directed','shapes','shapesOnly','artboard','connectors','groups','layerOrder','layers']){
    if(Object.hasOwn(next,key))b[key]=next[key];else delete b[key];
   }
   applied=true;
  },studio,true);return applied;},studio);
 }catch(error){studioError.textContent=error.message;}};
 const group=document.createElement('details');group.className='graph-controls';group.open=expanded.has(b);group.ontoggle=()=>{if(group.open)expanded.add(b);else expanded.delete(b);};const summary=document.createElement('summary');summary.textContent='Графын өнгө, шошго ба байрлал';group.append(summary);root.append(group);
 function input(parent,title,value,set,type='text'){const l=document.createElement('label'),i=document.createElement('input');l.textContent=title;i.type=type;i.value=value??'';if(type==='number'){i.min=-100;i.max=100;}i.oninput=()=>change(()=>set(type==='number'?Number(i.value):i.value),i);l.append(i);parent.append(l);return i;}
 function color(parent,title,get,set,clear,fallback){const wrap=document.createElement('div');wrap.className='graph-color';parent.append(wrap);let reset;input(wrap,title,get()||fallback,v=>{set(v);reset.disabled=false;reset.dataset.boundaryDisabled='false';},'color');reset=document.createElement('button');reset.type='button';reset.textContent='Автомат';reset.setAttribute('aria-label',title+' — Автомат');reset.title='Theme-ийн өнгийг ашиглах';reset.disabled=get()===undefined;reset.dataset.boundaryDisabled=String(reset.disabled);reset.onclick=()=>change(clear,reset,true);wrap.append(reset);}
 function fieldset(title){const f=document.createElement('fieldset'),l=document.createElement('legend');l.textContent=title;f.append(l);group.append(f);return f;}
 const dir=input(group,'Чиглэлтэй',null,()=>{},'checkbox');dir.checked=!!b.directed;dir.onchange=()=>change(()=>b.directed=dir.checked,dir);
 for(const n of b.nodes){const f=fieldset('Орой '+n.id);input(f,'Доторх шошго',n.label,v=>n.label=v);color(f,'Өнгө',()=>n.color,v=>n.color=v,()=>delete n.color,'#e7efdf');color(f,'Доторх бичгийн өнгө',()=>n.textColor,v=>n.textColor=v,()=>delete n.textColor,'#194d38');input(f,'Гаднах тэмдэглэгээ',n.annotation,v=>n.annotation=v);color(f,'Тэмдэглэгээний өнгө',()=>n.annotationColor,v=>n.annotationColor=v,()=>delete n.annotationColor,'#6481a8');input(f,'Тэмдэглэгээ x',n.annotationDx??0,v=>n.annotationDx=v,'number');input(f,'Тэмдэглэгээ y',n.annotationDy??-35,v=>n.annotationDy=v,'number');}
 b.edges.forEach((edge,i)=>{const f=fieldset(b.edgeStyles?.[i]?.direction===undefined?edge.join(' → '):edgeTitle(b,i)),style=()=>{b.edgeStyles??=[];while(b.edgeStyles.length<=i)b.edgeStyles.push({});return b.edgeStyles[i];},e=b.edgeStyles?.[i]||{};color(f,'Ирмэгийн өнгө',()=>b.edgeStyles?.[i]?.color,v=>style().color=v,()=>{if(b.edgeStyles?.[i])delete b.edgeStyles[i].color;},'#6481a8');const dl=document.createElement('label'),ds=document.createElement('select');dl.textContent='Ирмэгийн чиглэл';ds.setAttribute('aria-label','Ирмэгийн чиглэл');ds.add(new Option('Графын үндсэн тохиргоо',''));for(const [value,{label}] of Object.entries(edgeModes))ds.add(new Option(label,value));ds.value=e.direction??'';ds.onchange=()=>change(()=>{if(ds.value)style().direction=ds.value;else if(b.edgeStyles?.[i])delete b.edgeStyles[i].direction;},ds,true);dl.append(ds);f.append(dl);input(f,'Ирмэгийн шошго',e.label,v=>style().label=v);input(f,'Шошго x',e.labelDx??0,v=>style().labelDx=v,'number');input(f,'Шошго y',e.labelDy??-8,v=>style().labelDy=v,'number');});
 const refresh=document.createElement('button');refresh.type='button';refresh.textContent='Орой, ирмэгийн тохиргоог шинэчлэх';refresh.onclick=()=>repaint();group.append(refresh);
 const importer=document.createElement('input');importer.type='file';importer.accept='application/json,.json';importer.setAttribute('aria-label','Граф JSON оруулах');const error=document.createElement('p');error.setAttribute('role','status');importer.onchange=async()=>{try{const f=importer.files?.[0];if(!f)return;if(f.size>100000)throw Error('Графын JSON файл 100KB-ээс ихгүй байна.');const value=JSON.parse(await f.text());if(value.type!=='diagram'||!['graph','tree'].includes(value.kind))throw Error('Graph эсвэл tree төрлийн диаграмм сонгоно уу.');validate(value);change(()=>{const key=b.key;for(const k of Object.keys(b))delete b[k];for(const k of Object.keys(value))Object.defineProperty(b,k,{value:value[k],writable:true,enumerable:true,configurable:true});if(key!==undefined)b.key=key;},importer,true);}catch(e){error.textContent=e instanceof SyntaxError?'JSON файлын бүтэц буруу.':e.message;}};const importLabel=document.createElement('label');importLabel.textContent='Граф JSON оруулах (100KB)';importLabel.append(importer);group.append(importLabel,error);
 const exportButton=document.createElement('button');exportButton.type='button';exportButton.textContent='Граф JSON татах';exportButton.onclick=()=>{try{validate(b);const content=JSON.stringify(b,null,2);if(new Blob([content]).size>100000)throw Error('Графын JSON файл 100KB-ээс ихгүй байна.');const url=URL.createObjectURL(new Blob([content],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='graph.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){error.textContent=e instanceof SyntaxError?'JSON файлын бүтэц буруу.':e.message;}};group.append(exportButton);
}
// Keep labels inside the responsive drawing without changing their saved coordinates.
export function positionGraphLabels(canvas,labels,afterLayout=()=>{}){
 queueMicrotask(()=>{
  if(!canvas.isConnected)return;
  const place=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;afterLayout();for(const {element,x,y,dx,dy}of labels){const a=element.offsetWidth/2,b=element.offsetHeight/2;const px=Math.max(a,Math.min(w-a,w*x/100+dx)),py=Math.max(b,Math.min(h-b,h*y/100+dy));element.style.left=px+'px';element.style.top=py+'px';element.style.transform='translate(-50%,-50%)';}};
  place();if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>{if(!canvas.isConnected){observer.disconnect();return;}place();});observer.observe(canvas);for(const l of labels)observer.observe(l.element);for(const n of canvas.querySelectorAll('.diagram-node'))observer.observe(n);}
 });
}

// Arrow geometry is measured in CSS pixels, so fixed-size node labels cannot
// conceal arrowheads when an SVG is scaled to a narrow reader/editor panel.
export function positionGraphArrows(canvas, arrows, graph, labels=[], frameScale=1) {
 const box=canvas.getBoundingClientRect();
 if(!box.width||!box.height)return;
 const nodes=new Map([...canvas.querySelectorAll('.diagram-node')].map(n=>{
  const {left,right,top,bottom,width,height}=n.getBoundingClientRect();
  return [n.dataset.nodeId,{left,right,top,bottom,width,height,form:n.dataset.nodeForm,corner:+n.dataset.corner||0}];
 }));
 const point=(x,y)=>(x/box.width*600)+','+(y/box.height*320);
 for(const {line,arrow,startArrow,from,to,arrowSize=8}of arrows){
  if(!arrow&&!startArrow)continue;
  const a=nodes.get(from),b=nodes.get(to);if(!a||!b)continue;
  const ax=(a.left+a.right)/2-box.left,ay=(a.top+a.bottom)/2-box.top;
  const bx=(b.left+b.right)/2-box.left,by=(b.top+b.bottom)/2-box.top;
  const len=Math.hypot(bx-ax,by-ay);if(len<1){for(const tip of [arrow,startArrow])tip?.setAttribute('points','');continue;}
  const ux=(bx-ax)/len,uy=(by-ay)/len;
  const boundary=r=>{
   if(!r.form)return Math.min(Math.abs(ux)>1e-8?r.width/2/Math.abs(ux):Infinity,Math.abs(uy)>1e-8?r.height/2/Math.abs(uy):Infinity);
   const offset=nodeBoundary({x:0,y:0,rx:r.width/2,ry:r.height/2,boxed:r.form!=='circle',corner:r.corner},ux,uy);
   return Math.hypot(offset.x,offset.y);
  };
  const start=boundary(a)+(startArrow?3:1),end=boundary(b)+(arrow?3:1);
  if(start+end+(arrow&&startArrow?arrowSize*2:arrowSize)>=len){for(const tip of [arrow,startArrow])tip?.setAttribute('points','');continue;}
  const x=bx-ux*end,y=by-uy*end;
  line.setAttribute('x1',(ax+ux*start)/box.width*600);line.setAttribute('y1',(ay+uy*start)/box.height*320);
  line.setAttribute('x2',x/box.width*600);line.setAttribute('y2',y/box.height*320);
  const place=(tip,x,y,ux,uy)=>setArrowPoints(tip,point,x,y,ux,uy,arrowSize);
  place(arrow,x,y,ux,uy);place(startArrow,ax+ux*start,ay+uy*start,-ux,-uy);
 }
 if(graph)positionSpecialEdges(canvas,graph,labels,arrows,box,nodes,frameScale);
}

function setArrowPoints(tip,point,x,y,ux,uy,length){
 if(!tip)return;
 const half=length*.5,peak=point(x,y);
 const left=point(x-ux*length-uy*half,y-uy*length+ux*half),right=point(x-ux*length+uy*half,y-uy*length-ux*half);
 tip.setAttribute('points',(tip.localName==='polyline'?[left,peak,right]:[peak,left,right]).join(' '));
}

// Keep the original lightweight lines for ordinary edges. Only loops and duplicate
// endpoint pairs need extra paths; their labels must follow the curved midpoint.
const routed=new WeakMap();
function positionSpecialEdges(canvas,graph,labels,arrows,box,nodeBoxes,frameScale){
 let special=routed.get(canvas);
 if(!special){
  const seen=new Map(),svg=canvas.querySelector(':scope > svg'),lines=svg.querySelectorAll('line[data-graph-edge]');
  graph.edges.forEach(([a,b],i)=>{const key=JSON.stringify(a<b?[a,b]:[b,a]);if(!seen.has(key))seen.set(key,[]);seen.get(key).push(i);});
  let k=0;const edgeLabels=graph.edges.map((_,i)=>graph.edgeStyles?.[i]?.label?labels[k++]:null);
  special=[];
  for(const indices of seen.values())for(const i of indices){
   if(indices.length===1&&graph.edges[i][0]!==graph.edges[i][1]&&!graph.edgeStyles?.[i]?.curve)continue;
   const line=lines[i],path=document.createElementNS(svg.namespaceURI,'path');
   path.setAttribute('fill','none');path.setAttribute('vector-effect','non-scaling-stroke');
   path.style.stroke=line.style.stroke||'var(--muted)';path.style.strokeWidth=line.style.strokeWidth||'1.5px';line.before(path);line.style.display='none';
   special.push({i,path,arrow:arrows[i]?.arrow,startArrow:arrows[i]?.startArrow,label:edgeLabels[i]});
  }
  routed.set(canvas,special);
 }
 if(!special.length)return;
 const pts=graph.nodes.map(n=>{const r=nodeBoxes.get(n.id);return {x:(r.left+r.right)/2-box.left,y:(r.top+r.bottom)/2-box.top,rx:r.width/2,ry:r.height/2,boxed:r.form!=='circle',corner:r.corner,precise:!!r.form};});
 const routes=edgeRoutes(graph,pts,{w:box.width*frameScale,h:box.height*frameScale}),sx=600/box.width,sy=320/box.height;
 for(const {i,path,arrow,startArrow,label}of special){
  const arrowSize=graph.edgeStyles?.[i]?.arrowSize??8;
  const r=routes[i];path.setAttribute('d',r.d);path.setAttribute('transform','scale('+sx+' '+sy+')');
  if(label){label.x=r.x/box.width*100;label.y=r.y/box.height*100;}
  const place=(tip,{x,y},angle)=>{if(!tip)return;const ux=Math.cos(angle),uy=Math.sin(angle),point=(a,b)=>a*sx+','+b*sy;
   setArrowPoints(tip,point,x,y,ux,uy,arrowSize);};
  place(startArrow,r.startTip,r.startAngle);place(arrow,r.tip,r.angle);
 }
}
