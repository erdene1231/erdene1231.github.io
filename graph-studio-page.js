import {translateUI,siteText,siteLanguage,onSiteLanguage} from './site-i18n.js?v=165';
import {graphWorkspaceScope,readGraphDraft,writeGraphDraft,draftRecovery,createGraphDestination,graphPopupFallback} from './graph-local-workspace.js?v=153';
import {validateExtendedBlock} from './tutorial-blocks.js?v=168';
import {parseWeightedEdgeList} from './graph-edge-list.js?v=164';
import {defaultCanvasBoard,fitGraphHeight,graphHeightUnits,validCanvasHeight} from './graph-height.js?v=164';
import {mountGraphStudio,sampleGraph} from './graph-studio.js?v=221';
import {deleteGraph,graphName,graphFileName,getGraph,listGraphs,graphOptions,renameGraph,saveGraph} from './graph-library.js?v=169';
import {graphTemplates,makeGraphTemplate} from './graph-studio-templates.js?v=151';
import {renderGraphArtboard} from './graph-artboard.js?v=176';
import {uiIcon} from './ui-icons.js?v=1';


const $=id=>document.getElementById(id);
const workspace=graphWorkspaceScope(window.location.href);
const explicitCanvas=workspace.separate||new URLSearchParams(location.search).get('studio')==='graph';
const storage=$('gs-storage'),status=$('gs-account-status'),select=$('gs-saved-graphs'),name=$('gs-graph-name');
const open=$('gs-open-graph'),refresh=$('gs-refresh-graphs'),create=$('gs-new-graph'),home=$('gs-local-graph');
const save=$('gs-save-graph'),saveNew=$('gs-save-new-graph'),remove=$('gs-delete-graph');
const saveDialog=$('gs-save-as-dialog'),newName=$('gs-save-as-name'),newStatus=$('gs-save-as-feedback');
const newSubmit=$('gs-save-as-submit'),newCancel=$('gs-save-as-cancel');
const rename=$('gs-rename-graph'),renameDialog=$('gs-rename-dialog'),renameName=$('gs-rename-name');
const renameStatus=$('gs-rename-feedback'),renameSubmit=$('gs-rename-submit'),renameCancel=$('gs-rename-cancel');
const renameIdentity=$('gs-rename-target'),renameClose=$('gs-rename-close');
let renameTarget=null,listedRows=[],lastLibraryCopy='';
const file=$('gs-file'),fileMenu=$('gs-file-menu'),fileToggle=$('gs-file-menu-toggle');
const blank=$('gs-blank-canvas'),saveExisting=$('gs-save-existing'),overwriteDialog=$('gs-save-existing-dialog');
const overwriteChoice=$('gs-save-existing-choice'),overwriteStatus=$('gs-save-existing-status');
const overwriteSubmit=$('gs-save-existing-submit'),overwriteCancel=$('gs-save-existing-cancel');
const library=$('gs-library'),libraryToggle=$('gs-library-toggle');
const libraryQuery=$('gs-library-search'),libraryOrder=$('gs-library-order'),libraryRefresh=$('gs-library-refresh');
const selectedPanel=$('gs-library-selection'),selectedTitle=$('gs-library-selected-title');

let selectedGraphId='';
const theme=$('theme-toggle'),themeKey='erdene-club:theme';
function placeLanguageControl(){
 const actions=document.querySelector('.gs-product-actions'),control=actions?.querySelector('[data-site-language-control]');
 if(control&&control.nextElementSibling!==theme)actions.insertBefore(control,theme);
}
// The shared language initializer can run before DOMContentLoaded or in its
// listener. Move the generated control so visual reading and tab order agree.
placeLanguageControl();
document.addEventListener('DOMContentLoaded',placeLanguageControl,{once:true});

function setTheme(value){
 const dark=value!=='light';
 document.documentElement.dataset.theme=dark?'dark':'light';
 const label=dark?'Гэрэлтэй горимд шилжих':'Бараан горимд шилжих';
 theme.title=label;theme.setAttribute('aria-label',label);theme.setAttribute('aria-pressed',String(dark));
}
setTheme(document.documentElement.dataset.theme);
theme.onclick=()=>{
 const value=document.documentElement.dataset.theme==='dark'?'light':'dark';
 setTheme(value);try{localStorage.setItem(themeKey,value);}catch{}
};
window.addEventListener('storage',event=>{if(event.key===themeKey||event.key===null)setTheme(event.newValue);});
function closeFiles(restoreFocus=false){
 if(!fileMenu.open)return;
 fileMenu.open=false;
 if(restoreFocus)fileToggle.focus({preventScroll:true});
}
document.addEventListener('pointerdown',event=>{if(!fileMenu.contains(event.target))closeFiles();},true);
fileMenu.addEventListener('focusout',event=>{if(event.relatedTarget&&!fileMenu.contains(event.relatedTarget))closeFiles();});
fileMenu.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&fileMenu.open){event.preventDefault();event.stopPropagation();closeFiles(true);}
});
function setLibraryOpen(value,focus=false){
 // With no open document the library is the workspace, not a dismissible overlay.
 if(!value&&!tabs.some(tab=>!tab.parked))return;
 library.hidden=!value;document.body.toggleAttribute('data-library-open',value);if(value)paintLibrary();libraryToggle.setAttribute('aria-expanded',String(value));
 if(!value)libraryObserver?.disconnect();
 if(focus)libraryToggle.focus({preventScroll:true});
}
libraryToggle.onclick=()=>setLibraryOpen(library.hidden);
library.addEventListener('keydown',event=>{
 if(event.key==='Escape'){event.preventDefault();setLibraryOpen(false,true);}
});

const templateDialog=$('gs-template-dialog'),templateStatus=$('gs-template-status');
const msg=s=>{status.textContent=s;};
const comparableName=text=>text.trim().normalize('NFC').toLocaleLowerCase('mn');
let studio,client,actor=null,epoch=0,version=0,job=null,listTurn=0,listing=false;
let mode='local',record=null,savedVersion=0;
let localState={kind:'empty'},localUnsaved=false;
const dirty=()=>mode==='account'&&(!record||version!==savedVersion||name.value.trim()!==record.name);
const unsaved=()=>dirty()||(mode==='local'&&localUnsaved)||(mode==='scratch'&&version!==savedVersion);
const mayLeave=()=>{studio?.finishMotion();return !unsaved()||window.confirm(translateUI('Энэ графын хадгалаагүй өөрчлөлтийг орхих уу?',document.body));};
const blankWorkspace=(height=100)=>({type:'diagram',kind:'graph',artboard:{...defaultCanvasBoard(),heightUnits:height},nodes:[],edges:[]});
function draftNote(state,text){if(storage.dataset.state!==state)storage.dataset.state=state;if(storage.textContent!==text)storage.textContent=text;}
// A cached older HTML shell can fetch a fresh module from static hosting.
// In that mixed-cache case construct only the missing recovery controls;
// the current writer must still open its v2 namespace without an exception.
function ensureDraftRecovery(){
 const existing=$('gs-draft-recovery');if(existing)return existing;
 const panel=document.createElement('section');
 panel.id='gs-draft-recovery';panel.className='gs-draft-recovery';panel.hidden=true;panel.setAttribute('aria-label','Ноорог сэргээх');
 const note=document.createElement('p');note.id='gs-draft-recovery-note';
 const actions=document.createElement('div');actions.className='gs-io';
 for(const [id,label] of [
  ['gs-recover-legacy','Хуучин ноорог (JSON) татах'],
  ['gs-recover-current','Хадгалсан ноорог (JSON) татах'],
  ['gs-recovery-copy','Энэ графыг тусдаа самбарт хадгалах'],
  ['gs-recovery-reload','Хадгалсан нооргийг дахин нээх']]){
  const control=document.createElement('button');
  control.id=id;control.type='button';control.hidden=true;control.textContent=label;actions.append(control);
 }
 panel.append(note,actions);storage.after(panel);return panel;
}
const recovery=ensureDraftRecovery(),recoverNote=$('gs-draft-recovery-note');
const recoveryMenu=$('gs-recovery-menu'),recoveryDialog=$('gs-recovery-dialog');
recoveryMenu.onclick=()=>{
 closeFiles();refreshDraftRecovery();recoveryDialog.showModal();$('gs-recovery-dismiss').focus();
};
$('gs-recovery-dismiss').onclick=()=>recoveryDialog.close();
recoveryDialog.addEventListener('close',()=>fileToggle.focus({preventScroll:true}));

