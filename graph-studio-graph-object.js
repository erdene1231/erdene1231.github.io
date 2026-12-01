import {createGraphDestination,graphPopupFallback} from './graph-local-workspace.js?v=153';
import {parseWeightedEdgeList} from './graph-edge-list.js?v=164';
import {renderGraphArtboard} from './graph-artboard.js?v=164';

const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const select=(entries)=>{const e=el('select');for(const [key,name] of entries)e.add(new Option(name,key));return e;};
const button=(text)=>{const b=el('button',text);b.type='button';return b;};
const field=(label,input)=>{const row=el('label',label);row.className='gs-field';input.setAttribute('aria-label',label);row.append(input);return row;};

function graphName(section,name,changeName){
 const input=el('input');input.value=name??'';input.maxLength=200;input.placeholder='Графын нэр';
 const sync=()=>{
  const value=input.value.trim();
  if([...value].length>100){
   input.setCustomValidity('Графын нэр 100 тэмдэгтээс урт байна.');input.reportValidity();
   return;
  }
  input.setCustomValidity('');changeName(value||undefined);
 };
 input.oninput=()=>input.setCustomValidity('');input.onchange=sync;
 section.append(field('Графын нэр',input));
}

export function renderGraphObjectProperties(parent,objects,{title,name,changeName,editMember,describe,addNode,addPair,duplicateShape,detach}){
 const graph=!!changeName,section=el('section');section.className='gs-graph-object-properties';
 section.append(el('h3',title));
 if(graph)graphName(section,name,changeName);
 for(const [kind,heading] of [['node','Графын оройнууд'],['edge','Графын ирмэгүүд'],['shape','Графын дүрсүүд'],['connector','Графын холбоосууд']]){
  const members=objects.filter(o=>o.type===kind);if(!members.length)continue;
  const details=el('details');details.className='gs-properties';details.open=!graph||kind==='node'||kind==='edge';
  const summary=el('summary'),list=el('div');
  if(graph)summary.textContent=heading+' · '+members.length;
  else{
   const label={node:'Оройнууд',edge:'Ирмэгүүд',shape:'Дүрсүүд',connector:'Холбоосууд'}[kind];
   summary.append(el('span',label),' · '+members.length);
  }
  list.className='gs-properties-body gs-graph-member-list';
  for(const obj of members){
   const item=button(describe(obj));item.dataset.graphMember=obj.type;item.dataset.memberId=obj.id??obj.i;
   item.dataset.siteNoTranslate='';item.onclick=()=>editMember(obj);list.append(item);
  }
  details.append(summary,list);section.append(details);
 }
 const nodes=objects.filter(o=>o.type==='node'),shapes=objects.filter(o=>o.type==='shape');
 if(addNode&&nodes.length){
  const add=button('Орой нэмэх');add.onclick=addNode;section.append(add);
 }
 if(duplicateShape&&shapes.length){
  const entries=shapes.map(o=>[o.i,describe(o)]),source=select(entries),add=button('Сонгосон хэсгийг хувилах');
  for(const option of source.options)option.dataset.siteNoTranslate='';
  add.onclick=()=>duplicateShape(Number(source.value));
  section.append(field('Хувилах хэсэг',source),add);
 }
 const endpoints=graph?nodes:shapes;
 if(endpoints.length>=(graph?1:2)){
  const entries=endpoints.map(o=>[o.id??o.i,describe(o)]),from=select(entries),to=select(entries);
  for(const option of [...from.options,...to.options])option.dataset.siteNoTranslate='';
  to.selectedIndex=Math.min(1,endpoints.length-1);
  const add=button(graph?'Ирмэг нэмэх':'Холбоос нэмэх');
  const sync=()=>{add.disabled=!graph&&from.value===to.value;};
  from.onchange=to.onchange=sync;sync();
  add.onclick=()=>addPair(graph?from.value:Number(from.value),graph?to.value:Number(to.value));
  section.append(field(graph?'Эхлэх орой':'Эхлэх дүрс',from),field(graph?'Төгсөх орой':'Төгсөх дүрс',to),add);
 }
 const back=button(graph?'Графын объектыг задлах':'Бүлэг задлах');back.onclick=detach;
 if(!graph)back.dataset.ungroup='';
 section.append(back);parent.append(section);
}

