import {setupCatalogFilters} from './catalog-responsive.js?v=9';
import {onSiteLanguage,siteText} from './site-i18n.js?v=165';
import {uiIcon} from './ui-icons.js?v=1';
import {accountError} from './accounts.js?v=52';
import {createRowMenu} from './studio-row-menu.js?v=1';
import {problemSharePath} from './problem-links.js?v=5';
import {editorAutosaveEnabled,onEditorAutosaveChange} from './editor-autosave.js?v=1';
import {studioAutosaveAction} from './studio-autosave-action.js?v=1';
import {newProblemDrafts,problemDraftMatches,problemDraftSnapshot,problemDraftTarget,readProblemDraft,writeProblemDraft} from './problem-studio-drafts.js?v=1';

export const problemStudioUrl=(id='')=>'/?'+new URLSearchParams({studio:'problem',...(id?{edit:id}:{})})+'#admin-section';
export const isProblemStudio=()=>new URLSearchParams(location.search).get('studio')==='problem';

const labels={
 file:['Файл','File'],save:['Хадгалах','Save'],'save-as':['Өөр нэрээр хадгалах…','Save As…'],
 copy:['Шинэ бодлого болгон хадгалах…','Save As New…'],new:['Шинэ бодлого үүсгэх','Create New Problem'],
 source:['Эх сурвалж үүсгэх','Create New Source'],import:['JSON импортлох','Import JSON'],'import-library':['Санд бөөнөөр импортлох…','Import to Problem Library…'],'revise-library':['Original r4 шинэчлэлийг шалгах…','Review Original r4 revisions…'],library:['Бодлогын сан','Problem Library'],
 metadata:['Үндсэн мэдээлэл','Details'],statement:['Өгүүлбэр','Statement'],editorial:['Бодолт','Editorial']
};
export function mountProblemStudio(api){
 const $=id=>document.getElementById(id);
 // Add shared Studio chrome only to the mounted editor, not to the site's
 // hidden shell for other routes (which hosts Tutorial Studio separately).
 for(const [source,shared] of [['ps-header','ts-workspace-header'],['ps-brand','ts-header'],['ps-logo','ts-logo'],['ps-actions','ts-library'],['ps-file-menu','ts-file-menu'],['ps-file-actions','ts-file-actions'],['ps-tabs','ts-tabs']])
  $('admin-section').querySelector('.'+source).classList.add(shared);
 const menu=$('ps-menu'),tabsRoot=$('ps-tabs'),catalog=$('ps-catalog'),doc=$('ps-document'),panels=$('ps-panels'),dialog=$('ps-dialog'),dialogBody=$('ps-dialog-body');
 const buttons={};for(const key of ['file','save','save-as','copy','new','source','import','import-library','revise-library','library'])buttons[key]=$(key==='file'?'ps-file-label':'ps-'+key);
 const header=$('admin-section').querySelector('.ps-header'),brand=header.querySelector('.ps-brand');
 const indicator=document.createElement('span');indicator.className='ts-save-indicator ps-save-indicator';indicator.role='status';indicator.dataset.siteNoTranslate='';brand.append(indicator);
 const workspace=$('admin-section');
 const recoveries=document.createElement('div');
 recoveries.id='ps-local-recoveries';
 let draftTimer,recoveryTab;
 buttons.library.replaceChildren(uiIcon('book-open',20));
 buttons.library.dataset.siteNoTranslate='';
 const fullscreen=document.createElement('button');fullscreen.type='button';fullscreen.className='ts-icon-button ps-fullscreen';fullscreen.dataset.siteNoTranslate='';
 function syncFullscreen(){
  const active=document.fullscreenElement===workspace,name=active?siteText('Бүтэн дэлгэцээс гарах','Exit full screen'):siteText('Бүтэн дэлгэц','Full screen');
  fullscreen.title=name;fullscreen.setAttribute('aria-label',name);fullscreen.setAttribute('aria-pressed',String(active));
  fullscreen.replaceChildren(uiIcon(active?'minimize':'maximize',17));
 }
 if(document.fullscreenEnabled){
  header.querySelector('.ps-actions').append(fullscreen);
  fullscreen.onclick=async()=>{try{if(document.fullscreenElement===workspace)await document.exitFullscreen();else await workspace.requestFullscreen();}catch{ $('ps-feedback').textContent=siteText('Бүтэн дэлгэцийг нээх боломжгүй.','Could not open full screen.');}};
  document.addEventListener('fullscreenchange',syncFullscreen);syncFullscreen();
 }
 const form=$('admin-form'),legacy=$('ps-legacy'),listing=$('library'),archived=$('admin-show-archived');
 const sourceBox=$('admin-source-form').parentNode,sourceHome=sourceBox.parentNode;
 const docPanels={...api.documents,metadata:document.createElement('section')};
 // Save and archive remain wired to the original editor validation and handlers.
 const fileActions=menu.querySelector('.ps-file-actions');
 buttons['save-as'].after(studioAutosaveAction('ps-auto-save',()=>{menu.open=false;buttons.file.focus({preventScroll:true});}));
 const scopedSaves=['statement','editorial'].map(kind=>{
  const original=$('admin-save-'+kind);
  const footer=original.closest('.ps-document-actions'),feedback=footer.nextElementSibling;
  footer.hidden=true;feedback.classList.add('ps-file-feedback');
  feedback.dataset.documentKind=kind;feedback.hidden=true;
  const action=button('',()=>{menu.open=false;selectPanel(kind);original.click();});
  action.id='ps-file-save-'+kind;action.dataset.siteNoTranslate='';
  fileActions.insertBefore(action,buttons['save-as']);return {kind,original,action,feedback};
 });
 const originalArchive=$('admin-archive'),archive=button('',()=>{menu.open=false;originalArchive.click();});
 archive.id='ps-file-archive';archive.dataset.siteNoTranslate='';
 form.querySelector(':scope>.friend-actions').hidden=true;
 const divider=document.createElement('hr');fileActions.append(divider,archive);
 const meta=docPanels.metadata;
 meta.className='ps-metadata';
 for(const child of [...form.children])if(!Object.values(api.documents).includes(child)&&!child.classList.contains('admin-submit-feedback')&&!child.classList.contains('friend-actions'))meta.append(child);
 form.prepend(meta);
 const disclosures=[];
 function more(node,mn,en){
  if(!node)return;const detail=document.createElement('details'),summary=document.createElement('summary');
  detail.className='ps-metadata-disclosure';summary.dataset.siteNoTranslate='';node.before(detail);detail.append(summary,node);disclosures.push([summary,mn,en]);
  return detail;
 }
 const main=meta.querySelector('.admin-fields'),field=id=>$(id)?.closest('label');
 if(main)main.append(...['admin-title','admin-source','admin-level','admin-ref','admin-url','admin-rating','admin-rating-kind','admin-priority','admin-tags'].map(field));
 for(const select of form.querySelectorAll('.admin-fields > label > select,.ps-source-review label > select')){
  const label=select.parentElement;
  label.classList.add('ps-select-field');
  label.append(uiIcon('chevron-down',17));
 }
 field('admin-ref')?.classList.add('wide-field');field('admin-tags')?.classList.remove('wide-field');
 const sourceLink=document.createElement('a'),sourceField=$('admin-url');sourceLink.className='ps-source-link';sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';sourceLink.dataset.siteNoTranslate='';
 sourceLink.append(uiIcon('external-link'));
 field('admin-url')?.classList.add('ps-source-field');field('admin-url')?.append(sourceLink);
 function updateSourceLink(){
  try{const url=new URL(sourceField.value);if(url.protocol!=='https:')throw Error('invalid');sourceLink.href=url.href;sourceLink.hidden=false;}
  catch{sourceLink.hidden=true;sourceLink.removeAttribute('href');}
 }
 sourceField.addEventListener('input',updateSourceLink);
 function updateMetadataLabels(){
  for(const [key,mn,en] of [['admin-tags','Сэдэв','Tags'],['admin-priority','Ач холбогдол','Priority'],['admin-url','Эх бодлогын холбоос','Source problem URL']]){
   const label=field(key);if(label?.firstChild.nodeType===3){label.firstChild.nodeValue=siteText(mn,en);label.dataset.siteNoTranslate='';}
  }
  const tagInput=$('admin-tags');tagInput.title=siteText('Сэдвүүдийг таслалаар тусгаарлана','Separate tags with commas');
  sourceLink.title=siteText('Эх бодлогыг шинэ табд нээх','Open source problem in a new tab');sourceLink.setAttribute('aria-label',sourceLink.title);
  const options=[...$('admin-priority').options],labels=[['Бага','Low'],['Дунд','Medium'],['Өндөр','High']];
  options.forEach((option,index)=>option.textContent=siteText(...labels[index]));
 }
 const provenance=meta.querySelector('.admin-rating-provenance');
 if(provenance){main.after(provenance);more(provenance,'Үнэлгээний эх сурвалж ба үндэслэл','Rating source and rationale');}
 const priority=field('admin-priority-reason');if(priority){(provenance?.closest('details')||main).after(priority);more(priority,'Ач холбогдлын үндэслэл','Priority rationale');}
 const additional=document.createElement('div');additional.className='ps-metadata-additional';meta.append(additional);
 for(const node of [meta.querySelector('.admin-hints'),field('admin-lesson'),field('admin-editorial')])if(node)additional.append(node);
 if(additional.children.length)more(additional,'Нэмэлт тохиргоо','More settings');else additional.remove();
 $('admin-rating-fix').addEventListener('click',()=>{const detail=provenance?.closest('details');if(detail)detail.open=true;},true);
 form.addEventListener('invalid',event=>{const detail=event.target.closest('.ps-metadata-disclosure');if(detail)detail.open=true;},true);
 const documentInfo=document.createElement('div'),visibility=document.createElement('span'),identity=document.createElement('span'),documentTop=document.createElement('div');
 documentInfo.className='ps-document-info';visibility.className='ps-document-visibility';visibility.dataset.siteNoTranslate='';
 documentTop.className='ps-document-top';identity.className='ps-document-number';identity.dataset.siteNoTranslate='';
 const legacyId=$('admin-problem-id');legacyId.hidden=true;
 documentInfo.append(identity,visibility);documentTop.append(panels,documentInfo);doc.prepend(documentTop,...scopedSaves.map(command=>command.feedback));
 doc.append(legacyId,$('admin-backend-status'),form);
 const catalogHead=document.createElement('header'),catalogTitle=document.createElement('h2'),catalogNew=button('',()=>buttons.new.click());
 catalogHead.className='ps-library-head';catalogHead.dataset.siteNoTranslate='';
 catalogTitle.id='ps-catalog-title';catalog.setAttribute('aria-labelledby',catalogTitle.id);
 catalogHead.append(catalogTitle);
 const toggles=listing.querySelector('.catalog-toggles'),actions=document.createElement('div');
 actions.className='ps-library-head-actions';
 actions.append(toggles.querySelector('.catalog-view-switch'),catalogNew);catalogHead.append(actions);
 toggles.prepend(archived.closest('label'));
 const catalogFilters=setupCatalogFilters({siteText,onSiteLanguage});
 catalog.append(catalogHead,recoveries,listing,$('admin-catalog-status'));workspace.append(catalogFilters.dialog);
 archived.onchange=()=>api.filterChanged();
 $('admin-section').classList.add('ps-workspace');
 $('admin-section').querySelector('.ps-header').hidden=false;
 legacy.hidden=false;
 for(const child of legacy.children)child.hidden=true;
 // Keep the three existing views and their priorities, validation, and independently saved documents.
 let tabs=[],active=null,panel='metadata',shown='library',serial=0,allowed=false,requested='',savingTab=null;
 const search=$('search');
 catalog.addEventListener('keydown',event=>{
  if(event.defaultPrevented||!['ArrowDown','ArrowUp','Enter'].includes(event.key))return;
  const options=[...listing.querySelectorAll('.problem .open')].filter(button=>button.getClientRects().length&&!button.disabled);
  if(!options.length)return;
  const index=options.indexOf(event.target);
  if(event.target!==search&&index<0)return;
  if(event.key==='Enter'){if(event.target===search){event.preventDefault();options[0].click();}return;}
  event.preventDefault();options[event.key==='ArrowDown'?(index+1)%options.length:index<=0?options.length-1:index-1].focus();
 });
 const focusable='input:not([type=hidden]),select,textarea,[contenteditable=true]';
 function fieldMemory(event){
  if(!active||!(event.target instanceof HTMLElement)||!event.target.matches(focusable))return;
  const field=event.target,block=field.closest('[data-editor-block-key]'),zone=docPanels[panel];
  if(!zone?.contains(field))return;
  active.focus={panel,id:field.id,block:block?.dataset.editorBlockKey,index:[...(block||zone).querySelectorAll(focusable)].indexOf(field),
   start:field.selectionStart,end:field.selectionEnd,direction:field.selectionDirection};
 }
 for(const event of ['focusin','keyup','click','select'])form.addEventListener(event,fieldMemory);
 function restoreFocus(tab){
  const info=tab.focus,zone=info&&docPanels[info.panel];if(!zone||info.panel!==panel)return;
  const block=info.block&&zone.querySelector('[data-editor-block-key="'+CSS.escape(info.block)+'"]');
  const direct=info.id&&$(info.id),field=direct&&zone.contains(direct)?direct:(block||zone).querySelectorAll(focusable)[info.index];
  if(!field?.getClientRects().length)return;
  field.focus({preventScroll:true});
  if(info.start!=null&&typeof field.setSelectionRange==='function')field.setSelectionRange(info.start,info.end,info.direction);
 }
 const t=(key)=>siteText(...labels[key]);
 function button(name,fn){const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;b.dataset.siteNoTranslate='';return b;}
 const title=tab=>tab===active?$('admin-title').value.trim()||tab.row?.title||t('new'):tab.state?.fields['admin-title']?.trim()||tab.row?.title||t('new');
 const dirty=tab=>tab===active?api.dirty():!!tab.state?.dirty;
 function tabsPaint(){
  const focused=document.activeElement?.closest('.ts-tab')?.dataset.tab,closeFocused=document.activeElement?.classList.contains('ts-tab-close');tabsRoot.replaceChildren();tabsRoot.hidden=!tabs.length;
  for(const tab of tabs){
   const row=document.createElement('div');row.className='ts-tab'+(tab===active&&shown==='document'?' ts-tab-active':'');row.dataset.tab=tab.key;
   const name=title(tab),select=button(name,()=>activate(tab)),close=button('',()=>closeTab(tab));
   close.append(uiIcon('x',15));
   select.className='ts-tab-label';select.title=name;select.setAttribute('aria-pressed',String(tab===active&&shown==='document'));
   if(dirty(tab)){const dot=document.createElement('span');dot.className='ts-tab-dot';dot.textContent='●';dot.setAttribute('aria-label',siteText('Хадгалаагүй','Unsaved'));select.append(dot);}
   close.className='ts-tab-close';close.title=close.getAttribute('aria-label')||siteText('Хаах: ','Close: ')+name;close.setAttribute('aria-label',close.title);
   row.append(select,close);tabsRoot.append(row);
  }
  if(tabs.length){
   const newTab=button('',()=>buttons.new.click());newTab.append(uiIcon('plus'));newTab.className='ts-new-tab';newTab.disabled=buttons.new.disabled;
   newTab.title=t('new');newTab.setAttribute('aria-label',t('new'));tabsRoot.append(newTab);
  }
  const back=focused&&[...tabsRoot.querySelectorAll('.ts-tab')].find(el=>el.dataset.tab===focused);
  if(back)back.querySelector(closeFocused?'.ts-tab-close':'.ts-tab-label')?.focus({preventScroll:true});
  const visible=tabsRoot.querySelector('.ts-tab-active');
  if(visible&&tabsRoot.clientWidth){const rect=visible.getBoundingClientRect(),box=tabsRoot.getBoundingClientRect();if(rect.left<box.left)tabsRoot.scrollLeft+=rect.left-box.left;else if(rect.right>box.right)tabsRoot.scrollLeft+=rect.right-box.right;}
 }
 const compactPanelName=matchMedia('(max-width:600px)');
 function panelName(button,key){
  const label=t(key);button.setAttribute('aria-label',label);button.title=label;
  button.textContent=key==='metadata'&&compactPanelName.matches?siteText('Үндсэн','Info'):label;
 }
 compactPanelName.addEventListener('change',()=>{for(const button of panels.children)panelName(button,button.dataset.panel);});
 function panelPaint(){
  form.dataset.studioPanel=panel;
  for(const [key,element] of Object.entries(docPanels))element.hidden=key!==panel||!api.supports(key);
  for(const b of panels.children){const key=b.dataset.panel;b.hidden=!api.supports(key);panelName(b,key);b.setAttribute('aria-pressed',String(key===panel));}
  updateSourceLink();identity.hidden=!active?.row;identity.textContent=active?.row?'#'+active.row.number:'';
  visibility.dataset.visibility=active?.row?(active.row.archived?'archived':'active'):'draft';
  visibility.textContent=active?.row?(active.row.archived?siteText('Идэвхгүй','Inactive'):siteText('Идэвхтэй','Active')):siteText('Ноорог','Draft');
 }
 for(const key of Object.keys(labels).filter(key=>key in docPanels)){
  const b=button('',()=>selectPanel(key));b.dataset.panel=key;panels.append(b);
 }
 const previewDialog=document.createElement('dialog'),previewHead=document.createElement('header'),previewTitle=document.createElement('h2'),
       previewBody=document.createElement('article'),previewClose=button('',()=>previewDialog.close());
 previewClose.append(uiIcon('x'));
 previewDialog.id='ps-document-preview';previewTitle.id='ps-document-preview-title';previewDialog.setAttribute('aria-labelledby',previewTitle.id);
 previewHead.className='ps-preview-heading';previewBody.className='tutorial-content';previewHead.append(previewTitle,previewClose);previewDialog.append(previewHead,previewBody);
 $('admin-section').append(previewDialog);
 let previewRender=0,previewOpener=null;
 function previewDocument(opener){
  if(!allowed||!active||api.busy()||!['statement','editorial'].includes(panel))return;
  const target=active,kind=panel,request=++previewRender,viewer=api.account();
  previewOpener=opener;
  const valid=()=>request===previewRender&&target===active&&kind===panel&&api.account()===viewer&&allowed;
  previewTitle.textContent=siteText('Урьдчилан харах','Preview')+' · '+t(kind);
  previewClose.title=siteText('Хаах','Close');previewClose.setAttribute('aria-label',previewClose.title);
  previewBody.classList.remove('ps-preview-text-only');
  try{if(api.documentPreview(kind,previewBody,valid)){if(!previewDialog.open)previewDialog.showModal();return;}}
  catch(error){$('ps-feedback').textContent=error.message;}
  if(previewDialog.open)previewDialog.close();
 }
 previewDialog.addEventListener('close',()=>{
  previewRender++;try{window.MathJax?.typesetClear?.([previewBody]);}catch{}previewBody.replaceChildren();
  if(previewOpener?.isConnected)previewOpener.focus({preventScroll:true});else panels.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});previewOpener=null;
 });
 previewDialog.addEventListener('click',event=>{
  if(event.target!==previewDialog)return;const bounds=previewDialog.getBoundingClientRect();
  if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)previewDialog.close();
 });
 form.addEventListener('click',event=>{const opener=event.target.closest('[data-problem-preview]');if(opener)previewDocument(opener);});
 function selectPanel(key){if(previewDialog.open)previewDialog.close();panel=key;panelPaint();if(key!=='metadata')api.expand(key);if(active)active.panel=key;update();}
 function render(){catalog.hidden=listing.hidden=!allowed||shown!=='library';doc.hidden=!allowed||shown!=='document';renderNewDrafts();tabsPaint();panelPaint();update();}
 function update(){
  const busy=api.busy(),editing=!!active&&shown==='document';
  for(const key of ['save','save-as','copy'])buttons[key].disabled=!allowed||!editing||busy;
  for(const key of ['new','source','import'])buttons[key].disabled=!allowed||busy||!api.supports('new');
  buttons['revise-library'].hidden=buttons['revise-library'].disabled=!allowed||busy||!api.revisionAccess(()=>true);
  buttons['import-library'].disabled=!allowed||busy||!api.studioLibraryImportSupported();
  buttons.library.disabled=!allowed||busy;
  catalogNew.disabled=libraryNew.disabled=buttons.new.disabled;
  for(const {kind,original,action,feedback} of scopedSaves){feedback.hidden=!editing||panel!==kind;action.hidden=!editing||!active?.row||!api.supports(kind);action.disabled=busy||original.disabled;}
  archive.hidden=divider.hidden=!editing||!active?.row;archive.disabled=busy||originalArchive.disabled;
  const archived=!!active?.row?.archived;archive.dataset.danger=String(!archived);
  archive.replaceChildren(uiIcon(archived?'rotate-ccw':'archive',17),archived?siteText('Бодлогыг сэргээх','Restore problem'):siteText('Бодлогыг хасах','Archive problem'));
  const newTab=tabsRoot.querySelector('.ts-new-tab');if(newTab)newTab.disabled=buttons.new.disabled;compactPreview.disabled=!editing||busy||panel==='metadata';
  paintSave();
 }
 function paintSave(){
  const feedback=$('admin-message'),failed=active&&feedback.dataset.error==='true',pending=active&&savingTab===active;
  const state=!active||shown!=='document'?'idle':pending?'saving':failed?'error':!editorAutosaveEnabled()?(dirty(active)?'dirty-manual':'manual'):dirty(active)?active.draftStatus||'dirty':active.row?'saved':'idle';
  const label=({idle:'',saving:siteText('Хадгалж байна…','Saving…'),error:siteText('Хадгалж чадсангүй','Save unsuccessful'),dirty:siteText('Хадгалаагүй','Unsaved'),saved:siteText('Хадгалагдсан','Saved'),local:siteText('Ноорог хөтөч дээр хадгалагдсан','Draft saved in this browser'),blocked:siteText('Нооргийг хөтөч дээр хадгалж чадсангүй','Could not save the browser draft'),manual:siteText('Автомат хадгалалт унтраалттай','Autosave off'),'dirty-manual':siteText('Хадгалаагүй · Автомат хадгалалт унтраалттай','Unsaved · Autosave off')})[state];
  indicator.hidden=!label;
  if(indicator.dataset.state!==state||indicator.textContent!==label){
   indicator.dataset.state=state;indicator.textContent=label;indicator.title=label;
   if(state==='saved')indicator.prepend(uiIcon('circle-check',16));
  }
 }
 async function saveWorkspace(){if(!active||savingTab||!allowed||api.busy())return;const target=active;savingTab=target;paintSave();try{await api.save();}finally{if(savingTab===target){savingTab=null;paintSave();}}}
 const summaryFeedback=$('admin-message');new MutationObserver(paintSave).observe(summaryFeedback,{attributes:true,attributeFilter:['data-error'],childList:true,subtree:true});
 function syncURL(id){const url=problemStudioUrl(id);if(location.pathname+location.search+location.hash!==url)history.replaceState(history.state,'',url);}
 function checkpoint(tab,state){
  if(!allowed||tab.actor!==api.account()||!editorAutosaveEnabled()||!state.dirty||tab.recovery)return;
  const edits=problemDraftSnapshot(state);
  if(!edits){tab.draftStatus='blocked';return;}
  const target=problemDraftTarget(state.selected,tab.draftId);
  const saved=writeProblemDraft(tab.actor,target,tab.expected,edits);
  tab.draftStatus=saved&&!Object.values(state.docs).some(doc=>doc.stages?.size)?'local':'blocked';if(saved)tab.expected=saved.raw;
 }
 function changed(){
  clearTimeout(draftTimer);
  const tab=active;
  if(!tab||api.busy()||!dirty(tab))return;
  if(!tabsRoot.querySelector('.ts-tab-active .ts-tab-dot'))tabsPaint();
  tab.draftStatus='dirty';paintSave();
  if(editorAutosaveEnabled())draftTimer=setTimeout(()=>{
   if(active!==tab||api.busy())return;
   checkpoint(tab,api.snapshot());paintSave();
  },500);
 }
 function remember(){clearTimeout(draftTimer);if(active){active.state=api.snapshot();checkpoint(active,active.state);active.panel=panel;active.scroll=window.scrollY;}}
 function clearCheckpoint(tab){
  if(tab.recovery||!tab.expected||tab.actor!==api.account())return;
  const cleared=writeProblemDraft(tab.actor,problemDraftTarget(tab.row,tab.draftId),tab.expected,null);
  if(cleared)tab.expected=cleared.raw;
 }
 function documentReloaded(){
  if(!active)return;
  if(!dirty(active))clearCheckpoint(active);
  tabsPaint();changed();paintSave();
 }
 function showLibrary(){
  if(api.busy())return;remember();active=null;api.release();panel='metadata';shown='library';syncURL();$('ps-feedback').textContent='';render();api.filterChanged();requestAnimationFrame(()=>{window.scrollTo(0,0);$('search').focus({preventScroll:true});});
 }
 function activate(tab){
  if(!allowed||api.busy())return;
  if(active!==tab){remember();active=tab;if(tab.state)api.restore(tab.state);else api.edit(tab.row);}
  panel=tab.panel||'metadata';shown='document';syncURL(tab.row?.id);$('ps-feedback').textContent='';render();if(panel!=='metadata')api.expand(panel);
  if(tab.recovery)renderRecovery(tab);
  requestAnimationFrame(()=>{if(active===tab){window.scrollTo(0,tab.scroll||0);if(!dialog.open)restoreFocus(tab);}});
 }
 function add(row=null,state=null,open=true,recovered=null){
  let tab=row&&tabs.find(t=>t.row?.id===row.id);
  if(!tab){
   const actor=api.account(),draftId=recovered?.id.slice(4)||(!row&&crypto.randomUUID()),target=problemDraftTarget(row,draftId);
   const stored=recovered||readProblemDraft(actor,target.id);
   tab={key:'problem-'+(++serial),row,state,actor,draftId,expected:stored?.raw,recovery:stored?.edits?stored:null};tabs.push(tab);
  }
  if(open)activate(tab);
  if(state?.dirty){
   if(active===tab)changed();
   else checkpoint(tab,state);
  }
  return tab;
 }
 function closeTab(tab){
  if(api.busy())return;
  if(dirty(tab)&&!window.confirm(siteText('Энэ табын хадгалаагүй өөрчлөлтийг орхих уу?','Discard unsaved changes in this tab?')))return;
  if(dirty(tab))clearCheckpoint(tab);
  const was=tab===active,ix=tabs.indexOf(tab);tabs.splice(ix,1);
  if(was){clearTimeout(draftTimer);active=null;api.release();if(tabs.length)activate(tabs[Math.min(ix,tabs.length-1)]);else showLibrary();}
  else if(!tabs.length)showLibrary();else render();
  (tabsRoot.querySelector('.ts-tab-active .ts-tab-label')||tabsRoot.querySelector('.ts-tab-label')||buttons.library).focus({preventScroll:true});
 }
 function saved(row,{clearDraft=false}={}){
  if(!active)return;
  clearTimeout(draftTimer);
  if(clearDraft)clearCheckpoint(active);
  if(!active.row)active.expected=readProblemDraft(active.actor,problemDraftTarget(row).id)?.raw===null?null:undefined;
  active.row=row;active.state=null;active.draftStatus='dirty';
  if(clearDraft&&!active.recovery&&dirty(active))checkpoint(active,api.snapshot());
  syncURL(row.id);tabsPaint();paintSave();panelPaint();
 }
 function resolveRequest(rows){
  libraryRows=rows;if(librarySheet.open)drawLibrarySheet();
  if(!requested)return;
  const row=rows.find(p=>p.id===requested);requested='';if(row)add(row);else $('ps-feedback').textContent=siteText('Засах бодлого олдсонгүй.','The problem to edit was not found.');
 }
 function access(value){
  allowed=value;
  if(!value){clearTimeout(draftTimer);tabs=[];active=null;shown='library';requested=new URLSearchParams(location.search).get('edit')||'';api.release();if(dialog.open)dialog.close();if(librarySheet.open)librarySheet.close();if(previewDialog.open)previewDialog.close();libraryRows=[];}
  render();
 }
 const compactPreview=button('',()=>previewDocument(compactPreview));
 compactPreview.className='ps-mobile-preview';compactPreview.setAttribute('aria-haspopup','dialog');
 compactPreview.append(uiIcon('eye',17));
 header.querySelector('.ps-actions').append(compactPreview);
 const compactTheme=button('',()=>{menu.open=false;$('theme-toggle')?.click();buttons.file.focus({preventScroll:true});});
 compactTheme.className='ps-mobile-file-action';fileActions.append(compactTheme);
 const librarySheet=document.createElement('dialog'),libraryHeader=document.createElement('header'),libraryTitle=document.createElement('h2'),
       librarySearch=document.createElement('input'),librarySearchWrap=document.createElement('label'),libraryScopes=document.createElement('fieldset'),
       libraryMeta=document.createElement('div'),libraryCount=document.createElement('p'),libraryList=document.createElement('ul');
 librarySheet.id='ps-library-sheet';librarySheet.className='studio-ref-library';librarySheet.dataset.siteNoTranslate='';
 libraryTitle.id='ps-library-sheet-title';librarySheet.setAttribute('aria-labelledby',libraryTitle.id);
 librarySearch.type='search';librarySearch.maxLength=160;librarySearchWrap.className='studio-ref-search';
 librarySearchWrap.append(uiIcon('search'),librarySearch);libraryScopes.className='studio-ref-filter';libraryMeta.className='studio-ref-meta';libraryCount.role='status';
 const libraryClose=button('',()=>librarySheet.close()),libraryNew=button('',()=>{librarySheet.close();buttons.new.click();}),
       libraryAdvanced=button('',()=>{librarySheet.close();showLibrary();requestAnimationFrame(()=>catalogFilters.open());});
 libraryNew.className='studio-ref-new';libraryAdvanced.className='studio-ref-sort';
 libraryClose.append(uiIcon('x'));libraryAdvanced.append(uiIcon('arrow-down-wide-narrow'));
 libraryHeader.append(libraryTitle,libraryClose);libraryMeta.append(libraryCount,libraryAdvanced);
 librarySheet.append(libraryHeader,librarySearchWrap,libraryScopes,libraryMeta,libraryList,libraryNew);
 $('admin-section').append(librarySheet);
 let libraryRows=[],libraryScope='all',libraryLimit=80;
 const scopes={all:['Бүгд','All'],active:['Идэвхтэй','Active'],archived:['Идэвхгүй','Inactive']};
 for(const key of Object.keys(scopes)){const scope=button('',()=>{libraryScope=key;libraryLimit=80;updateLibraryLabels();drawLibrarySheet();});scope.dataset.scope=key;libraryScopes.append(scope);}
 function updateLibraryLabels(){
  catalogTitle.textContent=t('library');const newText=siteText('Шинэ бодлого','New problem');
  const newLabel=document.createElement('span');newLabel.className='ps-new-label';newLabel.textContent=newText;
  catalogNew.replaceChildren(uiIcon('plus'),newLabel);catalogNew.title=newText;
  search.dataset.siteNoTranslate='';search.placeholder=siteText('Нэр, ID, шошго…','Name, ID, tag…');
  libraryTitle.textContent=t('library');libraryClose.title=siteText('Хаах','Close');libraryClose.setAttribute('aria-label',libraryClose.title);
  librarySearch.placeholder=siteText('Нэр эсвэл ID-аар хайх…','Search by name or ID…');librarySearch.setAttribute('aria-label',librarySearch.placeholder);
  libraryScopes.setAttribute('aria-label',siteText('Бодлогын төлөв','Problem visibility'));
  libraryNew.textContent=siteText('+ Шинэ бодлого','+ New problem');libraryNew.disabled=buttons.new.disabled;
  libraryAdvanced.title=siteText('Дэлгэрэнгүй шүүлтүүр ба эрэмбэ','Advanced filters and sorting');libraryAdvanced.setAttribute('aria-label',libraryAdvanced.title);
  for(const filter of libraryScopes.children){filter.textContent=siteText(...scopes[filter.dataset.scope]);filter.setAttribute('aria-pressed',String(filter.dataset.scope===libraryScope));}
 }
 function drawLibrarySheet({scroll=0}={}){
  if(!librarySheet.open)return;
  const words=librarySearch.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const rows=libraryRows.filter(row=>{
   if(libraryScope!=='all'&&!!row.archived!==(libraryScope==='archived'))return false;
   const hay=[row.title,row.id,row.number,row.ref,row.source,...(row.tags||[])].join(' ').toLocaleLowerCase();
   return words.every(word=>hay.includes(word.replace(/^#/,'')));
  });
  libraryCount.textContent=rows.length.toLocaleString()+' '+siteText('бодлого',rows.length===1?'problem':'problems');
  libraryList.replaceChildren(...rows.slice(0,libraryLimit).map(row=>{
   const li=document.createElement('li'),item=button('',()=>{librarySheet.close();add(row);});item.className='studio-ref-row';
   if(active?.row?.id===row.id)item.setAttribute('aria-current','true');
   const span=(text,cls)=>{const part=document.createElement('span');part.textContent=text;part.className=cls;return part;};
   const identity=span('','studio-ref-identity'),title=document.createElement('strong'),metadata=document.createElement('small');
   title.textContent=row.title;metadata.textContent=['#'+row.number,row.source,row.ref].filter(Boolean).join(' · ');identity.append(title,metadata);item.append(identity);
   if(Number(row.rating)>0)item.append(span((row.ratingKind==='estimated'?'≈ ':'')+row.rating,'ps-library-rating'));
   item.append(span(siteText(...scopes[row.archived?'archived':'active']),row.archived?'ps-library-inactive':'ps-library-active'));
   li.append(item,rowMenu(row));return li;
  }));
  if(!rows.length){const empty=document.createElement('li');empty.className='studio-ref-empty';empty.textContent=libraryRows.length?siteText('Хайлтад таарах бодлого алга.','No problems match your search.'):siteText('Бодлогын сан хоосон байна.','The problem library is empty.');libraryList.append(empty);}
  if(rows.length>libraryLimit){const more=document.createElement('li');more.append(button(siteText('Цааш харах','Show more'),()=>{const pos=libraryList.scrollTop;libraryLimit+=80;drawLibrarySheet({scroll:pos});}));libraryList.append(more);}
  libraryList.scrollTop=scroll;
 }
 function openLibrarySheet(){
  if(!allowed||api.busy()||librarySheet.open||dialog.open)return;
  updateLibraryLabels();libraryLimit=80;librarySheet.showModal();drawLibrarySheet();librarySearch.focus();
 }
 librarySearch.oninput=()=>{libraryLimit=80;drawLibrarySheet();};
 librarySheet.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.target.closest('.studio-row-actions'))return;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();librarySheet.close();return;}
  if(event.target!==librarySearch&&!libraryList.contains(event.target))return;
  const items=[...libraryList.querySelectorAll('li > button')];if(!items.length)return;
  const index=items.indexOf(event.target);
  if(event.target===librarySearch&&event.key==='Enter'){event.preventDefault();items[0].click();}
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();items[event.key==='ArrowDown'?(index+1)%items.length:index<=0?items.length-1:index-1].focus();}
 });
 librarySheet.addEventListener('click',event=>{if(event.target!==librarySheet)return;const rect=librarySheet.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)librarySheet.close();});
 buttons.library.setAttribute('aria-haspopup','dialog');buttons.library.setAttribute('aria-controls',librarySheet.id);
 function modal(heading,...nodes){
  $('ps-dialog-title').textContent=heading;dialogBody.replaceChildren(...nodes);dialog.showModal();
 }
 function renderNewDrafts(){
  recoveries.replaceChildren();recoveries.hidden=true;
  if(!allowed||shown!=='library')return;
  const drafts=newProblemDrafts(api.account()).filter(draft=>!tabs.some(tab=>tab.draftId===draft.id.slice(4)));
  for(const draft of drafts){
   const name=draft.edits.fields['admin-title']||t('new');
   recoveries.append(button(siteText('Ноорог сэргээх','Recover draft')+' · '+name,()=>add(null,null,true,draft)));
  }
  recoveries.hidden=!drafts.length;
 }
 function renderRecovery(tab){
  const draft=tab.recovery,matched=problemDraftMatches(draft,tab.row);
  const note=document.createElement('p'),actions=document.createElement('div');
  note.textContent=matched?siteText('Энэ хөтөч дээр хадгалагдсан нийтлээгүй засвар байна.','This browser has unpublished edits for this problem.'):
   siteText('Бодлогын хувилбар өөрчлөгдсөн. Нооргийг JSON файлаар татаж, засвараа харьцуулна уу.','The published revision changed. Download the draft JSON to review your edits.');
  const restore=button(siteText('Ноорог сэргээх','Restore draft'),()=>{
   if(active!==tab||tab.actor!==api.account())return;
   if(matched){api.restoreDraft(draft.edits);tab.recovery=null;tab.draftStatus='local';tabsPaint();paintSave();dialog.close();}
   else{
    const url=URL.createObjectURL(new Blob([JSON.stringify(draft.edits,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='problem-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   }
  });
  if(!matched)restore.textContent=siteText('Ноорог татах','Download draft');
  const discard=button(siteText('Ноорог устгах','Discard draft'),()=>{
   if(active!==tab||tab.actor!==api.account())return;
   const cleared=writeProblemDraft(tab.actor,problemDraftTarget(tab.row,tab.draftId),draft.raw,null);
   if(cleared){tab.expected=cleared.raw;tab.recovery=null;dialog.close();}
   else note.textContent=siteText('Ноорог өөрчлөгдсөн. Дахин нээнэ үү.','The draft changed. Reopen the editor to review it.');
  });
  actions.className='ps-name-actions';restore.classList.add('primary');actions.append(discard,restore);
  recoveryTab=tab;
  modal(siteText('Хөтчийн ноорог','Browser draft'),note,actions);
 }
 let libraryImportSaving=false;
 const libraryOperationSaving=()=>libraryImportSaving||!!dialog.querySelector('#ps-library-import-form[data-revision-saving]');
 dialog.addEventListener('cancel',event=>{if(libraryOperationSaving())event.preventDefault();});
 $('ps-dialog-close').replaceChildren(uiIcon('x'));$('ps-dialog-close').onclick=()=>{if(!libraryOperationSaving())dialog.close();};
 let dialogReturn=buttons.file;
 dialog.addEventListener('close',()=>{
  sourceHome.append(sourceBox);if(dialog.open)return;
  if(recoveryTab){recoveryTab.recovery=null;recoveryTab=null;}
  dialogBody.replaceChildren();
  dialogReturn?.focus({preventScroll:true});dialogReturn=buttons.file;
 });
 function rowMenu(row){
  const actions=createRowMenu({
   label:siteText('Үйлдлүүд','Actions')+' · #'+row.number+' · '+row.title,
   disabled:!allowed||api.busy(),
   actions:[
    {label:siteText('Нээх','Open'),icon:'info',onSelect:()=>{
     if(!allowed||api.busy()||!libraryRows.includes(row))return;
     librarySheet.close();add(row);
    }},
    {label:siteText('Нэр өөрчлөх','Rename'),icon:'pen-line',disabled:row.archived||!api.supports('new'),onSelect:()=>nameDialog(row,actions,false)},
    {label:siteText('Ноорог хуулбар үүсгэх','Duplicate as draft'),icon:'copy',disabled:row.archived||!api.supports('new'),onSelect:()=>nameDialog(row,actions,true)},
    {label:siteText('Бодлогыг шинэ табд нээх','View problem in new tab'),icon:'external-link',disabled:row.archived,href:problemSharePath(row.id),target:'_blank'}
   ]
  });
  actions.dataset.siteNoTranslate='';
  return actions;
 }
 function nameDialog(row,actions,copy){
  const actor=api.account();
  const available=()=>allowed&&actor&&actor===api.account()&&!api.busy()&&api.supports('new')&&!row.archived&&libraryRows.includes(row);
  if(!available()||dialog.open)return;
  const existing=tabs.find(tab=>tab.row?.id===row.id),original=!copy&&existing?title(existing):row.title;
  const editor=document.createElement('form'),info=document.createElement('div'),identity=document.createElement('div'),
        heading=document.createElement('strong'),detail=document.createElement('small'),label=document.createElement('label'),
        input=document.createElement('input'),error=document.createElement('p'),note=document.createElement('p'),footer=document.createElement('div');
  editor.className='ps-name-form';editor.dataset.siteNoTranslate='';info.className='ps-name-info';
  heading.textContent=original;detail.textContent='#'+row.number+' · '+row.source+' · '+siteText(...scopes.active);
  identity.append(heading,detail);info.append(uiIcon('file-code'),identity);
  input.type='text';input.required=true;input.maxLength=$('admin-title').maxLength;input.autocomplete='off';
  input.value=copy?original.slice(0,input.maxLength-10)+siteText(' — хуулбар',' — copy'):original;
  label.append(siteText('Бодлогын нэр','Problem name'),input);
  error.role='alert';error.id='ps-name-error';note.id='ps-name-note';
  input.setAttribute('aria-describedby',error.id+' '+note.id);
  note.textContent=copy?
   siteText('Хадгалсан хувилбараас ноорог үүсгэнэ. Хадгалахын өмнө эх бодлогын шинэ ID болон холбоосыг оруулна уу.','Copy the saved version into an unsaved draft. Enter a new source ID and URL before saving.'):
   siteText('Шинэ нэрийг үндсэн мэдээлэлд шалгаад хадгална уу. Бодлогын ID өөрчлөгдөхгүй.','Review the new name in Details and save there. The problem ID stays the same.');
  const cancel=button(siteText('Цуцлах','Cancel'),()=>dialog.close()),apply=document.createElement('button');
  apply.type='submit';apply.className='primary';
  apply.textContent=copy?siteText('Ноорог үүсгэх','Create draft'):siteText('Хянах','Review');
  footer.className='ps-name-actions';footer.append(cancel,apply);editor.append(info,label,error,note,footer);
  const norm=value=>value.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
  function validate(){
   const value=norm(input.value);
   const taken=libraryRows.some(p=>(copy||p.id!==row.id)&&norm(p.title)===value)
     ||tabs.some(tab=>(copy||tab!==existing)&&norm(title(tab))===value);
   error.textContent=!value?siteText('Нэр оруулна уу.','Enter a name.'):taken?siteText('Энэ нэрийг ашиглаж байна.','This name is already in use.'):'';
   input.setAttribute('aria-invalid',String(!!error.textContent));
   apply.disabled=!!error.textContent||input.value.trim()===original;
  }
  input.oninput=validate;
  editor.onsubmit=async event=>{
   event.preventDefault();if(apply.disabled||!available())return;
   const value=input.value.trim();
   apply.disabled=input.readOnly=true;
   let draft=null;
   if(copy){
    try{draft=await api.copyLibraryDraft(row);}catch{/* Show one localized, non-sensitive read error below. */}
    if(!dialog.open||!editor.isConnected)return;
    if(!draft||!available()){
     error.textContent=siteText('Эх хувилбарыг бүрэн уншиж чадсангүй. Санг шинэчлээд дахин оролдоно уу.','Unable to load the complete saved version. Refresh the library and try again.');
     input.readOnly=false;apply.disabled=!available();return;
    }
    draft.fields['admin-title']=value;
   }
   dialogReturn=null;dialog.close();librarySheet.close();
   const tab=copy?add(null,draft):add(row);
   selectPanel('metadata');
   if(!copy){
    $('admin-title').value=value;
    $('admin-title').dispatchEvent(new Event('input',{bubbles:true}));
   }
   requestAnimationFrame(()=>{if(active===tab)$(copy?'admin-ref':'admin-title').focus();});
  };
  dialogReturn=actions.querySelector('.studio-row-trigger');
  modal(copy?siteText('Ноорог хуулбар үүсгэх','Duplicate as draft'):siteText('Нэр өөрчлөх','Rename'),editor);
  validate();input.focus();input.select();
 }
 const command=(key,fn)=>buttons[key].onclick=()=>{menu.open=false;fn();};
 command('library',openLibrarySheet);command('new',()=>add());
 command('save',()=>void saveWorkspace());
 command('source',()=>modal(t('source'),sourceBox));
 command('import',()=>{
  const label=document.createElement('label'),file=document.createElement('input'),status=document.createElement('p'),help=document.createElement('p');
  help.textContent=siteText('JSON файл ноорог табуудаар нээгдэнэ. Хадгалах нь зөвхөн идэвхтэй табд үйлчилнэ. Бөөнөөр нийтлэх бол Файл → Санд бөөнөөр импортлох…-ыг сонгоно уу.','JSON opens in draft tabs. Save only saves the active tab. For a batch, choose File → Import to Problem Library….');
  label.textContent=siteText('JSON файл','JSON file');file.type='file';file.accept='.json,application/json';label.append(file);status.setAttribute('role','status');
  const account=api.account();let generation=0;file.onchange=async()=>{
   const chosen=file.files[0],turn=++generation;if(!chosen)return;
   try{
    if(chosen.size>2097152)throw Error(siteText('JSON файл 2 MB хүртэл байна.','JSON files must be at most 2 MB.'));
    const raw=JSON.parse((await chosen.text()).replace(/^\uFEFF/,''));if(!dialog.open||!file.isConnected||turn!==generation||!allowed||account!==api.account())return;
    const drafts=api.importDrafts(raw),first=add(null,drafts[0],false);for(const draft of drafts.slice(1))add(null,draft,false);
    dialog.close();activate(first);
   }catch(error){if(turn===generation)status.textContent=error.message;}
  };
  modal(t('import'),help,label,status);
 });
 command('revise-library',async()=>{
  const account=api.account();
  if(!allowed||!api.revisionAccess(()=>true))return;
  try{
   const {revisionDialog}=await import('./problem-library-revision.js?v=1');
   if(!allowed||api.account()!==account||dialog.open)return;
   const form=document.createElement('form');form.id='ps-library-import-form';
   const access=api.revisionAccess(()=>dialog.open&&form.isConnected&&allowed);
   if(!access)return;
   revisionDialog(access,form);modal(t('revise-library'),form);
  }catch{
   if(allowed&&api.account()===account)$('ps-feedback').textContent=siteText('r4 шинэчлэлийн хэрэгсэл ачаалагдсангүй.','Could not load the r4 revision tool.');
  }
 });
 command('import-library',()=>{
  const form=document.createElement('form'),label=document.createElement('label'),file=document.createElement('input');
  const help=document.createElement('p'),status=document.createElement('p'),preview=document.createElement('ol'),submit=document.createElement('button');
  form.id='ps-library-import-form';preview.id='ps-library-import-preview';status.id='ps-library-import-status';
  preview.tabIndex=0;preview.setAttribute('aria-label',siteText('Импортлох бодлогууд','Problems to import'));
  help.textContent=siteText('Файлыг шалгаад жагсаалтыг баталгаажуулсны дараа бүх бодлогыг нэг дор санд нэмнэ. Нээлттэй таб болон ноорог хэвээр үлдэнэ.','Review the list, then confirm to add the whole batch to the library. Open tabs and drafts are preserved.');
  label.textContent=siteText('JSON файл','JSON file');file.type='file';file.accept='.json,application/json';label.append(file);
  status.setAttribute('role','status');submit.type='submit';submit.className='primary';submit.disabled=true;
  submit.textContent=siteText('Баталгаажуулж санд нэмэх','Confirm and add to library');
  form.append(help,label,status,preview,submit);modal(t('import-library'),form);
  const actor=api.account(),close=$('ps-dialog-close');let generation=0,list=null;
  const current=()=>dialog.open&&form.isConnected&&allowed&&actor===api.account();
  file.onchange=async()=>{
   const turn=++generation,chosen=file.files[0];list=null;submit.disabled=true;preview.replaceChildren();status.textContent='';
   if(!chosen)return;
   const valid=()=>current()&&turn===generation;
   status.textContent=siteText('Шалгаж байна…','Checking file…');
   try{
    const result=await api.previewStudioLibraryImport(chosen,valid);
    if(!result||!valid())return;
    list=result;
    preview.replaceChildren(...list.map(p=>{const row=document.createElement('li');row.textContent=p.title+' · '+p.source+' · '+p.ref+' · '+p.rating;return row;}));
    const summary=[...new Set(list.map(p=>p.source))].join(', ');
    status.textContent=siteText(list.length+' бодлого · '+summary,list.length+' problems · '+summary);
    submit.disabled=false;
   }catch(error){if(valid())status.textContent=error.message;}
  };
  form.onsubmit=async event=>{
   event.preventDefault();if(!current()||!list||libraryImportSaving||api.busy())return;
   libraryImportSaving=true;file.disabled=submit.disabled=close.disabled=true;
   status.textContent=siteText('Санд нэмж байна…','Adding to library…');
   try{
    const saved=await api.commitStudioLibraryImport(list,current);
    if(saved&&current())status.textContent=siteText(saved.length+' бодлого санд нэмэгдлээ.',saved.length+' problems added to the library.');
   }catch(error){if(current())status.textContent=siteText('Импорт баталгаажаагүй. Дахин оролдохын өмнө бодлогын санг шалгана уу. ','Import not confirmed. Check the library before retrying. ')+accountError(error);}
   finally{
    libraryImportSaving=false;close.disabled=false;
    if(current()){list=null;file.value='';file.disabled=false;preview.replaceChildren();}
   }
  };
 });
 command('save-as',()=>{
  const exportForm=document.createElement('form'),label=document.createElement('label'),input=document.createElement('input'),submit=document.createElement('button'),status=document.createElement('p');
  label.textContent=siteText('JSON файлын нэр','JSON file name');input.required=true;input.maxLength=120;input.value=title(active).replace(/[\\/:*?"<>|]/g,'-')+'.json';
  label.append(input);submit.textContent=siteText('JSON татах','Download JSON');submit.type='submit';status.setAttribute('role','status');exportForm.append(label,submit,status);
  exportForm.onsubmit=e=>{e.preventDefault();try{
   const name=input.value.trim().replace(/[\\/:*?"<>|]/g,'-');if(!name)throw Error(siteText('Файлын нэр оруулна уу.','Enter a file name.'));
   const exported=api.exportDraft(),url=URL.createObjectURL(new Blob([JSON.stringify(exported,null,2)],{type:'application/json'})),a=document.createElement('a');
   a.href=url;a.download=/\.json$/i.test(name)?name:name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);dialog.close();
  }catch(error){status.textContent=error.message;}};
  modal(t('save-as'),exportForm);
 });
 command('copy',()=>{try{
  add(null,api.copyDraft());$('ps-feedback').textContent=siteText('Хуулбар ноорог нээгдлээ. Шинэ бодлогын ID, холбоосыг оруулаад хадгална уу.','Copy opened as a draft. Enter a distinct source problem ID and URL before saving.');
 }catch(error){$('ps-feedback').textContent=error.message;}});
 function language(){
  const icons={save:'save','save-as':'file-down',copy:'copy',new:'file-plus',source:'folder-open',import:'file-up','import-library':'file-up','revise-library':'file-up'};
  for(const [key,icon] of Object.entries(icons))buttons[key].replaceChildren(uiIcon(icon,17),t(key));
  for(const {kind,action} of scopedSaves)action.replaceChildren(uiIcon('save',17),kind==='statement'?siteText('Өгүүлбэр хадгалах','Save statement'):siteText('Бодолт хадгалах','Save editorial'));
  compactPreview.title=siteText('Ноорог урьдчилан харах','Preview draft');compactPreview.setAttribute('aria-label',compactPreview.title);
  compactTheme.replaceChildren(uiIcon('sun',17),siteText('Өнгөний горим солих','Change appearance'));
  buttons.file.setAttribute('aria-label',t('file'));buttons.file.title=t('file');buttons.file.dataset.siteNoTranslate='';buttons.file.replaceChildren(uiIcon('file-text',20));
  buttons.library.title=t('library');buttons.library.setAttribute('aria-label',t('library'));
  updateMetadataLabels();updateLibraryLabels();drawLibrarySheet();if(previewDialog.open)previewDocument(previewOpener);
  for(const [summary,mn,en] of disclosures)summary.textContent=siteText(mn,en);syncFullscreen();paintSave();renderNewDrafts();
  $('ps-dialog-close').setAttribute('aria-label',siteText('Хаах','Close'));panels.setAttribute('aria-label',siteText('Засварлах хэсгүүд','Editor sections'));tabsRoot.setAttribute('aria-label',siteText('Нээлттэй бодлогууд','Open problems'));tabsPaint();panelPaint();
 }
 $('admin-title').addEventListener('input',tabsPaint);
 form.addEventListener('input',changed);form.addEventListener('change',changed);
 onEditorAutosaveChange(enabled=>{
  if(enabled)for(const tab of tabs)if(tab!==active&&tab.state?.dirty)checkpoint(tab,tab.state);
  changed();paintSave();
 });
 document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&dialog.open&&libraryOperationSaving()){e.preventDefault();return;}
  if(document.body.dataset.sitePage!=='admin-section'||!allowed)return;
  if(e.key==='Escape'&&menu.open){menu.open=false;buttons.file.focus();return;}
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='s'&&!dialog.open&&!librarySheet.open&&!previewDialog.open&&active&&shown==='document'){e.preventDefault();if(!api.busy())void saveWorkspace();}
 });
 window.addEventListener('beforeunload',e=>{if(active&&dirty(active)&&!api.busy())checkpoint(active,api.snapshot());if(tabs.some(dirty)){e.preventDefault();e.returnValue='';}});
 onSiteLanguage(language);language();access(false);
 return{access,add,changed,documentReloaded,rowMenu,resolveRequest,saved,selectPanel,update,tabsPaint,shown:()=>shown};
}
