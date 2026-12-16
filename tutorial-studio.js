import {siteText,onSiteLanguage} from './site-i18n.js?v=165';
import {mountTutorialStudioPanes} from './tutorial-studio-panes.js?v=2';

// The studio arranges the existing form controls; the editor remains the only
// owner of document data, auth, draft recovery, saving and publication.
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const byId=id=>document.getElementById(id);
const button=(label,fn)=>{const e=el('button',null,label);e.type='button';e.onclick=fn;return e;};
export function mountTutorialStudio({form,toolbar,advanced,relationsBox,selectPractice,lifecycleActions,onWindow,onOpen,onClose}){
 const sections=byId('tutorial-admin-sections'),fields=form.querySelector('.admin-fields');
 const label=id=>byId('tutorial-admin-'+id).closest('label');
 const lang=label('language');lang.className='ts-language';
 const layout=el('div','ts-layout'),outline=el('details','ts-outline'),outlineHeader=el('summary',null,'Агуулгын бүтэц'),
       outlineList=el('ol','ts-outline-list'),count=el('span','ts-count'),canvas=el('div','ts-canvas'),inspector=el('details','ts-inspector'),
       inspectorHeader=el('summary',null,'Хичээлийн тохиргоо'),inspectorBody=el('div','ts-inspector-body');
 outline.id='tutorial-studio-outline';outline.open=matchMedia('(min-width: 780px)').matches;outlineHeader.append(count);
 const nav=el('nav');nav.setAttribute('aria-label','Засварлах хэсэг рүү очих');
 const empty=el('p','ts-empty','Шинэ хэсэг нэмэхэд энд харагдана.');nav.append(empty,outlineList);outline.append(outlineHeader,nav);
 inspector.id='tutorial-studio-inspector';inspector.open=matchMedia('(min-width: 1140px)').matches;
 function disclosure(mn,en,...children){
  const panel=el('details','ts-inspector-disclosure'),heading=el('summary');
  heading.dataset.siteNoTranslate='';const sync=()=>heading.textContent=siteText(mn,en);
  sync();onSiteLanguage(sync);panel.append(heading,...children);return panel;
 }
 inspectorBody.append(fields,disclosure('Ач холбогдол ба үндэслэл','Priority and rationale',label('priority'),label('priority-reason')),
  disclosure('Өмнөх хичээлүүд','Prerequisite tutorials',label('prerequisite-ids')),
  disclosure('Дасгал ба сургалтын холбоос','Practice and learning links',selectPractice,relationsBox),advanced,toolbar);
 inspector.append(inspectorHeader,inspectorBody);
 const canvasTitle=el('h3',null,'Хичээл бичих'),canvasHead=el('div','ts-canvas-head');
 canvasTitle.id='tutorial-studio-canvas-title';canvas.setAttribute('role','region');canvas.setAttribute('aria-labelledby',canvasTitle.id);
 let editing=null,previousOptional=[];
 const readingField=target=>target?.matches?.('input:not([type=button]),textarea,[contenteditable=true]')&&canvas.contains(target);
 canvas.addEventListener('focusin',e=>{if(readingField(e.target))editing=e.target;});
 const toggle=button('',()=>setFocusMode(!layout.classList.contains('ts-focused'),true));
 toggle.id='tutorial-focus-toggle';toggle.className='ts-icon-button';toggle.dataset.siteNoTranslate='';
 toggle.setAttribute('aria-controls','tutorial-studio-canvas');
 toggle.addEventListener('pointerdown',e=>{if(e.button===0&&readingField(document.activeElement))e.preventDefault();});
 canvas.id='tutorial-studio-canvas';
 function setFocusMode(active,restore=false){
  const changing=active!==layout.classList.contains('ts-focused');
  const input=restore&&editing?.isConnected?editing:null;
  const scrollRoot=()=>!layout.classList.contains('ts-focused')&&layout.dataset.tsPaneMode==='desktop'?canvas:form.closest('main');
  const scrollTop=scrollRoot()?.scrollTop||0,anchor=input?.getClientRects().length?input.getBoundingClientRect().top:NaN;
  const numeric=input&&typeof input.selectionStart==='number'?[input.selectionStart,input.selectionEnd,input.selectionDirection]:null;
  const selection=window.getSelection(),range=input?.isContentEditable&&selection?.rangeCount&&input.contains(selection.anchorNode)&&input.contains(selection.focusNode)?selection.getRangeAt(0).cloneRange():null;
  if(changing){
   if(active){previousOptional=optional.map(p=>p.open);optional.forEach(p=>{p.open=false;});}
   else optional.forEach((p,i)=>{p.open=previousOptional[i]??true;});
   layout.classList.toggle('ts-focused',active);
  }
  toggle.setAttribute('aria-pressed',String(active));
  refreshFocusLabel();
  if(input&&!input.closest('[hidden],details:not([open])')){
   input.focus({preventScroll:true});
   if(numeric)input.setSelectionRange(...numeric);
   if(range){selection.removeAllRanges();selection.addRange(range);}
  }
  if(restore){
   const scroller=scrollRoot();
   if(scroller)scroller.scrollTop=Number.isFinite(anchor)&&input.getClientRects().length?scroller.scrollTop+input.getBoundingClientRect().top-anchor:scrollTop;
  }
 }
 function refreshFocusLabel(){
  const focused=layout.classList.contains('ts-focused');
  const name=focused?siteText('Бүтэн студи рүү','Return to full Studio'):siteText('Төвлөрөх','Focus mode');
  toggle.title=name;toggle.setAttribute('aria-label',name);
  toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="'+(focused?'M9 3v6H3m12-6v6h6M3 15h6v6m12-6h-6v6':'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6')+'"/></svg>';
 }
 onSiteLanguage(()=>{refreshFocusLabel();if(saveState)drawSaveState(saveState);});
 const settingsJump=button('Тохиргоо',()=>{inspector.open=true;inspectorHeader.focus();});
 settingsJump.className='ts-settings-jump';settingsJump.setAttribute('aria-controls',inspector.id);
 const windowButton=button('Тусдаа табд нээх',onWindow);windowButton.id='tutorial-editor-window';
 canvasHead.append(canvasTitle,settingsJump,windowButton);
 const intro=el('div','ts-intro'),titleField=label('title');titleField.classList.add('ts-title-field');
 const titleCaption=el('span','ts-field-caption');titleCaption.append(titleField.firstChild);titleField.prepend(titleCaption);
 const optional=['summary','prerequisites'].map(id=>{
  const field=label(id),caption=el('span','ts-sr-only'),detail=el('details','ts-optional-writing');
  const text=field.firstChild.textContent;caption.append(field.firstChild);field.prepend(caption);
  detail.open=!matchMedia('(max-width:700px)').matches;detail.append(el('summary',null,text),field);return detail;
 });
 intro.append(titleField,...optional);
 setFocusMode(false);
 const writingHelp=el('details','ts-writing-help');writingHelp.append(el('summary',null,'Томьёо ба код бичих'),el('p',null,'Өгүүлбэр доторх томьёог $…$, тусдаа мөрийн томьёог $$…$$ дотор бичнэ. C++ кодоо кодын блокт оруулаарай.'));intro.append(writingHelp);
 const contentHead=el('div','ts-content-head');contentHead.append(el('h4',null,'Хичээлийн агуулга'),lang);
 canvas.append(canvasHead,intro,contentHead,sections);layout.append(outline,canvas,inspector);
 // Keep destructive and document-wide controls separate from the frequent
 // writing/preview/save actions. They're still inside the original form.
 byId('tutorial-admin-save').setAttribute('aria-keyshortcuts','Control+S Meta+S');byId('tutorial-admin-save').title='Ctrl/⌘ + S';
 const docActions=el('div','ts-document-actions');
 docActions.append(byId('tutorial-reset'),byId('tutorial-delete-review'));
 inspectorBody.append(disclosure('Ноорог ба нийтлэл','Draft and publication',docActions));
 form.append(layout,lifecycleActions);
 const panes=mountTutorialStudioPanes({layout,outline,inspector,canvasHead,settingsJump});
 function jump(index){
  const target=sections.querySelectorAll(':scope > .editor-section, :scope > .studio-editor-section > .editor-section')[index];if(!target)return;
  panes.closeDrawer('outline',{restoreFocus:false});target.open=true;target.querySelector('summary').focus({preventScroll:true});
  target.scrollIntoView({block:'start'});mark(index);
 }
 let current=-1;
 function mark(index){if(current!==index){outlineList.children[current]?.firstElementChild.removeAttribute('aria-current');current=index;}
  outlineList.children[index]?.firstElementChild.setAttribute('aria-current','location');}
 sections.addEventListener('focusin',e=>{const detail=e.target.closest('.editor-section')||e.target.closest('.studio-editor-section')?.querySelector('.editor-section');if(detail)mark(Array.prototype.indexOf.call(sections.querySelectorAll(':scope > .editor-section, :scope > .studio-editor-section > .editor-section'),detail));});
 const sectionLabel=(s,i)=>(i+1)+'. '+(s.title?.trim()||'Шинэ хэсэг');
 function outlineChanged(rows,renameIndex){
  if(Number.isInteger(renameIndex)){const b=outlineList.children[renameIndex]?.firstElementChild;if(b)b.textContent=sectionLabel(rows[renameIndex],renameIndex);return;}
  // Only structural operations rebuild navigation. Editing a paragraph or
  // expanding a section does not walk its blocks or re-create its controls.
  outlineList.replaceChildren(...rows.map((s,i)=>{const li=el('li');li.append(button(sectionLabel(s,i),()=>jump(i)));return li;}));
  count.textContent=String(rows.length);empty.hidden=!!rows.length;current=-1;
 }
 const preview=byId('tutorial-admin-preview');
 const previewShort=button('',()=>{if(!preview.disabled)preview.click();});
 previewShort.className='ts-icon-button';previewShort.dataset.siteNoTranslate='';previewShort.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>';
 function refreshPreviewShort(){const title=siteText('Урьдчилан харах','Preview');previewShort.title=title;previewShort.setAttribute('aria-label',title);previewShort.disabled=preview.disabled;}
 onSiteLanguage(refreshPreviewShort);new MutationObserver(refreshPreviewShort).observe(preview,{attributes:true,attributeFilter:['disabled']});refreshPreviewShort();contentHead.append(previewShort);
 preview.setAttribute('aria-keyshortcuts','Control+Enter Meta+Enter');preview.title='Ctrl/⌘ + Enter';
 form.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.altKey||event.shiftKey||!(event.ctrlKey||event.metaKey)||event.target.closest('dialog'))return;
  if(event.key==='Enter'){event.preventDefault();if(!preview.disabled)preview.click();return;}
  if(event.key.toLowerCase()==='s'){event.preventDefault();const save=byId('tutorial-admin-save');if(!save.disabled)form.requestSubmit(save);}
 });
 const utilities=document.querySelector('.ts-utilities'),siteActions=document.querySelector('body > .top .top-actions');
 const header=document.querySelector('#admin-tutorials .ts-workspace-header'),headerActions=header.querySelector('.ts-library');
 const saveIndicator=el('span','ts-save-indicator');saveIndicator.setAttribute('role','status');saveIndicator.dataset.siteNoTranslate='';
 headerActions.insertBefore(toggle,utilities);
 header.querySelector('.ts-header').append(saveIndicator);
 let saveState='idle';
 const statuses={idle:['',''],saving:['Хадгалж байна…','Saving…'],saved:['Хадгалагдсан','Saved'],dirty:['Хадгалаагүй','Unsaved'],error:['Хадгалалт амжилтгүй','Sync failed']};
 function drawSaveState(next){
  const value=statuses[next]||statuses.idle;
  const label=siteText(...value);
  saveState=next;
  if(saveIndicator.dataset.state!==next||saveIndicator.textContent!==label){
   saveIndicator.dataset.state=next;saveIndicator.textContent=label;saveIndicator.title=label;saveIndicator.hidden=!label;
  }
  toggle.hidden=form.hidden;
 }
 const menu=header.querySelector('.ts-file-menu'),menuSummary=menu.querySelector('summary');
 const tabs=byId('tutorial-studio-tabs'),library=byId('tutorial-studio-library'),libraryButton=byId('tutorial-library-toggle');
 const search=byId('tutorial-library-search'),list=byId('tutorial-library-list');
 const filters=el('fieldset','ts-library-filters'),legend=el('legend','ts-sr-only'),result=el('p','ts-library-result');
 result.setAttribute('role','status');filters.append(legend);search.after(filters,result);
 let scope='all';const filterNames={all:['Бүгд','All'],published:['Нийтэлсэн','Published'],draft:['Ноорог','Draft']};
 for(const key of Object.keys(filterNames)){
  const control=button('',()=>{scope=key;updateLibraryLabels();drawLibrary();});control.dataset.libraryScope=key;control.dataset.siteNoTranslate='';filters.append(control);
 }
 function updateLibraryLabels(){
  legend.textContent=siteText('Нийтлэлтийн төлөв','Publication status');legend.dataset.siteNoTranslate='';
  for(const control of filters.querySelectorAll('button')){
   control.textContent=siteText(...filterNames[control.dataset.libraryScope]);control.setAttribute('aria-pressed',String(scope===control.dataset.libraryScope));
  }
  const name=siteText('Нэр эсвэл ID-аар хайх…','Search by title or ID…');
  search.placeholder=name;search.dataset.siteNoTranslate='';
 }
 updateLibraryLabels();onSiteLanguage(()=>{librarySignature='';updateLibraryLabels();drawLibrary();});
 let documentsState,tabSignature='',librarySignature='';
 function drawLibrary(){
  const state=documentsState;if(!state||!library.open)return;
  const query=search.value.trim().normalize('NFC').toLocaleLowerCase();
  const rows=state.lessons.filter(row=>(scope==='all'||(scope==='published'?row.published:!row.published))&&[row.title,row.id,row.category].some(value=>String(value||'').normalize('NFC').toLocaleLowerCase().includes(query)));
  const signature=JSON.stringify([state.active,state.locked,rows.map(r=>[r.id,r.title,r.published])]);
  if(signature===librarySignature)return;librarySignature=signature;
  result.dataset.siteNoTranslate='';result.textContent=siteText(rows.length+' хичээл',rows.length+(rows.length===1?' tutorial':' tutorials'));
  list.replaceChildren(...rows.map(row=>{
   const li=el('li'),b=button(row.title||row.id,async()=>{
    library.close();
    if(!await onOpen(row.id)&&!documentsState?.active&&!document.querySelector('dialog[open]'))showLibrary();
   });
   const meta=el('small',null,row.id),badge=el('span','ts-library-state',siteText(...filterNames[row.published?'published':'draft']));
   badge.dataset.siteNoTranslate='';b.dataset.lessonId=row.id;b.append(meta,badge);b.disabled=state.locked;
   if(row.id===state.active)b.setAttribute('aria-current','page');
   li.append(b);return li;
  }));
  if(!rows.length){const empty=el('li','ts-library-empty',state.lessons.length?siteText('Шүүлтүүрт тохирох хичээл алга.','No tutorials match these filters.'):siteText('Нээх хичээл хараахан алга.','No tutorials yet.'));empty.dataset.siteNoTranslate='';list.append(empty);}
 }
 function showLibrary(){
  if(libraryButton.disabled||library.open||location.hash!=='#admin-tutorials')return;
  librarySignature='';search.value='';scope='all';updateLibraryLabels();library.showModal();drawLibrary();search.focus();
 }
 libraryButton.onclick=showLibrary;
 byId('tutorial-file-open').onclick=()=>{menu.open=false;showLibrary();};
 byId('tutorial-library-close').onclick=()=>library.close();
 const libraryNew=byId('tutorial-library-new');
 if(libraryNew)libraryNew.onclick=()=>{library.close();byId('tutorial-admin-new').click();};
 search.oninput=drawLibrary;
 library.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&library.open){event.preventDefault();event.stopPropagation();library.close();return;}
  if(!library.open||!(event.target===search||list.contains(event.target)))return;
  const options=[...list.querySelectorAll('button:not(:disabled)')],index=options.indexOf(event.target);if(!options.length)return;
  if(event.key==='Enter'&&event.target===search){event.preventDefault();options[0].click();}
  if(['ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();options[event.key==='ArrowDown'?(index+1)%options.length:index<=0?options.length-1:index-1].focus();}
 });
 function documents(state){
  documentsState=state;libraryButton.disabled=byId('tutorial-file-open').disabled=state.locked;if(libraryNew)libraryNew.disabled=state.locked;
  const signature=JSON.stringify([state.tabs,state.active,state.dirty,state.locked,document.documentElement.lang]);
  if(signature!==tabSignature){
   tabSignature=signature;
   const focus=document.activeElement?.dataset?.tutorialTab;
   tabs.replaceChildren(...state.tabs.map(({id,title})=>{
    const tab=el('div','ts-tab'),open=button(title,()=>void onOpen(id)),close=button('×',()=>void onClose(id));
    tab.classList.toggle('ts-tab-active',id===state.active);
    open.className='ts-tab-label';open.title=title;open.dataset.tutorialTab=id;open.disabled=close.disabled=state.locked;
    if(id===state.active){open.setAttribute('aria-current','page');if(state.dirty)open.append(el('span','ts-tab-dot','●'));}
    close.className='ts-tab-close';close.setAttribute('aria-label',document.documentElement.lang==='en'?'Close '+title:title+' хаах');
    tab.append(open,close);return tab;
   }));
   if(state.tabs.length){
    const add=button('+',()=>{if(!libraryNew?.disabled)byId('tutorial-admin-new').click();});
    add.className='ts-new-tab';add.disabled=state.locked;add.dataset.siteNoTranslate='';
    add.setAttribute('aria-label',siteText('Шинэ хичээл','New tutorial'));add.title=add.getAttribute('aria-label');tabs.append(add);
   }
   if(focus&&!state.locked)[...tabs.querySelectorAll('.ts-tab-label')].find(b=>b.dataset.tutorialTab===focus)?.focus({preventScroll:true});
  }
  tabs.hidden=!state.tabs.length;drawLibrary();
  const activeTab=tabs.querySelector('.ts-tab-active');
  if(activeTab&&tabs.clientWidth){const rect=activeTab.getBoundingClientRect(),box=tabs.getBoundingClientRect();if(rect.left<box.left)tabs.scrollLeft+=rect.left-box.left;else if(rect.right>box.right)tabs.scrollLeft+=rect.right-box.right;}
 }
 const save=byId('tutorial-admin-save'),publish=byId('tutorial-publish-review'),unpublish=byId('tutorial-visibility-review'),oldActions=preview.parentElement;
 // Keep each original control and its workflow; there is no duplicate footer.
 save.setAttribute('form',form.id);
 const fileActions=menu.querySelector('.ts-file-actions'),transfer=[...toolbar.querySelectorAll('button')],fileInput=toolbar.querySelector('input[type=file]');
 function fitFileActions(){
  if(!menu.open)return;
  const viewport=window.visualViewport,trigger=menuSummary.getBoundingClientRect();
  const visibleBottom=(viewport?.offsetTop||0)+(viewport?.height||innerHeight);
  const available=Math.max(0,Math.floor(visibleBottom-trigger.bottom-13));
  fileActions.style.setProperty('--ts-file-available',available+'px');
  if(innerWidth<=700){
   const gutter=12,visibleLeft=viewport?.offsetLeft||0,visibleWidth=viewport?.width||innerWidth;
   const left=Math.max(visibleLeft+gutter,Math.min(trigger.left,visibleLeft+visibleWidth-fileActions.offsetWidth-gutter));
   fileActions.style.setProperty('--ts-file-inline-start',Math.floor(left-trigger.left)+'px');
  }else fileActions.style.removeProperty('--ts-file-inline-start');
 }
 menu.addEventListener('toggle',fitFileActions);
 window.addEventListener('resize',fitFileActions);
 window.visualViewport?.addEventListener('resize',fitFileActions);

 fileActions.append(preview,save,publish,unpublish,el('hr'),...transfer);
 if(fileInput)form.prepend(fileInput);
 toolbar.remove();oldActions.remove();
 for(const entry of transfer)entry.addEventListener('click',()=>{menu.open=false;});
 for(const action of [preview,save,publish,unpublish])action.addEventListener('click',event=>{
  menu.open=false;menuSummary.focus({preventScroll:true});
  if(action===save){event.preventDefault();form.requestSubmit(save);}
 },true);
 byId('tutorial-admin-new').addEventListener('click',()=>{menu.open=false;});
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.open){event.stopPropagation();menu.open=false;menuSummary.focus();}});
 document.addEventListener('pointerdown',event=>{if(menu.open&&!menu.contains(event.target))menu.open=false;});
 function windowState(dedicated,dirty,disabled){
  document.body.classList.toggle('ts-window',dedicated);
  // Preserve the original wired language and theme controls. Move only
  // these controls, not the site menu or unrelated account actions.
  const destination=dedicated?utilities:siteActions;
  for(const control of [byId('site-language')?.closest('label'),byId('theme-toggle')]){
   if(document.body.classList.contains('ps-window')||(!dedicated&&control?.closest('.catalog-phone-preferences')))continue;
   if(control&&destination&&control.parentNode!==destination)destination.append(control);
  }
  const state=dedicated?'return':dirty?'save':'open';
  if(windowButton.dataset.action!==state){
   windowButton.dataset.action=state;
   windowButton.textContent=dedicated?'Сайтын засварлагч руу':dirty?'Нооргийг хадгалаад тусдаа табд нээх':'Тусдаа табд нээх';
  }
  windowButton.disabled=disabled;panes.measure();
 }
 return {outlineChanged,windowState,documents,showLibrary,closeLibrary(){if(library.open)library.close();},saveState:drawSaveState,clear(){editing=null;outlineChanged([]);setFocusMode(false);drawSaveState('idle');}};
}
