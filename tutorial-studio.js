import {siteText,onSiteLanguage} from './site-i18n.js?v=165';
import {mountTutorialStudioPanes} from './tutorial-studio-panes.js?v=3';

// The studio arranges the existing form controls; the editor remains the only
// owner of document data, auth, draft recovery, saving and publication.
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const byId=id=>document.getElementById(id);
const button=(label,fn)=>{const e=el('button',null,label);e.type='button';e.onclick=fn;return e;};
export function mountTutorialStudio({form,toolbar,advanced,relationsBox,selectPractice,lifecycleActions,onWindow,onOpen,onClose}){
 const sections=byId('tutorial-admin-sections'),fields=form.querySelector('.admin-fields');
 const label=id=>byId('tutorial-admin-'+id).closest('label');
 const lang=label('language');lang.className='ts-language';
 const previewBody=byId('tutorial-preview-content'),readerDialog=byId('tutorial-preview'),
       readerBody=el('article','tutorial-content'),readerHeader=readerDialog.querySelector('.dialog-head'),
       readerTitle=readerHeader.querySelector('strong'),readerClose=readerHeader.querySelector('button'),
       previewPane=el('section','ts-preview-pane'),
       previewHead=el('header','ts-preview-heading'),previewLabel=el('h3'),splitTools=el('div','ts-split-tools');
 const desktopSplit=matchMedia('(min-width: 850px)');
 const layout=el('div','ts-layout'),outline=el('details','ts-outline'),outlineHeader=el('summary',null,'Агуулгын бүтэц'),
       outlineList=el('ol','ts-outline-list'),count=el('span','ts-count'),canvas=el('div','ts-canvas'),inspector=el('details','ts-inspector'),
       inspectorHeader=el('summary',null,'Хичээлийн тохиргоо'),inspectorBody=el('div','ts-inspector-body');
 outline.id='tutorial-studio-outline';outline.open=matchMedia('(min-width: 780px)').matches;outlineHeader.append(count);
 const nav=el('nav');nav.setAttribute('aria-label','Засварлах хэсэг рүү очих');
 const empty=el('p','ts-empty','Шинэ хэсэг нэмэхэд энд харагдана.');nav.append(empty,outlineList);outline.append(outlineHeader,nav);
  const outlineAdd=button('',()=>{panes.closeDrawer('outline',{restoreFocus:false});sections.querySelector('[data-add-editor-section]')?.click();});
 outlineAdd.className='ts-outline-add';outlineAdd.dataset.siteNoTranslate='';nav.append(outlineAdd);
 const outlineAddText=()=>outlineAdd.textContent=siteText('+ Шинэ хэсэг','+ New section');outlineAddText();onSiteLanguage(outlineAddText);
 inspector.id='tutorial-studio-inspector';inspector.open=matchMedia('(min-width: 1140px)').matches;
 function disclosure(mn,en,...children){
  const panel=el('details','ts-inspector-disclosure'),heading=el('summary');
  heading.dataset.siteNoTranslate='';const sync=()=>heading.textContent=siteText(mn,en);
  sync();onSiteLanguage(sync);panel.append(heading,...children);return panel;
 }
 inspectorBody.append(fields,disclosure('Ач холбогдол ба үндэслэл','Priority and rationale',label('priority'),label('priority-reason')),
  disclosure('Өмнөх хичээлүүд','Prerequisite tutorials',label('prerequisite-ids')),
  disclosure('Дасгал бодлогууд','Practice problems',selectPractice),
  disclosure('Дараагийн хичээл ба хувилбарууд','Next lesson and variants',relationsBox),advanced,toolbar);
 inspector.append(inspectorHeader,inspectorBody);
 readerBody.id='tutorial-reader-preview-content';readerTitle.id='tutorial-reader-preview-title';
 readerDialog.setAttribute('aria-labelledby',readerTitle.id);readerDialog.dataset.siteNoTranslate='';readerClose.onclick=()=>readerDialog.close();readerDialog.append(readerBody);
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
  if(active&&layout.dataset.tsPreview)closePreview();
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
  detail.open=false;detail.append(el('summary',null,text),field);return detail;
 });
 intro.append(titleField,...optional);
 setFocusMode(false);
 const writingHelp=el('details','ts-writing-help');writingHelp.append(el('summary',null,'Томьёо ба код бичих'),el('p',null,'Өгүүлбэр доторх томьёог $…$, тусдаа мөрийн томьёог $$…$$ дотор бичнэ. C++ кодоо кодын блокт оруулаарай.'));intro.append(writingHelp);
 const contentHead=el('div','ts-content-head');contentHead.append(el('h4',null,'Хичээлийн агуулга'),lang);
 canvas.append(canvasHead,intro,contentHead,sections);layout.append(outline,canvas,inspector);
 previewPane.hidden=true;previewPane.id='tutorial-studio-preview';previewLabel.id='tutorial-studio-preview-title';
 previewPane.setAttribute('aria-labelledby',previewLabel.id);previewPane.setAttribute('role','region');
 const editMode=button('',()=>showPreviewMode('edit')),readMode=button('',()=>showPreviewMode('preview')),
       closeSplit=button('',()=>closePreview({restore:true}));
 const editLabel=el('h3','ts-split-edit-heading');canvas.prepend(editLabel);
 editLabel.hidden=splitTools.hidden=true;
 const splitSave=button('',()=>{const save=byId('tutorial-admin-save');if(!save.disabled)form.requestSubmit(save);});
 splitSave.className='ts-split-save primary';
 const syncSplitSave=()=>splitSave.disabled=byId('tutorial-admin-save').disabled;
 new MutationObserver(syncSplitSave).observe(byId('tutorial-admin-save'),{attributes:true,attributeFilter:['disabled']});
 syncSplitSave();
 splitTools.append(editMode,readMode,closeSplit,splitSave);
 previewHead.append(previewLabel);previewPane.append(previewHead,previewBody);layout.append(previewPane);
 let beforePreviewFocus=null,previewOptional=[];
 function splitWords(){
  for(const [node,mn,en] of [[editMode,'Засах','Edit'],[readMode,'Урьдчилан харах','Preview'],[previewLabel,'Урьдчилан харах','Preview'],[editLabel,'Засах','Edit'],[closeSplit,'Хаах','Close preview'],[splitSave,'Хадгалах','Save']]){
   node.textContent=siteText(mn,en);node.dataset.siteNoTranslate='';
  }
 }
 splitWords();onSiteLanguage(splitWords);
 function showPreviewMode(mode,{focus=true}={}){
  if(!layout.dataset.tsPreview)return;
  layout.dataset.tsPreview=desktopSplit.matches?'split':mode;
  const parent=desktopSplit.matches?headerActions:form;
  if(splitTools.parentNode!==parent){if(parent===form)layout.before(splitTools);else parent.append(splitTools);}
  editMode.setAttribute('aria-pressed',String(mode==='edit'));readMode.setAttribute('aria-pressed',String(mode==='preview'));
  if(focus&&!desktopSplit.matches)(mode==='edit'?editMode:readMode).focus({preventScroll:true});
 }
 function openPreview(){
  if(layout.classList.contains('ts-focused'))setFocusMode(false);
  if(!layout.dataset.tsPreview){beforePreviewFocus=document.activeElement;previewOptional=optional.map(node=>node.open);optional.forEach(node=>{node.open=false;});}
  splitTools.hidden=previewPane.hidden=editLabel.hidden=false;
  layout.dataset.tsPreview='split';showPreviewMode('preview',{focus:false});
  if(!desktopSplit.matches)readMode.focus({preventScroll:true});
 }
 function closePreview({restore=false}={}){
  if(!layout.dataset.tsPreview)return;
  delete layout.dataset.tsPreview;splitTools.hidden=previewPane.hidden=editLabel.hidden=true;layout.before(splitTools);optional.forEach((node,index)=>{node.open=previewOptional[index]??false;});
  window.MathJax?.typesetClear?.([previewBody]);previewBody.replaceChildren();
  if(restore){const target=beforePreviewFocus?.getClientRects().length?beforePreviewFocus:previewShort;target?.focus({preventScroll:true});}
  beforePreviewFocus=null;
 }
 desktopSplit.addEventListener('change',()=>showPreviewMode('preview',{focus:false}));
 document.addEventListener('keydown',event=>{if(!form.hidden&&event.key==='Escape'&&!event.defaultPrevented&&layout.dataset.tsPreview&&!document.querySelector('dialog[open]')){event.preventDefault();closePreview({restore:true});}});
 // Keep destructive and document-wide controls separate from the frequent
 // writing/preview/save actions. They're still inside the original form.
 byId('tutorial-admin-save').setAttribute('aria-keyshortcuts','Control+S Meta+S');byId('tutorial-admin-save').title='Ctrl/⌘ + S';
 const docActions=el('div','ts-document-actions');
 docActions.append(byId('tutorial-reset'));
 const visibilityCommands=[
  [byId('tutorial-publish-review'),'Нийтлэх','Publish'],
  [byId('tutorial-visibility-review'),'Нийтэлснийг болиулах','Unpublish']
 ];
 for(const [original,mn,en] of visibilityCommands){
  const proxy=button('',()=>original.click());proxy.dataset.siteNoTranslate='';
  const sync=()=>{proxy.textContent=siteText(mn,en);proxy.hidden=original.hidden;proxy.disabled=original.disabled;};
  onSiteLanguage(sync);new MutationObserver(sync).observe(original,{attributes:true,attributeFilter:['hidden','disabled']});sync();docActions.append(proxy);
 }
 inspectorBody.append(disclosure('Нийтлэх тохиргоо','Publication settings',docActions),byId('tutorial-delete-review'));
 form.append(splitTools,layout,lifecycleActions);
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
  count.textContent=String(rows.length);empty.hidden=!!rows.length;outlineAdd.disabled=rows.length>=80;current=-1;if(rows.length)mark(0);
 }
 const preview=byId('tutorial-admin-preview'),readerPreview=button('',()=>{});
 readerPreview.className='ts-reader-preview-command';readerPreview.id='tutorial-reader-preview-command';readerPreview.dataset.siteNoTranslate='';
 const previewShort=button('',()=>{if(!readerPreview.disabled)readerPreview.click();});
 const compactPreview=button('',()=>{if(!readerPreview.disabled)readerPreview.click();});compactPreview.className='ts-mobile-preview ts-icon-button';compactPreview.dataset.siteNoTranslate='';
 previewShort.className='ts-icon-button';previewShort.dataset.siteNoTranslate='';previewShort.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>';
 compactPreview.innerHTML=previewShort.innerHTML;
 let readerOpener=null;
 function resetReader(focus){
  try{window.MathJax?.typesetClear?.([readerBody]);}catch{}readerBody.replaceChildren();
  if(focus&&readerOpener)(readerOpener.getClientRects().length?readerOpener:previewShort)?.focus({preventScroll:true});readerOpener=null;
 }
 function readerModal(){
  if(readerDialog.open)return readerBody;
  readerOpener=document.activeElement;readerDialog.showModal();readerClose.focus({preventScroll:true});return readerBody;
 }
 function closeReader(){if(readerDialog.open){readerDialog.close();resetReader(false);}}
 readerDialog.addEventListener('close',()=>resetReader(true));
 readerDialog.addEventListener('click',event=>{
  if(event.target!==readerDialog)return;const rect=readerDialog.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)readerDialog.close();
 });
 function refreshPreviewShort(){
  const title=siteText('Урьдчилан харах','Preview');
  readerTitle.textContent=readerPreview.textContent=title;readerClose.setAttribute('aria-label',siteText('Хаах','Close'));
  preview.textContent=siteText('Зэрэгцүүлж харах','Split preview');preview.dataset.siteNoTranslate='';
  for(const item of [previewShort,compactPreview,readerPreview]){
   item.setAttribute('aria-haspopup','dialog');item.setAttribute('aria-controls',readerDialog.id);
   item.title=title;item.setAttribute('aria-label',title);item.disabled=preview.disabled;
  }
 }
 onSiteLanguage(refreshPreviewShort);new MutationObserver(refreshPreviewShort).observe(preview,{attributes:true,attributeFilter:['disabled']});refreshPreviewShort();previewShort.classList.add('ts-preview-trigger');
 preview.setAttribute('aria-keyshortcuts','Control+Enter Meta+Enter');preview.title='Ctrl/⌘ + Enter';
 readerPreview.setAttribute('aria-keyshortcuts','Control+Shift+Enter Meta+Shift+Enter');
 form.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.altKey||!(event.ctrlKey||event.metaKey)||event.target.closest('dialog'))return;
  if(event.key==='Enter'){event.preventDefault();const action=event.shiftKey?readerPreview:preview;if(!action.disabled)action.click();return;}
  if(event.shiftKey)return;
  if(event.key.toLowerCase()==='s'){event.preventDefault();const save=byId('tutorial-admin-save');if(!save.disabled)form.requestSubmit(save);}
 });
 const utilities=document.querySelector('.ts-utilities'),siteActions=document.querySelector('body > .top .top-actions');
 const header=document.querySelector('#admin-tutorials .ts-workspace-header'),headerActions=header.querySelector('.ts-library');
 const saveIndicator=el('span','ts-save-indicator');saveIndicator.setAttribute('role','status');saveIndicator.dataset.siteNoTranslate='';
 headerActions.insertBefore(compactPreview,utilities);headerActions.insertBefore(toggle,utilities);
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
 library.classList.add('studio-ref-library');
 const search=byId('tutorial-library-search'),list=byId('tutorial-library-list');
 const searchWrap=el('div','studio-ref-search'),searchHint=library.querySelector('label[for=tutorial-library-search]');
 const searchIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></svg>';
 searchHint?.classList.add('ts-sr-only');search.before(searchWrap);searchWrap.innerHTML=searchIcon;searchWrap.append(search);
 const filters=el('fieldset','ts-library-filters studio-ref-filter'),legend=el('legend','ts-sr-only'),result=el('p','ts-library-result');
 const metaRow=el('div','studio-ref-meta'),sort=button('',()=>{alphabetical=!alphabetical;librarySignature='';updateLibraryLabels();drawLibrary();});
 sort.className='studio-ref-sort';sort.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 6h10M9 10h7m-7 4h4M5 5v14m-3-3 3 3 3-3"/></svg>';
 result.setAttribute('role','status');filters.append(legend);metaRow.append(result,sort);searchWrap.after(filters,metaRow);
 let scope='all',alphabetical=false;const filterNames={all:['Бүгд','All'],published:['Нийтэлсэн','Published'],draft:['Ноорог','Draft']};
 for(const key of Object.keys(filterNames)){
  const control=button('',()=>{scope=key;updateLibraryLabels();drawLibrary();});control.dataset.libraryScope=key;control.dataset.siteNoTranslate='';filters.append(control);
 }
 function updateLibraryLabels(){
  legend.textContent=siteText('Нийтлэлтийн төлөв','Publication status');legend.dataset.siteNoTranslate='';
  for(const control of filters.querySelectorAll('button')){
   control.textContent=siteText(...filterNames[control.dataset.libraryScope]);control.setAttribute('aria-pressed',String(scope===control.dataset.libraryScope));
  }
  const name=siteText('Нэр эсвэл ID-аар хайх…','Search by title or ID…');
  search.placeholder=name;search.dataset.siteNoTranslate='';if(byId('tutorial-library-new')){byId('tutorial-library-new').textContent=siteText('+ Шинэ хичээл','+ New tutorial');byId('tutorial-library-new').dataset.siteNoTranslate='';}sort.title=siteText('Нэрээр эрэмбэлэх','Sort by title');sort.setAttribute('aria-label',sort.title);sort.setAttribute('aria-pressed',String(alphabetical));
 }
 updateLibraryLabels();onSiteLanguage(()=>{librarySignature='';updateLibraryLabels();drawLibrary();});
 let documentsState,tabSignature='',librarySignature='';
 function drawLibrary(){
  const state=documentsState;if(!state||!library.open)return;
  const query=search.value.trim().normalize('NFC').toLocaleLowerCase();
  const rows=state.lessons.filter(row=>(scope==='all'||(scope==='published'?row.published!==false:row.published===false))&&[row.title,row.id,row.category].some(value=>String(value||'').normalize('NFC').toLocaleLowerCase().includes(query)));
  if(alphabetical)rows.sort((a,b)=>(a.title||a.id).localeCompare(b.title||b.id,document.documentElement.lang));
  const signature=JSON.stringify([state.active,state.locked,rows.map(r=>[r.id,r.title,r.published])]);
  if(signature===librarySignature)return;librarySignature=signature;
  result.dataset.siteNoTranslate='';result.textContent=siteText(rows.length+' хичээл',rows.length+(rows.length===1?' tutorial':' tutorials'));
  list.replaceChildren(...rows.map(row=>{
   const li=el('li'),b=button('',async()=>{
    library.close();
    if(!await onOpen(row.id)&&!documentsState?.active&&!document.querySelector('dialog[open]'))showLibrary();
   });
   const identity=el('span','studio-ref-identity'),meta=el('small',null,row.id),badge=el('span','ts-library-state',siteText(...filterNames[row.published===false?'draft':'published']));
   identity.append(el('strong',null,row.title||row.id),meta);b.append(identity);
   badge.dataset.siteNoTranslate='';b.dataset.lessonId=row.id;if(row.published===false)b.append(badge);
   const arrow=el('span','studio-ref-chevron');arrow.setAttribute('aria-hidden','true');arrow.textContent='›';b.append(arrow);b.disabled=state.locked;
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
 const fileActions=menu.querySelector('.ts-file-actions');
 const compactTheme=button('',()=>{menu.open=false;byId('theme-toggle')?.click();menuSummary.focus({preventScroll:true});});
 compactTheme.className='ts-mobile-theme-action';compactTheme.dataset.siteNoTranslate='';
 function compactMenuLabels(){compactTheme.textContent=siteText('Өнгөний горим солих','Change appearance');byId('tutorial-file-open').textContent=siteText('Хичээлийн сан','Tutorial Library');menuSummary.setAttribute('aria-label',siteText('Файл','File'));}
 compactMenuLabels();onSiteLanguage(compactMenuLabels);fileActions.append(compactTheme);
 const transfer=[...toolbar.querySelectorAll('button')],fileInput=toolbar.querySelector('input[type=file]');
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

 fileActions.append(readerPreview,preview,save,publish,unpublish,el('hr'),...transfer);
 if(fileInput)form.prepend(fileInput);
 toolbar.remove();oldActions.remove();
 for(const entry of transfer)entry.addEventListener('click',()=>{menu.open=false;});
 for(const action of [readerPreview,preview,save,publish,unpublish])action.addEventListener('click',event=>{
  if(menu.open){menu.open=false;menuSummary.focus({preventScroll:true});}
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
 return {attachPreview:actions=>actions.append(previewShort),openPreview,closePreview,readerModal,closeReader,readerOpen:()=>readerDialog.open,previewOpen:()=>!!layout.dataset.tsPreview,outlineChanged,windowState,documents,showLibrary,closeLibrary(){if(library.open)library.close();},saveState:drawSaveState,clear(){closeReader();closePreview();editing=null;outlineChanged([]);setFocusMode(false);drawSaveState('idle');}};
}
