// Decoration is independent of graph topology and force layout. Coordinates are
// normalized against the same 0–100 drawing frame as the graph's vertices.
export const MAX_SHAPES = 60;

const keys = {
  line: new Set(['type','x1','y1','x2','y2','stroke','width','dash','arrow']),
  rect: new Set(['type','x','y','w','h','radius','stroke','width','dash','fill','text','textColor']),
  text: new Set(['type','x','y','text','textColor','size']),
};
const inRange = (value, lo, hi) => Number.isFinite(value) && value >= lo && value <= hi;
const color = value => typeof value === 'string' && /^#[a-fA-F0-9]{6}$/.test(value) && value.length === 7;
const label = value => typeof value === 'string' && value.length <= 100;
const optional = (shape, key, valid) => !Object.hasOwn(shape,key) || valid(shape[key]);
const anyOf = (...values) => value => values.includes(value);

function validShape(s) {
  if (!s || typeof s !== 'object' || (Object.getPrototypeOf(s) !== Object.prototype && Object.getPrototypeOf(s) !== null)
      || !Object.hasOwn(s,'type') || typeof s.type !== 'string' || !Object.hasOwn(keys,s.type)
      || Object.keys(s).some(key => !keys[s.type].has(key))) return false;
  const coords = s.type === 'line' ? ['x1','y1','x2','y2'] : ['x','y'];
  if (!coords.every(key => Object.hasOwn(s,key) && inRange(s[key],0,100))) return false;
  if (!optional(s,'textColor',color) || !optional(s,'text',label)) return false;
  if (s.type === 'text') return Object.hasOwn(s,'text') && !!s.text.trim() && optional(s,'size',v=>inRange(v,8,36));
  if (!optional(s,'width',v=>inRange(v,1,12)) || !optional(s,'dash',anyOf('solid','dash','dot')) || !optional(s,'stroke',color)) return false;
  if (s.type === 'line') return optional(s,'arrow',anyOf('none','end','both'));
  return inRange(s.w,1,100) && inRange(s.h,1,100) && s.x+s.w <= 100+1e-6 && s.y+s.h <= 100+1e-6
    && optional(s,'radius',v=>inRange(v,0,50)) && optional(s,'fill',color);
}

export function validateGraphShapes(graph) {
  if (Object.hasOwn(graph,'shapesOnly') && typeof graph.shapesOnly !== 'boolean') throw Error('Дүрс дангаар харуулах тохиргоо буруу.');
  if (!Object.hasOwn(graph,'shapes')) return true;
  if (!Array.isArray(graph.shapes) || graph.shapes.length > MAX_SHAPES) throw Error('Нэг самбарт 60 хүртэл дүрс нэмж болно.');
  for (const shape of graph.shapes) if (!validShape(shape)) throw Error('Дүрсийн төрөл, хэмжээ, өнгө эсвэл бичвэр буруу.');
  return true;
}

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const pct=n=>clamp(n,0,100);
const rounded=n=>Math.round(n*1e6)/1e6;

export function shapeHandles(s) {
  if (s.type === 'text') return [];
  if (s.type === 'line') return [{key:'start',x:s.x1,y:s.y1},{key:'end',x:s.x2,y:s.y2}];
  const right=s.x+s.w, bottom=s.y+s.h;
  return [{key:'nw',x:s.x,y:s.y},{key:'ne',x:right,y:s.y},
          {key:'se',x:right,y:bottom},{key:'sw',x:s.x,y:bottom}];
}

export function newShape(type,start,end=start) {
  const x1=pct(start.x), y1=pct(start.y), x2=pct(end.x), y2=pct(end.y);
  if(type==='text') return {type,x:x1,y:y1,text:'Текст'};
  if(type==='line') return {type,x1,y1,x2,y2,dash:'dash'};
  if(type!=='rect') throw Error('Дүрсийн төрөл буруу.');
  // Clicking at the right or bottom boundary still produces a valid tiny rect.
  return {type,x:Math.min(99,x1,x2),y:Math.min(99,y1,y2),w:rounded(Math.max(1,Math.abs(x2-x1))),h:rounded(Math.max(1,Math.abs(y2-y1)))};
}

