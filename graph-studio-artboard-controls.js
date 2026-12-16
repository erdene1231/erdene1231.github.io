import {siteText} from './site-i18n.js?v=165';
import {validateArtboardStyle} from './graph-artboard.js?v=176';

import {canvasGeometrySpan,defaultCanvasBoard,validCanvasHeight,MIN_CANVAS_HEIGHT,MAX_CANVAS_HEIGHT} from './graph-height.js?v=164';
function text(tag,cls,value){
  const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;
}
function label(parent,title,control){
  const e=text('label','gs-field',title);control.setAttribute('aria-label',title);e.append(control);parent.append(e);return control;
}
function number(parent,title,value,min,max,step,onChange,empty=false){
  const input=label(parent,title,text('input'));input.type='number';input.step=step;input.min=min;input.max=max;input.inputMode='decimal';
  let previous=value;input.value=previous??'';input.onchange=()=>{
    if(input.value===''&&empty&&!input.validity.badInput){if(onChange(undefined,input)===false)input.value=previous??'';else previous=undefined;return;}
    const n=input.valueAsNumber;
    if(!Number.isFinite(n)||n<min||n>max||(step===1&&!Number.isInteger(n))){
      input.value=previous??'';input.setCustomValidity(title+' '+min+'–'+max);input.reportValidity();input.setCustomValidity('');return;
    }
    if(onChange(n,input)===false)input.value=previous??'';else previous=n;
  };return input;
}
function select(parent,title,value,entries,onChange,mixed){
  const input=label(parent,title,text('select'));
  for(const [key,name] of entries)input.add(new Option(name,key));
  if(mixed){const option=new Option(mixed,'mixed');option.disabled=true;input.add(option,0);}
  input.value=mixed?'mixed':value??'';input.onchange=()=>onChange(input.value||undefined,input);return input;
}
export function artboardControls(parent,board,apply,shapesToggle){
  const dimensions=text('section','gs-board-dimensions'),
    caption=text('h4','gs-inspector-group-label',siteText('Самбарын хэмжээ','Canvas size')),
    dimensionsRow=text('div','gs-board-dimension-row'),width=text('input');
  width.readOnly=true;width.value='100';width.setAttribute('inputmode','none');
  label(dimensionsRow,siteText('Өргөн · тогтмол','Width · fixed'),width);
  dimensions.append(caption,dimensionsRow);parent.append(dimensions);
  let current=board&&{...board};
  const span=current?canvasGeometrySpan(current):undefined;
  // A legacy board with an out-of-range ratio remains intact until the
  // author explicitly sets a height. Never silently crop on opening a draft.
  const height=number(dimensionsRow,'Самбарын өндөр (нэгж)',validCanvasHeight(span)?span:undefined,
    MIN_CANVAS_HEIGHT,MAX_CANVAS_HEIGHT,'any',(v,e)=>{
      const changed={...(current??defaultCanvasBoard()),heightUnits:v};
      if(apply(changed,e,true)===false)return false;
      current=changed;return true;
    });
  height.dataset.canvasHeightInput='';
  height.setAttribute('aria-describedby',parent.closest('aside').id+'-canvas-height-hint');
  const note=text('small','gs-muted','Өргөн 100 нэгж хэвээр. Өндөр 10–1000 нэгж.');
  note.id=parent.closest('aside').id+'-canvas-height-hint';dimensions.append(note);
  if(shapesToggle)parent.append(shapesToggle);
  if(!current){
    height.placeholder='100';
    parent.append(text('small','gs-muted','Хуучин уян зураглал хэвээр байна. Өндөр оруулбал нэгжтэй шинэ самбарт шилжинэ; харагдах байдлыг шалгана уу.'));
  }else if(!validCanvasHeight(span)){
    height.placeholder=span<MIN_CANVAS_HEIGHT?String(MIN_CANVAS_HEIGHT):String(MAX_CANVAS_HEIGHT);
    parent.append(text('small','gs-muted','Хуучин самбарын харьцааг хадгалсан. Өндөр сонговол дүрсийг таслахгүйгээр шинэ хязгаарт шилжүүлнэ.'));
    const old=text('output','gs-muted',String(span));old.dataset.legacyCanvasHeight='';parent.append(old);
  }
  const tab=text('details','gs-artboard-fields');tab.append(text('summary',null,'Самбарын бичгийн тохиргоо'));
  if(current){
    const next=(key,value,control)=>{
      const changed={...current};
      if(value===undefined)delete changed[key];else changed[key]=value;
      validateArtboardStyle({artboard:changed,nodes:[],edges:[]});
      if(apply(changed,control,false)===false)return false;
      current=changed;return true;
    };
    select(tab,'Самбарын үсгийн хэлбэр',current.font,[['','Анхны'],['sans','Sans-serif'],['serif','Serif']],(v,e)=>next('font',v,e));
    number(tab,'Самбарын бичгийн хэмжээ (px)',current.fontSize,8,72,'any',(v,e)=>next('fontSize',v,e),true);
    parent.append(tab);
  }
}
export function artboardNodeControls(parent,{form,size,height,radius,strokeWidth},change,isArtboard=true,mixed=()=>false,mixedText='Mixed'){
  const mode=select(parent,'Оройн дүрс',form,[['',isArtboard?'Анхны дугуй':'Автомат'],['circle','Дугуй'],['square','Дөрвөлжин'],['rect','Тэгш өнцөгт'],...(isArtboard?[['frame','Хүрээ']]:[])],
    (v,e)=>change('form',v,e),mixed('form')&&mixedText);
  mode.dataset.artboardForm='';
  const frame=form==='frame',rect=form==='rect';
  const setHint=(input,key,fallback='')=>{input.placeholder=mixed(key)?mixedText:fallback;return input;};
  setHint(number(parent,frame?'Хүрээний өргөн (px)':rect?'Оройн өргөн (px)':'Оройн хэмжээ (px)',size,8,200,'any',(v,e)=>change('size',v,e),true),'size');
  setHint(number(parent,'Оройн хүрээний зузаан (px)',strokeWidth,0,12,'any',(v,e)=>change('strokeWidth',v,e),true),'strokeWidth','1.15').dataset.nodeDetail='';
  if(rect)setHint(number(parent,'Булангийн радиус (px)',radius,0,100,'any',(v,e)=>change('radius',v,e),true),'radius','0').dataset.nodeDetail='';
  if(frame||rect)setHint(number(parent,frame?'Хүрээний өндөр (px)':'Оройн өндөр (px)',height,8,320,'any',(v,e)=>change('height',v,e),true),'height');
}
export function artboardEdgeControls(parent,width,arrowhead,change,arrowSize,details=parent,mixed=()=>false,mixedText='Mixed'){
  number(details,'Ирмэгийн зузаан (px)',width,1,12,'any',(v,e)=>change('width',v,e),true).placeholder=mixed('width')?mixedText:'';
  number(details,'Сумны хэмжээ (px)',arrowSize,4,36,'any',(v,e)=>change('arrowSize',v,e),true).placeholder=mixed('arrowSize')?mixedText:'';
  select(parent,'Сумны үзүүр',arrowhead,[['','Анхны'],['solid','Дүүргэлттэй'],['open','Задгай']],(v,e)=>change('arrowhead',v,e),mixed('arrowhead')&&mixedText);
}
