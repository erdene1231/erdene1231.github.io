import {shapeElement,shapeHandles,validateGraphShapes} from './graph-shapes.js?v=129';

export const shapeNames={line:'Шугам',brace:'Муруй хаалт',rect:'Тэгш өнцөгт',text:'Текст'};
export const isShapeTool=mode=>Object.hasOwn(shapeNames,mode);
const NS='http://www.w3.org/2000/svg';
const shapeTitle=(shape,i)=>shapeNames[shape.type]+' '+(i+1)+(shape.text?' · '+[...shape.text].slice(0,32).join(''):'');
export {shapeTitle};

function hitArea(element,type){
  if(type==='text')return;
  const hit=element.firstElementChild.cloneNode(false);hit.setAttribute('class','gs-shape-hit');
  for(const name of ['stroke-dasharray','vector-effect','stroke','fill'])hit.removeAttribute(name);
  hit.removeAttribute('style');hit.setAttribute('stroke','transparent');hit.setAttribute('stroke-width','18');
  hit.setAttribute('vector-effect','non-scaling-stroke');
  hit.setAttribute('fill',type==='rect'?'transparent':'none');
  hit.setAttribute('pointer-events',type==='rect'?'all':'stroke');
  element.prepend(hit);
}

export function studioShapeLayers(shapes,frame,selected,preview,zoom,defaultColor='#bacddf') {
  const layer=document.createDocumentFragment(),handles=document.createDocumentFragment();
  shapes.forEach((shape,i)=>{
    const item=shapeElement(shape,frame,defaultColor);
    item.setAttribute('data-shape',i);
    hitArea(item,shape.type);
    if(i===selected){item.classList.add('gs-shape-active');
      if(shape.type==='text'){
        // A compact marker under the text makes its anchor visible without
        // changing the lettering or adding an editable resize handle.
        const pin=document.createElementNS(NS,'circle');
        pin.setAttribute('cx',frame.x+shape.x*frame.w/100); pin.setAttribute('cy',frame.y+shape.y*frame.h/100+11/zoom);
        pin.setAttribute('r',2/zoom);pin.setAttribute('class','gs-text-anchor');handles.append(pin);
      }
      for(const {key,x,y} of shapeHandles(shape)){
        const knob=document.createElementNS(NS,'circle');
        knob.setAttribute('data-shape',i);knob.setAttribute('data-shape-handle',key);
        knob.setAttribute('cx',frame.x+x*frame.w/100);knob.setAttribute('cy',frame.y+y*frame.h/100);
        knob.setAttribute('r',7/zoom);knob.setAttribute('class','gs-shape-handle');
        knob.setAttribute('vector-effect','non-scaling-stroke');handles.append(knob);
      }
    }
    const title=document.createElementNS(NS,'title');title.textContent=shapeTitle(shape,i);
    item.append(title);layer.append(item);
  });
  if(preview){
    const item=shapeElement(preview,frame,'#abf1c8');item.classList.add('gs-shape-preview');handles.append(item);
  }
  return {layer,handles};
}

const endpoints=[['x1','Эхлэл X'],['y1','Эхлэл Y'],['x2','Төгсгөл X'],['y2','Төгсгөл Y']];
const fields={
  line:endpoints,
  brace:[...endpoints,['depth','Хаалтын гүн (px)',1,30,5]],
  rect:[['x','X'],['y','Y'],['w','Өргөн'],['h','Өндөр'],['radius','Булангийн радиус (%)',0,50,0]],
  text:[['x','X'],['y','Y'],['size','Бичгийн хэмжээ (px)',8,36,14]]
};