export function openGraphInsertDialog({within,insert,library,artboard,revealRequired,trigger,onClose}){
 const dialog=el('dialog'),title=el('h2','Граф оруулах'),explainer=el('p','Оруулсан граф одоогийн самбар дээр тусдаа объект болно.');
 const destination=createGraphDestination('layer'),popup=graphPopupFallback();
 dialog.className='gs-dialog gs-graph-insert-dialog';dialog.setAttribute('aria-label','Граф оруулах');
 const sources=select([['input','CP оролтоор'],...(library?.available()?[['library','Графын сангаас']]:[])]);
 const text=el('textarea');text.rows=7;text.maxLength=16000;text.spellcheck=false;text.placeholder='5 3\n1 2\n2 3\n4 5';
 const base=select([['1','1-ээс'],['0','0-ээс']]),directed=el('input');directed.type='checkbox';
 const custom=select([['auto','Автоматаар'],['vertices','Оройн утга'],['weights','Ирмэгийн жин'],['ignore','Үл тооцох']]);
 const input=el('div');input.className='gs-graph-insert-controls';
 input.append(field('Оролт',text),field('Дугаарлалт',base),field('Чиглэлтэй',directed),field('Утгын мөр',custom));
 const lib=el('div'),saved=select([]);lib.hidden=true;lib.append(field('Хадгалсан графууд',saved));
 const reveal=el('input');reveal.type='checkbox';const revealField=field('Одоогийн далд орой, ирмэгийг мөн харуулах',reveal);revealField.hidden=!revealRequired;
 const preview=el('div');preview.className='gs-graph-insert-preview';
 const status=el('p');status.setAttribute('role','status');status.className='gs-muted';
 const insertButton=button('Самбарт оруулах'),cancel=button('Болих'),actions=el('div');actions.className='gs-tools';
 insertButton.className='gs-primary';cancel.onclick=()=>dialog.close();actions.append(insertButton,cancel);
 dialog.append(title,explainer,field('Эх үүсвэр',sources),input,lib,destination.element,revealField,preview,status,popup.element,actions);
 function isSeparate(){return sources.value==='input'&&destination.value==='new';}
 function updateDestination(){
  const librarySource=sources.value==='library',separate=isSeparate();
  destination.element.hidden=librarySource;revealField.hidden=separate||!revealRequired;
  explainer.textContent=separate?'Шинэ самбар тусдаа табд нээгдэнэ. Одоогийн самбар хэвээр үлдэнэ.':'Оруулсан граф одоогийн самбар дээр тусдаа объект болно.';
  insertButton.textContent=separate?'Шинэ самбар нээх':'Самбарт оруулах';
 }
 let turn=0,entry=null,timer=null;
 function previewDoc(doc,name){
  entry={doc,name};insertButton.disabled=false;
  if(doc.shapesOnly){entry=null;insertButton.disabled=true;status.textContent='Зөвхөн дүрстэй зургийг графын объектоор оруулахгүй.';return;}
  const figure=doc.artboard?doc:{...doc,artboard:{width:650,height:360,fontSize:18},
   nodes:doc.nodes.map(n=>({...n,size:n.size??24}))};
  preview.replaceChildren(renderGraphArtboard(figure,{label:'Графын урьдчилсан харагдац'}));
  status.textContent=doc.nodes.length+' орой · '+doc.edges.length+' ирмэг';
 }
 function parse(){
  if(!dialog.open||sources.value!=='input')return;
  preview.replaceChildren();entry=null;insertButton.disabled=true;status.textContent='';text.removeAttribute('aria-invalid');
  if(!text.value.trim())return;
  try{previewDoc(parseWeightedEdgeList(text.value,{base:Number(base.value),directed:directed.checked,custom:custom.value,artboard:artboard||isSeparate()}));}
  catch(e){text.setAttribute('aria-invalid','true');status.textContent=e.message;}
 }
 async function readSaved(){
  const t=++turn,id=saved.value;entry=null;preview.replaceChildren();insertButton.disabled=true;
  if(!id)return;
  status.textContent='Графыг ачаалж байна…';
  try{
   const row=await library.get(id);if(dialog.open&&t===turn&&sources.value==='library')previewDoc(row.document,row.name);
  }catch(e){if(dialog.open&&t===turn)status.textContent=e.message;}
 }
 async function updateSource(){
  const t=++turn,isLibrary=sources.value==='library';popup.clear();updateDestination();
  input.hidden=isLibrary;lib.hidden=!isLibrary;preview.replaceChildren();
  status.textContent='';entry=null;insertButton.disabled=true;
  if(!isLibrary){parse();return;}
  status.textContent='Хадгалсан графуудыг ачаалж байна…';
  try{
   const rows=await library.list();
   if(dialog.open&&t===turn&&sources.value==='library'){
    saved.replaceChildren(...rows.map(row=>{const o=new Option(row.name,row.id);o.dataset.siteNoTranslate='';return o;}));
    if(rows.length){await readSaved();return;}
    status.textContent='Графын сан хоосон байна.';
   }
  }catch(e){if(dialog.open&&t===turn)status.textContent=e.message;}
 }
 for(const option of [base,directed,custom])option.onchange=()=>{popup.clear();parse();};
 destination.element.addEventListener('change',()=>{popup.clear();updateDestination();parse();});
 text.oninput=()=>{popup.clear();clearTimeout(timer);entry=null;insertButton.disabled=true;timer=setTimeout(parse,110);};
 saved.onchange=()=>void readSaved();sources.onchange=()=>void updateSource();
 insertButton.onclick=()=>{
  if(sources.value==='input'){clearTimeout(timer);parse();}
  if(!entry)return;
  try{
   if(isSeparate()){
    if(!popup.launch(entry.doc)){status.textContent='Шинэ таб автоматаар нээгдсэнгүй. Доорх холбоосоор нээнэ үү.';return;}
   }else insert(entry.doc,{name:entry.name,revealExisting:reveal.checked});
   dialog.close();
  }
  catch(e){status.textContent=e.message;}
 };
 dialog.addEventListener('close',()=>{++turn;clearTimeout(timer);dialog.remove();onClose?.();if(trigger?.isConnected&&trigger.getClientRects().length)trigger.focus({preventScroll:true});});
 within.append(dialog);dialog.showModal();updateDestination();parse();text.focus();
 return dialog;
}
