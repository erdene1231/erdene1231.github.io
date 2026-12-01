import {validateArtboardStyle} from './graph-artboard.js?v=158';

import {canvasGeometrySpan,defaultCanvasBoard,validCanvasHeight,MIN_CANVAS_HEIGHT,MAX_CANVAS_HEIGHT} from './graph-height.js?v=158';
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
function select(parent,title,value,entries,onChange){
  const input=label(parent,title,text('select'));
  for(const [key,name] of entries)input.add(new Option(name,key));
  input.value=value??'';input.onchange=()=>onChange(input.value||undefined,input);return input;
}
export function artboardControls(parent,board,apply){
  let current=board&&{...board};
  const span=current?canvasGeometrySpan(current):undefined;
  // A legacy board with an out-of-range ratio remains intact until the
  // author explicitly sets a height. Never silently crop on opening a draft.
  const height=number(parent,'Самбарын өндөр (нэгж)',validCanvasHeight(span)?span:undefined,
    MIN_CANVAS_HEIGHT,MAX_CANVAS_HEIGHT,'any',(v,e)=>{
      const changed={...(current??defaultCanvasBoard()),heightUnits:v};
      if(apply(changed,e,true)===false)return false;
      current=changed;return true;
    });
  height.dataset.canvasHeightInput='';
  height.setAttribute('aria-describedby',parent.closest('aside').id+'-canvas-height-hint');
  const note=text('small','gs-muted','Өргөн 100 нэгж хэвээр. Өндөр 30–1000 нэгж.');
  note.id=parent.closest('aside').id+'-canvas-height-hint';height.after(note);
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
export function artboardNodeControls(parent,{form,size,height,radius,strokeWidth},change,isArtboard=true){
  const mode=select(parent,'Оройн дүрс',form,[['',isArtboard?'Анхны дугуй':'Автомат'],['circle','Дугуй'],['square','Дөрвөлжин'],['rect','Тэгш өнцөгт'],...(isArtboard?[['frame','Хүрээ']]:[])],
    (v,e)=>change('form',v,e));
  mode.dataset.artboardForm='';
  const frame=form==='frame',rect=form==='rect';
  number(parent,frame?'Хүрээний өргөн (px)':rect?'Оройн өргөн (px)':'Оройн хэмжээ (px)',size,8,200,'any',(v,e)=>change('size',v,e),true);
  number(parent,'Оройн хүрээний зузаан (px)',strokeWidth,0,12,'any',(v,e)=>change('strokeWidth',v,e),true).placeholder='1.15';
  if(rect)number(parent,'Булангийн радиус (px)',radius,0,100,'any',(v,e)=>change('radius',v,e),true).placeholder='0';
  if(frame||rect)number(parent,frame?'Хүрээний өндөр (px)':'Оройн өндөр (px)',height,8,320,'any',(v,e)=>change('height',v,e),true);
}
export function artboardEdgeControls(parent,width,arrowhead,change,arrowSize){
  number(parent,'Ирмэгийн зузаан (px)',width,1,12,'any',(v,e)=>change('width',v,e),true);
  number(parent,'Сумны хэмжээ (px)',arrowSize,4,36,'any',(v,e)=>change('arrowSize',v,e),true);
  select(parent,'Сумны үзүүр',arrowhead,[['','Анхны'],['solid','Дүүргэлттэй'],['open','Задгай']],(v,e)=>change('arrowhead',v,e));
}