const recoverLegacy=$('gs-recover-legacy'),recoverCurrent=$('gs-recover-current'),recoverCopy=$('gs-recovery-copy'),recoverReload=$('gs-recovery-reload');
const recoveryPopup=graphPopupFallback();recovery.append(recoveryPopup.element);
function refreshDraftRecovery(){
 const copies=mode==='local'?draftRecovery(workspace):{};
 const needsRecovery=mode==='local'&&(localState.expected===undefined||localUnsaved||localState.kind==='copy-pending');
 recoverLegacy.hidden=!(typeof copies.legacy==='string'&&copies.legacy!==copies.current);
 recoverCurrent.hidden=!(needsRecovery&&typeof copies.current==='string');
 recoverCopy.hidden=!needsRecovery;
 recoverReload.hidden=!(needsRecovery&&localState.kind!=='current-invalid'&&
  (typeof copies.current==='string'||localState.kind==='copy-pending'||localState.kind==='storage-error'));
 recovery.hidden=recoverLegacy.hidden&&recoverCurrent.hidden&&recoverCopy.hidden&&recoverReload.hidden;
 recoveryMenu.hidden=recovery.hidden&&storage.dataset.state!=='pending';
 $('gs-recovery-status').textContent=storage.textContent;
 if(!recovery.hidden)recoverNote.textContent=needsRecovery?
  'Энэ засварыг одоогийн ноорогт автоматаар хадгалах боломжгүй. JSON татах эсвэл тусдаа самбарт хадгалж болно. Хуучин ноорог хэвээр байна.':
  'Өмнөх хувилбарын ноорог тусдаа хадгалагдсан. Хүсвэл JSON татаж, Файл цэсээр оруулна уу.';
}
function downloadRaw(key,filename){
 try{
  if(!key)throw Error();
  const raw=localStorage.getItem(key);if(raw===null)throw Error();
  const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }catch{studio.message('Хадгалсан ноорогт хандаж чадсангүй.');}
}
recoverLegacy.onclick=()=>downloadRaw(workspace.legacyKey,'graph-studio-legacy-draft.json');
recoverCurrent.onclick=()=>downloadRaw(workspace.key,'graph-studio-saved-draft.json');
recoverCopy.onclick=()=>{try{recoveryPopup.launch(studio.value());}catch(e){studio.message(e.message);}};
recoverReload.onclick=()=>{if(mayLeave()){recoveryDialog.close();openLocal();}};
window.addEventListener('storage',event=>{
 if(mode!=='local')return;
 if(event.key===workspace.key||event.key===null){
  // Read the actual current value, not a stale queued storage-event value.
  if(localState.expected!==undefined&&draftRecovery(workspace).current!==localState.expected){
   localState={kind:'conflict'};
   draftNote('pending','Энэ нооргийг өөр цонхонд өөрчилсөн байна. Одоогийн засварыг давхар бичихгүй.');
  }
 }
 if(event.key===workspace.key||event.key===workspace.legacyKey||event.key===null)refreshDraftRecovery();
});
function updateStorage(){
 if(mode==='scratch')draftNote('local',siteText('Ноорог энэ цонхонд хадгалагдана.','Draft stays in this browser tab.'));
 if(mode==='account'){
  if(!record)draftNote('pending','Энэ графыг нэр өгч санд хадгалаарай. Хөтчийн ноорог өөрчлөгдөхгүй.');
  else if(dirty())draftNote('pending','Санд хараахан хадгалаагүй өөрчлөлт байна.');
  else draftNote('saved','Граф таны хувийн санд хадгалагдсан.');
 }
}
function updateControls(){
 $('gs-account-controls').hidden=!actor;$('gs-login').hidden=!!actor;libraryRefresh.hidden=!actor;
 save.hidden=remove.hidden=!record;
 const noOpenCanvas=!!activeTab?.parked;
 saveNew.disabled=noOpenCanvas||!!job;
 $('gs-library-save-help').textContent=noOpenCanvas?siteText('Шинээр хадгалахын тулд граф эсвэл хөтчийн нооргоо нээнэ үү.','Open a graph or browser draft to save a new drawing.'):
   ((!record&&activeTab?.template&&name.value.trim())?
     siteText('Ноорог · '+name.value.trim(),'Draft · '+name.value.trim()):
     siteText('Шинээр хадгалахад эх граф хэвээр үлдэнэ.','Save as new keeps the original drawing.'));
 select.disabled=!select.options.length||listing||!!job;
 open.disabled=rename.disabled=select.disabled||!selectedGraphId;refresh.disabled=libraryRefresh.disabled=listing||!!job;
 for(const action of library.querySelectorAll('[data-library-action],.gs-library-card[data-graph-id]'))action.disabled=listing||!!job;
 for(const input of [create,home,newSubmit,newCancel,renameClose,renameCancel])input.disabled=!!job;
 renameSubmit.disabled=!!job||renameName.hasAttribute('aria-invalid')||!validLibraryName();
 save.disabled=remove.disabled=!record||!!job;
 newName.readOnly=renameName.readOnly=!!job;
 $('gs-app').inert=job?.kind==='delete';
 if(blank)blank.disabled=!!job;
 if(saveExisting&&overwriteDialog){
  saveExisting.hidden=!actor;saveExisting.disabled=noOpenCanvas||!!job;
  overwriteChoice.disabled=!!job;overwriteCancel.disabled=!!job;
  overwriteSubmit.disabled=!!job||!overwriteChoice.value;
 }
 $('gs-import').disabled=$('gs-edge-list').disabled=$('gs-file-open').disabled=!!job;
 $('gs-file-save').disabled=$('gs-file-save-as').disabled=$('gs-export').disabled=noOpenCanvas||!!job;
}
function localSave(){
 try{
  if(!workspace.key)throw Error();
  const raw=JSON.stringify(studio.value({finishMotion:false}));
  const result=writeGraphDraft(workspace,localState.expected,raw);
  if(result.kind==='saved'){
   localState=result;localUnsaved=false;
   draftNote('saved',workspace.separate?'Тусдаа самбарын ноорог энэ хөтөч дээр хадгалагдлаа.':'Ноорог энэ хөтөч дээр хадгалагдлаа.');
  }else{
   localUnsaved=true;
   if(result.kind==='conflict')localState={kind:'conflict'};
   draftNote('pending',result.kind==='blocked'||result.kind==='conflict'?
    'Энэ ноорог хамгаалагдсан тул засварыг давхар бичсэнгүй. JSON татах эсвэл тусдаа самбарт хадгална уу.':
    'Энэ өөрчлөлт хадгалагдаагүй. Оройн текст хоосон эсэх, хөтчийн хадгалах эрхийг шалгана уу.');
  }
 }catch{
  localUnsaved=true;
  draftNote('pending','Энэ өөрчлөлт хадгалагдаагүй. Оройн текст хоосон эсэх, хөтчийн хадгалах эрхийг шалгана уу.');
 }
 refreshDraftRecovery();
}
const insertLibrary={
 available:()=>!!actor&&!!client&&!job,
 async read(run){
  if(!this.available())throw Error('Графын санд нэвтэрнэ үү.');
  const uid=actor,generation=epoch,instance=studio;
  const result=await run(client);
  if(uid!==actor||generation!==epoch||instance!==studio)throw Error('Санд дахин нэвтрэх шаардлагатай.');
  return result;
 },
 list(){return this.read(listGraphs);},
 get(id){return this.read(c=>getGraph(c,id));}
};
const app=$('gs-app'),tabBar=$('gs-tabs'),tabs=[];
const closeDialog=$('gs-tab-close-dialog');
let activeTab=null,closeIntent=null,closeAfterSave=null,closeSaveReturn=null,tabSequence=0,sessionTimer=0,restoring=false;
const workspaceSession=owner=>{
 const url=new URL(location.href);
 if(url.searchParams.get('studio')==='graph')url.searchParams.delete('studio');
 return 'erdene:studio-tabs:1:'+url.pathname+url.search+':'+(owner??'guest');
};
const tr=(mn,en)=>siteText(mn,en);
function stash(){
 if(activeTab)Object.assign(activeTab,{mode,record,version,savedVersion,localState,localUnsaved,title:name.value,notice:storage.textContent,noticeState:storage.dataset.state});
}
function saveSession(){
 clearTimeout(sessionTimer);stash();if(restoring)return;
 try{
  const key=workspaceSession(actor),records=[];
  for(const tab of tabs){
   if(tab.base||tab.owner&&tab.owner!==actor)continue;
   try{records.push({document:tab.studio.value({finishMotion:false}),mode:tab.mode,record:tab.record&&{id:tab.record.id,name:tab.record.name,revision:tab.record.revision},title:tab.title,template:tab.template,jsonSource:tab.jsonSource,jsonCopy:tab.jsonCopy,changed:tab.version!==tab.savedVersion});}
   catch{/* Keep the last good snapshot for this tab when a live edit is invalid. */if(tab.lastGood)records.push(tab.lastGood);continue;}
   tab.lastGood=records.at(-1);
  }
  const current=tabs.filter(tab=>!tab.base&&(!tab.owner||tab.owner===actor)).indexOf(activeTab);
  sessionStorage.setItem(key,JSON.stringify({records,current}));
 }catch{if(mode!=='local')draftNote('pending',tr('Нооргийг сэргээхээр хадгалж чадсангүй. JSON татаж нөөцөлнө үү.','Could not store this draft for recovery. Export a JSON backup.'));}
}
function queueSession(){clearTimeout(sessionTimer);sessionTimer=setTimeout(saveSession,180);}
function tabTitle(tab){
 const template=graphTemplates.find(t=>t.id===tab.template);
 return tab.record?.name||tab.title?.trim()||(tab.base?tr('Үндсэн ноорог','Browser draft'):
  template?tr(template.mn,template.en)+' · '+tab.id:tr('Граф','Graph')+' '+tab.id);
}
function tabSource(tab){
 if(tab.record)return tr('Онлайн хадгалалт','Online');
 if(tab.jsonCopy==='current')return tr('JSON татсан','JSON downloaded');
 if(tab.jsonCopy==='stale')return tr('JSON хуучирсан','Older JSON copy');
 if(tab.jsonSource)return tr('JSON-оос','JSON import');
 return tab.base?'':tr('Ноорог','Draft');
}
function renderTabs(){
 stash();
 const focusId=document.activeElement?.id,frag=document.createDocumentFragment();
 const visibleTabs=tabs.filter(tab=>!tab.parked);
 for(const tab of visibleTabs){
  const item=document.createElement('div'),label=document.createElement('button'),x=document.createElement('button');
  item.className='gs-document-tab';item.role='presentation';label.type=x.type='button';label.role='tab';label.id='gs-tab-'+tab.id;
  const title=tabTitle(tab),source=tabSource(tab);
  const changed=tab.mode==='account'&&(!tab.record||tab.version!==tab.savedVersion||tab.title?.trim()!==tab.record.name)||tab.mode==='scratch'&&tab.version!==tab.savedVersion||tab.mode==='local'&&tab.localUnsaved;
  label.textContent=title+(changed?' •':'');
  label.title=source?title+' · '+source:title;
  if(source){
   const detail=document.createElement('small');
   detail.textContent=' · '+source;detail.setAttribute('aria-hidden','true');
   label.append(detail);label.setAttribute('aria-description',source);
  }
  label.dataset.siteNoTranslate='';
  label.setAttribute('aria-controls',tab.host.id);
  label.setAttribute('aria-selected',String(tab===activeTab));label.tabIndex=tab===activeTab?0:-1;
  label.onclick=()=>switchTab(tab);label.onkeydown=e=>{
   const i=visibleTabs.indexOf(tab),direction=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
   if(direction||e.key==='Home'||e.key==='End'){
    const next=e.key==='Home'?visibleTabs[0]:e.key==='End'?visibleTabs.at(-1):visibleTabs[(i+direction+visibleTabs.length)%visibleTabs.length];
    if(job)return;e.preventDefault();switchTab(next);$('gs-tab-'+next.id)?.focus();
   }
  };
  item.append(label);
  {x.id='gs-tab-x-'+tab.id;x.textContent='×';x.title=tr('Таб хаах','Close tab');x.setAttribute('aria-label',x.title+': '+title);x.onclick=()=>requestClose(tab);item.append(x);}
  frag.append(item);
 }
 tabBar.replaceChildren(frag);
 if(focusId?.startsWith('gs-tab-'))$(focusId)?.focus({preventScroll:true});
}
function switchTab(tab,force=false){
 if(!tab||(!force&&job))return;
 if(activeTab&&activeTab!==tab){
  studio.finishMotion();studio.closeGraphInsert();stash();activeTab.host.hidden=true;
 }
 activeTab=tab;tab.parked=false;tab.host.hidden=false;studio=tab.studio;mode=tab.mode;record=tab.record;
 version=tab.version;savedVersion=tab.savedVersion;localState=tab.localState;localUnsaved=tab.localUnsaved;
 name.value=tab.title||'';
 name.removeAttribute('aria-invalid');draftNote(tab.noticeState||'local',tab.notice||'');
 setLibraryOpen(false);updateStorage();updateControls();refreshDraftRecovery();renderTabs();queueSession();
}
function mount(doc){
 const tab=activeTab;
 const next=mountGraphStudio(tab.host,doc,{graphLibrary:insertLibrary,onChange(){
  if(tab!==activeTab)return;
  version++;if(tab.jsonCopy==='current')tab.jsonCopy='stale';if(mode==='local')localSave();else updateStorage();renderTabs();queueSession();
 }});
 tab.studio?.destroy();tab.studio=studio=next;version=0;savedVersion=0;
}
function createTab(doc,row=null,{base=false,activate=true,changed=false,title='',template='',jsonSource=false,jsonCopy='',kind=row?'account':'scratch'}={}){
 if(tabs.length>=12)throw Error(tr('12 таб нээлттэй байна. Нэгийг хаана уу.','12 tabs are open. Close one first.'));
 const id=++tabSequence,host=document.createElement('div');
 host.id='gs-document-'+id;host.className='gs-document';host.role='tabpanel';host.setAttribute('aria-labelledby','gs-tab-'+id);host.hidden=true;app.append(host);
 const tab={id,host,base,owner:kind==='account'?actor:null,mode:base?'local':kind,record:row,title:title||row?.name||'',template,jsonSource,jsonCopy,version:changed?1:0,savedVersion:0,localState:{kind:'empty'},localUnsaved:false};
 // Keep each editor mounted so switching does not reset history, selection or camera.
 if(doc){
  try{tab.studio=mountGraphStudio(host,doc,{graphLibrary:insertLibrary,onChange(){
   if(tab!==activeTab)return;
   version++;if(tab.jsonCopy==='current')tab.jsonCopy='stale';if(mode==='local')localSave();else updateStorage();renderTabs();queueSession();
  }});}catch(e){host.remove();throw e;}
 }
 tabs.push(tab);
 if(base){activeTab=tab;host.hidden=false;}
 else if(activate)switchTab(tab,true);
 return tab;
}
function removeTab(tab){
 if(!tab||tab.parked)return;
 const i=tabs.indexOf(tab);if(i<0)return;
 const wasActive=activeTab===tab;
 const next=wasActive?[...tabs.slice(0,i).reverse(),...tabs.slice(i+1)].find(other=>!other.parked):null;
 if(tab.base)tab.parked=true;
 if(next)switchTab(next,true);
 else if(wasActive){
  // The local draft remains mounted and can be reopened without losing its camera
  // or undo history, but it is no longer an open tab.
  const base=tabs[0];
  if(base!==tab){switchTab(base,true);base.parked=true;}
  setLibraryOpen(true,!restoring);updateControls();
 }
 if(!tab.base){tabs.splice(i,1);tab.studio.destroy();tab.host.remove();}
 renderTabs();saveSession();
}
function requestClose(tab){
 if(job||closeDialog.open||saveDialog.open)return;
 if(tab===activeTab)studio.finishMotion();
 stash();
 const isUnsaved=tab.mode==='account'?(!tab.record||tab.version!==tab.savedVersion||tab.title.trim()!==tab.record.name):
   tab.mode==='scratch'?tab.version!==tab.savedVersion:tab.localUnsaved;
 if(!isUnsaved)return removeTab(tab);
 closeIntent=tab;
 $('gs-tab-close-title').textContent=tr('Хадгалаагүй өөрчлөлт байна','Unsaved changes')+': '+tabTitle(tab);
 $('gs-tab-close-save').textContent=tr('Хадгалах','Save');
 $('gs-tab-close-save').disabled=!actor;
 $('gs-tab-close-discard').textContent=tr('Хадгалалгүй хаах','Discard changes');
 $('gs-tab-close-cancel').textContent=tr('Болих','Cancel');
 closeDialog.showModal();$('gs-tab-close-cancel').focus();
}
function cancelClose(){
 const tab=closeIntent;closeIntent=null;closeDialog.close();
 if(tab)$('gs-tab-x-'+tab.id)?.focus({preventScroll:true});
}
closeDialog.oncancel=e=>{e.preventDefault();cancelClose();};
$('gs-tab-close-cancel').onclick=cancelClose;
$('gs-tab-close-discard').onclick=()=>{
 const tab=closeIntent;closeIntent=null;closeDialog.close();
 if(tab?.base&&tab===activeTab&&localUnsaved)openLocal();
 removeTab(tab);
 $('gs-tab-'+activeTab.id)?.focus({preventScroll:true});
};
$('gs-tab-close-save').onclick=()=>{
 const tab=closeIntent;closeIntent=null;closeDialog.close();
 if(!tab||!tabs.includes(tab))return;
 closeSaveReturn=tab===activeTab?null:activeTab;
 switchTab(tab);closeAfterSave=tab;
 if(record)void store('update');else showSaveAs();
};
saveDialog.addEventListener('close',()=>{
 const previous=closeAfterSave?closeSaveReturn:null;
 closeAfterSave=null;closeSaveReturn=null;
 if(previous&&!previous.parked&&tabs.includes(previous)){switchTab(previous,true);$('gs-tab-'+previous.id)?.focus({preventScroll:true});}
});
function restoreSession(owner){
 let raw;
 try{raw=JSON.parse(sessionStorage.getItem(workspaceSession(owner)));}catch{return;}
 if(!Array.isArray(raw?.records))return;
 const list=[];
 for(const saved of raw.records.slice(0,11)){
  try{
   if(!['scratch','account'].includes(saved.mode)||saved.record&&!owner)continue;
   if(!saved.record&&owner&&tabs.some(t=>t.mode==='scratch'&&t.title===saved.title&&JSON.stringify(t.studio.value({finishMotion:false}))===JSON.stringify(saved.document)))continue;
   if(saved.record&&tabs.some(t=>t.record?.id===saved.record.id))continue;
   const tab=createTab(saved.document,saved.record,{activate:false,changed:!!saved.changed,title:saved.title,template:saved.template,jsonSource:saved.jsonSource,jsonCopy:saved.jsonCopy,kind:saved.mode});
   list.push(tab);
  }catch{list.push(null);}
 }
 if(list[raw.current])switchTab(list[raw.current],true);else renderTabs();
}
function openLocal(){
 if(activeTab?.base===false){switchTab(tabs[0],true);return;}
 const fallback=()=>workspace.separate?blankWorkspace():sampleGraph();
 recoveryPopup.clear();localUnsaved=false;
 localState=readGraphDraft(workspace,doc=>doc?.type==='diagram'&&['graph','tree'].includes(doc.kind)&&validateExtendedBlock(doc));
 try{mount(localState.document??fallback());}
 catch{
  localState={kind:'current-invalid'};mount(fallback());
 }
 const notices={
  current:workspace.separate?'Энэ тусдаа самбарын ноорог зөвхөн энэ хөтөч дээр хадгалагдана.':'Энэ хөтөч дээр нооргийг автоматаар хадгална.',
  empty:workspace.separate?'Энэ тусдаа самбарын ноорог олдсонгүй. Хоосон самбар нээлээ.':'Энэ хөтөч дээр нооргийг автоматаар хадгална.',
  copied:'Өмнөх нооргийг шинэ хувилбарт тусад нь хууллаа. Эх ноорог өөрчлөгдөөгүй.',
  'copy-pending':'Өмнөх нооргийг нээсэн боловч шинэ хувилбарт хадгалж чадсангүй. JSON татаж болно.',
  'legacy-invalid':'Хуучин нооргийг уншиж чадсангүй. Эх нооргийг хэвээр хадгалсан; сэргээх JSON татна уу.',
  'current-invalid':'Хадгалсан ноорог уншигдсангүй. Түүнийг өөрчлөхгүйгээр жишээ граф нээлээ.',
  'storage-error':'Хөтчийн хадгалах санг уншиж чадсангүй. Засвар автоматаар хадгалагдахгүй.',
  'invalid-scope':'Тусдаа самбарын холбоос эсвэл нооргийг уншиж чадсангүй. Үндсэн самбар өөрчлөгдөөгүй.'
 };
 draftNote(['current','empty','copied'].includes(localState.kind)?'local':'pending',notices[localState.kind]);
 mode='local';record=null;name.value='';name.removeAttribute('aria-invalid');updateControls();refreshDraftRecovery();renderTabs();
}
function openAccount(doc,row){return createTab(doc,row);}
function renderList(rows,preferred){
 listedRows=rows;previews.clear();select.replaceChildren(...graphOptions(rows));
 if(rows.some(r=>r.id===preferred)){select.value=preferred;selectedGraphId=preferred;}
 if(!rows.some(r=>r.id===selectedGraphId))selectedGraphId='';
 if(!library.hidden)paintLibrary();
}
async function loadList(preferred,quiet=false){
 if(!actor)return;
 const turn=++listTurn,uid=actor,generation=epoch;
 listing=true;if(!quiet)msg('Хадгалсан графуудыг ачаалж байна…');updateControls();
 const current=()=>turn===listTurn&&uid===actor&&generation===epoch;
 try{
  const rows=await listGraphs(client);if(!current())return;
  renderList(rows,preferred||select.value);
  if(!quiet)msg(rows.length?'Графууд зөвхөн таны бүртгэлд харагдана.':'Таны санд граф алга. Нэр өгөөд одоо зурж буй графаа хадгалах боломжтой.');
 }catch(e){if(current())msg(quiet?status.textContent+' Жагсаалтыг шинэчилж чадсангүй: '+e.message:e.message);}
 finally{if(current()){listing=false;updateControls();}}
}
function begin(kind){if(job||!actor)return null;const turn={epoch,actor,kind};job=turn;updateControls();return turn;}
const current=turn=>job===turn&&turn.epoch===epoch&&turn.actor===actor;
function finish(turn){if(current(turn)){job=null;updateControls();}}
refresh.onclick=libraryRefresh.onclick=()=>void loadList();
open.onclick=()=>openLibraryGraph(select.value);
async function openLibraryGraph(id){
 if(!id||job)return;
 const existing=tabs.find(t=>(t===activeTab?record:t.record)?.id===id);
 if(existing){switchTab(existing);return;}
 const turn=begin();if(!turn)return;msg('Графыг ачаалж байна…');
 try{
  const row=await getGraph(client,id);if(!current(turn))return;
  openAccount(row.document,row);msg('«'+row.name+'» графыг нээлээ.');
 }catch(e){if(current(turn))msg(e.message);}
 finally{finish(turn);}
}
function showNew(event){
 if(job||templateDialog.open)return;
 closeFiles(event?.currentTarget===blank);templateStatus.textContent='';
 $('gs-new-height').value='100';$('gs-new-name').value='';$('gs-new-name').closest('details').open=false;selectedTemplate='';localizeTemplatePicker();
 templateDialog.showModal();templateDialog.querySelector('.gs-template-body').scrollTop=0;
 $('gs-template-grid').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
}
blank.onclick=create.onclick=$('gs-tab-new').onclick=showNew;
home.onclick=()=>{if(!job)switchTab(tabs[0]);};
$('gs-file-open').onclick=()=>{closeFiles();setLibraryOpen(true);};
$('gs-file-save').onclick=()=>{closeFiles();if(!actor){if(mode==='local'){studio.finishMotion();localSave();}else $('gs-export').click();return;}if(record)void store('update');else showSaveAs();};
$('gs-file-save-as').onclick=()=>{closeFiles();if(actor)showSaveAs();else $('gs-export').click();};
name.addEventListener('input',()=>{name.removeAttribute('aria-invalid');updateStorage();renderTabs();queueSession();});
async function store(kind,fromDialog=false){
 if(kind==='update'&&!record)return;
 if(activeTab.base&&tabs.length>=12){const message=tr('Эхлээд нэг таб хаана уу.','Close a tab first.');msg(message);if(fromDialog)newStatus.textContent=message;return;}
 const turn=begin(kind);if(!turn)return;
 let nameError=false;
 try{
  const input=fromDialog?newName:name;
  let providedName;
  try{
   providedName=graphName(input.value);
   if(kind==='new'&&record&&comparableName(providedName)===comparableName(record.name))throw Error('Одоогийн графаас өөр нэр оруулна уу.');
  }catch(e){nameError=true;throw e;}
  const source=activeTab,document=studio.value(),edited=version,ref=kind==='update'?record:null;
  msg('Графыг санд хадгалж байна…');
  if(fromDialog)newStatus.textContent='Шинэ графыг хадгалж байна…';
  const row=await saveGraph(client,{id:ref?.id,name:providedName,document,revision:ref?.revision,graphWriterProtocol:152},()=>current(turn));
  if(!current(turn))return;
  // Edits made while the RPC was pending are still unsaved; never rewind the canvas.
  const toClose=closeAfterSave===source&&source===activeTab&&edited===version?source:null,returnTo=closeSaveReturn;
  closeAfterSave=null;closeSaveReturn=null;
  if(source.base){
   if(toClose)openLocal();
   else createTab(document,row);
  }else{mode='account';record=row;savedVersion=edited;activeTab.owner=actor;}
  if((fromDialog||name.value.trim()===providedName)&&!(toClose&&source.base))name.value=row.name;
  if(fromDialog)saveDialog.close();
  renderList([{id:row.id,name:row.name},...listedRows.filter(r=>r.id!==row.id)],row.id);
  updateStorage();renderTabs();saveSession();msg('«'+row.name+'» граф хадгалагдлаа.');
  if(toClose){finish(turn);removeTab(toClose);if(returnTo&&!returnTo.parked&&tabs.includes(returnTo))switchTab(returnTo,true);}
  void loadList(row.id,true);
 }catch(e){if(current(turn)){
  msg(e.message);
  if(fromDialog)newStatus.textContent=e.message;
  if(e.code==='GRAPH_NAME_TAKEN')nameError=true;
  if(nameError)(fromDialog?newName:name).setAttribute('aria-invalid','true');
 }}
 finally{if(current(turn)){
  finish(turn);
  if(nameError)(fromDialog?newName:name).focus();
  else if(fromDialog&&!saveDialog.open)saveNew.focus();
 }}
}
save.onclick=()=>void store('update');
function showSaveAs(){
 if(!actor||job)return;
 newStatus.textContent='';newName.removeAttribute('aria-invalid');
 newName.value=record&&comparableName(name.value)===comparableName(record.name)?'':name.value.trim();
 saveDialog.showModal();newName.focus();newName.select();
}
saveNew.onclick=showSaveAs;
newCancel.onclick=()=>{if(!job)saveDialog.close();};
$('gs-save-as-form').onsubmit=event=>{event.preventDefault();if(saveDialog.open)void store('new',true);};
name.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();void store(record?'update':'new');}});
// Replace only the explicitly selected account file, with its exact revision.
if(saveExisting&&overwriteDialog){
 const placeholder=()=>{const o=new Option(siteText('Файл сонгох…','Choose a file…'),'');o.disabled=true;o.selected=true;return o;};
 saveExisting.onclick=async()=>{
  if(overwriteDialog.open)return;
  const turn=begin('overwrite-list');if(!turn)return;
  closeFiles(true);
  overwriteChoice.replaceChildren(placeholder());overwriteStatus.textContent='Хадгалсан графуудыг ачаалж байна…';
  overwriteDialog.showModal();
  try{
   const rows=await listGraphs(client);if(!current(turn)||!overwriteDialog.open)return;
   overwriteChoice.append(...graphOptions(rows));overwriteChoice.value='';
   overwriteStatus.textContent=rows.length?'':'Таны санд граф алга.';
  }catch(e){if(current(turn))overwriteStatus.textContent=e.message;}
  finally{if(current(turn)){finish(turn);overwriteChoice.focus({preventScroll:true});}}
 };
 overwriteChoice.onchange=()=>{overwriteStatus.textContent='';updateControls();};
 overwriteCancel.onclick=()=>{if(!job)overwriteDialog.close();};
 overwriteDialog.oncancel=event=>{if(job)event.preventDefault();};
 overwriteDialog.addEventListener('close',()=>fileToggle.focus({preventScroll:true}));
 $('gs-save-existing-form').onsubmit=async event=>{
  event.preventDefault();
  const id=overwriteChoice.value;if(!id||!overwriteDialog.open)return;
  if(activeTab.base&&tabs.length>=12){overwriteStatus.textContent=tr('Эхлээд нэг таб хаана уу.','Close a tab first.');return;}
  const turn=begin('overwrite');if(!turn)return;
  try{
   if(tabs.some(t=>t!==activeTab&&t.record?.id===id))throw Error(tr('Энэ файл өөр таб дээр нээлттэй байна.','This file is open in another tab.'));
   const target=record?.id===id?record:await getGraph(client,id);
   if(!current(turn)||!overwriteDialog.open)return;
   if(!window.confirm(siteText('«'+target.name+'» файлын өмнөх агуулгыг одоогийн самбараар солих уу?',
    'Replace the contents of “'+target.name+'” with the current canvas?')))return;
   const document=studio.value(),edited=version;
   overwriteStatus.textContent='Графыг санд хадгалж байна…';
   const row=await saveGraph(client,{id:target.id,name:target.name,document,revision:target.revision,graphWriterProtocol:152},()=>current(turn));
   if(!current(turn))return;
   if(activeTab.base)createTab(document,row);
   else{mode='account';record=row;savedVersion=edited;activeTab.owner=actor;name.value=row.name;}
   overwriteDialog.close();renderList([{id:row.id,name:row.name},...listedRows.filter(r=>r.id!==row.id)],row.id);
   updateStorage();renderTabs();saveSession();refreshDraftRecovery();msg('«'+row.name+'» граф хадгалагдлаа.');void loadList(row.id,true);
  }catch(e){if(current(turn)){overwriteStatus.textContent=e.message;msg(e.message);}}
  finally{if(current(turn))finish(turn);}
 };
}
function libraryNameTaken(title,exceptId){
 const key=comparableName(title);
 return listedRows.some(row=>row.id!==exceptId&&comparableName(row.name)===key);
}
function copyName(title){
 let candidate,index=1;
 do{
  const suffix=tr(' · Хуулбар',' · Copy')+(index===1?'':' '+index);
  candidate=[...title].slice(0,100-suffix.length).join('').trimEnd()+suffix;
  index++;
 }while(libraryNameTaken(candidate));
 return candidate;
}
function validLibraryName(report=false){
 const title=renameName.value.trim(),target=renameTarget;
 if(!target)return false;
 const unchanged=!target.copy&&title===target.name;
 let error='';
 if(!title)error=tr('Нэр оруулна уу.','Enter a name.');
 else if([...title].length>100)error=tr('Графын нэр 1–100 тэмдэгттэй байна.','Use up to 100 characters.');
 else if(!unchanged&&libraryNameTaken(title,target.copy?null:target.id))
  error=tr('Таны санд ийм нэртэй граф байна. Графтаа өөр нэр өгнө үү.','You already have a graph with this name. Choose a different name.');
 if(report){
  renameStatus.textContent=error;
  if(error)renameName.setAttribute('aria-invalid','true');else renameName.removeAttribute('aria-invalid');
 }
 return !unchanged&&!error;
}
function describeGraphTarget(target){
 const label=document.createElement('strong'),detail=document.createElement('small');
 label.textContent=target.name;detail.textContent=target.id+' · '+tr('Хувийн','Private');
 renameIdentity.replaceChildren(uiIcon('network',20),label,detail);
 if(target.copy){
  const raw=target.document;
  const preview=renderGraphArtboard(raw.artboard?raw:{...raw,artboard:defaultCanvasBoard()},{lang:siteLanguage(),label:target.name});
  preview.classList.add('gs-library-copy-preview');renameIdentity.append(preview);
 }
}
renameClose.append(uiIcon('x',20));
rename.onclick=()=>showGraphNameDialog(select.value);
async function showGraphNameDialog(id,copy=false){
 if(!id||renameDialog.open)return;
 const turn=begin('rename-prepare');if(!turn)return;
 try{
  // Renaming an open graph must retain the editor's revision. Duplicate always
  // previews the saved version, never the active canvas or an unrelated draft.
  const target=!copy&&record?.id===id?record:await getGraph(client,id);
  if(!current(turn))return;
  renameTarget={...target,copy};describeGraphTarget(renameTarget);
  $('gs-rename-title').textContent=copy?tr('Граф хувилах','Duplicate graph'):tr('Графын нэр өөрчлөх','Rename graph');
  $('gs-rename-help').textContent=copy?
   tr('Хадгалсан хувилбарыг шинэ ID-тайгаар хувийн санд хуулна. Эх граф хэвээр үлдэнэ.','Save an independent copy of the saved version with a new ID to your private library. The original stays intact.'):
   tr('Зөвхөн нэр өөрчлөгдөнө. ID болон холбоос хэвээр үлдэнэ. Самбар дээрх засвар хадгалагдахгүй.','Only the name changes. The ID and links stay the same. Canvas edits are not saved.');
  renameDialog.querySelector('label').textContent=copy?tr('Хуулбарын нэр','Copy name'):tr('Шинэ нэр','New name');
  renameClose.setAttribute('aria-label',tr('Хаах','Close'));
  renameSubmit.textContent=copy?tr('Хувилах','Duplicate'):tr('Хадгалах','Save');
  renameName.value=copy?copyName(target.name):target.name;
  renameStatus.textContent='';renameName.removeAttribute('aria-invalid');
  renameDialog.showModal();
 }catch(e){if(current(turn)){renameTarget=null;msg(e.message);}}
 finally{if(current(turn)){finish(turn);if(renameDialog.open){renameName.focus();renameName.select();}}}
}
renameName.oninput=()=>{renameSubmit.disabled=!!job||!validLibraryName(true);};
function closeGraphNameDialog(){
 renameTarget=null;renameIdentity.replaceChildren();renameDialog.close();
}
renameClose.onclick=renameCancel.onclick=()=>{
 if(job)return;
 const id=renameTarget?.id;closeGraphNameDialog();focusLibraryRename(id);
};
renameDialog.oncancel=event=>{event.preventDefault();renameCancel.click();};
async function duplicateSavedGraph(target,title,turn){
 const latest=await getGraph(client,target.id);
 if(!current(turn))return;
 if(latest.revision!==target.revision)
  throw Error(tr('Граф өөр газраас шинэчлэгдсэн байна. Дахин нээж оролдоно уу.','This graph changed elsewhere. Reopen it before duplicating.'));
 // The session can change during the writer capability probe, before the
 // scheduled account UI refresh. Check the owner again at the RPC boundary.
 const ownerClient={async rpc(method,args){
  const {data,error}=await client.auth.getSession();
  if(error||!current(turn)||data?.session?.user?.id!==turn.actor)
   throw Error(tr('Бүртгэл өөрчлөгдсөн тул хуулбарыг хадгалсангүй.','Account changed. The copy was not saved.'));
  return client.rpc(method,args);
 }};
 const row=await saveGraph(ownerClient,{name:title,document:latest.document,graphWriterProtocol:152},()=>current(turn));
 if(!current(turn))return;
 if(row.id===target.id||listedRows.some(r=>r.id===row.id)||row.name!==title||row.revision!==1)
  throw Error(tr('Хуулбарыг баталгаажуулж чадсангүй. Жагсаалтаа шинэчилнэ үү.','Could not confirm the copy. Refresh the library.'));
 return row;
}
$('gs-rename-form').onsubmit=async event=>{
 event.preventDefault();
 const target=renameTarget;
 if(job||!target||!renameDialog.open||renameName.hasAttribute('aria-invalid')||!validLibraryName(true))return;
 const title=graphName(renameName.value);
 const turn=begin(target.copy?'duplicate-saved':'rename');if(!turn)return;
 let resultId='';
 try{
  renameStatus.textContent=target.copy?tr('Хуулбарыг хадгалж байна…','Saving copy…'):tr('Нэрийг өөрчилж байна…','Renaming…');
  const row=target.copy?await duplicateSavedGraph(target,title,turn):await renameGraph(client,{id:target.id,revision:target.revision,name:title});
  if(!current(turn))return;
  if(target.copy){
   lastLibraryCopy=row.id;
   renderList([row,...listedRows],row.id);
  }else{
   if(record?.id===row.id){
    if(name.value.trim()===record.name)name.value=row.name; // preserve unrelated draft title changes
    record=row;updateStorage(); // don't reset savedVersion, canvas, or undo history
   }
   renderList(listedRows.map(r=>r.id===row.id?row:r),row.id);
   for(const tab of tabs)if(tab!==activeTab&&tab.record?.id===row.id){
    if(tab.title===tab.record.name)tab.title=row.name;
    tab.record={...tab.record,name:row.name,revision:row.revision};
   }
   renderTabs();queueSession();
  }
  resultId=row.id;closeGraphNameDialog();
  msg(target.copy?tr('Хуулбарыг хувийн санд хадгаллаа.','Copy saved to your private library.'):tr('Графын нэрийг өөрчиллөө.','Graph renamed.'));
  await loadList(row.id,true);
 }catch(e){if(current(turn)){
  if(e.code==='GRAPH_NAME_TAKEN')renameName.setAttribute('aria-invalid','true');
  renameStatus.textContent=e.message;msg(e.message);
 }}finally{if(current(turn)){
  finish(turn);
  if(renameDialog.open)renameName.focus();
  else focusLibraryRename(resultId);
 }}
};
remove.onclick=async()=>{
 if(!actor||job||!record)return;
 const target=record;
 if(!window.confirm(translateUI('«'+target.name+'» графыг бүрмөсөн устгах уу? Хадгалаагүй засвар алга болно. Хичээлд өмнө нь оруулсан граф өөрчлөгдөхгүй.',document.body)))return;
 const turn=begin('delete');if(!turn)return;
 msg('Графыг устгаж байна…');
 try{
  await deleteGraph(client,target);if(!current(turn))return;
  renderList(listedRows.filter(r=>r.id!==target.id),select.value);
  if(activeTab.base)openLocal();else removeTab(activeTab);msg('«'+target.name+'» графыг устгалаа.');void loadList(undefined,true);
 }catch(e){if(current(turn))msg(e.message);}
 finally{if(current(turn)){finish(turn);(record?remove:saveNew).focus({preventScroll:true});}}
};
let selectedTemplate='',libraryObserver=null;
const previews=new Map(),pendingPreviews=new Map();
function focusLibraryRename(id){
 const summary=[...library.querySelectorAll('.gs-library-entry')].find(el=>el.dataset.graphId===id)?.querySelector('summary')||
  $('gs-library-results').querySelector('button')||libraryQuery;
 (summary?.getClientRects().length&&!library.hidden?summary:rename.disabled||!rename.getClientRects().length?libraryToggle:rename).focus({preventScroll:true});
}
function localizeLibrary(){
 const search=tr('Нэрээр хайх','Search by name'),sort=tr('Граф эрэмбэлэх','Sort graphs'),refreshLabel=tr('Графын жагсаалт шинэчлэх','Refresh graphs');
 libraryRefresh.replaceChildren(uiIcon('rotate-cw'));libraryQuery.placeholder=search;libraryQuery.setAttribute('aria-label',search);
 libraryOrder.setAttribute('aria-label',sort);libraryRefresh.setAttribute('aria-label',refreshLabel);libraryRefresh.title=refreshLabel;
 const choices=[tr('Сүүлд шинэчилсэн','Recently updated'),tr('Нэр (А–Я)','Name (A–Z)'),tr('Нэр (Я–А)','Name (Z–A)')];
 [...libraryOrder.options].forEach((option,i)=>option.textContent=choices[i]);
 if(!library.hidden)paintLibrary();
}
function downloadGraphJson(doc,name){
 const blob=new Blob([JSON.stringify(doc,null,2)],{type:'application/json'});
 if(blob.size>100000)throw Error(jsonLimitText());
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=graphFileName(name);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function useLibraryGraph(row,action){
 const turn=begin(action);if(!turn)return;
 msg(tr('Графыг ачаалж байна…','Loading graph…'));
 try{
  const saved=await getGraph(client,row.id);if(!current(turn))return;
  if(action==='export'){
    downloadGraphJson(saved.document,saved.name);
    msg(tr('Графыг JSON хэлбэрээр татлаа.','Graph downloaded as JSON.'));
  }else{
    createTab(saved.document,null,{kind:'account',changed:true,title:saved.name+' '+tr('(хуулбар)','(copy)')});
    msg(tr('Хуулбарыг шинэ ноорогт нээлээ.','Opened a copy as a new draft.'));
  }
 }catch(e){if(current(turn))msg(e.message);}
 finally{finish(turn);}
}
const smallLibrary=matchMedia('(max-width:700px)');
const libraryFilter=$('gs-library-filter');
function fitLibraryFilter(){libraryFilter.open=!smallLibrary.matches||!!libraryQuery.value.trim();}
smallLibrary.addEventListener('change',fitLibraryFilter);fitLibraryFilter();
libraryQuery.oninput=libraryOrder.onchange=paintLibrary;
select.onchange=()=>selectLibraryGraph(select.value);
// The language service translates each existing text node in place.
for(const [button,glyph] of [[open,'folder-open'],[rename,'pencil'],[saveNew,'save']]){
 button.prepend(uiIcon(glyph,17));
}
onSiteLanguage(localizeLibrary);
localizeLibrary();
function selectLibraryGraph(id){
 const row=listedRows.find(item=>item.id===id),result=$('gs-library-grid');
 const cards=[...result.querySelectorAll('.gs-library-card[data-graph-id]')];
 const selected=cards.find(card=>card.dataset.graphId===row?.id);
 selectedGraphId=selected?.dataset.graphId??'';
 if(selected)select.value=selectedGraphId;
 for(const card of cards){
  const active=card===selected;card.setAttribute('aria-pressed',String(active));
  card.closest('.gs-library-entry').classList.toggle('gs-library-entry-selected',active);
 }
 const selectedEntry=selected?.closest('.gs-library-entry');
 selectedPanel.hidden=!selectedEntry;
 if(selectedEntry){
  const titleButton=document.createElement('button');
  titleButton.type='button';titleButton.textContent=row.name;titleButton.dataset.libraryAction='open-title';
  titleButton.title=tr('Нээх','Open')+' · '+row.name;
  titleButton.onclick=()=>openLibraryGraph(row.id);
  selectedTitle.replaceChildren(titleButton);selectedEntry.insertBefore(selectedPanel,selectedEntry.querySelector('details'));
 }else{
  selectedTitle.textContent='';result.after(selectedPanel);
 }
 updateControls();
}
async function graphPreview(row){
 const key=epoch+':'+row.id+':'+(row.revision??'')+':'+(row.updatedAt??'');
 if(previews.has(key))return previews.get(key);
 if(!pendingPreviews.has(key)){
  const generation=epoch;
  const job=getGraph(client,row.id).then(result=>{
   if(generation===epoch){
    if(previews.size>=36)previews.delete(previews.keys().next().value);
    previews.set(key,result.document);
   }
   return result.document;
  }).finally(()=>pendingPreviews.delete(key));
  pendingPreviews.set(key,job);
 }
 return pendingPreviews.get(key);
}
function positionLibraryMenu(menu){
 const actions=menu.querySelector('.gs-library-card-actions');
 const rect=menu.getBoundingClientRect(),bounds=library.getBoundingClientRect();
 const above=rect.top-Math.max(bounds.top,0)-10;
 const below=Math.min(bounds.bottom,innerHeight)-rect.bottom-10;
 const up=above>below&&below<actions.scrollHeight+2;
 menu.toggleAttribute('data-open-above',up);
 actions.style.maxHeight=Math.max(44,Math.floor(up?above:below))+'px';
}
function bindLibraryMenu(menu,summary,actions){
 let fromEnd=false;
 menu.addEventListener('toggle',()=>{
  if(!menu.open)return;
  for(const other of library.querySelectorAll('.gs-library-card-menu[open]'))if(other!==menu)other.open=false;
  positionLibraryMenu(menu);
  const items=actions.querySelectorAll('button:enabled');
  items[fromEnd?items.length-1:0]?.focus({preventScroll:true});
  actions.scrollTop=fromEnd?actions.scrollHeight:0;
  fromEnd=false;
 });
 menu.addEventListener('focusout',event=>{
  if(event.relatedTarget&&!menu.contains(event.relatedTarget))menu.open=false;
 });
 menu.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&menu.open){
   event.preventDefault();event.stopPropagation();menu.open=false;summary.focus({preventScroll:true});return;
  }
  if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  event.preventDefault();
  const last=event.key==='ArrowUp'||event.key==='End';
  if(!menu.open){fromEnd=last;menu.open=true;return;}
  const items=[...actions.querySelectorAll('button:enabled')],index=items.indexOf(event.target);
  if(!items.length)return;
  const next=index<0||event.key==='Home'||event.key==='End'?(last?items.length-1:0):(index+items.length+(last?-1:1))%items.length;
  items[next].focus();
 });
}
document.addEventListener('pointerdown',event=>{
 const menu=library.querySelector('.gs-library-card-menu[open]');
 if(menu&&!menu.contains(event.target))menu.open=false;
},true);
window.addEventListener('resize',()=>{
 const menu=library.querySelector('.gs-library-card-menu[open]');
 if(menu)positionLibraryMenu(menu);
});
function paintLibrary(){
 libraryObserver?.disconnect();
 const target=$('gs-library-grid');if(!target)return;
 target.after(selectedPanel);
 target.replaceChildren();
 const status=$('gs-library-results');status.textContent='';
 if(!actor){selectLibraryGraph('');return;}
 const lang=siteLanguage(),query=libraryQuery.value.trim().normalize('NFC').toLocaleLowerCase(lang);
 const rows=listedRows.filter(row=>row.name.normalize('NFC').toLocaleLowerCase(lang).includes(query));
 if(libraryOrder.value==='recent'){
   rows.sort((a,b)=>(Date.parse(b.updatedAt)||0)-(Date.parse(a.updatedAt)||0));
 }else{
   const collator=new Intl.Collator(lang,{numeric:true,sensitivity:'base'});
   rows.sort((a,b)=>collator.compare(a.name,b.name)*(libraryOrder.value==='name-desc'?-1:1));
 }
 $('gs-library-count').textContent=tr(rows.length+' граф',rows.length===1?'1 graph':rows.length+' graphs');
 if(query)status.textContent=rows.length?tr(rows.length+' граф олдлоо.',rows.length+' matching graphs.'):tr('Тохирох граф олдсонгүй.','No matching graphs.');
 if(query&&lastLibraryCopy&&!rows.some(row=>row.id===lastLibraryCopy)&&listedRows.some(row=>row.id===lastLibraryCopy)){
  const link=document.createElement('button');
  link.type='button';link.textContent=tr('Хуулбарыг нээх','Open copy');link.dataset.libraryAction='open-copy';
  link.onclick=()=>openLibraryGraph(lastLibraryCopy);
  status.append(' ',link);
 }
 const generation=epoch;
 const paint=async card=>{
  const id=card.dataset.graphId,row=listedRows.find(i=>i.id===id),art=card.firstElementChild;
  if(!row||generation!==epoch||!card.isConnected)return;
  try{
   const raw=await graphPreview(row);
   if(card.isConnected&&!library.hidden&&generation===epoch)art.replaceChildren(renderGraphArtboard(raw.artboard?raw:{...raw,artboard:defaultCanvasBoard()},{lang:siteLanguage(),label:row.name}));
  }catch{if(card.isConnected)art.textContent=tr('Зураг ачаалаагүй','Preview unavailable');}
 };
 const pending=[];let running=0;
 function drain(){while(pending.length&&running<3){running++;void paint(pending.shift()).finally(()=>{running--;drain();});}}
 libraryObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const {target:card,isIntersecting} of entries)if(isIntersecting){libraryObserver?.unobserve(card);pending.push(card);}drain();
 },{root:library,rootMargin:'80px'}):null;
 for(const row of rows){
  const entry=document.createElement('article'),menu=document.createElement('details'),summary=document.createElement('summary');
  const card=document.createElement('button'),art=document.createElement('div'),title=document.createElement('strong'),metadata=document.createElement('div');
  entry.className='gs-library-entry';entry.dataset.graphId=row.id;
  menu.className='gs-library-card-menu';menu.dataset.siteNoTranslate='';
  summary.append(uiIcon('ellipsis',22));summary.title=tr('Графын үйлдлүүд','Graph actions')+': '+row.name;summary.setAttribute('aria-label',summary.title);
  menu.append(summary);
  const actions=document.createElement('div');actions.className='gs-library-card-actions';
  for(const [icon,label,run] of [['folder-open',tr('Нээх','Open'),()=>{selectLibraryGraph(row.id);open.click();}],
    ['pencil',tr('Нэр өөрчлөх','Rename'),()=>{selectLibraryGraph(row.id);rename.click();}],
    ['copy',tr('Хувилах','Duplicate'),()=>void showGraphNameDialog(row.id,true)],
    ['file-pen-line',tr('Ноорог хуулбар үүсгэх','Duplicate to draft'),()=>void useLibraryGraph(row,'duplicate')],
    ['download',tr('JSON татах','Download JSON'),()=>void useLibraryGraph(row,'export')]]){
    const control=document.createElement('button');control.type='button';control.append(uiIcon(icon),label);control.dataset.libraryAction=icon;
    control.disabled=listing||!!job;control.onclick=()=>{menu.open=false;summary.focus({preventScroll:true});run();};actions.append(control);
  }
  menu.append(actions);bindLibraryMenu(menu,summary,actions);
  card.type='button';card.className='gs-library-card';card.dataset.graphId=row.id;card.dataset.siteNoTranslate='';
  art.className='gs-card-art';art.setAttribute('aria-hidden','true');title.textContent=row.name;
  metadata.append(title);
  if(row.updatedAt){
   const stamp=document.createElement('time');stamp.dateTime=row.updatedAt;
   stamp.textContent=new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeZone:'Asia/Ulaanbaatar'}).format(new Date(row.updatedAt));metadata.append(stamp);
  }
  card.append(art,metadata);
  card.onclick=event=>{
   if(job)return;
   selectLibraryGraph(row.id);
   if(event.target===title)open.click();
  };
  card.ondblclick=()=>{if(!job){selectLibraryGraph(row.id);open.click();}};
  card.onkeydown=event=>{
   if(event.key==='Enter'){event.preventDefault();selectLibraryGraph(row.id);open.click();return;}
   const delta=event.key==='ArrowDown'?1:event.key==='ArrowUp'?-1:0;
   if(delta){event.preventDefault();entry[delta<0?'previousElementSibling':'nextElementSibling']?.querySelector('.gs-library-card')?.focus();}
  };
  card.disabled=listing||!!job;entry.append(card,menu);target.append(entry);
  if(libraryObserver)libraryObserver.observe(card);else pending.push(card);
 }
 drain();
 selectLibraryGraph(rows.some(row=>row.id===selectedGraphId)?selectedGraphId:rows[0]?.id??'');
}
const createHeader=templateDialog.querySelector('.gs-template-header');
const createDismiss=document.createElement('button');
createDismiss.type='button';createDismiss.className='gs-new-dismiss';
createDismiss.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
createDismiss.onclick=()=>templateDialog.close();
createHeader.append(createDismiss);
const createControls=templateDialog.querySelector('.gs-new-controls');
const createCanvasTitle=document.createElement('h3');
createCanvasTitle.className='gs-new-canvas-title';
createControls.prepend(createCanvasTitle);
const createMultiply=document.createElement('span');
createMultiply.className='gs-new-multiply';createMultiply.textContent='×';createMultiply.setAttribute('aria-hidden','true');
createControls.children[1].after(createMultiply);
const newControlHints=['gs-new-width-hint','gs-new-height-hint'].map((id,i)=>{
 const hint=document.createElement('small');hint.id=id;hint.className='gs-new-control-hint';
 const input=createControls.querySelectorAll('input')[i];input.parentElement.append(hint);
 input.setAttribute('aria-describedby',id);return hint;
});
const createTemplateIcons={
 '':'<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="2 2"/>',
 'range-array':'<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M9 5v14m6-14v14"/>',
 'prefix-rectangle':'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18m6-18v18"/>',
 'segment-tree':'<path d="M12 7v4m-6 5v-5h12v5"/><rect x="10" y="3" width="4" height="4" rx="1"/><rect x="4" y="16" width="4" height="4" rx="1"/><rect x="16" y="16" width="4" height="4" rx="1"/>',
 'weighted-route':'<circle cx="6" cy="7" r="3"/><circle cx="18" cy="17" r="3"/><path d="m8.5 9 7 6m-2-1h3v-3"/>',
 'flowchart':'<circle cx="6" cy="5" r="2"/><circle cx="17" cy="11" r="2"/><circle cx="7" cy="19" r="2"/><path d="M6 7v4h9m2 2v6H9"/>',
 'coordinate-triangle':'<path d="m12 3 9 16H3z"/>'
};
const newNameOptions=$('gs-new-name').closest('details');
templateDialog.querySelector('.gs-template-body').append(newNameOptions);
function newDocument(){
 const height=$('gs-new-height').valueAsNumber;
 if(!validCanvasHeight(height))return null;
 if(!selectedTemplate)return blankWorkspace(height);
 const doc=makeGraphTemplate(selectedTemplate,siteLanguage()),board={...defaultCanvasBoard(),...doc.artboard,heightUnits:height};
 if(graphHeightUnits(doc)===height)return doc;
 const result=fitGraphHeight(doc,board,{overflows:height<graphHeightUnits(doc)});
 return result?.document??{...doc,artboard:board};
}
function previewTemplate(){
 const doc=newDocument();const preview=$('gs-template-preview');preview.replaceChildren();
 const lang=siteLanguage(),dimensions=$('gs-template-dimensions');
 if(doc){
  const height=graphHeightUnits(doc),svg=renderGraphArtboard(doc,{lang,label:tr('Урьдчилсан харагдац','Preview')});
  svg.style.setProperty('--gs-canvas-ratio',String(100/height));
  preview.append(svg);
  dimensions.textContent='100 × '+new Intl.NumberFormat(lang,{maximumSignificantDigits:15}).format(height);
 }else{
  dimensions.textContent='';
  const hint=document.createElement('span');
  hint.textContent=tr('Өндрийг 10–1000 нэгжээр оруулна уу.','Enter a height from 10 to 1000 units.');
  preview.append(hint);
 }
 const entry=graphTemplates.find(t=>t.id===selectedTemplate);
 $('gs-template-preview-name').textContent=entry?tr(entry.mn,entry.en):tr('Хоосон самбар','Blank canvas');
 preview.toggleAttribute('data-empty-preview',!entry);
 $('gs-template-desc').textContent=entry?.id==='weighted-route'?tr('Сонгосон замыг цэнхэр өнгөөр ялгана.','The chosen route is highlighted in blue.'):entry?tr(entry.descriptionMn,entry.descriptionEn):tr('Өргөн нь 100 нэгж. Өндрийг тохируулж, хоосон самбараас эхэлнэ.','The width is 100 units. Adjust the height and start from a blank canvas.');
}
function localizeTemplatePicker(){
 const labels={
  'gs-recovery-menu':['Ноорог сэргээх…','Recover draft…'],'gs-recovery-title':['Ноорог сэргээх','Recover draft'],'gs-recovery-dismiss':['Хаах','Close'],
  'gs-library-title':['Графын сан','Graph Library'],
  'gs-new-graph':['+ Шинэ граф','+ New Graph'],'gs-local-graph':['Хөтчийн ноорог руу','Open browser draft'],
  'gs-blank-canvas':['Шинээр үүсгэх…','New…'],'gs-file-open':['Нээх…','Open…'],'gs-file-save':['Хадгалах','Save'],
  'gs-file-save-as':['Өөр нэрээр хадгалах…','Save As…'],'gs-template-title':['Шинэ граф үүсгэх','Create New'],
  'gs-template-intro':['Хоосон самбар эсвэл бэлэн загвараас сонгоно уу.','Start with a blank canvas or choose a template.'],
  'gs-library-open-title':['Нээлттэй самбарыг хадгалах','Save current drawing'],
  'gs-library-saved-title':['Хадгалсан графууд','Saved graphs'],
  'gs-library-filter-label':['Хайлт, эрэмбэ','Search and sort'],
  'gs-library-selected-label':['Сонгосон граф','Selected graph'],
  'gs-template-preview-title':['Урьдчилан харах','Preview'],
  'gs-template-label':['Загвар сонгох','Choose a template'],'gs-template-apply':['Үүсгэх','Create'],
  'gs-template-close':['Болих','Cancel'],'gs-new-name-label':['Графын нэр (заавал биш)','Graph name (optional)'],'gs-new-height-label':['Өндөр · 10–1000','Height · 10–1000'],'gs-new-width-label':['Өргөн · тогтмол','Width · fixed']
 };
 for(const [id,words] of Object.entries(labels))$(id).textContent=tr(...words);
 for(const [control,icon,label] of [[fileToggle,'file-text',tr('Файл','File')],[libraryToggle,'book-open',tr('Графын сан','Graph Library')]]){
  control.replaceChildren(uiIcon(icon,20));control.title=label;control.setAttribute('aria-label',label);control.dataset.siteNoTranslate='';
 }
 createDismiss.setAttribute('aria-label',tr('Хаах','Close'));createDismiss.title=createDismiss.getAttribute('aria-label');
 createCanvasTitle.textContent=tr('Самбарын хэмжээ','Canvas size');
 newControlHints[0].textContent=tr('Тогтмол','Fixed');
 newControlHints[1].textContent=tr('10–1000 нэгж','10–1000 units');
 $('gs-tab-new').setAttribute('aria-label',tr('Шинэ таб','New tab'));
 tabBar.setAttribute('aria-label',tr('Нээлттэй графууд','Open graphs'));renderTabs();

 const grid=$('gs-template-grid');grid.replaceChildren();
 for(const entry of [{id:'',mn:'Хоосон самбар',en:'Blank canvas'},...graphTemplates]){
  const button=document.createElement('button'),art=document.createElement('div'),title=document.createElement('strong');
  button.type='button';button.className='gs-library-card';button.setAttribute('aria-pressed',String(entry.id===selectedTemplate));
  art.className='gs-card-art';art.setAttribute('aria-hidden','true');
  const doc=entry.id?makeGraphTemplate(entry.id,siteLanguage()):blankWorkspace();
  art.append(renderGraphArtboard(doc,{lang:siteLanguage(),label:tr(entry.mn,entry.en)}));
  const icon=document.createElement('span');icon.className='gs-new-template-icon';icon.setAttribute('aria-hidden','true');
  icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+createTemplateIcons[entry.id]+'</svg>';
  title.textContent=tr(entry.mn,entry.en);button.append(art,icon,title);
  button.onclick=()=>{selectedTemplate=entry.id;for(const control of grid.children)control.setAttribute('aria-pressed',String(control===button));previewTemplate();};
  grid.append(button);
 }
 previewTemplate();
}
localizeTemplatePicker();onSiteLanguage(localizeTemplatePicker);
$('gs-new-height').oninput=previewTemplate;
$('gs-template-close').onclick=()=>templateDialog.close();
$('gs-template-form').onsubmit=event=>{
 event.preventDefault();if(!templateDialog.open||job)return;
 try{const doc=newDocument();if(!doc)return;const rawName=$('gs-new-name').value.trim();createTab(doc,null,{changed:true,template:selectedTemplate,title:rawName?graphName(rawName):''});templateDialog.close();saveSession();}
 catch(e){templateStatus.textContent=translateUI(e.message,document.body);}
};
const edgeDialog=$('gs-edge-list-dialog'),edgeText=$('gs-edge-list-text'),edgeNote=$('gs-edge-list-feedback');
const edgeBase=$('gs-edge-list-base'),edgeDirected=$('gs-edge-list-directed'),edgeCustom=$('gs-edge-list-custom');
const edgePreview=$('gs-edge-list-preview'),edgePlaceholder=$('gs-edge-list-preview-empty'),edgeSubmit=$('gs-edge-list-open');
const edgeDestination=createGraphDestination('new'),edgePopup=graphPopupFallback();
const edgeReveal=$('gs-edge-list-reveal'),edgeRevealLabel=$('gs-edge-list-reveal-label');
$('gs-edge-list-destination').append(edgeDestination.element);
edgeNote.after(edgePopup.element);
function updateEdgeDestination(){
 const adding=edgeDestination.value==='layer';
 edgeSubmit.textContent=adding?'Давхарга нэмэх':'Граф үүсгэх';
 edgeRevealLabel.hidden=!adding||!studio?.requiresTopologyReveal();
}
const readEdgeList=()=>parseWeightedEdgeList(edgeText.value,{base:Number(edgeBase.value),directed:edgeDirected.checked,custom:edgeCustom.value,artboard:true});
let edgeSummaryTimer,edgeTrigger=null,edgeStudio=null,edgeEpoch=0;
function updateEdgeSummary(){
 clearTimeout(edgeSummaryTimer);
 if(!edgeDialog.open)return;
 const populated=!!edgeText.value.trim();
 edgeText.removeAttribute('aria-invalid');
 edgeSubmit.disabled=!populated;
 edgePreview.replaceChildren();edgePlaceholder.hidden=false;
 if(!populated){edgeNote.textContent='Графыг нээхээс өмнө оролтыг шалгана.';return;}
 try{
  const doc=readEdgeList();
  // The preview and new Studio workspace use the same authored geometry.
  const preview=renderGraphArtboard(doc,{lang:siteLanguage(),
    label:siteText('Оролтоор үүсэх граф','Graph created from input')});
  preview.dataset.siteNoTranslate='';
  edgePreview.append(preview);edgePlaceholder.hidden=true;
  const notes=doc.nodes.filter(n=>n.annotation).length,weights=doc.edgeStyles?.filter(s=>s.label).length??0;
  edgeNote.textContent=doc.nodes.length+' орой, '+doc.edges.length+' ирмэг'+(notes?' · '+notes+' оройн утга':'')+(weights?' · '+weights+' ирмэгийн жин/шошго':'')+'.';
 }catch(e){edgeText.setAttribute('aria-invalid','true');edgeNote.textContent=e.message;}
}
edgeText.addEventListener('input',()=>{edgePopup.clear();clearTimeout(edgeSummaryTimer);edgeSummaryTimer=setTimeout(updateEdgeSummary,140);});
for(const option of [edgeBase,edgeDirected,edgeCustom])option.addEventListener('change',()=>{edgePopup.clear();updateEdgeSummary();});
edgeDestination.element.addEventListener('change',()=>{edgePopup.clear();updateEdgeDestination();updateEdgeSummary();});
onSiteLanguage(updateEdgeSummary);
function openEdgeDialog(trigger){
 if(job||edgeDialog.open)return;
 edgeTrigger=trigger;edgeStudio=studio;edgeEpoch=epoch;closeFiles(trigger===fileToggle);
 edgeCustom.value='auto';edgeReveal.checked=false;
 edgeDestination.reset();edgePopup.clear();updateEdgeDestination();
 edgeDialog.showModal();edgeText.focus();updateEdgeSummary();
}
$('gs-edge-list').onclick=()=>openEdgeDialog(fileToggle);
edgeDialog.addEventListener('close',()=>{clearTimeout(edgeSummaryTimer);edgeTrigger?.focus({preventScroll:true});edgeTrigger=null;edgeStudio=null;edgePopup.clear();});
for(const example of edgeDialog.querySelectorAll('[data-edge-example]'))example.addEventListener('click',()=>{
 edgeText.value=example.closest('figure').querySelector('code').textContent;
 edgeBase.value='1';edgeDirected.checked=false;edgeCustom.value='auto';
 edgePopup.clear();updateEdgeSummary();edgeText.focus({preventScroll:true});
});
$('gs-edge-list-close').onclick=()=>edgeDialog.close();
edgeSubmit.onclick=()=>{
 try{
  clearTimeout(edgeSummaryTimer);
  if(job)throw Error('Өмнөх үйлдэл дуусахыг хүлээнэ үү.');
  const doc=readEdgeList();
  if(edgeDestination.value==='new'){
   createTab(doc,null,{changed:true});
   edgeDialog.close();studio.message('Графыг тусдаа самбарт нээлээ. Одоогийн самбар өөрчлөгдөөгүй.');
  }else{
   if(edgeStudio!==studio||edgeEpoch!==epoch)throw Error('Самбар өөрчлөгдсөн байна. Оролтыг дахин нээнэ үү.');
   studio.insertGraph(doc,{revealExisting:edgeReveal.checked});
   if(activeTab.parked)switchTab(activeTab,true);
   edgeDialog.close();
  }
 }catch(e){
  updateEdgeSummary();
  edgeNote.textContent=e.message;
 }
};
const jsonFeedback=$('gs-json-feedback'),jsonError=$('gs-json-error'),jsonClose=$('gs-json-error-close');
const jsonLimitText=()=>tr('JSON файл 100 000 байтаас ихгүй байна.','Graph JSON files must be at most 100,000 bytes.');
function setJsonError(message=''){
 jsonClose.textContent=tr('Хаах','Dismiss');
 jsonFeedback.hidden=!message;
 jsonError.textContent=message;
}
jsonClose.onclick=()=>{setJsonError();fileToggle.focus();};
$('gs-import').onclick=()=>{closeFiles(true);file.click();};
file.onchange=async()=>{
 const generation=epoch,snapshot=studio;
 try{
  const f=file.files?.[0];if(!f||job)return;
  setJsonError();
  if(f.size>100000)throw Error(jsonLimitText());
  const doc=JSON.parse(await f.text());
  if(generation!==epoch||snapshot!==studio||job)return;
  if(doc?.type==='diagram'&&doc.kind==='graph'&&(!Array.isArray(doc.nodes)||!Array.isArray(doc.edges))){
   throw Error(tr('Графын JSON-д nodes ба edges жагсаалт хоёул байх ёстой.','Graph JSON must contain both nodes and edges arrays.'));
  }
  createTab(doc,null,{changed:true,jsonSource:true});
 }catch(e){if(generation===epoch&&snapshot===studio)setJsonError(e instanceof SyntaxError?
   tr('JSON файлын бичиглэл буруу. JSON-ээ шалгаад дахин оруулна уу.','Invalid JSON syntax. Check the file and try again.'):
   translateUI(e.message,document.body));}
 finally{file.value='';}
};
$('gs-export').onclick=()=>{
 closeFiles(true);setJsonError();
 try{
  downloadGraphJson(studio.value(),record?.name);
  activeTab.jsonCopy='current';renderTabs();queueSession();studio.message('Графыг JSON хэлбэрээр татлаа.');
 }catch(e){setJsonError(translateUI(e.message,document.body));}
};
window.addEventListener('pagehide',saveSession);
window.addEventListener('beforeunload',event=>{studio?.finishMotion();saveSession();if(unsaved()||tabs.some(t=>!t.base&&t.version!==t.savedVersion)){event.preventDefault();event.returnValue='';}});
let authKnown=false;
function authChanged(session){
 const uid=session?.user?.id??null;
 if(authKnown&&uid===actor)return;
 if(authKnown&&templateDialog.open)templateDialog.close();
 if(authKnown){studio?.closeGraphInsert();if(edgeDialog.open)edgeDialog.close();}
 const previousDirty=dirty();
 if(authKnown){saveSession();restoring=true;for(const tab of [...tabs])if(tab.owner)removeTab(tab);restoring=false;}
 authKnown=true;previews.clear();
 actor=uid;epoch++;job=null;listTurn++;listing=false;select.replaceChildren();listedRows=[];renameTarget=null;lastLibraryCopy='';libraryQuery.value='';selectLibraryGraph('');
 $('gs-library-grid').replaceChildren();$('gs-library-results').textContent='';
 if(renameDialog.open)closeGraphNameDialog();renameName.value='';renameStatus.textContent='';
 if(overwriteDialog?.open)overwriteDialog.close();
 if(saveDialog.open)saveDialog.close();newName.value='';newStatus.textContent='';
 if(mode==='account'&&!activeTab.base)openLocal();
 if(uid){const inLibrary=!library.hidden;restoreSession(uid);if(inLibrary)setLibraryOpen(true);}
 updateControls();
 if(uid){void loadList(undefined,previousDirty);if(previousDirty)msg('Бүртгэл солигдсон тул өмнөх графын хадгалаагүй засварыг хаалаа.');}
 else msg(previousDirty?'Бүртгэлээс гарсан тул онлайн графын хадгалаагүй засварыг хаалаа.':'Санд хадгалахын тулд нэвтэрнэ үү. Зурах, JSON болон хөтчийн ноорог нэвтрэхгүйгээр ажиллана.');
}
async function connect(){
 const cfg=window.THINK_CP_CONFIG;
 if(!cfg?.supabaseUrl||!cfg.supabaseKey){authChanged(null);return;}
 try{
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  client=createClient(cfg.supabaseUrl,cfg.supabaseKey);
  let authEvents=0;
  client.auth.onAuthStateChange((_event,session)=>{authEvents++;setTimeout(()=>authChanged(session),0);});
  const seq=authEvents,{data,error}=await client.auth.getSession();
  if(seq!==authEvents)return;if(error)throw error;authChanged(data.session);
 }catch{authChanged(null);msg('Нэвтрэлтийг шалгаж чадсангүй. Хөтчийн ноорог болон JSON ашиглаж болно.');}
}
createTab(null,null,{base:true});openLocal();
if(!explicitCanvas)activeTab.parked=true;
restoreSession(null);
if(!explicitCanvas)setLibraryOpen(true);
updateControls();renderTabs();$('gs-login').hidden=true;void connect();