export function translateShape(s,dx,dy) {
  if(s.type==='line'){
    const x = clamp(dx,-Math.min(s.x1,s.x2),100-Math.max(s.x1,s.x2));
    const y = clamp(dy,-Math.min(s.y1,s.y2),100-Math.max(s.y1,s.y2));
    return {...s,x1:rounded(s.x1+x),x2:rounded(s.x2+x),y1:rounded(s.y1+y),y2:rounded(s.y2+y)};
  }
  return {...s,x:rounded(clamp(s.x+dx,0,100-(s.w??0))),y:rounded(clamp(s.y+dy,0,100-(s.h??0)))};
}

export function resizeShape(s,key,x,y) {
  if(s.type==='text') return {...s};
  if(s.type==='line'){
    if(key==='start') return {...s,x1:pct(x),y1:pct(y)};
    if(key==='end') return {...s,x2:pct(x),y2:pct(y)};
    return {...s};
  }
  if(!['nw','ne','sw','se'].includes(key))return {...s};
  const right=pct(s.x+s.w), bottom=pct(s.y+s.h), west=key.endsWith('w'), north=key.startsWith('n');
  const left=west?clamp(x,0,right-1):s.x, top=north?clamp(y,0,bottom-1):s.y;
  const r=west?right:clamp(x,s.x+1,100), b=north?bottom:clamp(y,s.y+1,100);
  return {...s,x:rounded(left),y:rounded(top),w:rounded(r-left),h:rounded(b-top)};
}

const NS='http://www.w3.org/2000/svg';
function svg(tag,attrs,text) {
  const el=document.createElementNS(NS,tag);
  for(const [key,val] of Object.entries(attrs)) el.setAttribute(key,String(val));
  if(text!==undefined)el.textContent=text;
  return el;
}
export function shapeElement(s,frame,defaultStroke='currentColor') {
  const px=n=>frame.x+frame.w*n/100, py=n=>frame.y+frame.h*n/100;
  const el=svg('g',{class:'graph-shape','data-shape-type':s.type});
  const textAttrs=(x,y,cls,sz,fill)=>({class:cls,x,y,'font-size':sz,'text-anchor':'middle','dominant-baseline':'central',fill});
  const weight=s.width??2, stroke=s.stroke??defaultStroke;
  if(s.type==='text'){
    el.append(svg('text',textAttrs(px(s.x),py(s.y),'graph-shape-body',s.size??14,s.textColor??defaultStroke),s.text));
    return el;
  }
  const attrs={class:'graph-shape-body','vector-effect':'non-scaling-stroke',stroke,'stroke-width':weight,fill:s.fill??'none'};
  if(s.dash==='dash')attrs['stroke-dasharray']=`${weight*4} ${weight*2.5}`;
  if(s.dash==='dot')attrs['stroke-dasharray']=`0 ${weight*2.5}`;
  attrs['stroke-linecap']=s.dash==='dot'?'round':'butt';
  if(s.type==='rect'){
    const w=frame.w*s.w/100,h=frame.h*s.h/100,r=Math.min(w,h)*(s.radius??0)/100;
    el.append(svg('rect',{...attrs,x:px(s.x),y:py(s.y),width:w,height:h,rx:r,ry:r}));
    if(s.text)el.append(svg('text',{...textAttrs(px(s.x+s.w/2),py(s.y+s.h/2),'graph-shape-label',14,s.textColor??defaultStroke),'pointer-events':'none'},s.text));
  }else{
    const x1=px(s.x1),x2=px(s.x2),y1=py(s.y1),y2=py(s.y2);
    // Existing tutorial CSS targets ordinary SVG lines for edge colors. Use a
    // local inline presentation declaration so it cannot recolor a shape.
    const body=svg('line',{...attrs,x1,x2,y1,y2});
    body.style.stroke=stroke; body.style.strokeWidth=String(weight);
    el.append(body);
    const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),head=Math.max(7,weight*3.5),half=head*.46;
    const put=(x,y,angle,side)=>el.append(svg('path',{class:'graph-shape-arrow','data-arrow-end':side,d:`M 0 0 L ${-head} ${-half} L ${-head} ${half} Z`,
      transform:`translate(${x} ${y}) rotate(${angle})`,fill:stroke,stroke:'none','pointer-events':'none'}));
    if((s.arrow==='end'||s.arrow==='both') && len>head*(s.arrow==='both'?2:1)){
      const angle=Math.atan2(dy,dx)*180/Math.PI;
      put(x2,y2,angle,'end');
      if(s.arrow==='both')put(x1,y1,angle+180,'start');
    }
  }
  return el;
}
