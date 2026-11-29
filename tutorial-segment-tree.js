// A bounded, complete height-four tree with separate base sum, lazy tag,
// stored leaves, recursive traversal path and update interval. Coordinates
// are derived from array columns, never persisted or viewport-dependent.
export const LEAVES = 16;
const NUM = '(?:0|-?[1-9][0-9]{0,8})';
const numberText=new RegExp('^'+NUM+'$');
const pairText=new RegExp('^'+NUM+'/'+NUM+'$');
const allowed=new Set(['version','nodes','path','changed','range']);
const isIndexed=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const setOf=(values,min,max)=>Array.isArray(values)&&values.length<=max-min+1
  && Array.from(values).every(v=>isIndexed(v,min,max))&&new Set(values).size===values.length;
export function validateSegmentTree(block) {
  if(!Object.hasOwn(block,'segmentTree'))return;
  const s=block.segmentTree, row=block.rows?.[0],n=row?.length;
  const bad=where=>{throw Error('Сегментийн модны '+where+' буруу байна.');};
  if(block.kind!=='dp'||!s||typeof s!=='object'||Array.isArray(s)
     ||s.version!==1||Object.keys(s).some(x=>!allowed.has(x)))bad('формат');
  if(!Array.isArray(block.rows)||block.rows.length!==1||!Array.isArray(row)||n<2||n>LEAVES||(n&(n-1))
     ||Array.from(row).some(v=>typeof v!=='string'||!numberText.test(v)))bad('навчны утга');
  if(!Array.isArray(s.nodes)||s.nodes.length!==n-1
     ||Array.from(s.nodes).some(v=>typeof v!=='string'||!pairText.test(v)))bad('оройн нийлбэр/тэмдэглэгээ');
  const r=s.range;
  if(r!==undefined&&(!Array.isArray(r)||r.length!==2||!isIndexed(r[0],0,n-1)
     ||!isIndexed(r[1],1,n)||r[0]>=r[1]))bad('тэмдэглэх завсар');
  if(!setOf(s.path,2,n*2-1))bad('улаан зам');
  if(!setOf(s.changed,r?.[0]??0,(r?.[1]??n)-1))bad('өөрчлөгдсөн навч');
}

export function treePlot(n=LEAVES){
  const firstY=60,stepY=105,radius=43.5,cell=841/16,leafY=firstY+(Math.log2(n)-1)*stepY+79;
  const width=Math.max(320,148+n*cell),left=(width-n*cell)/2;
  return {width,height:leafY+117,left,cell,firstY,stepY,leafY,radius};
}
export function segmentTreePoints(block){
  const s=block.segmentTree, n=block.rows[0].length, {left,cell,firstY,stepY,leafY}=treePlot(n);
  const path=new Set(s.path),changed=new Set(s.changed),points=[];
  for(let id=1;id<n*2;id++){
    const depth=Math.floor(Math.log2(id)),span=n>>depth,start=(id-(1<<depth))*span,end=start+span;
    const leaf=id>=n,label=leaf?block.rows[0][start]:s.nodes[id-1];
    const [base,lazy=0]=label.split('/').map(Number), inherited=points[(id>>1)-1]?.pending??0;
    points.push({id,start,end,leaf,label,base,lazy,inherited,pending:inherited+lazy,total:base+span*(inherited+lazy),
      x:left+(start+span/2)*cell,y:leaf?leafY:firstY+depth*stepY,visited:path.has(id),tagged:leaf?changed.has(start):lazy!==0});
  }
  return points;
}

