import {siteText} from './site-i18n.js?v=165';
import {propertyIcon} from './graph-studio-property-icons.js?v=1';
import {resizeImageNumeric} from './graph-raster-image.js?v=156';
import {displayHeight,fromHeightUnits,normalizedHeightMinimum} from './graph-height.js?v=164';
import {dataInspector,dataNames} from './graph-studio-data.js?v=190';
import {isDataShape,tableTrackLayout} from './graph-data-shapes.js?v=157';
import {shapeElement,shapeHandles,validateGraphShapes} from './graph-shapes.js?v=165';

import {pathInspector} from './graph-studio-pen.js?v=165';
export const shapeNames={path:'Вектор зам',ellipse:'Зууван',triangle:'Гурвалжин',line:'Шугам',brace:'Муруй хаалт',rect:'Тэгш өнцөгт',text:'Текст',image:'Зураг',...dataNames};
export const isShapeTool=mode=>mode!=='image'&&Object.hasOwn(shapeNames,mode);
const NS='http://www.w3.org/2000/svg';
const shapeTitle=(shape,i)=>shapeNames[shape.type]+' '+(i+1)+((shape.text||shape.alt)?' · '+[...(shape.text||shape.alt)].slice(0,32).join(''):'');
export {shapeTitle};

function hitArea(element,type,closed){
  if(type==='text')return;
  // Image shapes begin with a blank geometry rect; clone that, never the
  // raster/ARIA element that follows it.
  const hit=element.firstElementChild.cloneNode(false);
  hit.setAttribute('class','gs-shape-hit');hit.setAttribute('aria-hidden','true');
  for(const name of ['stroke-dasharray','vector-effect','stroke','fill'])hit.removeAttribute(name);
  hit.removeAttribute('style');hit.setAttribute('stroke','transparent');hit.setAttribute('stroke-width','18');
  hit.setAttribute('vector-effect','non-scaling-stroke');
  const interior=type==='rect'||type==='image'||isDataShape(type)||(type==='path'&&closed);
  hit.setAttribute('fill',interior?'transparent':'none');
  hit.setAttribute('pointer-events',interior?'all':'stroke');
  element.prepend(hit);
}

