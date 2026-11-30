// Native editable chart/table objects. Only bounded numbers, six-digit colors,
// strings and cell ranges are accepted; an imported document cannot supply SVG.
export const DATA_TYPES=['pie','bar','table'];
export const isDataShape=type=>DATA_TYPES.includes(type);
export const SERIES_LIMIT=12, TABLE_LIMIT=10, CHART_TEXT_LIMIT=96, CELL_TEXT_LIMIT=160;
const palette=['#258f82','#4d81c0','#e3a13d','#ab68ad','#749543','#cf6f61'];
export const seriesColor=i=>palette[i%palette.length];
const object=v=>v!==null&&typeof v==='object'&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const only=(v,allowed)=>object(v)&&Object.keys(v).every(k=>allowed.includes(k));
const finite=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
const short=(s,n)=>typeof s==='string'&&[...s].length<=n;
function fullArray(a,min,max,fn){
  if(!Array.isArray(a)||a.length<min||a.length>max)return false;
  for(let i=0;i<a.length;i++)if(!Object.hasOwn(a,i)||!fn(a[i]))return false;
  return true;
}
export function dataGeometryValid(s,minHeight=1){
  return ['x','y','w','h'].every(k=>Object.hasOwn(s,k)&&finite(s[k],k==='w'?1:k==='h'?(minHeight<1?minHeight-1e-6:1):0,100))
    &&s.x+s.w<=100.000001&&s.y+s.h<=100.000001;
}
const validSize=n=>finite(n,8,96);
const optional=(obj,key,valid)=>!Object.hasOwn(obj,key)||valid(obj[key]);
function validCellSizes(sizes,rows){
  return object(sizes)&&Object.entries(sizes).every(([key,n])=>
    key.length===3&&/^[0-9],[0-9]$/.test(key)&&Number(key[0])<rows.length&&Number(key[2])<rows[0].length&&validSize(n));
}
export function validSeries(type,list){
  return fullArray(list,1,SERIES_LIMIT,v=>only(v,['label','value','color','labelSize','valueSize','valueText'])&&short(v.label,CHART_TEXT_LIMIT)&&v.label.trim()!==''
    &&optional(v,'labelSize',validSize)&&optional(v,'valueSize',validSize)
    &&optional(v,'valueText',s=>short(s,CHART_TEXT_LIMIT)&&!!s.trim())
    &&typeof v.color==='string'&&v.color.length===7&&/^#[a-f\d]{6}$/i.test(v.color)
    &&finite(v.value,type==='pie'?0:-1e9,1e9))&&(type!=='pie'||list.some(v=>v.value>0));
}
export function validTable(rows,merges){
  if(!fullArray(rows,1,TABLE_LIMIT,row=>fullArray(row,1,TABLE_LIMIT,c=>short(c,CELL_TEXT_LIMIT)))||!rows.every(row=>row.length===rows[0].length))return false;
  const seen=new Set();
  return fullArray(merges,0,Math.floor(rows.length*rows[0].length/2),span=>{
    if(!fullArray(span,4,4,Number.isInteger))return false;
    const [r,c,h,w]=span;
    if(r<0||c<0||h<1||w<1||h*w<2||r+h>rows.length||c+w>rows[0].length)return false;
    for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++){const key=y*TABLE_LIMIT+x;if(seen.has(key))return false;seen.add(key);}
    return true;
  });
}
export function validDataShape(s,minHeight=1){
  if(!object(s)||!isDataShape(s.type)||!dataGeometryValid(s,minHeight))return false;
  const common=['type','x','y','w','h'];
  if(s.type==='table')return only(s,[...common,'rows','merges','cellFontSizes'])&&validTable(s.rows,s.merges)&&optional(s,'cellFontSizes',sizes=>validCellSizes(sizes,s.rows));
  return only(s,[...common,'series'])&&validSeries(s.type,s.series);
}
export function seedDataShape(type,box){
  if(type==='table')return {type,...box,rows:[['A','B','C'],['1','2','3'],['4','5','6']],merges:[]};
  return {type,...box,series:['A','B','C'].map((label,i)=>({label,value:[4,3,2][i],color:seriesColor(i)}))};
}
export function spanAt(table,r,c){
  return table.merges.find(([y,x,h,w])=>r>=y&&r<y+h&&c>=x&&c<x+w)??[r,c,1,1];
}
const intersects=([r,c,h,w],[y,x,h2,w2])=>r<y+h2&&r+h>y&&c<x+w2&&c+w>x;
const contains=([r,c,h,w],[y,x,h2,w2])=>y>=r&&x>=c&&y+h2<=r+h&&x+w2<=c+w;
// A selected endpoint represents its complete visible (possibly merged) cell.
export function cellRange(table,a,b=a){
  const [r,c,h,w]=spanAt(table,...a),[y,x,hh,ww]=spanAt(table,...b);
  const top=Math.min(r,y),left=Math.min(c,x);
  return [top,left,Math.max(r+h,y+hh)-top,Math.max(c+w,x+ww)-left];
}
export function mergeRange(table,range){
  const [r,c,h,w]=range;
  if(!range.every(Number.isInteger)||r<0||c<0||h<1||w<1||r+h>table.rows.length||c+w>table.rows[0].length||h*w<2)return null;
  if(table.merges.some(s=>intersects(range,s)&&(!contains(range,s)||s.every((n,i)=>n===range[i]))))return null;
  return {...table,merges:[...table.merges.filter(s=>!contains(range,s)),[...range]]};
}
export function unmergeAt(table,r,c){
  const s=spanAt(table,r,c);
  if(s[2]*s[3]===1)return null;
  return {...table,merges:table.merges.filter(v=>v!==s)};
}
export function sizedTable(table,h,w){
  if(!Number.isInteger(h)||!Number.isInteger(w)||h<1||w<1||h>TABLE_LIMIT||w>TABLE_LIMIT)return null;
  const rows=Array.from({length:h},(_,r)=>Array.from({length:w},(_,c)=>table.rows[r]?.[c]??''));
  // A clipped merge is unmerged; every remaining underlying cell keeps its text.
  const next={...table,rows,merges:table.merges.filter(([r,c,hh,ww])=>r+hh<=h&&c+ww<=w)};
  if(table.cellFontSizes){
    const keep=Object.entries(table.cellFontSizes).filter(([k])=>Number(k[0])<h&&Number(k[2])<w);
    if(keep.length)next.cellFontSizes=Object.fromEntries(keep);
    else delete next.cellFontSizes;
  }
  return next;
}
const numberLabel=value=>Number.isInteger(value)&&Math.abs(value)<100000?String(value):Number(value.toPrecision(4)).toString();
const shorten=(text,capacity)=>{const units=[...text];return units.length<=capacity?text:capacity>=2?units.slice(0,capacity-1).join('')+'…':'';};
const seriesDescription=p=>p.label+': '+p.value+(p.valueText!==undefined?' ('+p.valueText+')':'');
export function dataDescription(s){
  return s.type==='table'?s.rows.map((row,r)=>row.filter((_,c)=>{const [y,x]=spanAt(s,r,c);return y===r&&x===c;}).join(' | ')).filter(Boolean).join('; '):
    s.series.map(seriesDescription).join('; ');
}
// The editor and both reader layouts share these vector primitives. The first
// child is an unpainted bounding rect used as the editor's hit target.
export function drawDataShape(g,s,frame,ink,svg,enhanceMath){
  const x=frame.x+s.x*frame.w/100,y=frame.y+s.y*frame.h/100,w=s.w*frame.w/100,h=s.h*frame.h/100;
  const k=frame.scale||1, thickness=Math.max(.25,Math.min(1.2*k,w/30,h/30));
  const rect=(xx,yy,ww,hh,attrs)=>svg('rect',{x:xx,y:yy,width:Math.max(0,ww),height:Math.max(0,hh),...attrs});
  // Cropping a label before parsing TeX can drop its closing $. Only
  // abbreviate plain automatic labels; a manual size is an exact design size.
  function text(xx,yy,source,manual,auto,anchor,maxWidth,maxHeight,attrs){
    const size=manual===undefined?auto:manual*k,math=source.includes('$');
    const visible=manual===undefined&&!math?shorten(source,Math.max(1,Math.floor(maxWidth/(.7*size)))):source;
    const label=svg('text',{...attrs,x:xx,y:yy,'font-size':size,fill:ink,'text-anchor':anchor,'dominant-baseline':'central'},visible);
    return math?enhanceMath(label,source,manual===undefined?{maxWidth,maxHeight}:undefined):label;
  }
  g.append(rect(x,y,w,h,{class:'graph-shape-body',fill:'none',stroke:'none'}));
  if(s.type==='table'){
    const cw=w/s.rows[0].length,ch=h/s.rows.length,sz=Math.min(14*k,ch*.54,cw*.55);
    for(let r=0;r<s.rows.length;r++)for(let c=0;c<s.rows[r].length;c++){
      const [rr,cc,rh,cwCount]=spanAt(s,r,c);
      if(rr!==r||cc!==c)continue;
      const width=cw*cwCount,height=ch*rh,xx=x+c*cw,yy=y+r*ch,key=r+','+c;
      const cell=svg('g',{'data-cell':key});
      cell.append(rect(xx,yy,width,height,{stroke:ink,'stroke-width':thickness,fill:'none'}));
      const val=s.rows[r][c];
      if(val)cell.append(text(xx+width/2,yy+height/2,val,s.cellFontSizes?.[key],sz,'middle',width*.93,height*.88,{'data-cell-text':key}),svg('title',{},val));
      g.append(cell);
    }
    return;
  }
  if(s.type==='pie'){
    const n=s.series.length,total=s.series.reduce((sum,it)=>sum+it.value,0);
    const radius=Math.min(w*.25,h*.46),cx=x+w*.27,cy=y+h/2;
    const legendX=x+w*.56,row=h/(n+1),sz=Math.min(14*k,row*.65,w*.054);
    // Separate, non-overlapping automatic columns share a right edge for values.
    // Size the value column from numeric text; formula glyph widths are
    // measured later, so reserve a reasonable fraction instead of counting TeX.
    const labelX=legendX+sz,right=x+w*.985,available=right-labelX,gap=Math.min(sz*.5,available*.07);
    const wanted=Math.max(...s.series.map(p=>(p.valueText?.includes('$')?4:Math.max(1,[...(p.valueText??numberLabel(p.value))].length)*.75)*(p.valueSize===undefined?sz:p.valueSize*k)));
    const valueW=Math.min(available*.48,Math.max(sz,wanted)),labelW=available-valueW-gap;
    let a=-Math.PI/2;
    s.series.forEach((item,i)=>{
      const {label,value,color}=item;
      if(value>0){
        const b=a+value/total*2*Math.PI;
        const sector=value===total?svg('circle',{cx,cy,r:radius,fill:color}):svg('path',{d:`M ${cx} ${cy} L ${cx+Math.cos(a)*radius} ${cy+Math.sin(a)*radius} A ${radius} ${radius} 0 ${value>total/2?1:0} 1 ${cx+Math.cos(b)*radius} ${cy+Math.sin(b)*radius} Z`,fill:color});
        sector.setAttribute('data-sector',i);sector.append(svg('title',{},seriesDescription(item)));g.append(sector);a=b;
      }
      const yy=y+(i+1)*row,marker=sz*.6,caption=item.valueText??numberLabel(value);
      g.append(rect(legendX,yy-marker/2,marker,marker,{fill:color,rx:marker*.15}));
      g.append(text(labelX,yy,label,item.labelSize,sz,'start',labelW,row*.85,{'data-series-label':i}));
      const valueAuto=caption.includes('$')?sz:Math.min(sz,valueW/(.77*Math.max(1,[...caption].length)));
      g.append(text(right,yy,caption,item.valueSize,valueAuto,'end',valueW,row*.85,{'data-series-value':i}));
    });
    return;
  }
  const max=Math.max(0,...s.series.map(v=>v.value)),min=Math.min(0,...s.series.map(v=>v.value)),range=max-min||1;
  const left=x+w*.04,right=x+w*.96,top=y+h*.14,bottom=y+h*.81,baseline=top+(max||(!min?1:0))/range*(bottom-top);
  const slot=(right-left)/s.series.length,sz=Math.min(13*k,h*.11,slot*.3);
  g.append(svg('path',{d:`M ${left} ${baseline} H ${right}`,stroke:ink,'stroke-width':thickness,fill:'none'}));
  s.series.forEach((item,i)=>{
    const {label,value,color}=item,xx=left+(i+.5)*slot,end=baseline-value/range*(bottom-top);
    const bar=rect(xx-slot*.3,Math.min(end,baseline),slot*.6,Math.abs(end-baseline),{fill:color,'data-bar':i});
    bar.append(svg('title',{},seriesDescription(item)));g.append(bar);
    const val=item.valueText??numberLabel(value),auto=val.includes('$')?sz:Math.min(sz,slot/(.77*Math.max(1,[...val].length)));
    const vSize=item.valueSize===undefined?auto:item.valueSize*k;
    g.append(text(xx,value<0?end+vSize*.58:end-vSize*.6,val,item.valueSize,auto,'middle',slot*.97,h*.12,{'data-series-value':i}));
    g.append(text(xx,y+h*.94,label,item.labelSize,sz,'middle',slot*.96,h*.11,{'data-series-label':i}));
  });
}
