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
const boardIcons={
  scale:'<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M14 15H9v-5M16 3h5v5m0-5L9 15"/>',
  type:'<path d="M12 4v16M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2M9 20h6"/>',
  lock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  cursor:'<path d="M13.97 15.76a3 3 0 0 1 1.8-1.8l5.71-2.08a1 1 0 0 0-.1-1.8l-17-7a1 1 0 0 0-1.3 1.3l7 17a1 1 0 0 0 1.86-.04z"/>',
  help:'<circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5M12 17h.01"/>',
  chevron:'<path d="m9 18 6-6-6-6"/>'
};
function boardIcon(key){
  const e=text('span','gs-board-icon');e.setAttribute('aria-hidden','true');
  e.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+boardIcons[key]+'</svg>';
  return e;
}
function boardSection(parent,key,title,icon,open=false){
  const box=text('details','gs-board-section gs-board-'+key),summary=text('summary','gs-board-section-title');
  box.open=open;summary.append(boardIcon(icon),text('span',null,title),boardIcon('chevron'));
  box.append(summary);parent.append(box);return box;
}
export function artboardControls(parent,board,apply,shapesToggle){
  if(!document.querySelector('link[data-graph-studio-board-reference-css]')){
    const css=text('link');css.rel='stylesheet';
    css.href=new URL('./graph-studio-board-reference.css?v=2',import.meta.url).href;
    css.dataset.graphStudioBoardReferenceCss='';document.head.append(css);
  }
  const panel=text('div','gs-board-reference');parent.append(panel);
  const dimensions=boardSection(panel,'dimensions',siteText('Самбарын хэмжээ','Canvas size'),'scale',true),
    dimensionsRow=text('div','gs-board-dimension-row'),width=text('input');
  width.readOnly=true;width.value='100';width.setAttribute('inputmode','none');
  label(dimensionsRow,siteText('Өргөн · тогтмол','Width · fixed'),width);
  width.parentElement.append(boardIcon('lock'));
  dimensions.append(dimensionsRow);
  let current=board&&{...board};
  const span=current?canvasGeometrySpan(current):undefined;
  const initial=validCanvasHeight(span)?span:undefined;
  let height,range,mirror;
  const changeHeight=(v,e)=>{
    const changed={...(current??defaultCanvasBoard()),heightUnits:v};
    const focused=document.activeElement===e;
    if(apply(changed,e,true)===false)return false;
    current=changed;
    if(focused&&!e.isConnected&&e.dataset.boardHeightControl)parent.querySelector('[data-board-height-control="'+e.dataset.boardHeightControl+'"]')?.focus({preventScroll:true});
    return true;
  };
  height=number(dimensionsRow,siteText('Өндөр','Height'),initial,MIN_CANVAS_HEIGHT,MAX_CANVAS_HEIGHT,'any',changeHeight);
  height.dataset.canvasHeightInput='';height.dataset.nativeSizeSlider='';
  const hint=siteText('Өндөр · 10–1000 нэгж','Height · 10–1000 units');
  const tuning=text('div','gs-board-tuning'), note=text('p','gs-board-range-label',hint);
  note.id=parent.closest('aside').id+'-canvas-height-hint';height.setAttribute('aria-describedby',note.id);
  range=text('input');range.type='range';range.dataset.boardHeightControl='range';range.min=MIN_CANVAS_HEIGHT;range.max=MAX_CANVAS_HEIGHT;range.step='any';
  range.value=initial??100;range.setAttribute('aria-label',hint);
  const fill=()=>range.style.setProperty('--gs-board-range-fill',((range.valueAsNumber-MIN_CANVAS_HEIGHT)/(MAX_CANVAS_HEIGHT-MIN_CANVAS_HEIGHT)*100)+'%');
  fill();tuning.append(range);
  mirror=number(tuning,siteText('Өндөр (нэгж)','Height (units)'),initial,MIN_CANVAS_HEIGHT,MAX_CANVAS_HEIGHT,'any',changeHeight);
  mirror.dataset.boardHeightControl='mirror';mirror.dataset.nativeSizeSlider='';
  range.oninput=()=>{mirror.value=range.value;fill();};
  range.onchange=()=>{if(!changeHeight(range.valueAsNumber,range)){range.value=initial??100;mirror.value=initial??'';fill();}};
  dimensions.append(note,tuning);
  if(shapesToggle)panel.append(shapesToggle);
  if(!current){
    height.placeholder='100';mirror.placeholder='100';
    panel.append(text('small','gs-muted','Хуучин уян зураглал хэвээр байна. Өндөр оруулбал нэгжтэй шинэ самбарт шилжинэ; харагдах байдлыг шалгана уу.'));
  }else if(!validCanvasHeight(span)){
    height.placeholder=span<MIN_CANVAS_HEIGHT?String(MIN_CANVAS_HEIGHT):String(MAX_CANVAS_HEIGHT);
    mirror.placeholder=height.placeholder;
    panel.append(text('small','gs-muted','Хуучин самбарын харьцааг хадгалсан. Өндөр сонговол дүрсийг таслахгүйгээр шинэ хязгаарт шилжүүлнэ.'));
    const old=text('output','gs-muted',String(span));old.dataset.legacyCanvasHeight='';panel.append(old);
  }
  if(current){
    const tab=boardSection(panel,'typography',siteText('Самбарын бичгийн тохиргоо','Canvas typography'),'type');
    const next=(key,value,control)=>{
      const changed={...current};
      if(value===undefined)delete changed[key];else changed[key]=value;
      validateArtboardStyle({artboard:changed,nodes:[],edges:[]});
      if(apply(changed,control,false)===false)return false;
      current=changed;return true;
    };
    select(tab,'Самбарын үсгийн хэлбэр',current.font,[['','Анхны'],['sans','Sans-serif'],['serif','Serif']],(v,e)=>next('font',v,e));
    number(tab,'Самбарын бичгийн хэмжээ (px)',current.fontSize,8,72,'any',(v,e)=>next('fontSize',v,e),true);
  }
  const empty=text('p','gs-board-empty');
  empty.append(boardIcon('cursor'),text('span',null,siteText('Засах объектоо самбар эсвэл давхаргын жагсаалтаас сонгоно.','Select an object on the canvas or in the Layers list to edit it.')));
  panel.append(empty);
  const foot=text('details','gs-board-footer'),summary=text('summary','gs-board-footer-title');
  summary.append(text('span',null,siteText('Нэгжээр харуулна','Shown in units')),boardIcon('help'));
  foot.append(summary,text('p',null,siteText('Өргөн 100 нэгж хэвээр. Өндөр 10–1000 нэгж.','Width stays at 100 units. Height ranges from 10 to 1000 units.')));
  panel.append(foot);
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