// These hit-lines live in the editor overlay, not in the saved SVG or
// tutorial output. Draw only the portions of a separator that the cells show.
function tableHandles(s,frame,i,handles){
  const {x,y,w,h,cols,rows}=tableTrackLayout(s,frame);
  const line=(axis,index,x1,y1,x2,y2,edge)=>{
    const node=document.createElementNS(NS,'line');
    for(const [key,value] of Object.entries({x1,y1,x2,y2,class:'gs-table-boundary','data-shape':i,
      'data-table-axis':axis,'data-table-boundary':index,'vector-effect':'non-scaling-stroke','aria-hidden':'true'}))node.setAttribute(key,value);
    if(edge)node.setAttribute('data-table-outer-edge',edge);
    handles.append(node);
  };
  const show=(axis,index,start,end,segments)=>{
    const blocks=segments.sort((a,b)=>a[0]-b[0]);
    let cursor=start;
    const draw=(a,b)=>{if(b-a>.00001)axis==='row'?line(axis,index,a,rows[index],b,rows[index]):line(axis,index,cols[index],a,cols[index],b);};
    for(const [a,b] of blocks){draw(cursor,a);cursor=Math.max(cursor,b);}
    draw(cursor,end);
  };
  line('column',0,x,y,x,y+h,'start');
  line('column',cols.length-1,x+w,y,x+w,y+h,'end');
  line('row',0,x,y,x+w,y,'start');
  line('row',rows.length-1,x,y+h,x+w,y+h,'end');
  for(let i=1;i<cols.length-1;i++)show('column',i,y,y+h,
    s.merges.filter(([,c,,cw])=>c<i&&i<c+cw).map(([r,,rh])=>[rows[r],rows[r+rh]]));
  for(let i=1;i<rows.length-1;i++)show('row',i,x,x+w,
    s.merges.filter(([r,,rh])=>r<i&&i<r+rh).map(([,c,,cw])=>[cols[c],cols[c+cw]]));
}
export function studioShapeLayers(shapes,frame,selected,preview,zoom,defaultColor='#bacddf',activeAnchor=0,allowTableTracks=true) {
  const layer=document.createDocumentFragment(),handles=document.createDocumentFragment();
  shapes.forEach((shape,i)=>{
    const item=shapeElement(shape,frame,defaultColor);
    item.setAttribute('data-shape',i);
    hitArea(item,shape.type,shape.closed);
    // Unfilled cells need a hit target only on the editing canvas.
    if(shape.type==='table')for(const rect of item.querySelectorAll('[data-cell]>rect:first-child'))rect.setAttribute('pointer-events','all');
    // An unpainted path is still editable. This editor-only guide uses the
    // rendered path geometry, never changes its saved stroke or reader output.
    if(shape.type==='path'&&shape.stroke==='none'&&(shape.fill===undefined||shape.fill==='none')){
      const outline=document.createElementNS(NS,'path');
      const d=item.querySelector('.graph-shape-body').getAttribute('d');
      for(const [key,value] of Object.entries({d,class:'gs-unpainted-path-guide',fill:'none',stroke:'#fff','stroke-width':1,
        'vector-effect':'non-scaling-stroke','pointer-events':'none','aria-hidden':'true'}))outline.setAttribute(key,value);
      item.append(outline);
    }
    if(i===selected){item.classList.add('gs-shape-active');
      if(shape.type==='table'&&allowTableTracks){
        tableHandles(shape,frame,i,handles);
        const x=frame.x+(shape.x+shape.w/2)*frame.w/100,y=frame.y+shape.y*frame.h/100;
        const move=document.createElementNS(NS,'g'),bg=document.createElementNS(NS,'rect'),icon=document.createElementNS(NS,'path'),label=document.createElementNS(NS,'title');
        move.setAttribute('transform','translate('+x+' '+y+') scale('+(1/zoom)+')');
        move.setAttribute('data-shape',i);move.setAttribute('data-table-move','');move.style.cursor='move';
        for(const [attr,val] of Object.entries({x:-13,y:-24,width:26,height:19,rx:4,fill:'var(--gs-panel)',stroke:'var(--gs-accent)'}))bg.setAttribute(attr,val);
        for(const [attr,val] of Object.entries({d:'M-8 -14h16m-13-3-3 3 3 3m10-6 3 3-3 3M0 -20v12m-3-9 3-3 3 3m-6 7 3 3 3-3',fill:'none',stroke:'var(--gs-accent)','stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'}))icon.setAttribute(attr,val);
        label.textContent=siteText('Хүснэгтийг зөөх','Move table');move.append(bg,icon,label);handles.append(move);
      }
      if(shape.type==='text'){
        // A compact marker under the text makes its anchor visible without
        // changing the lettering or adding an editable resize handle.
        const pin=document.createElementNS(NS,'circle');
        pin.setAttribute('cx',frame.x+shape.x*frame.w/100); pin.setAttribute('cy',frame.y+shape.y*frame.h/100+11/zoom);
        pin.setAttribute('r',2/zoom);pin.setAttribute('class','gs-text-anchor');handles.append(pin);
      }
      for(const {key,x,y,anchor,tangent} of shapeHandles(shape)){
        if(tangent){
          const guide=document.createElementNS(NS,'line');
          for(const [attr,v] of Object.entries({x1:frame.x+anchor.x*frame.w/100,y1:frame.y+anchor.y*frame.h/100,x2:frame.x+x*frame.w/100,y2:frame.y+y*frame.h/100,
            style:'stroke:var(--gs-accent);stroke-width:1;pointer-events:none', 'vector-effect':'non-scaling-stroke'}))guide.setAttribute(attr,v);
          handles.append(guide);
        }
        const knob=document.createElementNS(NS,'circle');
        knob.setAttribute('data-shape',i);knob.setAttribute('data-shape-handle',key);
        knob.setAttribute('cx',frame.x+x*frame.w/100);knob.setAttribute('cy',frame.y+y*frame.h/100);
        knob.setAttribute('r',(tangent?4:shape.type==='path'?5:7)/zoom);knob.setAttribute('class','gs-shape-handle');
        if(shape.type==='path'&&key.endsWith(':'+activeAnchor))knob.setAttribute('data-path-anchor-active','');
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
const boxFields=[['x','X'],['y','Y'],['w','Өргөн'],['h','Өндөр']];
const fields={
  path:[],
  pie:boxFields,bar:boxFields,table:boxFields,image:boxFields,
  line:endpoints,
  brace:[...endpoints,['depth','Хаалтын гүн (px)',1,30,5]],
  rect:[['x','X'],['y','Y'],['w','Өргөн'],['h','Өндөр'],['radius','Булангийн радиус (%)',0,50,0]],
  text:[['x','X'],['y','Y'],['size','Бичгийн хэмжээ (px)',8,96,14]]
};

export function shapeInspector(ins,shape,i,len,{tag,button,color,change,read,say,reorder,canReorder,remove,more=()=>ins,anchor=0,onAnchor,replace,preview,heightUnits,storedHeightUnits=heightUnits,pathAspect,tableSelection,renderTablePresets,onTableSelection,onPlacePoint,placingPoint,typography,inspectorName}){
  const type=shape.type,isData=isDataShape(type),title=tag('h3','gs-reference-shape-title',inspectorName||shapeNames[type]+' '+(i+1));
  title.dataset.shapeKind=type;
  const detail=type==='text'?siteText('1 бичвэр сонгосон','1 text selected'):
    type==='path'?siteText('Вектор зам '+(i+1)+' · тулгуур цэг','Vector path '+(i+1)+' · Anchor point'):
    type==='rect'&&shape.radius>0?siteText('Дугуй булантай тэгш өнцөгт','Rounded rectangle'):
    siteText('1 дүрс сонгосон','1 shape selected');
  ins.append(title);
  if(!isData)ins.append(tag('p','gs-reference-shape-selected',detail));
  const section=(mn,en,{fold=false,open=false}={})=>{
    const box=tag(fold?'details':'section','gs-reference-shape-section'+(fold?' gs-properties':''));
    const heading=tag(fold?'summary':'h4',fold?'gs-property-summary':'gs-reference-shape-section-heading',siteText(mn,en));
    const body=tag('div',fold?'gs-properties-body':'gs-reference-shape-section-body');
    if(isData&&mn==='Байрлал ба хэмжээ')box.classList.add('gs-data-geometry');
    if(fold)box.open=open;
    box.append(heading,body);ins.append(box);return body;
  };
  const typographyPanel=()=>{
    if(!typography)return;
        const box=tag('section','gs-reference-shape-section gs-reference-shape-typography');
    const row=typography.querySelector('.gs-typography-row');
    if(row&&!row.querySelector('.gs-reference-formula-hint')){
      const textInput=row.querySelector('[data-typography-text]');
      if(textInput)textInput.after(tag('small','gs-reference-formula-hint gs-muted',
        siteText('Томьёог $…$ дотор бичнэ.','Write formulas between $…$.')));
    }
    box.dataset.singleShape=type;
    box.append(typography);ins.append(box);
  };
  const inputs=[],yUnits=heightUnits??100,minHeight=normalizedHeightMinimum(storedHeightUnits??undefined);
  const yFields=new Set(['y','y1','y2','h']);
  function validChange(key,val,input,draft=false){
    const current=read(),proportional=current.type==='image'&&current.lockAspect&&(key==='w'||key==='h');
    const candidate=proportional?resizeImageNumeric(current,key,val,minHeight):{...current,[key]:val};
    try{
      validateGraphShapes({shapes:[candidate],artboard:{heightUnits:storedHeightUnits??undefined}});
      if(draft){preview?.(candidate);return;}
      if(proportional){if(candidate.w!==current.w||candidate.h!==current.h)replace(candidate,input);}
      else{
        const defaults={fit:'stretch',join:'round',cap:'butt'};
        change(key,defaults[key]===val?undefined:val,input);
      }
    }
    catch(err){if(draft)preview?.(null);else say(err.message);}
  }
  function num(parent,key,title,min=0,max=100,fallback){
    const lab=tag('label','gs-field',title),input=tag('input');lab.dataset.shapeNumber=key;input.type='number';
    const toDisplay=yFields.has(key)?v=>displayHeight(v,yUnits):v=>v;
    const limit=yFields.has(key)?v=>v*yUnits/100:v=>v;
    const floor=v=>yUnits===100?Math.round(v*100)/100:Math.floor((v+1e-9)*100)/100;
    input.min=toDisplay(min);input.max=toDisplay(max);input.step=.01;input.inputMode='decimal';
    const sync=()=>{const v=read()[key]??fallback;input.value=v===undefined?'':toDisplay(v);};
    const updateBounds=()=>{
      const s=read();
      if(s.type!=='rect'&&s.type!=='image'&&!isDataShape(s.type))return;
      if(key==='x')input.max=Math.round((100-s.w)*100)/100;
      if(key==='y')input.max=floor(limit(100-s.h));
      if(key==='w'){input.min=1;input.max=Math.round((100-s.x)*100)/100;}
      if(key==='h'){input.min=toDisplay(minHeight);input.max=floor(limit(100-s.y));}
    };
    input.oninput=()=>{
      const n=input.valueAsNumber;
      if(!input.isConnected)return;
      if(!Number.isFinite(n)){preview?.(null);return;}
      validChange(key,yFields.has(key)?fromHeightUnits(n,yUnits):n,input,true);
    };
    input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();sync();preview?.(null);}
      else if(e.key==='Enter')input.blur();
    };
    input.onchange=()=>{const n=input.valueAsNumber;
      if(Number.isFinite(n)){
        const normalized=yFields.has(key)?fromHeightUnits(n,yUnits):n,factor=yFields.has(key)&&yUnits!==100?1e6:100;
        validChange(key,Math.round(normalized*factor)/factor,input);
      }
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
  if(isDataShape(shape.type))dataInspector(ins,{tag,button,read,replace,preview,say,minHeight,tableSelection,renderTablePresets,onTableSelection});
  if(type==='text')typographyPanel();
  else if(typography&&(type==='bar'||type==='pie'))ins.append(typography);
  const numeric=tag('div','gs-coordinates gs-reference-coordinates');
  const orderedFields=fields[type].filter(([key])=>key!=='radius'&&key!=='depth'&&!(type==='text'&&key==='size'&&typography));
  orderedFields.forEach(args=>num(numeric,...args));
  if(orderedFields.length){
    const endpoints=type==='line'||type==='brace';
    const addPosition=()=>section(endpoints?'Төгсгөлийн цэгүүд':type==='text'?'Байрлал':'Байрлал ба хэмжээ',
      endpoints?'Endpoints':type==='text'?'Position':'Position and size',{fold:isData,open:type==='table'&&!tableSelection?.start}).append(numeric);
    if(type!=='text')addPosition();
  }
  if(type==='rect')typographyPanel();
  if(shape.type==='image'){
    const lock=tag('label','gs-switch'),check=tag('input');check.type='checkbox';check.checked=read().lockAspect;
    check.onchange=()=>validChange('lockAspect',check.checked,check);
    lock.append(check,tag('span','','Зургийн харьцааг түгжих'));ins.append(lock);
    choice('fit',siteText('Багтаах горим','Image fit'),[
      ['stretch',siteText('Сунгах','Stretch')],['contain',siteText('Бүтнээр багтаах','Contain')],
      ['cover',siteText('Хүрээг дүүргэх','Cover')]
    ],read().fit??'stretch');
    const label=tag('label','gs-field','Зургийн тайлбар'),alt=tag('input');
    alt.maxLength=200;alt.value=read().alt??'';
    alt.onchange=()=>{validChange('alt',[...alt.value.trim()].slice(0,100).join(''),alt);alt.value=read().alt??'';};
    label.append(alt);ins.append(label);
  }
  if(shape.type==='path')inputs.push(pathInspector(ins,shape,{tag,button,change,read,heightUnits:yUnits,onAnchor,pathAspect,onPlacePoint,placingPoint},anchor));
  if(shape.type==='rect'||shape.type==='text'){
    if(!typography){
      const label=tag('label','gs-field','Дүрсний текст'),input=tag('input');input.maxLength=100;input.value=shape.text??'';
      input.onchange=()=>{validChange('text',input.value,input);input.value=read().text??'';};
      label.append(input);ins.append(label);
    }
    const textStyle=type==='text'?tag('div','gs-reference-text-style'):section('Бичгийн өнгө','Text color',{fold:true});
    if(type==='text')ins.append(textStyle);
    const paintTarget=type==='text'?tag('div','gs-reference-text-color'):textStyle;
    if(type==='text'){
      paintTarget.append(tag('span','gs-field',siteText('Үсэг','Text color')));textStyle.append(paintTarget);
    }
    color('Бичгийн өнгө',shape.textColor,'#dae5ee',(value)=>change('textColor',value),paintTarget);
    if(shape.type==='text'){
      const label=tag('label','gs-switch'),input=tag('input');input.type='checkbox';input.checked=!!shape.italic;
      input.onchange=()=>validChange('italic',input.checked,input);
      label.append(input,tag('span','','Налуу бичвэр'));textStyle.append(label);
      section('Байрлал','Position').append(numeric);
    }
  }
  if(!isDataShape(shape.type)&&shape.type!=='text'&&shape.type!=='image'){
    const paint=section(
      type==='line'||type==='brace'?'Хүрээ':'Хүрээ ба дүүргэлт',
      type==='line'||type==='brace'?'Stroke':'Stroke and fill',
      {fold:true,open:type!=='rect'});
    paint.classList.add('gs-reference-paint-controls');
    function paintControl(key,title,noneTitle,fallback){
      const label=tag('label','gs-switch'),check=tag('input'),row=tag('div','gs-paint-choice'),control=tag('div','gs-reference-paint-row');
      const isNone=v=>v==='none'||(v===undefined&&key==='fill');
      check.type='checkbox';check.checked=isNone(read()[key]);label.append(check,tag('span','',noneTitle));control.append(label,row);paint.append(control);
      let previous=check.checked?undefined:read()[key];
      color(title,previous,fallback,value=>{previous=value;check.checked=isNone(value);change(key,value);},row);
      check.onchange=()=>{
        if(check.checked&&!isNone(read()[key]))previous=read()[key];
        change(key,check.checked?'none':previous??(key==='fill'?fallback:undefined),check);
        if(!check.checked){
          const shade=previous??fallback;
          const swatch=row.querySelector('input[type=color]'),hex=row.querySelector('input[type=text]');
          swatch.value=hex.value=shade;
        }
      };
    }
    paintControl('stroke','Зураасны өнгө','Хүрээгүй','#bacddf');
    if(shape.type==='rect'||shape.type==='path')paintControl('fill','Дүүргэлтийн өнгө','Дүүргэлтгүй','#375a84');
    const advanced=more();
    for(const args of fields[shape.type].filter(([key])=>key==='radius'||key==='depth'))num(advanced,...args);
    num(advanced,'width','Зураасны зузаан (px)',1,12,2);
    if(shape.type!=='brace')choice('dash','Зураасны хэлбэр',[['solid','Үргэлжилсэн'],['dash','Тасархай'],['dot','Цэгэн']],shape.dash??'solid',advanced);
    if(shape.type==='path'){
      choice('join',siteText('Залгаа','Line join'),[['round',siteText('Дугуй','Round')],['miter',siteText('Хурц','Miter')],['bevel',siteText('Тайрсан','Bevel')]],shape.join??'round',advanced);
      choice('cap',siteText('Үзүүр','Line cap'),[['butt',siteText('Хавтгай','Butt')],['round',siteText('Дугуй','Round')],['square',siteText('Дөрвөлжин','Square')]],shape.cap??'butt',advanced);
    }
    if(shape.type==='line'||shape.type==='brace'){
      advanced.append(button('Эхлэл ба төгсгөлийг солих',()=>{
        const s=read();
        replace({...s,x1:s.x2,y1:s.y2,x2:s.x1,y2:s.y1});
      }));
    }
    if(shape.type==='rect')advanced.append(tag('small','gs-muted','Булангийн радиус нь богино талын хувиар хэмжигдэнэ.'));
    else if(shape.type==='line')choice('arrow','Шугамын сум',[['none','Сумгүй'],['end','Төгсгөлд'],['both','Хоёр үзүүрт']],shape.arrow??'none',advanced);
  }
  const actions=tag('div');ins.append(actions);
  actions.classList.add('gs-tools','gs-shape-actions','gs-reference-shape-actions');
  const back=button('Давхарга ↓',()=>reorder(-1)),front=button('Давхарга ↑',()=>reorder(1));
  back.dataset.layerShift='-1';front.dataset.layerShift='1';
  back.setAttribute('aria-label','Дүрсийг ард шилжүүлэх');front.setAttribute('aria-label','Дүрсийг урд шилжүүлэх');
  back.disabled=canReorder?!canReorder(-1):i===0;front.disabled=canReorder?!canReorder(1):i===len-1;
  actions.append(propertyIcon(back,'down'),propertyIcon(front,'up'),propertyIcon(button('Дүрс устгах',remove,'gs-danger'),'trash'));
  return ()=>inputs.forEach(read=>read());
}
