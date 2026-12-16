import {validateRasterShape,imageBudget,imageErrors,rasterSourceInfo,imageDescription} from './graph-raster-image.js?v=156';
import {isDataShape,validDataShape,seedDataShape,drawDataShape} from './graph-data-shapes.js?v=157';
import {normalizedHeightMinimum,normalizedWidthMinimum} from './graph-height.js?v=164';
import {enhanceGraphMath} from './graph-math-label.js?v=149';
// Decoration is independent of graph topology and force layout. Coordinates are
// normalized against the same 0–100 drawing frame as the graph's vertices.
import {validPathGeometry,pathHandles,movePath,movePathHandle,pathPreset,pathData} from './graph-vector-path.js?v=156';
export const MAX_SHAPES = 60;

const keys = {
  path: new Set(['type','points','closed','stroke','fill','width','dash','join','cap']),
  line: new Set(['type','x1','y1','x2','y2','stroke','width','dash','arrow']),
  brace: new Set(['type','x1','y1','x2','y2','stroke','width','depth']),
  rect: new Set(['type','x','y','w','h','radius','stroke','width','dash','fill','text','textColor','labelSize']),
  text: new Set(['type','x','y','text','textColor','size','italic']),
};
const hasEndpoints=type=>type==='line'||type==='brace';
const inRange = (value, lo, hi) => Number.isFinite(value) && value >= lo && value <= hi;
const color = value => typeof value === 'string' && /^#[a-fA-F0-9]{6}$/.test(value) && value.length === 7;
const paint = value => value === 'none' || color(value);
const label = value => typeof value === 'string' && value.length <= 100;
const optional = (shape, key, valid) => !Object.hasOwn(shape,key) || valid(shape[key]);
const anyOf = (...values) => value => values.includes(value);

function validShape(s,minHeight,minWidth) {
  if(s&&Object.hasOwn(s,'visualScale')&&(s.type==='image'||!inRange(s.visualScale,.01,100)))return false;
  if(s?.type==='image')return validateRasterShape(s,minHeight,minWidth);
  if(isDataShape(s?.type))return validDataShape(s,minHeight,minWidth);
  if (!s || typeof s !== 'object' || (Object.getPrototypeOf(s) !== Object.prototype && Object.getPrototypeOf(s) !== null)
      || !Object.hasOwn(s,'type') || typeof s.type !== 'string' || !Object.hasOwn(keys,s.type)
      || Object.keys(s).some(key => key!=='visualScale'&&!keys[s.type].has(key))) return false;
  const coords = s.type==='path'?[]:hasEndpoints(s.type) ? ['x1','y1','x2','y2'] : ['x','y'];
  if (!coords.every(key => Object.hasOwn(s,key) && inRange(s[key],0,100))) return false;
  if (!optional(s,'textColor',color) || !optional(s,'text',label)) return false;
  if (s.type === 'text') return Object.hasOwn(s,'text') && !!s.text.trim() && optional(s,'size',v=>inRange(v,8,96)) && optional(s,'italic',v=>typeof v==='boolean');
  if(s.type==='path')return validPathGeometry(s)&&optional(s,'join',anyOf('round','miter','bevel'))&&optional(s,'cap',anyOf('round','square','butt'))&&optional(s,'stroke',paint)&&optional(s,'fill',paint)&&optional(s,'width',v=>inRange(v,1,12))&&optional(s,'dash',anyOf('solid','dash','dot'));
  if (!optional(s,'width',v=>inRange(v,1,12)) || !optional(s,'dash',anyOf('solid','dash','dot')) || !optional(s,'stroke',paint)) return false;
  if (s.type === 'line') return optional(s,'arrow',anyOf('none','end','both'));
  if (s.type === 'brace') return optional(s,'depth',v=>inRange(v,1,30));
  return inRange(s.w,minWidth-1e-8,100) && inRange(s.h,minHeight<1?minHeight-1e-6:1,100) && s.x+s.w <= 100+1e-6 && s.y+s.h <= 100+1e-6
    && optional(s,'labelSize',v=>inRange(v,8,96)) && optional(s,'radius',v=>inRange(v,0,50)) && optional(s,'fill',paint);
}

export function validateGraphShapes(graph) {
  if (Object.hasOwn(graph,'shapesOnly') && typeof graph.shapesOnly !== 'boolean') throw Error('Дүрс дангаар харуулах тохиргоо буруу.');
  if (!Object.hasOwn(graph,'shapes')) return true;
  if (!Array.isArray(graph.shapes) || graph.shapes.length > MAX_SHAPES) throw Error('Нэг самбарт 60 хүртэл дүрс нэмж болно.');
  const minHeight=normalizedHeightMinimum(graph.artboard?.heightUnits,graph.artboard?.contentScale),minWidth=normalizedWidthMinimum(graph.artboard);
  for (const shape of graph.shapes) if (!validShape(shape,minHeight,minWidth)) throw Error('Дүрсийн төрөл, хэмжээ, өнгө эсвэл бичвэр буруу.');
  if(!imageBudget(graph.shapes).valid)throw Error(imageErrors.board);
  return true;
}

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const pct=n=>clamp(n,0,100);
const rounded=n=>Math.round(n*1e6)/1e6;

