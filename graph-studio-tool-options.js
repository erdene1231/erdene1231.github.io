import {siteText} from './site-i18n.js?v=165';
import {studioAria} from './graph-studio-keys.js?v=2';
import {edgeModes} from './graph-edge-routes.js?v=164';

// Creation defaults are workspace-local controls, not part of the saved graph.
// They apply only to objects the user creates with the active drawing tool.
// Unchanged defaults keep the existing document representation exactly as before.
export function mountToolOptions(parent,{tag,button,modes,penControls,selectAll,clearSelection}){
  const bar=tag('div','gs-contextual-options');
  bar.setAttribute('role','group');bar.setAttribute('aria-label','Идэвхтэй хэрэгслийн тохиргоо');
  const name=tag('strong','gs-contextual-name');bar.append(name);parent.prepend(bar);
  const group=(...tools)=>{
    const row=tag('div','gs-contextual-group');row.hidden=true;bar.append(row);
    row.dataset.contextTools=tools.join(' ');return row;
  };
  const field=(host,label,key,control)=>{
    const wrap=tag('label','gs-contextual-field',label);wrap.append(control);host.append(wrap);
    control.dataset.toolOption=key;control.setAttribute('aria-label',label);return control;
  };
  const choice=(host,label,key,entries,initial='')=>{
    const el=field(host,label,key,tag('select'));
    for(const [value,title] of entries)el.add(new Option(title,value));
    el.value=initial;return el;
  };
  const number=(host,label,key,value,min,max)=>{
    const el=field(host,label,key,tag('input'));el.type='number';el.min=min;el.max=max;el.step='1';el.inputMode='numeric';el.value=value;
    let last=value;
    const selected=()=>{
      const v=el.valueAsNumber;
      if(Number.isInteger(v)&&v>=min&&v<=max)last=v;
      return last;
    };
    el.onchange=()=>{el.value=String(selected());};return selected;
  };
  const selection=group('select'),all=button('Бүгдийг сонгох',selectAll);all.dataset.contextSelectAll='';
  all.setAttribute('aria-label','Давхаргын объектыг сонгох');
  all.setAttribute('aria-keyshortcuts',studioAria('A'));all.title='Давхаргын бүх объектыг сонгох (Ctrl+A / ⌥A)';
  const clear=button('Сонголт цуцлах',clearSelection);clear.dataset.contextClear='';selection.append(all,clear);
  selection.classList.add('gs-canvas-selection');
 const svgNS='http://www.w3.org/2000/svg';
 for(const [control,parts] of [
  [all,['M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3','M8 8h8v8H8z']],
  [clear,['M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3','m9 9 6 6m0-6-6 6']]
 ]){
  const icon=document.createElementNS(svgNS,'svg');
  for(const [name,value] of Object.entries({viewBox:'0 0 24 24',width:'19',height:'19',fill:'none',stroke:'currentColor','stroke-width':'1.75','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))icon.setAttribute(name,value);
  for(const d of parts){const path=document.createElementNS(svgNS,'path');path.setAttribute('d',d);icon.append(path);}
  control.dataset.siteNoTranslate='';control.replaceChildren(icon);
 }

  function labelSelection(){
    all.title=siteText('Бүгдийг сонгох','Select all in layer');
    clear.title=siteText('Сонголт цуцлах','Clear selection');
    for(const item of [all,clear])item.setAttribute('aria-label',item.title);
  }
  labelSelection();


  const node=group('node');
  const form=choice(node,'Шинэ оройн дүрс','node-form',[
    ['','Автомат'],['circle','Дугуй'],['square','Дөрвөлжин'],['rect','Тэгш өнцөгт'],['frame','Хүрээ']]);
  const directions=Object.entries(edgeModes).map(([k,v])=>[k,v.label]);
  const edge=choice(group('edge'),'Шинэ ирмэгийн чиглэл','edge-direction',[['','Графын үндсэн тохиргоо'],...directions]);
  const connector=choice(group('connector'),'Шинэ холбоосын чиглэл','connector-direction',directions,'forward');

  const vector=group('line','rect','ellipse','triangle','brace');
  const strokeWidth=number(vector,'Зураасны зузаан (px)','stroke-width',2,1,12);
  const line=group('line'),pattern=choice(line,'Зураасны хэлбэр','line-pattern',[
    ['solid','Үргэлжилсэн'],['dash','Тасархай'],['dot','Цэгэн']],'dash');
  const arrows=choice(line,'Шугамын сум','line-arrow',[['none','Сумгүй'],['end','Төгсгөлд'],['both','Хоёр үзүүрт']],'none');
  const text=group('text'),contents=field(text,'Шинэ текст','text-content',tag('input'));
  contents.type='text';contents.maxLength=100;contents.placeholder='Текст';
  const fontSize=number(text,'Бичгийн хэмжээ (px)','text-size',14,8,96);

  // Keep Pen controls and their existing actions, keyboard handling and state.
  bar.append(penControls);
  group('pan').append(tag('span','gs-muted','Зай + чирэх: самбар зөөх.'));
  group('pie','bar','table').append(tag('span','gs-muted','Өгөгдлийг Тохиргоонд засна.'));

  let mode;
  return {
    bar,labelSelection,
    update(next,artboard){
      const frame=form.querySelector('option[value=frame]');frame.disabled=!artboard;
      if(!artboard&&form.value==='frame')form.value='';
      if(mode===next)return;
      mode=next;bar.dataset.activeTool=mode;bar.scrollLeft=0;
      name.textContent=modes[mode];
      for(const row of bar.querySelectorAll('[data-context-tools]'))row.hidden=!row.dataset.contextTools.split(' ').includes(mode);
      penControls.hidden=mode!=='path';
    },
    selectionAvailable(layerHasObjects,hasSelection){all.disabled=!layerHasObjects;clear.disabled=!hasSelection;},
    vertex(){return form.value?{form:form.value}:{};},
    edgeDirection(){return edge.value||undefined;},
    connectorDirection(){return connector.value;},
    shape(shape,tool){
      if(tool==='text'&&shape.type==='text'){
        const size=fontSize(),value=contents.value.trim()?contents.value:shape.text;
        return {...shape,text:value,...(size!==14?{size}:{})};
      }
      if(tool==='line'&&shape.type==='line'){
        const width=strokeWidth();
        return {...shape,dash:pattern.value,...(arrows.value!=='none'?{arrow:arrows.value}:{}),...(width!==2?{width}:{})};
      }
      if((tool==='rect'&&shape.type==='rect')||(tool==='brace'&&shape.type==='brace')||
         (['ellipse','triangle'].includes(tool)&&shape.type==='path')){
        const width=strokeWidth();if(width!==2)return {...shape,width};
      }
      return shape;
    }
  };
}
