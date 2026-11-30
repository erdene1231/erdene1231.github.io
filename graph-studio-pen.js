import {displayHeight,fromHeightUnits} from './graph-height.js?v=135';
import {MAX_PATH_POINTS,smoothPoint,cornerPoint,splitPathSegment,pathData,pathHandles,movePathHandle} from './graph-vector-path.js?v=134';

// Keep unfinished geometry out of undo history, exports, tutorial Apply and
// account saves. Only finish() sends a validated shape to the shared model.
export function createPenDraft({paint,add,say}){
  let points=[],hover=null,lastTap=null,redo=[];
  const count=()=>points.length;
  const reset=()=>{points=[];redo=[];hover=null;lastTap=null;};
  const finish=(closed=false)=>{
    if(points.length<2){say('Замд хамгийн багадаа хоёр цэг нэмнэ үү.');return;}
    const result={type:'path',points,closed};reset();add(result);
  };
  function start(at,pixel,firstDistance,time){
    if(points.length>=2&&firstDistance<10){finish(true);return false;}
    if(lastTap&&points.length>=2&&time-lastTap.time<450&&Math.hypot(pixel.x-lastTap.x,pixel.y-lastTap.y)<7){finish(false);return false;}
    if(points.length>=MAX_PATH_POINTS){say('Нэг замд 128 хүртэл цэг нэмнэ. Одоо замаа дуусгана уу.');return false;}
    points.push({...at});hover=null;lastTap=null;redo=[];paint();return true;
  }
  function move(start,now){points[points.length-1]=smoothPoint(start,now.x-start.x,now.y-start.y);paint();}
  function up(cancelled,moved,pixel,time){if(cancelled)points.pop();else if(!moved)lastTap={...pixel,time};paint();}
  function back(forward=false){
    if(forward){if(redo.length)points.push(redo.pop());}else if(points.length)redo.push(points.pop());
    hover=null;lastTap=null;paint();
  }
  return {count,first:()=>points[0],hasRedo:()=>!!redo.length,reset,finish,start,move,up,back,
    hover(p){if(points.length){hover=p;paint();}},
    preview(){return points.length?{points,hover}:null;}};
}

const svg=(name,attrs={})=>{const el=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
export function drawPenDraft(draft,frame,z){
  const g=svg('g',{'pointer-events':'none','class':'gs-pen-preview','aria-hidden':true});
  const px=x=>frame.x+x*frame.w/100,py=y=>frame.y+y*frame.h/100;
  if(!draft)return g;
  const {points,hover}=draft,attrs={fill:'none',stroke:'var(--gs-accent)','vector-effect':'non-scaling-stroke'};
  g.append(svg('path',{...attrs,d:pathData({points},px,py),'stroke-width':2.25}));
  if(hover)g.append(svg('path',{...attrs,d:pathData({points:[points.at(-1),hover]},px,py),'stroke-width':1.5,'stroke-dasharray':'4 3'}));
  for(const h of pathHandles({points})){
    if(h.tangent)g.append(svg('line',{...attrs,x1:px(h.anchor.x),y1:py(h.anchor.y),x2:px(h.x),y2:py(h.y)}));
    const first=h.key==='anchor:0';
    g.append(svg('circle',{...attrs,cx:px(h.x),cy:py(h.y),r:(first?6:h.tangent?2.75:3.5)/z,fill:first?'var(--gs-panel)':'var(--gs-accent)','stroke-width':first?2:1}));
  }return g;
}

export function pathInspector(host,shape,{tag,button,read,change,heightUnits=100},initial=0){
  const wrap=tag('div','gs-path-edit'),label=tag('label','gs-field','Тулгуур цэг'),pick=tag('select');
  pick.setAttribute('aria-label','Тулгуур цэг');label.append(pick);wrap.append(label);
  const actions=tag('div','gs-tools');
  let index=initial;
  pick.onchange=()=>{index=Number(pick.value);sync();};
  const coordinates=tag('div','gs-coordinates'),xyInputs={};
  for(const [key,name] of [['x','Тулгуур X'],['y','Тулгуур Y']]){
    const label=tag('label','gs-field',name),input=tag('input');input.type='number';
    input.min='0';input.max=key==='y'?heightUnits:100;input.step='0.01';input.inputMode='decimal';
    input.onchange=()=>{
      const s=read(),p=s.points[index],v=input.valueAsNumber;
      if(Number.isFinite(v))change('points',movePathHandle(s,'anchor:'+index,key==='x'?v:p.x,key==='y'?fromHeightUnits(v,heightUnits):p.y).points);
      const next=read().points[index][key];input.value=String(key==='y'?displayHeight(next,heightUnits):next);sync();
    };
    label.append(input);coordinates.append(label);xyInputs[key]=input;
  }
  wrap.append(coordinates);
  const split=button('Цэг нэмэх',()=>{const s=read(),result=splitPathSegment(s,index);if(result!==s){index++;change('points',result.points);sync();}});
  const remove=button('Цэг хасах',()=>{const s=read();if(s.points.length>2){change('points',s.points.filter((_,i)=>i!==index));sync();}});
  const smooth=button('Муруй цэг',()=>{
    const s=read(),p=s.points[index],prev=s.points[index-1]??(s.closed?s.points.at(-1):p),next=s.points[index+1]??(s.closed?s.points[0]:p);
    let dx=(next.x-prev.x)/6,dy=(next.y-prev.y)/6;
    if(Math.hypot(dx,dy)<.05){dx=4;dy=0;}
    change('points',s.points.map((pt,i)=>i===index?smoothPoint(p,dx,dy):pt));sync();
  });
  const corner=button('Булан цэг',()=>{change('points',read().points.map((p,i)=>i===index?cornerPoint(p):p));sync();});
  const c=tag('label','gs-switch'),check=tag('input');check.type='checkbox';check.onchange=()=>{change('closed',check.checked);sync();};
  c.append(check,tag('span','','Битүү зам'));wrap.append(c);
  actions.append(split,remove,smooth,corner);wrap.append(actions);host.append(wrap);
  function sync(){
    const s=read(),n=s.points.length;index=Math.min(n-1,Math.max(0,index));
    if(pick.length!==n){pick.replaceChildren();for(let i=0;i<n;i++)pick.add(new Option(String(i+1),String(i)));}
    pick.value=String(index);check.checked=!!s.closed;
    for(const [key,input] of Object.entries(xyInputs))if(document.activeElement!==input)input.value=String(key==='y'?displayHeight(s.points[index][key],heightUnits):s.points[index][key]);
    split.disabled=n>=MAX_PATH_POINTS||(!s.closed&&index===n-1);
    remove.disabled=n<=2;corner.disabled=!('ix' in s.points[index]||'ox' in s.points[index]);
  }
  sync();return sync;
}