export function shapeInspector(ins,shape,i,len,{tag,button,color,change,read,say,reorder,remove,more=()=>ins}){
  ins.append(tag('h3','',shapeTitle(shape,i)));
  const inputs=[];
  function validChange(key,val,input){
    const current=read(),candidate={...current,[key]:val};
    try{validateGraphShapes({shapes:[candidate]});change(key,val,input);}
    catch(err){say(err.message);}
  }
  function num(parent,key,title,min=0,max=100,fallback){
    const lab=tag('label','gs-field',title),input=tag('input');input.type='number';
    input.min=min;input.max=max;input.step=.01;input.inputMode='decimal';
    const sync=()=>{input.value=read()[key]??fallback??'';};
    const updateBounds=()=>{
      const s=read();
      if(s.type!=='rect')return;
      if(key==='x')input.max=Math.round((100-s.w)*100)/100;
      if(key==='y')input.max=Math.round((100-s.h)*100)/100;
      if(key==='w'){input.min=1;input.max=Math.round((100-s.x)*100)/100;}
      if(key==='h'){input.min=1;input.max=Math.round((100-s.y)*100)/100;}
    };
    input.onchange=()=>{const n=input.valueAsNumber;
      if(Number.isFinite(n))validChange(key,Math.round(n*100)/100,input);
      else say('Тоон утга оруулна уу.');
      sync();};
    lab.append(input);parent.append(lab);
    inputs.push(()=>{updateBounds();if(document.activeElement!==input)sync();});
  }
  function choice(key,title,values,value,parent=ins){
    const label=tag('label','gs-field',title),input=tag('select');
    input.setAttribute('aria-label',title);
    for(const [v,name] of values)input.add(new Option(name,v));
    input.value=value;input.onchange=()=>validChange(key,input.value,input);label.append(input);parent.append(label);
  }
  const numeric=tag('div','gs-coordinates');fields[shape.type].filter(([key])=>key!=='radius'&&key!=='depth').forEach(args=>num(numeric,...args));ins.append(numeric);
  if(shape.type==='rect'||shape.type==='text'){
    const label=tag('label','gs-field','Дүрсний текст'),input=tag('input');input.maxLength=100;input.value=shape.text??'';
    input.onchange=()=>{validChange('text',input.value,input);input.value=read().text??'';};
    label.append(input);ins.append(label);
    color('Бичгийн өнгө',shape.textColor,'#dae5ee',(value)=>change('textColor',value));
    if(shape.type==='text'){
      const label=tag('label','gs-switch'),input=tag('input');input.type='checkbox';input.checked=!!shape.italic;
      input.onchange=()=>validChange('italic',input.checked,input);
      label.append(input,tag('span','','Налуу бичвэр'));ins.append(label);
    }
  }
  if(shape.type!=='text'){
    color('Зураасны өнгө',shape.stroke,'#bacddf',value=>change('stroke',value));
    if(shape.type==='rect')color('Дүүргэлтийн өнгө',shape.fill,'#375a84',value=>change('fill',value));
    const advanced=more();
    for(const args of fields[shape.type].filter(([key])=>key==='radius'||key==='depth'))num(advanced,...args);
    num(advanced,'width','Зураасны зузаан (px)',1,12,2);
    if(shape.type!=='brace')choice('dash','Зураасны хэлбэр',[['solid','Үргэлжилсэн'],['dash','Тасархай'],['dot','Цэгэн']],shape.dash??'solid',advanced);
    if(shape.type==='rect')advanced.append(tag('small','gs-muted','Дүүргэлтийн өнгийг ↺ товчоор арилгана. Булангийн радиус нь богино талын хувиар хэмжигдэнэ.'));
    else if(shape.type==='line')choice('arrow','Шугамын сум',[['none','Сумгүй'],['end','Төгсгөлд'],['both','Хоёр үзүүрт']],shape.arrow??'none',advanced);
  }
  const actions=tag('div','gs-tools gs-shape-actions');
  const back=button('Давхарга ↓',()=>reorder(-1)),front=button('Давхарга ↑',()=>reorder(1));
  back.setAttribute('aria-label','Дүрсийг ард шилжүүлэх');front.setAttribute('aria-label','Дүрсийг урд шилжүүлэх');
  back.disabled=i===0;front.disabled=i===len-1;
  actions.append(back,front,button('Дүрс устгах',remove,'gs-danger'));ins.append(actions);
  return ()=>inputs.forEach(read=>read());
}
