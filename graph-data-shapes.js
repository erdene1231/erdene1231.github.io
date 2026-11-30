// Native editable chart/table objects. Only bounded numbers, six-digit colors,
// strings and cell ranges are accepted; an imported document cannot supply SVG.
export const DATA_TYPES=['pie','bar','table'];
export const isDataShape=type=>DATA_TYPES.includes(type);
export const SERIES_LIMIT=12, TABLE_LIMIT=10;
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
export function validSeries(type,list){
  return fullArray(list,1,SERIES_LIMIT,v=>only(v,['label','value','color'])&&short(v.label,32)&&v.label.trim()!==''
    &&typeof v.color==='string'&&v.color.length===7&&/^#[a-f\d]{6}$/i.test(v.color)
    &&finite(v.value,type==='pie'?0:-1e9,1e9))&&(type!=='pie'||list.some(v=>v.value>0));
}
export function validTable(rows,merges){
  if(!fullArray(rows,1,TABLE_LIMIT,row=>fullArray(row,1,TABLE_LIMIT,c=>short(c,64)))||!rows.every(row=>row.length===rows[0].length))return false;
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
  if(s.type==='table')return only(s,[...common,'rows','merges'])&&validTable(s.rows,s.merges);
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
  return {...table,rows,merges:table.merges.filter(([r,c,hh,ww])=>r+hh<=h&&c+ww<=w)};
}
const numberLabel=value=>Number.isInteger(value)&&Math.abs(value)<100000?String(value):Number(value.toPrecision(4)).toString();
const shorten=(text,capacity)=>{const units=[...text];return units.length<=capacity?text:capacity>=2?units.slice(0,capacity-1).join('')+'…':'';};
export function dataDescription(s){
  return s.type==='table'?s.rows.map((row,r)=>row.filter((_,c)=>{const [y,x]=spanAt(s,r,c);return y===r&&x===c;}).join(' | ')).filter(Boolean).join('; '):
    s.series.map(p=>p.label+': '+p.value).join('; ');
}
// The editor and both reader layouts share these vector primitives. The first
// child is an unpainted bounding rect used as the editor's hit target.
export function drawDataShape(g,s,frame,ink,svg){
  const x=frame.x+s.x*frame.w/100,y=frame.y+s.y*frame.h/100,w=s.w*frame.w/100,h=s.h*frame.h/100;
  const k=frame.scale||1, thickness=Math.max(.25,Math.min(1.2*k,w/30,h/30));
  const rect=(xx,yy,ww,hh,attrs)=>svg('rect',{x:xx,y:yy,width:Math.max(0,ww),height:Math.max(0,hh),...attrs});
  const text=(xx,yy,str,size,anchor='middle',attrs={})=>svg('text',{x:xx,y:yy,'font-size':size,fill:ink,'text-anchor':anchor,'dominant-baseline':'central',...attrs},str);
  g.append(rect(x,y,w,h,{class:'graph-shape-body',fill:'none',stroke:'none'}));
  if(s.type==='table'){
    const cw=w/s.rows[0].length,ch=h/s.rows.length,sz=Math.min(14*k,ch*.54,cw*.55);
    for(let r=0;r<s.rows.length;r++)for(let c=0;c<s.rows[r].length;c++){
      const [rr,cc,rh,cwCount]=spanAt(s,r,c);
      if(rr!==r||cc!==c)continue;
      const width=cw*cwCount,height=ch*rh,xx=x+c*cw,yy=y+r*ch;
      const cell=svg('g',{'data-cell':r+','+c});
      cell.append(rect(xx,yy,width,height,{stroke:ink,'stroke-width':thickness,fill:'none'}));
      const val=s.rows[r][c],str=shorten(val,Math.floor(width/(.8*sz))-1);
      if(str)cell.append(text(xx+width/2,yy+height/2,str,sz));
      if(val)cell.append(svg('title',{},val));g.append(cell);
    }
    return;
  }
  if(s.type==='pie'){
    const n=s.series.length,total=s.series.reduce((sum,it)=>sum+it.value,0);
    const radius=Math.min(w*.25,h*.46),cx=x+w*.27,cy=y+h/2;
    const legendX=x+w*.56,row=h/(n+1),sz=Math.min(14*k,row*.65,w*.054);
    let a=-Math.PI/2;
    s.series.forEach(({label,value,color},i)=>{
      if(value>0){
        const b=a+value/total*2*Math.PI;
        const sector=value===total?svg('circle',{cx,cy,r:radius,fill:color}):svg('path',{d:`M ${cx} ${cy} L ${cx+Math.cos(a)*radius} ${cy+Math.sin(a)*radius} A ${radius} ${radius} 0 ${value>total/2?1:0} 1 ${cx+Math.cos(b)*radius} ${cy+Math.sin(b)*radius} Z`,fill:color});
        sector.setAttribute('data-sector',i);sector.append(svg('title',{},label+': '+value));g.append(sector);a=b;
      }
      const yy=y+(i+1)*row,marker=sz*.6;
      g.append(rect(legendX,yy-marker/2,marker,marker,{fill:color,rx:marker*.15}));
      const suffix=' '+numberLabel(value),cap=Math.max(1,Math.floor((w*.44-sz)/(.72*sz))-suffix.length);
      g.append(text(legendX+sz,yy,shorten(label,cap)+suffix,sz,'start'));
    });
    return;
  }
  const max=Math.max(0,...s.series.map(v=>v.value)),min=Math.min(0,...s.series.map(v=>v.value)),range=max-min||1;
  const left=x+w*.04,right=x+w*.96,top=y+h*.14,bottom=y+h*.81,baseline=top+(max||(!min?1:0))/range*(bottom-top);
  const slot=(right-left)/s.series.length,sz=Math.min(13*k,h*.11,slot*.3);
  g.append(svg('path',{d:`M ${left} ${baseline} H ${right}`,stroke:ink,'stroke-width':thickness,fill:'none'}));
  s.series.forEach(({label,value,color},i)=>{
    const xx=left+(i+.5)*slot,end=baseline-value/range*(bottom-top);
    const bar=rect(xx-slot*.3,Math.min(end,baseline),slot*.6,Math.abs(end-baseline),{fill:color,'data-bar':i});
    bar.append(svg('title',{},label+': '+value));g.append(bar);
    const val=numberLabel(value),vSize=Math.min(sz,slot/(.75*Math.max(1,val.length)));
    g.append(text(xx,value<0?end+vSize*.58:end-vSize*.6,val,vSize));
    g.append(text(xx,y+h*.94,shorten(label,Math.max(1,Math.floor(slot/(.76*sz)))),sz));
  });
}
