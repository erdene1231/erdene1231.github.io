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
 const form=$('admin-form'),legacy=$('ps-legacy'),listing=$('library'),archived=$('admin-show-archived');
 const sourceBox=$('admin-source-form').parentNode,sourceHome=sourceBox.parentNode;
 const docPanels={...api.documents,metadata:document.createElement('section')};
 const meta=docPanels.metadata;
 meta.className='ps-metadata';
 for(const child of [...form.children])if(!Object.values(api.documents).includes(child)&&!child.classList.contains('admin-submit-feedback')&&!child.classList.contains('friend-actions'))meta.append(child);
 form.prepend(meta);
 doc.append($('admin-problem-id'),$('admin-backend-status'),form);
 catalog.append(archived.closest('label'),$('admin-catalog-status'),listing);archived.onchange=()=>api.filterChanged();
 $('admin-section').classList.add('ps-workspace');
 $('admin-section').querySelector('.ps-header').hidden=false;
 legacy.hidden=false;
 for(const child of legacy.children)child.hidden=true;
 // Keep the three existing views and their priorities, validation, and independently saved documents.
 let tabs=[],active=null,panel='metadata',shown='library',serial=0,allowed=false,requested='';
 const t=(key)=>siteText(...labels[key]);
 const button=(name,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;b.dataset.siteNoTranslate='';return b;};
 const title=tab=>tab===active?$('admin-title').value.trim()||tab.row?.title||t('new'):tab.state?.fields['admin-title']?.trim()||tab.row?.title||t('new');
 const dirty=tab=>tab===active?api.dirty():!!tab.state?.dirty;
 function tabsPaint(){
  tabsRoot.replaceChildren();tabsRoot.hidden=!tabs.length;
  for(const tab of tabs){
   const row=document.createElement('div');row.className='ts-tab'+(tab===active&&shown==='document'?' ts-tab-active':'');row.dataset.tab=tab.key;
   const name=title(tab),select=button(name,()=>activate(tab)),close=button('×',()=>closeTab(tab));
   select.className='ts-tab-label';select.title=name;select.setAttribute('aria-pressed',String(tab===active&&shown==='document'));
   if(dirty(tab)){const dot=document.createElement('span');dot.className='ts-tab-dot';dot.textContent='●';dot.setAttribute('aria-label',siteText('Хадгалаагүй','Unsaved'));select.append(dot);}
   close.className='ts-tab-close';close.title=close.getAttribute('aria-label')||siteText('Хаах: ','Close: ')+name;close.setAttribute('aria-label',close.title);
   row.append(select,close);tabsRoot.append(row);
  }
 }
 function panelPaint(){
  for(const [key,element] of Object.entries(docPanels))element.hidden=key!==panel||!api.supports(key);
  for(const b of panels.children){const key=b.dataset.panel;b.hidden=!api.supports(key);b.textContent=t(key);b.setAttribute('aria-pressed',String(key===panel));}
 }
 for(const key of Object.keys(labels).filter(key=>key in docPanels)){
  const b=button('',()=>selectPanel(key));b.dataset.panel=key;panels.append(b);
 }
 function selectPanel(key){panel=key;panelPaint();if(key!=='metadata')api.expand(key);if(active)active.panel=key;}
 function render(){catalog.hidden=listing.hidden=!allowed||shown!=='library';doc.hidden=!allowed||shown!=='document';tabsPaint();panelPaint();update();}
 function update(){
  const busy=api.busy(),editing=!!active&&shown==='document';
  for(const key of ['save','save-as','copy'])buttons[key].disabled=!allowed||!editing||busy;
  for(const key of ['new','source','import'])buttons[key].disabled=!allowed||busy||!api.supports('new');
  buttons.library.disabled=!allowed||busy;
 }
 function syncURL(id){const url=problemStudioUrl(id);if(location.pathname+location.search+location.hash!==url)history.replaceState(history.state,'',url);}
 function remember(){if(active){active.state=api.snapshot();active.panel=panel;active.scroll=window.scrollY;}}
 function showLibrary(){
  if(api.busy())return;remember();active=null;api.release();panel='metadata';shown='library';syncURL();$('ps-feedback').textContent='';render();api.filterChanged();requestAnimationFrame(()=>{window.scrollTo(0,0);$('search').focus({preventScroll:true});});
 }
 function activate(tab){
  if(!allowed||api.busy())return;
  if(active!==tab){remember();active=tab;if(tab.state)api.restore(tab.state);else api.edit(tab.row);}
  panel=tab.panel||'metadata';shown='document';syncURL(tab.row?.id);$('ps-feedback').textContent='';render();if(panel!=='metadata')api.expand(panel);
  requestAnimationFrame(()=>window.scrollTo(0,tab.scroll||0));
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
 function saved(row){if(!active)return;active.row=row;active.state=null;syncURL(row.id);tabsPaint();}
 function resolveRequest(rows){
  if(!requested)return;
  const row=rows.find(p=>p.id===requested);requested='';if(row)add(row);else $('ps-feedback').textContent=siteText('Засах бодлого олдсонгүй.','The problem to edit was not found.');
 }
 function access(value){
  allowed=value;
  if(!value){tabs=[];active=null;shown='library';requested=new URLSearchParams(location.search).get('edit')||'';api.release();if(dialog.open)dialog.close();}
  render();
 }
 function modal(heading,...nodes){
  $('ps-dialog-title').textContent=heading;dialogBody.replaceChildren(...nodes);dialog.showModal();
 }
 $('ps-dialog-close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{sourceHome.append(sourceBox);dialogBody.replaceChildren();buttons.file.focus({preventScroll:true});});
 const command=(key,fn)=>buttons[key].onclick=()=>{menu.open=false;fn();};
 command('library',showLibrary);command('new',()=>add());
 command('save',()=>void api.save());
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
  for(const [key,element] of Object.entries(buttons))element.textContent=t(key);
  $('ps-dialog-close').setAttribute('aria-label',siteText('Хаах','Close'));panels.setAttribute('aria-label',siteText('Засварлах хэсгүүд','Editor sections'));tabsRoot.setAttribute('aria-label',siteText('Нээлттэй бодлогууд','Open problems'));tabsPaint();panelPaint();
 }
 $('admin-title').addEventListener('input',tabsPaint);
 form.addEventListener('input',()=>{if(active&&!tabsRoot.querySelector('.ts-tab-active .ts-tab-dot'))tabsPaint();});
 document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
 document.addEventListener('keydown',e=>{
  if(document.body.dataset.sitePage!=='admin-section'||!allowed)return;
  if(e.key==='Escape'&&menu.open){menu.open=false;buttons.file.focus();return;}
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='s'&&!dialog.open&&active&&shown==='document'){e.preventDefault();if(!api.busy())void api.save();}
 });
 window.addEventListener('beforeunload',e=>{if(tabs.some(dirty)){e.preventDefault();e.returnValue='';}});
 onSiteLanguage(language);language();access(false);
 return{access,add,resolveRequest,saved,selectPanel,update,tabsPaint,shown:()=>shown};
}
