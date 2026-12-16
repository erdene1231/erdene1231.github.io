import {siteText} from './site-i18n.js?v=165';
import {displayHeight,fromHeightUnits} from './graph-height.js?v=164';
import {MAX_PATH_POINTS,hasPathHandles,pathTangentDelta,smoothPoint,cornerPoint,splitPathSegment,removePathPoint,pathData,pathHandles,movePathHandle,linkPathPoint,angleBetweenPathHandles,normalizeHandleAngle} from './graph-vector-path.js?v=156';

// Keep unfinished geometry out of undo history, exports, tutorial Apply and
// account saves. Only finish() sends a validated shape to the shared model.
export function createPenDraft({paint,add,say}){
  let points=[],hover=null,lastTap=null,redo=[],gesture=null,nearFirst=false;
  const count=()=>points.length;
  const canClose=(distance,pointerType)=>points.length>=2&&distance<(pointerType==='touch'?18:pointerType==='pen'?13:10);
  const reset=()=>{points=[];redo=[];hover=null;lastTap=null;gesture=null;nearFirst=false;};
  const finish=(closed=false)=>{
    if(gesture)return;
    if(points.length<2){say('Замд хамгийн багадаа хоёр цэг нэмнэ үү.');return;}
    const result={type:'path',points,closed};reset();add(result);
  };
  function start(at,pixel,firstDistance,time,pointerType='mouse'){
    if(gesture)return false;
    // Closing is a separate gesture targeting anchor zero, not another point.
    // Save its original handles in case the OS cancels the touch or capture.
    if(canClose(firstDistance,pointerType)){
      gesture={closing:true,original:points[0]};hover=null;nearFirst=false;paint();return true;
    }
    if(lastTap&&points.length>=2&&time-lastTap.time<450&&Math.hypot(pixel.x-lastTap.x,pixel.y-lastTap.y)<7){finish(false);return false;}
    if(points.length>=MAX_PATH_POINTS){say('Нэг замд 128 хүртэл цэг нэмнэ. Одоо замаа дуусгана уу.');return false;}
    gesture={closing:false};points.push({...at});hover=null;nearFirst=false;lastTap=null;paint();return true;
  }
  function move(start,now){
    if(!gesture)return;
    const dx=now.x-start.x,dy=now.y-start.y;
    if(gesture.closing)points[0]=smoothPoint(gesture.original,dx,dy);
    else points[points.length-1]=dx||dy?smoothPoint(points[points.length-1],dx,dy):cornerPoint(points[points.length-1]);
    paint();
  }
  function up(cancelled,moved,pixel,time){
    if(!gesture)return;
    const {closing,original}=gesture;gesture=null;
    if(closing){
      if(cancelled||!moved)points[0]=original;
      if(!cancelled){finish(true);return;}
    }else if(cancelled)points.pop();
    else{redo=[];if(!moved)lastTap={...pixel,time};}
    paint();
  }
  function back(forward=false){
    if(gesture)return;
    if(forward){if(redo.length)points.push(redo.pop());}else if(points.length)redo.push(points.pop());
    hover=null;nearFirst=false;lastTap=null;paint();
  }
  return {count,first:()=>points[0],hasRedo:()=>!!redo.length,canClose,
    isClosing:()=>!!gesture?.closing,reset,finish,start,move,up,back,
    hover(p,overFirst=false){if(points.length){hover=p;nearFirst=overFirst;paint();}},
    preview(){return points.length?{points,hover,nearFirst,closing:!!gesture?.closing}:null;}};

}

