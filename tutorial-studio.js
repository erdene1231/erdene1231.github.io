// The studio arranges the existing form controls; the editor remains the only
// owner of document data, auth, draft recovery, saving and publication.
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const byId=id=>document.getElementById(id);
const button=(label,fn)=>{const e=el('button',null,label);e.type='button';e.onclick=fn;return e;};
export function mountTutorialStudio({form,toolbar,advanced,relationsBox,selectPractice,lifecycleActions,savebar,onWindow,onOpen,onClose}){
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
 inspectorBody.append(fields,label('prerequisite-ids'),selectPractice,relationsBox,advanced,toolbar);
 inspector.append(inspectorHeader,inspectorBody);
 const canvasTitle=el('h3',null,'Хичээл бичих'),canvasHead=el('div','ts-canvas-head');
 canvasTitle.id='tutorial-studio-canvas-title';canvas.setAttribute('role','region');canvas.setAttribute('aria-labelledby',canvasTitle.id);
 const toggle=button('Төвлөрөх',()=>{const active=!layout.classList.contains('ts-focused');layout.classList.toggle('ts-focused',active);toggle.setAttribute('aria-pressed',String(active));toggle.textContent=active?'Бүтэн студи рүү':'Төвлөрөх';});toggle.setAttribute('aria-pressed','false');
 const settingsJump=button('Тохиргоо',()=>{inspector.open=true;inspectorHeader.focus();});
 settingsJump.className='ts-settings-jump';settingsJump.setAttribute('aria-controls',inspector.id);
 const windowButton=button('Тусдаа табд нээх',onWindow);windowButton.id='tutorial-editor-window';
 canvasHead.append(canvasTitle,settingsJump,toggle,windowButton);
 const intro=el('div','ts-intro');intro.append(label('title'),label('summary'),label('prerequisites'));
 const writingHelp=el('details','ts-writing-help');writingHelp.append(el('summary',null,'Томьёо ба код бичих'),el('p',null,'Өгүүлбэр доторх томьёог $…$, тусдаа мөрийн томьёог $$…$$ дотор бичнэ. C++ кодоо кодын блокт оруулаарай.'));intro.append(writingHelp);
 const contentHead=el('div','ts-content-head');contentHead.append(el('h4',null,'Хичээлийн агуулга'),lang);
 canvas.append(canvasHead,intro,contentHead,sections);layout.append(outline,canvas,inspector);
 // Keep destructive and document-wide controls separate from the frequent
 // writing/preview/save actions. They're still inside the original form.
 byId('tutorial-admin-save').setAttribute('aria-keyshortcuts','Control+S Meta+S');byId('tutorial-admin-save').title='Ctrl/⌘ + S';
 const docActions=el('div','ts-document-actions');
 docActions.append(byId('tutorial-reset'),byId('tutorial-visibility-review'),byId('tutorial-delete-review'));
 inspectorBody.append(docActions);
 form.append(layout,lifecycleActions,savebar);
 function jump(index){
  const target=sections.querySelectorAll(':scope > .editor-section')[index];if(!target)return;
  target.open=true;target.querySelector('summary').focus({preventScroll:true});
  target.scrollIntoView({block:'start'});mark(index);
 }
 let current=-1;
 function mark(index){if(current!==index){outlineList.children[current]?.firstElementChild.removeAttribute('aria-current');current=index;}
  outlineList.children[index]?.firstElementChild.setAttribute('aria-current','location');}
 sections.addEventListener('focusin',e=>{const detail=e.target.closest('.editor-section');if(detail)mark(Array.prototype.indexOf.call(sections.querySelectorAll(':scope > .editor-section'),detail));});
 const sectionLabel=(s,i)=>(i+1)+'. '+(s.title?.trim()||'Шинэ хэсэг');
 function outlineChanged(rows,renameIndex){
  if(Number.isInteger(renameIndex)){const b=outlineList.children[renameIndex]?.firstElementChild;if(b)b.textContent=sectionLabel(rows[renameIndex],renameIndex);return;}
  // Only structural operations rebuild navigation. Editing a paragraph or
  // expanding a section does not walk its blocks or re-create its controls.
  outlineList.replaceChildren(...rows.map((s,i)=>{const li=el('li');li.append(button(sectionLabel(s,i),()=>jump(i)));return li;}));
  count.textContent=String(rows.length);empty.hidden=!!rows.length;current=-1;
 }
 const preview=byId('tutorial-admin-preview');
 preview.setAttribute('aria-keyshortcuts','Control+Enter Meta+Enter');preview.title='Ctrl/⌘ + Enter';
 form.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.altKey||event.shiftKey||!(event.ctrlKey||event.metaKey)||event.target.closest('dialog'))return;
  if(event.key==='Enter'){event.preventDefault();if(!preview.disabled)preview.click();return;}
  if(event.key.toLowerCase()==='s'){event.preventDefault();const save=byId('tutorial-admin-save');if(!save.disabled)form.requestSubmit(save);}
 });
 const utilities=document.querySelector('.ts-utilities'),siteActions=document.querySelector('body > .top .top-actions');
 const menu=document.querySelector('.ts-file-menu'),menuSummary=menu.querySelector('summary');
 const tabs=byId('tutorial-studio-tabs'),library=byId('tutorial-studio-library'),libraryButton=byId('tutorial-library-toggle');
 const search=byId('tutorial-library-search'),list=byId('tutorial-library-list');
 let documentsState,tabSignature='',librarySignature='';
 function drawLibrary(){
  const state=documentsState;if(!state||!library.open)return;
  const query=search.value.trim().normalize('NFC').toLocaleLowerCase();
  const rows=state.lessons.filter(row=>[row.title,row.id,row.category].some(value=>String(value||'').normalize('NFC').toLocaleLowerCase().includes(query)));
  const signature=JSON.stringify([state.active,state.locked,rows.map(r=>[r.id,r.title,r.published])]);
  if(signature===librarySignature)return;librarySignature=signature;
  list.replaceChildren(...rows.map(row=>{
   const li=el('li'),b=button(row.title||row.id,()=>{library.close();void onOpen(row.id);});
   const meta=el('small',null,row.id);b.dataset.lessonId=row.id;b.append(meta);b.disabled=state.locked;
   if(row.id===state.active)b.setAttribute('aria-current','page');
   li.append(b);return li;
  }));
  if(!rows.length)list.append(el('li','ts-library-empty','Хичээл олдсонгүй.'));
 }
 function showLibrary(){
  if(libraryButton.disabled||library.open)return;
  librarySignature='';search.value='';library.showModal();drawLibrary();search.focus();
 }
 libraryButton.onclick=showLibrary;
 byId('tutorial-file-open').onclick=()=>{menu.open=false;showLibrary();};
 byId('tutorial-library-close').onclick=()=>library.close();
 search.oninput=drawLibrary;
 library.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&library.open){event.preventDefault();event.stopPropagation();library.close();}
 });
 function documents(state){
  documentsState=state;libraryButton.disabled=byId('tutorial-file-open').disabled=state.locked;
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
   if(focus&&!state.locked)[...tabs.querySelectorAll('.ts-tab-label')].find(b=>b.dataset.tutorialTab===focus)?.focus({preventScroll:true});
  }
  tabs.hidden=!state.tabs.length;drawLibrary();
 }
 const fileActions=[[byId('tutorial-file-preview'),preview],[byId('tutorial-file-save'),byId('tutorial-admin-save')]];
 const syncFileActions=()=>{for(const [entry,action] of fileActions)entry.disabled=action.disabled||form.hidden;};
 const actionObserver=new MutationObserver(syncFileActions);
 actionObserver.observe(form,{attributes:true,attributeFilter:['hidden']});
 for(const [entry,action] of fileActions){
  actionObserver.observe(action,{attributes:true,attributeFilter:['disabled']});
  entry.onclick=()=>{menu.open=false;menuSummary.focus({preventScroll:true});action.click();};
 }
 byId('tutorial-admin-new').addEventListener('click',()=>{menu.open=false;});
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.open){event.stopPropagation();menu.open=false;menuSummary.focus();}});
 document.addEventListener('pointerdown',event=>{if(menu.open&&!menu.contains(event.target))menu.open=false;});
 syncFileActions();
 function windowState(dedicated,dirty,disabled){
  document.body.classList.toggle('ts-window',dedicated);
  // Preserve the original wired language and theme controls. Move only
  // these controls, not the site menu or unrelated account actions.
  const destination=dedicated?utilities:siteActions;
  for(const control of [byId('site-language')?.closest('label'),byId('theme-toggle')]){
   if(control&&destination&&control.parentNode!==destination)destination.append(control);
  }
  const state=dedicated?'return':dirty?'save':'open';
  if(windowButton.dataset.action!==state){
   windowButton.dataset.action=state;
   windowButton.textContent=dedicated?'Сайтын засварлагч руу':dirty?'Нооргийг хадгалаад тусдаа табд нээх':'Тусдаа табд нээх';
  }
  windowButton.disabled=disabled;
 }
 return {outlineChanged,windowState,documents,clear(){outlineChanged([]);layout.classList.remove('ts-focused');toggle.setAttribute('aria-pressed','false');toggle.textContent='Төвлөрөх';}};
}
