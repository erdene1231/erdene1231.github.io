import {shuffleProblems} from './group-practice-model.js?v=1';
import {siteText} from './site-i18n.js?v=165';
import {priorityLevel,ratingClass} from './priority.js?v=52';
import {bindCatalogQuery,filterProblems,getTags,ratingLabel} from './catalog.js?v=106';
import {problemReferenceKey as canonicalKey,problemIndex} from './learning-model.js?v=146';
import {createCatalogFacet} from './catalog-facet.js?v=114';
import {problemIntentLabels} from './problem-intent.js?v=1';
import {uiIcon} from './ui-icons.js?v=1';

const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const statusNames={new:['Эхлээгүй','Not started'],trying:['Оролдож байгаа','In progress'],solved:['Бодсон','Solved'],...problemIntentLabels};
const priorityNames={low:['Бага','Low'],medium:['Дунд','Medium'],high:['Өндөр','High']};
let serial=0;
export function openProblemSelection({problems,progress=()=>({}),personalStatus,selected=[],valid=()=>true,multiple=true,includeArchived=false,maxSelected=Infinity,allowShuffle=false,onSelect}){
 const title=siteText('Бодлого сонгох','Select problems'),dialog=el('dialog'),heading=el('h2',title),filters=el('div',undefined,'problem-selection-filters'),status=el('p',undefined,'problem-selection-status');
 dialog.className='problem-selection-dialog';dialog.dataset.selectionMode=multiple?'multiple':'single';dialog.dataset.siteNoTranslate='';
 heading.id='problem-selection-title-'+(++serial);dialog.setAttribute('aria-labelledby',heading.id);status.setAttribute('role','status');
 const allProblems=problems(),pool=[...new Map(allProblems.filter(p=>includeArchived||!p.archived).map(p=>[canonicalKey(p),p])).values()],lookup=problemIndex(allProblems),byKey=new Map(pool.map(p=>[canonicalKey(p),p]));
 const chosen=new Set(selected.map(k=>lookup.has(String(k))?canonicalKey(lookup.get(String(k))):String(k))),marked=new Set(),fields={};let rows=[],shuffled=null,progressSnapshot={};
 function field(key,label){
  const wrap=el('label'),labelText=el('span',label),input=el('input');
  input.type=key==='query'?'search':'number';if(input.type==='number'){input.min=0;input.max=4000;input.step=1;}
  input.dataset.filter=key;wrap.append(labelText,input);filters.append(wrap);fields[key]=input;
  if(key!=='query')input.oninput=()=>{shuffled=null;render();};return wrap;
 }
 function facet(key,options,choices){
  const wrap=el('div');wrap.dataset.filter=key;filters.append(wrap);
  const control=createCatalogFacet(wrap,key,()=>{shuffled=null;render();},siteText,choices,{compact:true});
  if(options)control.setOptions(options);return control;
 }
 const search=field('query',siteText('Хайлт','Search'));search.className='problem-selection-search';search.prepend(uiIcon('search',17));
 const catalogQuery=bindCatalogQuery(fields.query,()=>{shuffled=null;render();});
 fields.query.placeholder=siteText('Нэр, ID эсвэл эх сурвалж…','Name, ID, or source…');
 const sourceNames=new Map(pool.map(p=>[p.source.toLowerCase(),p.source]));
 const sourceFacet=facet('source',[...sourceNames.values()].sort((a,b)=>a.localeCompare(b)));
 const statusFacet=facet('status',undefined,problemIntentLabels);
 const priorityFacet=facet('priority',['high','medium','low']);
 const tagFacet=facet('tag',getTags(pool));field('minRating',siteText('Доод rating','Min rating'));field('maxRating',siteText('Дээд rating','Max rating'));
 const sortFacet=facet('sort'),facets=[sourceFacet,statusFacet,priorityFacet,tagFacet,sortFacet];
 function button(text,fn){const b=el('button',text);b.type='button';b.onclick=fn;return b;}
 function iconButton(text,icon,fn){const b=button('',fn);b.className='picker-icon';b.title=text;b.setAttribute('aria-label',text);b.append(uiIcon(icon,17));return b;}
 const columns=el('div',undefined,'problem-selection-columns'),left=el('section'),right=el('section'),list=el('div'),picked=el('div'),leftTitle=el('h3'),rightTitle=el('h3');
 list.className=picked.className='problem-selection-list';list.dataset.selectionAvailable='true';picked.dataset.selectionChosen='true';
 left.setAttribute('aria-label',siteText('Сонгогдоогүй бодлогууд','Available problems'));right.setAttribute('aria-label',siteText('Сонгогдсон бодлогууд','Selected problems'));
 const selectAll=iconButton(siteText('Шүүгдсэн бүх бодлогыг сонгох','Select all filtered problems'),'list-checks',()=>{for(const p of rows){if(chosen.size>=maxSelected)break;chosen.add(canonicalKey(p));}render();});selectAll.dataset.selectFiltered='true';selectAll.hidden=!multiple;
 const markAll=iconButton(siteText('Бүгдийг сонгох','Mark all selected problems'),'list-checks',()=>{for(const key of chosen)marked.add(key);render();});markAll.dataset.markChosen='true';
 const remove=iconButton(siteText('Сонгосныг болиулах','Remove marked problems'),'x',()=>{for(const key of marked)chosen.delete(key);marked.clear();render();});remove.dataset.removeChosen='true';
 const clear=iconButton(siteText('Бүх сонголтыг болиулах','Clear all selections'),'trash-2',()=>{chosen.clear();marked.clear();render();});clear.dataset.clearChosen='true';
 const reset=iconButton(siteText('Шүүлтүүр арилгах','Clear filters'),'funnel-x',()=>{for(const control of facets)control.reset();for(const input of Object.values(fields))input.value='';catalogQuery.reset();shuffled=null;render();});reset.dataset.resetFilters='true';
 const shuffle=iconButton(siteText('Холих','Shuffle'),'shuffle',()=>{
  const available=rows.filter(p=>!chosen.has(canonicalKey(p)));
  shuffled=new Map(shuffleProblems(available).map((p,i)=>[canonicalKey(p),i]));render();list.scrollTop=0;
 });shuffle.dataset.selectionShuffle='';shuffle.hidden=!allowShuffle;
 const filterToggle=iconButton(siteText('Шүүлтүүр','Filters'),'sliders-horizontal',()=>{filters.hidden=!filters.hidden;if(filters.hidden)facets.forEach(control=>control.close());filterToggle.setAttribute('aria-expanded',String(!filters.hidden));});
 filters.hidden=true;filters.id='problem-selection-filters-'+serial;filterToggle.setAttribute('aria-controls',filters.id);filterToggle.setAttribute('aria-expanded','false');
 const apply=button(siteText('Сонголтыг хадгалах','Save selection'),()=>{if((!multiple&&!chosen.size)||chosen.size>maxSelected)return;if(!valid()){close();return;}onSelect(pool.filter(p=>chosen.has(canonicalKey(p))),[...chosen]);close();});
 apply.dataset.selectionApply='true';apply.className='primary';
 const cancel=button(siteText('Болих','Cancel'),close),footer=el('div',undefined,'problem-selection-footer');
 const header=el('header',undefined,'picker-dialog-header'),toolbar=el('div',undefined,'picker-search-row');
 header.append(heading,iconButton(siteText('Хаах','Close'),'x',close));toolbar.append(search,filterToggle,shuffle,reset);footer.append(cancel,apply);
 function panel(section,heading,items,...controls){
  const top=el('header',undefined,'picker-column-header'),actions=el('div',undefined,'picker-column-actions');
  actions.append(...controls);top.append(heading,actions);section.append(top,items);
 }
 panel(left,leftTitle,list,selectAll);panel(right,rightTitle,picked,markAll,remove,clear);columns.append(left,right);right.hidden=!multiple;
 function row(p,key,removal){
  const wrap=el('label',undefined,'picker-problem-row'),check=el('input'),identity=el('span',undefined,'picker-problem-identity');
  const name=p?.title||siteText('Одоогоор боломжгүй: ','Currently unavailable: ')+key,level=priorityLevel(p);
  const meta=p?[p.number!=null?'#'+p.number:'',p.source,p.ref].filter(Boolean).join(' · '):'';
  const base=p&&progressSnapshot[p.id]?.status||'new';
  const currentStatus=p?(personalStatus?.(p.id,base)??base):base,state=Object.hasOwn(statusNames,currentStatus)?currentStatus:'new';
  check.type=multiple?'checkbox':'radio';if(!multiple)check.name='problem-to-edit';
  check.value=key;check.checked=removal?marked.has(key):!multiple&&chosen.has(key);check.disabled=!removal&&multiple&&chosen.size>=maxSelected;
  check.setAttribute('aria-label',[
   siteText(removal?'Буцаахаар тэмдэглэх':'Сонгох',removal?'Mark for removal':'Select'),name,meta,
   ...(p?[siteText(...priorityNames[level]),ratingLabel(p),siteText(...statusNames[state])]:[])
  ].filter(Boolean).join(' · '));
  check.onchange=()=>{
   if(!valid()){close();return;}
   if(removal) {if(check.checked)marked.add(key);else marked.delete(key);remove.disabled=!marked.size;return;}
   if(!multiple){chosen.clear();chosen.add(key);apply.disabled=false;updateStatus();return;}
   const keyboard=check.matches(':focus-visible'),index=[...list.querySelectorAll('input')].indexOf(check);
   chosen.add(key);render();
   if(keyboard){const available=list.querySelectorAll('input:enabled');(available[Math.min(index,available.length-1)]||apply).focus({preventScroll:true});}
  };
  const text=el('span',undefined,'picker-problem-title'),star=el('span',level==='high'?'★':level==='medium'?'☆':'','catalog-list-star '+level);
  star.setAttribute('aria-hidden','true');const nameText=el('span',name);nameText.title=name;text.append(star,nameText);identity.append(text);
  if(meta){const source=el('small',meta,'catalog-list-source');source.title=meta;identity.append(source);}
  if(p?.tags?.length){const tags=el('small',p.tags.join(' · '),'picker-problem-tags');tags.title=tags.textContent;identity.append(tags);}
  wrap.append(check,identity);
  if(p){
   const signals=el('span',undefined,'picker-problem-signals'),rating=el('span',ratingLabel(p),'rating '+ratingClass(p)),dot=el('span',undefined,'picker-status-dot');
   dot.dataset.status=state;dot.title=siteText(...statusNames[state]);dot.setAttribute('aria-hidden','true');
   if(state==='solved')dot.append(uiIcon('check',11));
   signals.append(rating,dot);wrap.append(signals);
  }
  return wrap;
 }
 function updateStatus(){
  status.textContent=siteText(rows.length+' / '+pool.length+' бодлого · '+chosen.size+' сонгосон',rows.length+' / '+pool.length+' problems · '+chosen.size+' selected');
  if(chosen.size>maxSelected)status.textContent+=siteText(' · Ихдээ '+maxSelected+' бодлого сонгоно.',' · Select at most '+maxSelected+' problems.');
 }
 function render(){
  if(!valid()){close();return;}
  progressSnapshot=progress()||{};rows=filterProblems(pool,progressSnapshot,{query:catalogQuery.value,minRating:fields.minRating.value,maxRating:fields.maxRating.value,sources:sourceFacet.values(),tags:tagFacet.values(),requireAllTags:tagFacet.requireAll,
   statuses:statusFacet.values(),priorities:priorityFacet.values(),sort:sortFacet.values()[0]},personalStatus);
  const available=multiple?rows.filter(p=>!chosen.has(canonicalKey(p))):[...rows];
  if(shuffled)available.sort((a,b)=>(shuffled.get(canonicalKey(a))??Infinity)-(shuffled.get(canonicalKey(b))??Infinity));
  shuffle.disabled=available.length<2;const leftScroll=list.scrollTop,rightScroll=picked.scrollTop;
  list.replaceChildren();picked.replaceChildren();
  leftTitle.textContent=siteText(multiple?'Сонгогдоогүй':'Бодлогууд',multiple?'Available':'Problems')+' · '+available.length;
  rightTitle.textContent=siteText('Сонгогдсон','Selected')+' · '+chosen.size;
  for(const p of available)list.append(row(p,canonicalKey(p),false));
  if(!available.length)list.append(el('p',siteText('Тохирох бодлого алга.','No matching problems.'),'picker-empty'));
  if(multiple){
   for(const key of chosen)picked.append(row(byKey.get(key),key,true));
   if(!chosen.size)picked.append(el('p',siteText('Зүүн талаас бодлого сонгоорой.','Select a problem on the left.'),'picker-empty'));
  }
  list.scrollTop=leftScroll;picked.scrollTop=rightScroll;
  updateStatus();apply.disabled=(!multiple&&!chosen.size)||chosen.size>maxSelected;
  selectAll.disabled=!available.length||chosen.size>=maxSelected;markAll.disabled=clear.disabled=!chosen.size;remove.disabled=!marked.size;
 }
 let watcher;function close(){clearInterval(watcher);catalogQuery.destroy();if(dialog.open)dialog.close();dialog.remove();}
 dialog.oncancel=()=>close();dialog.onclose=close;
 const body=el('div',undefined,'picker-dialog-body');
 body.append(header,toolbar,filters,status,columns);dialog.append(body,footer);
 (document.fullscreenElement||document.body).append(dialog);render();if(!dialog.isConnected)return;
 dialog.showModal();fields.query.focus();watcher=setInterval(()=>{if(!valid())close();},250);return {close};
}