export function shapeHandles(s) {
  if(s.type==='path')return pathHandles(s);
  if (s.type === 'text') return [];
  if (hasEndpoints(s.type)) return [{key:'start',x:s.x1,y:s.y1},{key:'end',x:s.x2,y:s.y2}];
  const right=s.x+s.w, bottom=s.y+s.h;
  return [{key:'nw',x:s.x,y:s.y},{key:'ne',x:right,y:s.y},
          {key:'se',x:right,y:bottom},{key:'sw',x:s.x,y:bottom}];
}

export function newShape(type,start,end=start,minHeight=1) {
  const x1=pct(start.x), y1=pct(start.y), x2=pct(end.x), y2=pct(end.y);
  if(type==='ellipse'||type==='triangle')return pathPreset(type,{x:x1,y:y1},{x:x2,y:y2});
  if(type==='text') return {type,x:x1,y:y1,text:'Текст'};
  if(type==='line') return {type,x1,y1,x2,y2,dash:'dash'};
  if(type==='brace') return {type,x1,y1,x2,y2};
  if(isDataShape(type)){const {type:ignored,...box}=newShape('rect',start,end,minHeight);return seedDataShape(type,box);}
  if(type!=='rect') throw Error('Дүрсийн төрөл буруу.');
  // Clicking at the right or bottom boundary still produces a valid tiny rect.
  return {type,x:Math.min(99,x1,x2),y:rounded(Math.min(100-minHeight,y1,y2)),w:rounded(Math.max(1,Math.abs(x2-x1))),h:rounded(Math.max(minHeight,Math.abs(y2-y1)))};
}

export function translateShape(s,dx,dy) {
  if(s.type==='path')return movePath(s,dx,dy);
  if(hasEndpoints(s.type)){
    const x = clamp(dx,-Math.min(s.x1,s.x2),100-Math.max(s.x1,s.x2));
    const y = clamp(dy,-Math.min(s.y1,s.y2),100-Math.max(s.y1,s.y2));
    return {...s,x1:rounded(s.x1+x),x2:rounded(s.x2+x),y1:rounded(s.y1+y),y2:rounded(s.y2+y)};
  }
  return {...s,x:rounded(clamp(s.x+dx,0,100-(s.w??0))),y:rounded(clamp(s.y+dy,0,100-(s.h??0)))};
}

export function resizeShape(s,key,x,y,minHeight=1,pathAspect=1,pathDragOptions) {
  if(s.type==='path')return movePathHandle(s,key,x,y,pathAspect,pathDragOptions);
  if(s.type==='text') return {...s};
  if(hasEndpoints(s.type)){
    if(key==='start') return {...s,x1:pct(x),y1:pct(y)};
    if(key==='end') return {...s,x2:pct(x),y2:pct(y)};
    return {...s};
  }
  if(!['nw','ne','sw','se'].includes(key))return {...s};
  const right=pct(s.x+s.w), bottom=pct(s.y+s.h), west=key.endsWith('w'), north=key.startsWith('n');
  const left=west?clamp(x,0,right-1):s.x, top=north?clamp(y,0,bottom-minHeight):s.y;
  const r=west?right:clamp(x,s.x+1,100), b=north?bottom:clamp(y,s.y+minHeight,100);
  return {...s,x:rounded(left),y:rounded(top),w:rounded(r-left),h:rounded(b-top)};
}

const NS='http://www.w3.org/2000/svg';
function svg(tag,attrs,text) {
  const el=document.createElementNS(NS,tag);
  for(const [key,val] of Object.entries(attrs)) el.setAttribute(key,String(val));
  if(text!==undefined)el.textContent=text;
  return el;
}
// Build the curve from bounded numeric data, never a user-provided SVG path.
// The perpendicular to start→end points down for a horizontal underbrace.
function bracePath(x1,y1,x2,y2,depth){
  const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);
  if(!len)return `M ${x1},${y1}`;
  const nx=-dy/len,ny=dx/len,offset=Math.min(depth,len*.45);
  const at=(t,step=0)=>`${rounded(x1+dx*t+nx*offset*step)},${rounded(y1+dy*t+ny*offset*step)}`;
  const hook=Math.min(.16,offset*1.85/len),cusp=Math.min(.18,offset*1.95/len);
  return [
    'M',at(0),
    'C',at(hook*.35,0),at(hook*.20,.52),at(hook,.52),
    'L',at(.5-cusp,.52),
    'C',at(.5-cusp*.24,.52),at(.5-cusp*.18,.76),at(.5,1),
    'C',at(.5+cusp*.18,.76),at(.5+cusp*.24,.52),at(.5+cusp,.52),
    'L',at(1-hook,.52),
    'C',at(1-hook*.20,.52),at(1-hook*.35,0),at(1)
  ].join(' ');
}