const langs={
  mn:{name:'Хойшлуулсан шинэчлэлтийн сегментийн мод',diagram:'Сегментийн мод, доод мөр нь хадгалсан массив.',
    browse:'Орой эсвэл нүдийг дарж дэлгэрэнгүйг харна. Гараас: ←/→ хүүхэд эсвэл зэргэлдээ навч, ↑ эцэг.',
    zoom:'Томруулах',unzoom:'Багасгах',scroll:'Томруулсан зургийг хажуу тийш гүйлгэж харна уу.',
    update:(l,r)=>'Шинэчилсэн завсар: ['+l+', '+r+')',
    node:'Орой',leaf:'Навч',base:'Хадгалсан утга',lazy:'Хүлээгдэж буй нэмэлт',inherited:'Өвлөсөн нэмэлт',total:'Бодит нийлбэр',
    visit:'Шинэчлэлтийн замд орсон.',tag:'Хойшлуулсан нэмэлттэй.',changed:'Хадгалсан утга шинэчлэгдсэн.'},
  en:{name:'Segment tree with lazy propagation',diagram:'Segment tree with the stored array on the bottom row.',
    browse:'Select a node or cell to inspect it. Keyboard: ←/→ children or adjacent leaves, ↑ parent.',
    zoom:'Zoom in',unzoom:'Zoom out',scroll:'Scroll sideways to see the enlarged tree.',
    update:(l,r)=>'Updated range: ['+l+', '+r+')',
    node:'Node',leaf:'Leaf',base:'Stored value',lazy:'Pending addition',inherited:'Inherited addition',total:'Effective sum',
    visit:'Visited during the update.',tag:'Has a pending addition.',changed:'Stored value was updated.'}
};
const NS='http://www.w3.org/2000/svg';
const el=(tag,className,text)=>{
  const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e;
};
function svg(tag,props={},text){
  const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(props))e.setAttribute(k,v);
  if(text!==undefined)e.textContent=text;return e;
}
function endpoint(parent,child){
  const {radius}=treePlot(), dx=child.x-parent.x,dy=child.y-parent.y,d=Math.hypot(dx,dy),ux=dx/d,uy=dy/d;
  return {x1:parent.x+ux*radius,y1:parent.y+uy*radius,
    x2:child.x-(child.leaf?0:ux*radius),y2:child.y-(child.leaf?0:uy*radius),ux,uy};
}
function edgeLayer(points){
  const group=svg('g',{class:'stf-edges','aria-hidden':'true'});
  for(const child of points.slice(1)){
    const p=endpoint(points[(child.id>>1)-1],child), {x1,y1,x2,y2,ux,uy}=p;
    const edge=svg('g',{class:child.visited?'stf-traversed':'stf-plain','data-segment-edge':child.id});
    edge.append(svg('line',{x1,y1,x2,y2}));
    if(child.visited){
      const l=11,w=6,ax=x2-l*ux,ay=y2-l*uy;
      edge.append(svg('path',{class:'stf-arrow',d:`M ${ax-w*uy} ${ay+w*ux} Q ${x2-5*ux-w*uy} ${y2-5*uy+w*ux} ${x2} ${y2}
        Q ${x2-5*ux+w*uy} ${y2-5*uy-w*ux} ${ax+w*uy} ${ay-w*ux}`}));
    }
    group.append(edge);
  }
  return group;
}
function braceLayer(l,r,{left,cell,leafY}){
  const x=left+l*cell,z=left+r*cell,m=(x+z)/2,y=leafY+69;
  const group=svg('g',{class:'stf-range','aria-hidden':'true','data-segment-range':l+':'+r});
  group.append(svg('path',{d:`M ${x} ${y-3} Q ${x+2} ${y} ${x+8} ${y} H ${m-8}
    Q ${m-2} ${y} ${m} ${y+5} Q ${m+2} ${y} ${m+8} ${y} H ${z-8} Q ${z-2} ${y} ${z} ${y-3}`}));
  group.append(svg('text',{x:x+cell/2,y:y+31},'a'),svg('text',{x:z-cell/2,y:y+31},'b'));
  return group;
}
export function renderSegmentTree(block,lang='mn'){
  const text=langs[lang]||langs.mn, s=block.segmentTree, n=block.rows[0].length, points=segmentTreePoints(block);
  const frame=el('div','stf'),top=el('div','stf-top'),viewport=el('div','stf-scroll'),zoom=el('button','stf-zoom',text.zoom);
  const details=el('div','stf-details'),info=el('p','stf-hint',text.browse);
  const plot=treePlot(n), {width,height,cell,leafY,radius,left}=plot,nodes=[];
  const chart=svg('svg',{class:'stf-chart',viewBox:`0 0 ${width} ${height}`,preserveAspectRatio:'xMidYMid meet',role:'group','aria-label':text.diagram});
  chart.append(svg('rect',{class:'stf-paper',width,height}),edgeLayer(points));
  const cellGrid=svg('g',{class:'stf-grid','aria-hidden':'true'});
  cellGrid.append(svg('rect',{x:left,y:leafY,width:cell*n,height:cell,fill:'none'}));
  for(let i=1;i<n;i++){const x=left+i*cell;cellGrid.append(svg('line',{x1:x,x2:x,y1:leafY,y2:leafY+cell}));}
  zoom.type='button';zoom.setAttribute('aria-pressed','false');
  details.setAttribute('aria-live','polite');details.setAttribute('aria-atomic','true');
  viewport.setAttribute('aria-label',text.name);viewport.setAttribute('role','group');
  let active=0,inspected=null;
  const desc=p=>[
    p.leaf?text.leaf+' '+p.start:text.node+' ['+p.start+', '+p.end+')',
    text.base+': '+p.base,p.leaf?'':text.lazy+': '+p.lazy,
    p.inherited?text.inherited+': '+p.inherited:'',text.total+': '+p.total,
    p.visited?text.visit:'',p.tagged?(p.leaf?text.changed:text.tag):''
  ].filter(Boolean).join(' · ');
  function select(index,focus){
    if(index<0||index>=points.length)return;
    nodes[active].setAttribute('tabindex','-1');
    nodes[index].setAttribute('tabindex','0');active=index;
    if(focus)nodes[index].focus();
    if(inspected!==null)nodes[inspected].removeAttribute('data-inspected');
    nodes[index].setAttribute('data-inspected','true');inspected=index;
    details.textContent=desc(points[index]);
  }
  for(const [i,p] of points.entries()){
    const item=svg('g',{'data-segment-item':p.id,class:(p.leaf?'stf-leaf':'stf-node')+(p.tagged?' stf-tagged':''),tabindex:i===0?0:-1,role:'button','aria-label':desc(p)});
    item.append(p.leaf?svg('rect',{x:p.x-cell/2,y:p.y,width:cell,height:cell})
      :svg('circle',{cx:p.x,cy:p.y,r:radius}));
    item.append(svg('text',{x:p.x,y:p.y+(p.leaf?cell/2+9:10),'aria-hidden':'true'},p.label));
    item.addEventListener('click',()=>select(i,true));
    item.addEventListener('keydown',e=>{
      let next;
      if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i,false);return;}
      if(e.key==='ArrowUp')next=(p.id>>1)-1;
      if(e.key==='ArrowLeft')next=p.leaf?Math.max(n-1,i-1):p.id*2-1;
      if(e.key==='ArrowRight')next=p.leaf?Math.min(points.length-1,i+1):p.id*2;
      if(e.key==='ArrowDown')next=p.leaf?i:p.id*2-1;
      if(e.key==='Home')next=0;
      if(e.key==='End')next=points.length-1;
      if(next!==undefined){e.preventDefault();select(next,true);}
    });
    nodes.push(item);chart.append(item);
  }
  chart.append(cellGrid);if(s.range)chart.append(braceLayer(...s.range,plot));
  zoom.addEventListener('click',()=>{
    const enlarged=frame.toggleAttribute('data-enlarged');
    zoom.setAttribute('aria-pressed',String(enlarged));zoom.textContent=enlarged?text.unzoom:text.zoom;
    info.textContent=enlarged?text.scroll+' '+text.browse:text.browse;
    if(enlarged)viewport.scrollLeft=(viewport.scrollWidth-viewport.clientWidth)/2;
    else viewport.scrollLeft=0;
  });
  top.append(el('span','stf-range-text',s.range?text.update(...s.range):text.name),zoom);
  viewport.append(chart);details.textContent=desc(points[0]);
  frame.append(top,viewport,details,info);
  return frame;
}
