// Native editable chart/table objects. Only bounded numbers, six-digit colors,
// strings and cell ranges are accepted; an imported document cannot supply SVG.
import {tableDesignHeader,displayTableDesign,tableDesignFill,tableThemePair,tableThemeBorder,usesTableRowRules,pairedTablePaint} from './graph-table-presets.js?v=2';
import {gridTextColor} from './tutorial-grid.js?v=145';
export const DATA_TYPES=['pie','bar','table'];
export const isDataShape=type=>DATA_TYPES.includes(type);
export const SERIES_LIMIT=12, TABLE_MAX_ROWS=20, TABLE_MAX_COLS=30, CHART_TEXT_LIMIT=96, CELL_TEXT_LIMIT=160;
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
export function dataGeometryValid(s,minHeight=1,minWidth=1){
  return ['x','y','w','h'].every(k=>Object.hasOwn(s,k)&&finite(s[k],k==='w'?minWidth-1e-8:k==='h'?(minHeight<1?minHeight-1e-6:1):0,100))
    &&s.x+s.w<=100.000001&&s.y+s.h<=100.000001;
}
const validSize=n=>finite(n,8,96);
const optional=(obj,key,valid)=>!Object.hasOwn(obj,key)||valid(obj[key]);
// Canonical decimal keys are safe plain-data addresses (no signs, padding or whitespace).
const canonicalIndex=(key,n)=>Number.isInteger(+key)&&+key>=0&&+key<n&&String(+key)===key;
function inBounds(key,h,w){
  if(typeof key!=='string')return false;
  const parts=key.split(',');
  return parts.length===2&&canonicalIndex(parts[0],h)&&canonicalIndex(parts[1],w);
}
const validMap=(obj,keyOK,valueOK)=>object(obj)&&Object.entries(obj).every(([k,v])=>keyOK(k)&&valueOK(v));
const rgb=v=>typeof v==='string'&&v.length===7&&/^#[0-9a-f]{6}$/i.test(v);
export function validSeries(type,list){
  return fullArray(list,1,SERIES_LIMIT,v=>only(v,['label','value','color','labelSize','valueSize','valueText'])&&short(v.label,CHART_TEXT_LIMIT)&&v.label.trim()!==''
    &&optional(v,'labelSize',validSize)&&optional(v,'valueSize',validSize)
    &&optional(v,'valueText',s=>short(s,CHART_TEXT_LIMIT)&&!!s.trim())
    &&typeof v.color==='string'&&v.color.length===7&&/^#[a-f\d]{6}$/i.test(v.color)
    &&finite(v.value,type==='pie'?0:-1e9,1e9));
}
export function validTable(rows,merges){
  if(!fullArray(rows,1,TABLE_MAX_ROWS,row=>fullArray(row,1,TABLE_MAX_COLS,c=>short(c,CELL_TEXT_LIMIT)))||!rows.every(row=>row.length===rows[0].length))return false;
  const seen=new Set();
  return fullArray(merges,0,Math.floor(rows.length*rows[0].length/2),span=>{
    if(!fullArray(span,4,4,Number.isInteger))return false;
    const [r,c,h,w]=span;
    if(r<0||c<0||h<1||w<1||h*w<2||r+h>rows.length||c+w>rows[0].length)return false;
    for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++){const key=y*TABLE_MAX_COLS+x;if(seen.has(key))return false;seen.add(key);}
    return true;
  });
}
// Tracks are optional relative weights, not absolute screen pixels. Old
// diagrams remain equal-width/equal-height, and resizing the table scales all
// of its tracks without changing their proportions.
export function tableTrackWeights(table,axis){
  const row=axis==='row',count=row?table.rows.length:table.rows[0].length;
  const weights=table[row?'rowHeights':'columnWidths']??Array(count).fill(1);
  const total=weights.reduce((sum,value)=>sum+value,0);
  return weights.map(value=>value*count/total);
}
function boundaries(weights,start,length){
  let n=0;
  const total=weights.reduce((sum,value)=>sum+value,0);
  return [start,...weights.map(value=>start+(n+=value)*length/total)];
}
export function tableTrackLayout(table,frame){
  const x=frame.x+table.x*frame.w/100,y=frame.y+table.y*frame.h/100;
  const w=table.w*frame.w/100,h=table.h*frame.h/100,head=table.colLabels?1:0;
  const cw=w/table.rows[0].length,ch=h/(table.rows.length+head);
  return {x,y,w,h,cw,ch,head,
    cols:table.columnWidths?boundaries(tableTrackWeights(table,'column'),x,w):Array.from({length:table.rows[0].length+1},(_,i)=>x+i*cw),
    rows:table.rowHeights?boundaries(tableTrackWeights(table,'row'),y+head*ch,h-head*ch):Array.from({length:table.rows.length+1},(_,i)=>y+(i+head)*ch)};
}
export function validDataShape(s,minHeight=1,minWidth=1){
  if(!object(s)||!isDataShape(s.type)||!optional(s,'visualScale',v=>finite(v,.01,100))||!dataGeometryValid(s,minHeight,minWidth))return false;
  const common=['type','x','y','w','h','visualScale'];
  if(s.type==='table'){
    if(!only(s,[...common,'rows','merges','cellFontSizes','cellColors','cellAlignments','cellHighlights','colLabels','colLabelFontSizes','rowHeights','columnWidths'])||!validTable(s.rows,s.merges))return false;
    const h=s.rows.length,w=s.rows[0].length,keyOK=k=>inBounds(k,h,w);
    const validTrack=(a,n)=>fullArray(a,n,n,v=>finite(v,.0001,10000));
    return optional(s,'rowHeights',a=>validTrack(a,h))&&optional(s,'columnWidths',a=>validTrack(a,w))&&
      optional(s,'cellFontSizes',m=>validMap(m,keyOK,validSize))&&optional(s,'cellColors',m=>validMap(m,keyOK,rgb))&&
      optional(s,'cellAlignments',m=>validMap(m,keyOK,v=>Array.isArray(v)&&v.length===2&&['left','center','right'].includes(v[0])&&['top','middle','bottom'].includes(v[1])))&&
      optional(s,'cellHighlights',a=>fullArray(a,0,h*w,keyOK)&&new Set(a).size===a.length)&&
      optional(s,'colLabels',a=>fullArray(a,w,w,v=>short(v,CELL_TEXT_LIMIT)))&&
      optional(s,'colLabelFontSizes',m=>Object.hasOwn(s,'colLabels')&&validMap(m,k=>canonicalIndex(k,w),validSize));
  }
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
  if(!Number.isInteger(h)||!Number.isInteger(w)||h<1||w<1||h>TABLE_MAX_ROWS||w>TABLE_MAX_COLS)return null;
  const rows=Array.from({length:h},(_,r)=>Array.from({length:w},(_,c)=>table.rows[r]?.[c]??''));
  // A clipped merge is unmerged; every remaining underlying cell keeps its text.
  const next={...table,rows,merges:table.merges.filter(([r,c,hh,ww])=>r+hh<=h&&c+ww<=w)};
  for(const [field,count] of [['rowHeights',h],['columnWidths',w]])if(table[field]){
    const old=table[field],average=old.reduce((sum,value)=>sum+value,0)/old.length;
    next[field]=Array.from({length:count},(_,i)=>old[i]??average);
  }
  if(table.colLabels)next.colLabels=Array.from({length:w},(_,c)=>table.colLabels[c]??'');
  for(const field of ['cellFontSizes','cellColors','cellAlignments','colLabelFontSizes'])if(table[field]){
    const keep=Object.entries(table[field]).filter(([key])=>field==='colLabelFontSizes'?canonicalIndex(key,w):inBounds(key,h,w));
    if(keep.length)next[field]=Object.fromEntries(keep);
    else delete next[field];
  }
  if(table.cellHighlights){
    const keep=table.cellHighlights.filter(k=>inBounds(k,h,w));
    if(keep.length)next.cellHighlights=keep;else delete next.cellHighlights;
  }
  return next;
}
export function rangeHighlighted(cells,r,c,h,w){
  if(cells.size)for(let i=r;i<r+h;i++)for(let j=c;j<c+w;j++)if(cells.has(i+','+j))return true;
  return false;
}
const numberLabel=value=>Number.isInteger(value)&&Math.abs(value)<100000?String(value):Number(value.toPrecision(4)).toString();
const shorten=(text,capacity)=>{const units=[...text];return units.length<=capacity?text:capacity>=2?units.slice(0,capacity-1).join('')+'…':'';};
const seriesDescription=p=>p.label+': '+p.value+(p.valueText!==undefined?' ('+p.valueText+')':'');
function tableCellSize(s,{cw,ch,cols,rows},r,c,rh,count,k){
  const width=s.columnWidths?cols[c+count]-cols[c]:cw*count;
  const height=s.rowHeights?rows[r+rh]-rows[r]:ch*rh;
  const size=s.rowHeights||s.columnWidths?Math.min(14*k,height*.54,width*.55):Math.min(14*k,ch*.54,cw*.55);
  return {width,height,size};
}
const fittedCellSize=(source,size,width)=>source.includes('$')?size:Math.min(size,width*.93/(.82*Math.max(1,[...source].length)));
function chartTextLayout(s,w,h,k){
  if(s.type==='pie'){
    const legend=w*.56,row=h/(s.series.length+1),size=Math.min(14*k,row*.65,w*.054);
    const available=w*.985-(legend+size),gap=Math.min(size*.5,available*.07);
    const wanted=Math.max(...s.series.map(p=>(p.valueText?.includes('$')?4:Math.max(1,[...(p.valueText??numberLabel(p.value))].length)*.75)*(p.valueSize===undefined?size:p.valueSize*k)));
    const valueW=Math.min(available*.48,Math.max(size,wanted));
    return {legend,row,size,valueW,labelW:available-valueW-gap,valSize:source=>source.includes('$')?size:Math.min(size,valueW/(.77*Math.max(1,[...source].length)))};
  }
  const slot=(w*.96-w*.04)/s.series.length,size=Math.min(13*k,h*.11,slot*.3);
  return {slot,size,valSize:source=>source.includes('$')?size:Math.min(size,slot/(.77*Math.max(1,[...source].length)))};
}
// Same design units as the size inputs, with no editor zoom or file mutation.
export function dataAutoFontSizes(s,frame){
  const k=(frame.scale??1)*(s.visualScale??1);
  if(s.type==='table'){
    const tracks=tableTrackLayout(s,frame),{cw,ch,cols}=tracks;
    return {
      cell(r,c){
        const [rr,cc,rh,count]=spanAt(s,r,c);
        const {width,size}=tableCellSize(s,tracks,rr,cc,rh,count,k);
        return fittedCellSize(s.rows[rr][cc],size,width)/k;
      },
      column(c){const width=s.columnWidths?cols[c+1]-cols[c]:cw;return fittedCellSize(s.colLabels[c],Math.min(14*k,ch*.54,width*.55),width)/k;}
    };
  }
  const layout=chartTextLayout(s,s.w*frame.w/100,s.h*frame.h/100,k);
  return {label:()=>layout.size/k,value:i=>layout.valSize(s.series[i].valueText??numberLabel(s.series[i].value))/k};
}
export function dataDescription(s){
  return s.type==='table'?(s.colLabels?[s.colLabels.join(' | ')]:[]).concat(s.rows.map((row,r)=>row.filter((_,c)=>{const [y,x]=spanAt(s,r,c);return y===r&&x===c;}).join(' | '))).filter(Boolean).join('; '):
    s.series.map(seriesDescription).join('; ');
}
// The editor and both reader layouts share these vector primitives. The first
// child is an unpainted bounding rect used as the editor's hit target.
export function drawDataShape(g,s,frame,ink,svg,enhanceMath){
  const x=frame.x+s.x*frame.w/100,y=frame.y+s.y*frame.h/100,w=s.w*frame.w/100,h=s.h*frame.h/100;
  const k=frame.scale||1, thickness=Math.max(.25*(frame.metricsScale??1),Math.min(1.2*k,w/30,h/30));
  const rect=(xx,yy,ww,hh,attrs)=>svg('rect',{x:xx,y:yy,width:Math.max(0,ww),height:Math.max(0,hh),...attrs});
  // Cropping a label before parsing TeX can drop its closing $. Only
  // abbreviate plain automatic labels; a manual size is an exact design size.
  function text(xx,yy,source,manual,auto,anchor,maxWidth,maxHeight,attrs,fitWhole=false){
    const math=source.includes('$');
    const size=manual!==undefined?manual*k:fitWhole&&!math?Math.min(auto,maxWidth/(.82*Math.max(1,[...source].length))):auto;
    const visible=!fitWhole&&manual===undefined&&!math?shorten(source,Math.max(1,Math.floor(maxWidth/(.7*size)))):source;
    const label=svg('text',{x:xx,y:yy,'font-size':size,fill:ink,...attrs,'text-anchor':anchor,'dominant-baseline':'central'},visible);
    return math?enhanceMath(label,source,manual===undefined?{maxWidth,maxHeight}:undefined):label;
  }
  g.append(rect(x,y,w,h,{class:'graph-shape-body',fill:'none',stroke:'none'}));
  if(s.type==='table'){
    const tracks=tableTrackLayout(s,frame),{head,cw,ch,cols,rows}=tracks;
    const high=new Set(s.cellHighlights),outlines=[],design=displayTableDesign(s),headerColor=head?(design?tableDesignFill(design,-1,true):tableDesignHeader(s)):undefined;
    const labelPaint=(label,pair)=>{
      if(!pair)return label;
      const inks=pair.map(gridTextColor);
      pairedTablePaint(label,'color',inks);
      pairedTablePaint(label,'fill',inks);
      pairedTablePaint(label.querySelector('text'),'fill',inks);
      return label;
    };
    const border=tableThemeBorder(design)??['#64768b','#8295ab'];
    const rules=[],minimal=usesTableRowRules(design);
    const surface=(element,pair,left,top,width,height)=>{
      if(pair){
        pairedTablePaint(element,'fill',pair);
        if(minimal){
          element.setAttribute('stroke','none');
          const lower=top+height;
          const rule=svg('line',{x1:left,x2:left+width,y1:lower,y2:lower,'stroke-width':thickness,
            stroke:border[0],'pointer-events':'none','aria-hidden':'true','data-table-row-rule':''});
          pairedTablePaint(rule,'stroke',border);
          rules.push(rule);
        }else pairedTablePaint(element,'stroke',border);
      }
      return element;
    };
    if(head)s.colLabels.forEach((label,c)=>{
      const width=s.columnWidths?cols[c+1]-cols[c]:cw;
      const pair=tableThemePair(design,-1,true);
      if(headerColor)g.append(surface(rect(cols[c],y,width,ch,{fill:headerColor,
        stroke:gridTextColor(headerColor)==='#ffffff'?'#718399':ink,'stroke-width':thickness,'data-table-header-fill':c}),pair,cols[c],y,width,ch));
      if(label)g.append(labelPaint(text(s.columnWidths?cols[c]+width/2:x+(c+.5)*cw,y+ch/2,label,s.colLabelFontSizes?.[c],Math.min(14*k,ch*.54,width*.55),'middle',width*.93,ch*.88,
        {'data-col-label':c,'font-weight':600,...(headerColor?{fill:gridTextColor(headerColor)}:{})},true),pair));
    });
    for(let r=0;r<s.rows.length;r++)for(let c=0;c<s.rows[r].length;c++){
      const [rr,cc,rh,cwCount]=spanAt(s,r,c);
      if(rr!==r||cc!==c)continue;
      const {width,height,size:cellSize}=tableCellSize(s,tracks,r,c,rh,cwCount,k),xx=cols[c],yy=rows[r],key=r+','+c;
      const cell=svg('g',{'data-cell':key});
      const color=s.cellColors?.[key];
      const highlighted=rangeHighlighted(high,r,c,rh,cwCount);
      const pair=!highlighted&&color?.toLowerCase()===tableDesignFill(design,r,!!head)?tableThemePair(design,r,!!head):null;
      cell.append(surface(rect(xx,yy,width,height,{stroke:color&&gridTextColor(color)==='#ffffff'?'#718399':ink,'stroke-width':thickness,fill:color||(highlighted?'var(--gs-art-highlight, var(--block-highlight, #dfecd8))':'none')}),pair,xx,yy,width,height));
      if(highlighted){
        cell.setAttribute('data-highlight','');
        // A separate final border pass keeps neighboring ordinary grid lines from overpainting highlights.
        outlines.push(rect(xx,yy,width,height,{fill:'none',stroke:'var(--gs-art-focus, var(--green, #318264))','stroke-width':thickness*1.6,'pointer-events':'none'}));
      }
      const val=s.rows[r][c];
      const [align,vertical]=s.cellAlignments?.[key]??['center','middle'];
      const xAnchor={left:xx+width*.035,center:xx+width/2,right:xx+width*.965}[align];
      const yAnchor={top:yy+height*.035,middle:yy+height/2,bottom:yy+height*.965}[vertical];
      const offsetY=vertical==='middle'?0:(vertical==='top'?1:-1)*(s.cellFontSizes?.[key]!==undefined?s.cellFontSizes[key]*k:cellSize)*.6;
      if(val)cell.append(labelPaint(text(xAnchor,yAnchor+offsetY,val,s.cellFontSizes?.[key],cellSize,{left:'start',center:'middle',right:'end'}[align],width*.93,height*.88,
        {'data-cell-text':key,...(color?{fill:gridTextColor(color)}:{}),...(highlighted?{'font-weight':700}:{})},true),pair),svg('title',{},val));
      g.append(cell);
    }
    g.append(...rules,...outlines);
    return;
  }
  if(s.type==='pie'){
    const total=s.series.reduce((sum,it)=>sum+it.value,0);
    const radius=Math.min(w*.25,h*.46),cx=x+w*.27,cy=y+h/2;
    // Separate, non-overlapping automatic columns share a right edge for values.
    const {legend,row,size:sz,valueW,labelW,valSize}=chartTextLayout(s,w,h,k);
    const legendX=x+legend,labelX=legendX+sz,right=x+w*.985;
    if(total===0)g.append(svg('circle',{cx,cy,r:radius,fill:'none',stroke:'currentColor','stroke-dasharray':'4 3','data-empty-pie':''}));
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
      const valueAuto=valSize(caption);
      g.append(text(right,yy,caption,item.valueSize,valueAuto,'end',valueW,row*.85,{'data-series-value':i}));
    });
    return;
  }
  const max=Math.max(0,...s.series.map(v=>v.value)),min=Math.min(0,...s.series.map(v=>v.value)),range=max-min||1;
  const left=x+w*.04,right=x+w*.96,top=y+h*.14,bottom=y+h*.81,baseline=top+(max||(!min?1:0))/range*(bottom-top);
  const {slot,size:sz,valSize}=chartTextLayout(s,w,h,k);
  g.append(svg('path',{d:`M ${left} ${baseline} H ${right}`,stroke:ink,'stroke-width':thickness,fill:'none'}));
  s.series.forEach((item,i)=>{
    const {label,value,color}=item,xx=left+(i+.5)*slot,end=baseline-value/range*(bottom-top);
    const bar=rect(xx-slot*.3,Math.min(end,baseline),slot*.6,Math.abs(end-baseline),{fill:color,'data-bar':i});
    bar.append(svg('title',{},seriesDescription(item)));g.append(bar);
    const val=item.valueText??numberLabel(value),auto=valSize(val);
    const vSize=item.valueSize===undefined?auto:item.valueSize*k;
    g.append(text(xx,value<0?end+vSize*.58:end-vSize*.6,val,item.valueSize,auto,'middle',slot*.97,h*.12,{'data-series-value':i}));
    g.append(text(xx,y+h*.94,label,item.labelSize,sz,'middle',slot*.96,h*.11,{'data-series-label':i}));
  });
}
