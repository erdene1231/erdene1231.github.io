import {onSiteLanguage,siteText} from './site-i18n.js?v=165';

export const problemStudioUrl=(id='')=>'/?'+new URLSearchParams({studio:'problem',...(id?{edit:id}:{})})+'#admin-section';
export const isProblemStudio=()=>new URLSearchParams(location.search).get('studio')==='problem';

const labels={
 file:['Файл','File'],save:['Хадгалах','Save'],'save-as':['Өөр нэрээр хадгалах…','Save As…'],
 copy:['Шинэ бодлого болгон хадгалах…','Save As New…'],new:['Шинэ бодлого үүсгэх','Create New Problem'],
 source:['Эх сурвалж үүсгэх','Create New Source'],import:['JSON импортлох','Import JSON'],library:['Бодлогын сан','Problem Library'],
 metadata:['Үндсэн мэдээлэл','Details'],statement:['Өгүүлбэр','Statement'],editorial:['Бодолт','Editorial']
};
export function mountProblemStudio(api){
 const $=id=>document.getElementById(id);
 // Add shared Studio chrome only to the mounted editor, not to the site's
 // hidden shell for other routes (which hosts Tutorial Studio separately).
 for(const [source,shared] of [['ps-header','ts-workspace-header'],['ps-brand','ts-header'],['ps-logo','ts-logo'],['ps-actions','ts-library'],['ps-file-menu','ts-file-menu'],['ps-file-actions','ts-file-actions'],['ps-tabs','ts-tabs']])
  $('admin-section').querySelector('.'+source).classList.add(shared);
 const menu=$('ps-menu'),tabsRoot=$('ps-tabs'),catalog=$('ps-catalog'),doc=$('ps-document'),panels=$('ps-panels'),dialog=$('ps-dialog'),dialogBody=$('ps-dialog-body');
 const buttons={};for(const key of ['file','save','save-as','copy','new','source','import','library'])buttons[key]=$(key==='file'?'ps-file-label':'ps-'+key);
 const header=$('admin-section').querySelector('.ps-header'),brand=header.querySelector('.ps-brand');
 const indicator=document.createElement('span');indicator.className='ts-save-indicator ps-save-indicator';indicator.role='status';indicator.dataset.siteNoTranslate='';brand.append(indicator);
 const workspace=$('admin-section');
 const libraryLabel=document.createElement('span');libraryLabel.className='ps-library-label';
 buttons.library.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6v14M3 5c4-1 6 0 9 2 3-2 5-3 9-2v13c-4-1-6 0-9 2-3-2-5-3-9-2Z"/></svg>';
 buttons.library.append(libraryLabel);
 buttons.library.dataset.siteNoTranslate='';
 const fullscreen=document.createElement('button');fullscreen.type='button';fullscreen.className='ts-icon-button ps-fullscreen';fullscreen.dataset.siteNoTranslate='';
 function syncFullscreen(){
  const active=document.fullscreenElement===workspace,name=active?siteText('Бүтэн дэлгэцээс гарах','Exit full screen'):siteText('Бүтэн дэлгэц','Full screen');
  fullscreen.title=name;fullscreen.setAttribute('aria-label',name);fullscreen.setAttribute('aria-pressed',String(active));
  fullscreen.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(active?'M9 3v6H3m12-6v6h6M3 15h6v6m12-6h-6v6':'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6')+'"/></svg>';
 }
 if(document.fullscreenEnabled){
  header.querySelector('.ps-actions').append(fullscreen);
  fullscreen.onclick=async()=>{try{if(document.fullscreenElement===workspace)await document.exitFullscreen();else await workspace.requestFullscreen();}catch{ $('ps-feedback').textContent=siteText('Бүтэн дэлгэцийг нээх боломжгүй.','Could not open full screen.');}};
  document.addEventListener('fullscreenchange',syncFullscreen);syncFullscreen();
 }
 const form=$('admin-form'),legacy=$('ps-legacy'),listing=$('library'),archived=$('admin-show-archived');
 const sourceBox=$('admin-source-form').parentNode,sourceHome=sourceBox.parentNode;
 const docPanels={...api.documents,metadata:document.createElement('section')};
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
 field('admin-ref')?.classList.add('wide-field');field('admin-tags')?.classList.remove('wide-field');
 const sourceLink=document.createElement('a'),sourceField=$('admin-url');sourceLink.className='ps-source-link';sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';sourceLink.dataset.siteNoTranslate='';
 sourceLink.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M13 5h6v6m0-6-9 9m7 0v5H5V7h5"/></svg>';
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
 documentInfo.append(identity,visibility);documentTop.append(panels,documentInfo);doc.prepend(documentTop);
 doc.append(legacyId,$('admin-backend-status'),form);
 catalog.append(archived.closest('label'),$('admin-catalog-status'),listing);archived.onchange=()=>api.filterChanged();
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
 const button=(name,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;b.dataset.siteNoTranslate='';return b;};
 const title=tab=>tab===active?$('admin-title').value.trim()||tab.row?.title||t('new'):tab.state?.fields['admin-title']?.trim()||tab.row?.title||t('new');
 const dirty=tab=>tab===active?api.dirty():!!tab.state?.dirty;
 function tabsPaint(){
  const focused=document.activeElement?.closest('.ts-tab')?.dataset.tab,closeFocused=document.activeElement?.classList.contains('ts-tab-close');tabsRoot.replaceChildren();tabsRoot.hidden=!tabs.length;
  for(const tab of tabs){
   const row=document.createElement('div');row.className='ts-tab'+(tab===active&&shown==='document'?' ts-tab-active':'');row.dataset.tab=tab.key;
   const name=title(tab),select=button(name,()=>activate(tab)),close=button('×',()=>closeTab(tab));
   select.className='ts-tab-label';select.title=name;select.setAttribute('aria-pressed',String(tab===active&&shown==='document'));
   if(dirty(tab)){const dot=document.createElement('span');dot.className='ts-tab-dot';dot.textContent='●';dot.setAttribute('aria-label',siteText('Хадгалаагүй','Unsaved'));select.append(dot);}
   close.className='ts-tab-close';close.title=close.getAttribute('aria-label')||siteText('Хаах: ','Close: ')+name;close.setAttribute('aria-label',close.title);
   row.append(select,close);tabsRoot.append(row);
  }
  if(tabs.length){
   const newTab=button('+',()=>buttons.new.click());newTab.className='ts-new-tab';newTab.disabled=buttons.new.disabled;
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
       previewBody=document.createElement('article'),previewClose=button('×',()=>previewDialog.close());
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
 function render(){catalog.hidden=listing.hidden=!allowed||shown!=='library';doc.hidden=!allowed||shown!=='document';tabsPaint();panelPaint();update();}
 function update(){
  const busy=api.busy(),editing=!!active&&shown==='document';
  for(const key of ['save','save-as','copy'])buttons[key].disabled=!allowed||!editing||busy;
  for(const key of ['new','source','import'])buttons[key].disabled=!allowed||busy||!api.supports('new');
  buttons.library.disabled=!allowed||busy;
  const newTab=tabsRoot.querySelector('.ts-new-tab');if(newTab)newTab.disabled=buttons.new.disabled;compactLibrary.disabled=buttons.library.disabled;compactPreview.disabled=!editing||busy||panel==='metadata';
  paintSave();
 }
 function paintSave(){
  const feedback=$('admin-message'),failed=active&&feedback.dataset.error==='true',pending=active&&savingTab===active;
  const state=!active||shown!=='document'?'idle':pending?'saving':failed?'error':dirty(active)?'dirty':active.row?'saved':'idle';
  const label=({idle:'',saving:siteText('Хадгалж байна…','Saving…'),error:siteText('Хадгалж чадсангүй','Save unsuccessful'),dirty:siteText('Хадгалаагүй','Unsaved'),saved:siteText('Хадгалагдсан','Saved')})[state];
  indicator.hidden=!label;
  if(indicator.dataset.state!==state||indicator.textContent!==label){indicator.dataset.state=state;indicator.textContent=label;indicator.title=label;}
 }
 async function saveWorkspace(){if(!active||savingTab||!allowed||api.busy())return;const target=active;savingTab=target;paintSave();try{await api.save();}finally{if(savingTab===target){savingTab=null;paintSave();}}}
 const summaryFeedback=$('admin-message');new MutationObserver(paintSave).observe(summaryFeedback,{attributes:true,attributeFilter:['data-error'],childList:true,subtree:true});
 function syncURL(id){const url=problemStudioUrl(id);if(location.pathname+location.search+location.hash!==url)history.replaceState(history.state,'',url);}
 function remember(){if(active){active.state=api.snapshot();active.panel=panel;active.scroll=window.scrollY;}}
 function showLibrary(){
  if(api.busy())return;remember();active=null;api.release();panel='metadata';shown='library';syncURL();$('ps-feedback').textContent='';render();api.filterChanged();requestAnimationFrame(()=>{window.scrollTo(0,0);$('search').focus({preventScroll:true});});
 }
 function activate(tab){
  if(!allowed||api.busy())return;
  if(active!==tab){remember();active=tab;if(tab.state)api.restore(tab.state);else api.edit(tab.row);}
  panel=tab.panel||'metadata';shown='document';syncURL(tab.row?.id);$('ps-feedback').textContent='';render();if(panel!=='metadata')api.expand(panel);
  requestAnimationFrame(()=>{if(active===tab){window.scrollTo(0,tab.scroll||0);restoreFocus(tab);}});
 }
 function add(row=null,state=null,open=true){
  let tab=row&&tabs.find(t=>t.row?.id===row.id);
  if(!tab){tab={key:'problem-'+(++serial),row,state};tabs.push(tab);}
  if(open)activate(tab);return tab;
 }
 function closeTab(tab){
  if(api.busy())return;
  if(dirty(tab)&&!window.confirm(siteText('Энэ табын хадгалаагүй өөрчлөлтийг орхих уу?','Discard unsaved changes in this tab?')))return;
  const was=tab===active,ix=tabs.indexOf(tab);tabs.splice(ix,1);
  if(was){active=null;api.release();if(tabs.length)activate(tabs[Math.min(ix,tabs.length-1)]);else showLibrary();}
  else if(!tabs.length)showLibrary();else render();
  (tabsRoot.querySelector('.ts-tab-active .ts-tab-label')||tabsRoot.querySelector('.ts-tab-label')||buttons.library).focus({preventScroll:true});
 }
 function saved(row){if(!active)return;active.row=row;active.state=null;syncURL(row.id);tabsPaint();paintSave();panelPaint();}
 function resolveRequest(rows){
  libraryRows=rows;if(librarySheet.open)drawLibrarySheet();
  if(!requested)return;
  const row=rows.find(p=>p.id===requested);requested='';if(row)add(row);else $('ps-feedback').textContent=siteText('Засах бодлого олдсонгүй.','The problem to edit was not found.');
 }
 function access(value){
  allowed=value;
  if(!value){tabs=[];active=null;shown='library';requested=new URLSearchParams(location.search).get('edit')||'';api.release();if(dialog.open)dialog.close();if(librarySheet.open)librarySheet.close();if(previewDialog.open)previewDialog.close();libraryRows=[];}
  render();
 }
 const compactPreview=button('',()=>previewDocument(compactPreview));
 compactPreview.className='ps-mobile-preview';compactPreview.setAttribute('aria-haspopup','dialog');
 compactPreview.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z"/></svg>';
 header.querySelector('.ps-actions').append(compactPreview);
 const compactLibrary=button('',()=>{menu.open=false;openLibrarySheet();}),compactTheme=button('',()=>{menu.open=false;$('theme-toggle')?.click();buttons.file.focus({preventScroll:true});});
 compactLibrary.className=compactTheme.className='ps-mobile-file-action';menu.querySelector('.ps-file-actions').prepend(compactLibrary,compactTheme);
 const librarySheet=document.createElement('dialog'),libraryHeader=document.createElement('header'),libraryTitle=document.createElement('h2'),
       librarySearch=document.createElement('input'),librarySearchWrap=document.createElement('label'),libraryScopes=document.createElement('fieldset'),
       libraryMeta=document.createElement('div'),libraryCount=document.createElement('p'),libraryList=document.createElement('ul');
 librarySheet.id='ps-library-sheet';librarySheet.className='studio-ref-library';librarySheet.dataset.siteNoTranslate='';
 libraryTitle.id='ps-library-sheet-title';librarySheet.setAttribute('aria-labelledby',libraryTitle.id);
 librarySearch.type='search';librarySearch.maxLength=160;librarySearchWrap.className='studio-ref-search';
 librarySearchWrap.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></svg>';
 librarySearchWrap.append(librarySearch);libraryScopes.className='studio-ref-filter';libraryMeta.className='studio-ref-meta';libraryCount.role='status';
 const libraryClose=button('×',()=>librarySheet.close()),libraryNew=button('',()=>{librarySheet.close();buttons.new.click();}),
       libraryAdvanced=button('',()=>{librarySheet.close();showLibrary();});
 libraryNew.className='studio-ref-new';libraryAdvanced.className='studio-ref-sort';
 libraryAdvanced.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h16M7 11h10m-7 5h4"/></svg>';
 libraryHeader.append(libraryTitle,libraryClose);libraryMeta.append(libraryCount,libraryAdvanced);
 librarySheet.append(libraryHeader,librarySearchWrap,libraryScopes,libraryMeta,libraryList,libraryNew);
 $('admin-section').append(librarySheet);
 let libraryRows=[],libraryScope='all',libraryLimit=80;
 const scopes={all:['Бүгд','All'],active:['Идэвхтэй','Active'],archived:['Идэвхгүй','Inactive']};
 for(const key of Object.keys(scopes)){const scope=button('',()=>{libraryScope=key;libraryLimit=80;updateLibraryLabels();drawLibrarySheet();});scope.dataset.scope=key;libraryScopes.append(scope);}
 function updateLibraryLabels(){
  libraryTitle.textContent=t('library');libraryClose.title=siteText('Хаах','Close');libraryClose.setAttribute('aria-label',libraryClose.title);
  librarySearch.placeholder=siteText('Нэр эсвэл ID-аар хайх…','Search by name or ID…');librarySearch.setAttribute('aria-label',librarySearch.placeholder);
  libraryScopes.setAttribute('aria-label',siteText('Бодлогын төлөв','Problem visibility'));
  libraryNew.textContent=siteText('+ Шинэ бодлого','+ New problem');libraryNew.disabled=buttons.new.disabled;
  libraryAdvanced.title=siteText('Дэлгэрэнгүй шүүлтүүр','Advanced filters');libraryAdvanced.setAttribute('aria-label',libraryAdvanced.title);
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
   title.textContent=row.title;metadata.textContent='#'+row.number+' · '+row.source;identity.append(title,metadata);item.append(identity);
   if(Number(row.rating)>0)item.append(span((row.ratingKind==='estimated'?'≈ ':'')+row.rating,'ps-library-rating'));
   item.append(span(siteText(...scopes[row.archived?'archived':'active']),row.archived?'ps-library-inactive':'ps-library-active'));
   const arrow=span('›','studio-ref-chevron');arrow.setAttribute('aria-hidden','true');item.append(arrow);li.append(item);return li;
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
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();librarySheet.close();return;}
  if(event.target!==librarySearch&&!libraryList.contains(event.target))return;
  const items=[...libraryList.querySelectorAll('button')];if(!items.length)return;
  const index=items.indexOf(event.target);
  if(event.target===librarySearch&&event.key==='Enter'){event.preventDefault();items[0].click();}
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();items[event.key==='ArrowDown'?(index+1)%items.length:index<=0?items.length-1:index-1].focus();}
 });
 librarySheet.addEventListener('click',event=>{if(event.target!==librarySheet)return;const rect=librarySheet.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)librarySheet.close();});
 buttons.library.setAttribute('aria-haspopup','dialog');buttons.library.setAttribute('aria-controls',librarySheet.id);
 function modal(heading,...nodes){
  $('ps-dialog-title').textContent=heading;dialogBody.replaceChildren(...nodes);dialog.showModal();
 }
 $('ps-dialog-close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{sourceHome.append(sourceBox);dialogBody.replaceChildren();buttons.file.focus({preventScroll:true});});
 const command=(key,fn)=>buttons[key].onclick=()=>{menu.open=false;fn();};
 command('library',openLibrarySheet);command('new',()=>add());
 command('save',()=>void saveWorkspace());
 command('source',()=>modal(t('source'),sourceBox));
 command('import',()=>{
  const label=document.createElement('label'),file=document.createElement('input'),status=document.createElement('p'),help=document.createElement('p');
  help.textContent=siteText('JSON файлыг эхлээд ноорог табуудаар нээнэ. Save дарах хүртэл санд өөрчлөлт орохгүй.','JSON opens in draft tabs first. Nothing is added to the catalog until you save.');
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
  for(const [key,element] of Object.entries(buttons))if(key!=='library')element.textContent=t(key);
  compactPreview.title=siteText('Ноорог урьдчилан харах','Preview draft');compactPreview.setAttribute('aria-label',compactPreview.title);
  compactLibrary.textContent=t('library');compactTheme.textContent=siteText('Өнгөний горим солих','Change appearance');
  buttons.file.setAttribute('aria-label',t('file'));
  libraryLabel.textContent=t('library');buttons.library.title=t('library');buttons.library.setAttribute('aria-label',t('library'));
  updateMetadataLabels();updateLibraryLabels();drawLibrarySheet();if(previewDialog.open)previewDocument(previewOpener);
  for(const [summary,mn,en] of disclosures)summary.textContent=siteText(mn,en);syncFullscreen();paintSave();
  $('ps-dialog-close').setAttribute('aria-label',siteText('Хаах','Close'));panels.setAttribute('aria-label',siteText('Засварлах хэсгүүд','Editor sections'));tabsRoot.setAttribute('aria-label',siteText('Нээлттэй бодлогууд','Open problems'));tabsPaint();panelPaint();
 }
 $('admin-title').addEventListener('input',tabsPaint);
 form.addEventListener('input',()=>{if(active&&!tabsRoot.querySelector('.ts-tab-active .ts-tab-dot'))tabsPaint();paintSave();});form.addEventListener('change',paintSave);
 document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
 document.addEventListener('keydown',e=>{
  if(document.body.dataset.sitePage!=='admin-section'||!allowed)return;
  if(e.key==='Escape'&&menu.open){menu.open=false;buttons.file.focus();return;}
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='s'&&!dialog.open&&!librarySheet.open&&!previewDialog.open&&active&&shown==='document'){e.preventDefault();if(!api.busy())void saveWorkspace();}
 });
 window.addEventListener('beforeunload',e=>{if(tabs.some(dirty)){e.preventDefault();e.returnValue='';}});
 onSiteLanguage(language);language();access(false);
 return{access,add,resolveRequest,saved,selectPanel,update,tabsPaint,shown:()=>shown};
}