const svg=(name,attrs={})=>{const el=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
export function drawPenDraft(draft,frame,z){
  const g=svg('g',{'pointer-events':'none','class':'gs-pen-preview','aria-hidden':true});
  const px=x=>frame.x+x*frame.w/100,py=y=>frame.y+y*frame.h/100;
  if(!draft)return g;
  const {points,hover,nearFirst,closing}=draft,attrs={fill:'none',stroke:'var(--gs-accent)','vector-effect':'non-scaling-stroke'};
  g.toggleAttribute('data-pen-closing',closing);
  g.append(svg('path',{...attrs,d:pathData({points},px,py),'stroke-width':2.25}));
  if(closing||nearFirst){
    g.append(svg('path',{...attrs,'data-pen-closing-segment':'',d:pathData({points:[points.at(-1),points[0]]},px,py),
      'stroke-width':closing?2.25:1.5,...(closing?{}:{'stroke-dasharray':'4 3'})}));
  }else if(hover)g.append(svg('path',{...attrs,d:pathData({points:[points.at(-1),hover]},px,py),'stroke-width':1.5,'stroke-dasharray':'4 3'}));
  for(const h of pathHandles({points})){
    if(h.tangent)g.append(svg('line',{...attrs,x1:px(h.anchor.x),y1:py(h.anchor.y),x2:px(h.x),y2:py(h.y)}));
    const first=h.key==='anchor:0';
    g.append(svg('circle',{...attrs,cx:px(h.x),cy:py(h.y),r:(first?(nearFirst||closing?8:6):h.tangent?2.75:3.5)/z,fill:first&&!nearFirst&&!closing?'var(--gs-panel)':'var(--gs-accent)','stroke-width':first?2:1}));
  }return g;
}

export function pathInspector(host,shape,{tag,button,read,change,heightUnits=100,onAnchor,pathAspect=()=>1,onPlacePoint,placingPoint=false},initial=0){
  const wrap=tag('div','gs-path-edit gs-reference-path'),label=tag('label','gs-field'),pick=tag('select');
  const anchorLabel=siteText('Тулгуур цэг','Anchor point');
  const points=tag('section','gs-reference-shape-section gs-reference-path-points');
  points.append(tag('h4','gs-reference-shape-section-heading',anchorLabel));
  const pointBody=tag('div','gs-reference-shape-section-body');
  pick.setAttribute('aria-label',anchorLabel);label.append(pick);pointBody.append(label);points.append(pointBody);wrap.append(points);
  const actions=tag('div','gs-tools gs-reference-path-buttons');
  let index=initial;
  pick.onchange=()=>{index=Number(pick.value);onAnchor?.(index,true);sync();};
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
  pointBody.append(coordinates);
  const place=button('Самбар дээр цэг нэмэх',()=>onPlacePoint?.(!placingPoint));
  place.dataset.pathPlacePoint='';place.setAttribute('aria-pressed',String(placingPoint));
  const split=button('Дунд цэг нэмэх',()=>{const s=read(),result=splitPathSegment(s,index);if(result!==s){index++;onAnchor?.(index);change('points',result.points);sync();}});
  const remove=button('Цэг хасах',()=>{const s=read(),result=removePathPoint(s,index);if(result!==s){index=Math.min(index,result.points.length-1);onAnchor?.(index);change('points',result.points);sync();}});
  const updatePoint=fn=>{const s=read();change('points',s.points.map((p,i)=>i===index?fn(p,s):p));sync();};
  const smooth=button('Муруй цэг',()=>updatePoint((p,s)=>smoothPoint(p,...pathTangentDelta(s,index))));
  const corner=button('Бариул арилгах',()=>updatePoint(cornerPoint));
  let hadHandles;
  smooth.title=corner.title='Alt / ⌘ + товшилт: тулгуур цэгийн бариулыг нэмэх эсвэл арилгах.';
  const linkedLabel=tag('label','gs-switch'),linked=tag('input');linked.type='checkbox';
  const setAngle=value=>updatePoint((p,s)=>linkPathPoint(p,true,...pathTangentDelta(s,index),{angle:value,aspect:pathAspect()}));
  const readableAngle=()=>String(Math.round((read().points[index].handleAngle??180)*100)/100);
  linked.onchange=()=>updatePoint((p,s)=>linkPathPoint(p,linked.checked,...pathTangentDelta(s,index),{aspect:pathAspect()}));
  const handlesPanel=tag('details','gs-properties gs-reference-shape-section gs-reference-path-handles');
  handlesPanel.open=true;
  const handlesBody=tag('div','gs-properties-body');
  handlesPanel.append(tag('summary','gs-property-summary',siteText('Бариул','Handles')),handlesBody);
  linkedLabel.append(linked,tag('span','','Бариулын өнцгийг түгжих'));handlesBody.append(linkedLabel);
  const angleGroup=tag('div','gs-path-angles'),angleLabel=tag('label','gs-field'),angle=tag('input');
  angle.setAttribute('aria-label',siteText('Бариул хоорондын өнцөг (°)','Angle between handles (°)'));
  angle.title='Гарах бариулаас орох бариул руу цагийн зүүний дагуу хэмжинэ.';
  angle.type='number';angle.min=0;angle.max=360;angle.step=.01;angle.inputMode='decimal';
  angle.onchange=()=>{
    const value=angle.valueAsNumber;
    if(Number.isFinite(value))setAngle(normalizeHandleAngle(value));
    angle.value=readableAngle();
  };
  angleLabel.append(angle);angleGroup.append(angleLabel);
  const angleActions=tag('div','gs-tools'),preset=button('180°',()=>setAngle(180)),capture=button('Одоогийн өнцгөөр түгжих',()=>{
    const value=angleBetweenPathHandles(read().points[index],pathAspect());if(value!==null)setAngle(value);
  });
  angleActions.classList.add('gs-reference-path-capture');angleActions.append(capture);angleGroup.append(angleActions);handlesBody.append(angleGroup);
  const hint=tag('details','gs-reference-path-hint');
  hint.append(tag('summary','',siteText('Бариулын тусламж','Handle options')),
    tag('small','gs-muted',siteText('Ердийн чирэлт бариулуудын өнцгийг хадгална. Alt / ⌘-тай чирэхэд зөвхөн барьсан бариул хөдөлнө.',
      'Dragging keeps the handle angle. Alt / ⌘ drag moves only that handle.')),preset);
  const c=tag('label','gs-switch'),check=tag('input');check.type='checkbox';check.onchange=()=>{change('closed',check.checked);sync();};
  c.append(check,tag('span','','Битүү зам'));
  place.classList.add('gs-reference-path-add');
  actions.append(place,split,remove);pointBody.append(actions,c);
  const handleActions=tag('div','gs-tools gs-reference-path-buttons');
  handleActions.append(smooth,corner);handlesBody.append(handleActions,hint);
  wrap.append(handlesPanel);host.append(wrap);
  function sync(){
    const s=read(),n=s.points.length;index=Math.min(n-1,Math.max(0,index));
    if(pick.length!==n){pick.replaceChildren();for(let i=0;i<n;i++)pick.add(new Option(siteText('Цэг ','Point ')+(i+1),String(i)));}
    pick.value=String(index);check.checked=!!s.closed;linked.checked=s.points[index].linked===true;
    const p=s.points[index],current=angleBetweenPathHandles(p,pathAspect());
    if(document.activeElement!==angle)angle.value=readableAngle();
    angle.disabled=!linked.checked;capture.disabled=current===null;
    const handles=hasPathHandles(p);
    if(handles!==hadHandles){smooth.textContent=handles?'Муруй цэг':'Бариул нэмэх';hadHandles=handles;}
    corner.disabled=!handles&&p.linked!==true;
    for(const [key,input] of Object.entries(xyInputs))if(document.activeElement!==input)input.value=String(key==='y'?displayHeight(s.points[index][key],heightUnits):s.points[index][key]);
    place.disabled=n>=MAX_PATH_POINTS;
    split.disabled=n>=MAX_PATH_POINTS||(!s.closed&&index===n-1);
    remove.disabled=n<=2;
  }
  sync();return sync;
}