export function shapeElement(s,frame,defaultStroke='currentColor') {
  const px=n=>frame.x+frame.w*n/100, py=n=>frame.y+frame.h*n/100;
  // A fixed design artboard uses this scale; the old responsive renderer may
  // omit it to retain style sizes in CSS pixels.
  const scale=(Number.isFinite(frame.scale)&&frame.scale>0?frame.scale:1)*(s.visualScale??1);
  const el=svg('g',{class:'graph-shape','data-shape-type':s.type});
  if(s.type==='image'){
    const box={x:px(s.x),y:py(s.y),width:s.w*frame.w/100,height:s.h*frame.h/100};
    el.append(svg('rect',{...box,class:'graph-shape-body',fill:'none',stroke:'none'}));
    // Fail closed even for a direct reader/render call without prior validation.
    if(rasterSourceInfo(s.src))el.append(svg('image',{...box,href:s.src,preserveAspectRatio:s.fit==='contain'?'xMidYMid meet':s.fit==='cover'?'xMidYMid slice':'none',
      'pointer-events':'none',role:'img','aria-label':imageDescription(s,document.documentElement?.lang==='en')}));
    return el;
  }
  if(isDataShape(s.type)){drawDataShape(el,s,{...frame,scale:(frame.scale??1)*(s.visualScale??1),metricsScale:(frame.metricsScale??1)*(s.visualScale??1)},defaultStroke,svg,enhanceGraphMath);return el;}
  const textAttrs=(x,y,cls,sz,fill)=>({class:cls,x,y,'font-size':sz*scale,'text-anchor':'middle','dominant-baseline':'central',fill});
  const weight=(s.width??2)*scale, stroke=s.stroke??defaultStroke;
  if(s.type==='text'){
    el.append(enhanceGraphMath(svg('text',{...textAttrs(px(s.x),py(s.y),'graph-shape-body',s.size??14,s.textColor??defaultStroke),
      'font-style':s.italic?'italic':'normal'},s.text),s.text));
    return el;
  }
  const attrs={class:'graph-shape-body','vector-effect':frame.scaleStrokeWithTransform?'none':'non-scaling-stroke',stroke,'stroke-width':weight,fill:s.fill??'none'};
  if(s.dash==='dash')attrs['stroke-dasharray']=`${weight*4} ${weight*2.5}`;
  if(s.dash==='dot')attrs['stroke-dasharray']=`0 ${weight*2.5}`;
  attrs['stroke-linecap']=s.dash==='dot'?'round':'butt';
  if(s.type==='path'){
    el.append(svg('path',{...attrs,d:pathData(s,px,py),'stroke-linejoin':s.join??'round','stroke-linecap':s.dash==='dot'?'round':s.cap??'butt'}));
    return el;
  }
  if(s.type==='rect'){
    const w=frame.w*s.w/100,h=frame.h*s.h/100,r=Math.min(w,h)*(s.radius??0)/100;
    el.append(svg('rect',{...attrs,x:px(s.x),y:py(s.y),width:w,height:h,rx:r,ry:r}));
    if(s.text)el.append(enhanceGraphMath(svg('text',{...textAttrs(px(s.x+s.w/2),py(s.y+s.h/2),'graph-shape-label',s.labelSize??14,s.textColor??defaultStroke),'pointer-events':'none'},s.text),s.text));
  }else{
    const x1=px(s.x1),x2=px(s.x2),y1=py(s.y1),y2=py(s.y2);
    if(s.type==='brace'){
      el.append(svg('path',{...attrs,d:bracePath(x1,y1,x2,y2,(s.depth??5)*scale),
        'stroke-linecap':'round','stroke-linejoin':'round'}));
      return el;
    }
    // Existing tutorial CSS targets ordinary SVG lines for edge colors. Use a
    // local inline presentation declaration so it cannot recolor a shape.
    const body=svg('line',{...attrs,x1,x2,y1,y2});
    body.style.stroke=stroke; body.style.strokeWidth=String(weight);
    el.append(body);
    const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),head=Math.max(7*scale,weight*3.5),half=head*.46;
    const put=(x,y,angle,side)=>el.append(svg('path',{class:'graph-shape-arrow','data-arrow-end':side,d:`M 0 0 L ${-head} ${-half} L ${-head} ${half} Z`,
      transform:`translate(${x} ${y}) rotate(${angle})`,fill:stroke,stroke:'none','pointer-events':'none'}));
    if(stroke!=='none'&&(s.arrow==='end'||s.arrow==='both') && len>head*(s.arrow==='both'?2:1)){
      const angle=Math.atan2(dy,dx)*180/Math.PI;
      put(x2,y2,angle,'end');
      if(s.arrow==='both')put(x1,y1,angle+180,'start');
    }
  }
  return el;
}
