import {validateArtboardStyle} from './graph-artboard.js?v=145';

const defaults={width:800,height:480,font:'sans',fontSize:30};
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
  const height=number(parent,'Самбарын өндөр (нэгж)',board?.heightUnits,100,1000,1,(v,e)=>{
    if(v===board?.heightUnits)return true;
    const changed={...(board??defaults)};
    if(v===undefined)delete changed.heightUnits;else changed.heightUnits=v;
    const rebuild=(v===undefined)!==(board?.heightUnits===undefined);
    if(apply(changed,e,rebuild)===false)return false;
    if(board&&!rebuild)board.heightUnits=v;
    return true;
  },true);
  height.placeholder='Автомат';height.dataset.canvasHeightInput='';height.setAttribute('aria-describedby',parent.closest('aside').id+'-canvas-height-hint');
  const note=text('small','gs-muted','Өргөн 100 нэгж хэвээр. Өндөр 100–1000 нэгж; хоосон бол анхны харьцаагаар харуулна.');
  note.id=parent.closest('aside').id+'-canvas-height-hint';height.after(note);

  const tab=text('details','gs-artboard-fields');tab.open=!!board&&board.heightUnits===undefined;
  tab.append(text('summary',null,'Харьцаатай зургийн самбар'));
  const enabled=label(tab,'Тогтмол харьцаатай самбар',text('input'));enabled.type='checkbox';enabled.checked=!!board;
  enabled.onchange=()=>{if(apply(enabled.checked?{...defaults}:undefined,enabled,true)===false)enabled.checked=!!board;};
  if(board){
    const next=(key,value,control)=>{
      const changed={...board};
      if(value===undefined)delete changed[key];else changed[key]=value;
      validateArtboardStyle({artboard:changed,nodes:[],edges:[]});
      if(apply(changed,control,false)===false)return false;
      Object.assign(board,changed); // Subsequent controls use the latest working values.
      for(const k of Object.keys(board))if(!Object.hasOwn(changed,k))delete board[k];
      return true;
    };
    if(board.heightUnits===undefined){
      const pair=text('div','gs-coordinates');tab.append(pair);
      number(pair,'Самбарын өргөн (px)',board.width,240,1600,1,(v,e)=>next('width',v,e));
      number(pair,'Самбарын өндөр (px)',board.height,160,1200,1,(v,e)=>next('height',v,e));
    }
    select(tab,'Самбарын үсгийн хэлбэр',board.font,[['','Анхны'],['sans','Sans-serif'],['serif','Serif']],(v,e)=>next('font',v,e));
    number(tab,'Самбарын бичгийн хэмжээ (px)',board.fontSize,8,72,'any',(v,e)=>next('fontSize',v,e),true);
  }
  parent.append(tab);
}
export function artboardNodeControls(parent,{form,size,height,radius},change,isArtboard=true){
  const mode=select(parent,'Оройн дүрс',form,[['',isArtboard?'Анхны дугуй':'Автомат'],['circle','Дугуй'],['square','Дөрвөлжин'],['rect','Тэгш өнцөгт'],...(isArtboard?[['frame','Хүрээ']]:[])],
    (v,e)=>change('form',v,e));
  mode.dataset.artboardForm='';
  const frame=form==='frame',rect=form==='rect';
  number(parent,frame?'Хүрээний өргөн (px)':rect?'Оройн өргөн (px)':'Оройн хэмжээ (px)',size,8,200,'any',(v,e)=>change('size',v,e),true);
  if(rect)number(parent,'Булангийн радиус (px)',radius,0,100,'any',(v,e)=>change('radius',v,e),true).placeholder='0';
  if(frame||rect)number(parent,frame?'Хүрээний өндөр (px)':'Оройн өндөр (px)',height,8,320,'any',(v,e)=>change('height',v,e),true);
}
export function artboardEdgeControls(parent,width,arrowhead,change,arrowSize){
  number(parent,'Ирмэгийн зузаан (px)',width,1,12,'any',(v,e)=>change('width',v,e),true);
  number(parent,'Сумны хэмжээ (px)',arrowSize,4,36,'any',(v,e)=>change('arrowSize',v,e),true);
  select(parent,'Сумны үзүүр',arrowhead,[['','Анхны'],['solid','Дүүргэлттэй'],['open','Задгай']],(v,e)=>change('arrowhead',v,e));
}
