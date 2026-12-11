import {translateUI,siteText,siteLanguage,onSiteLanguage} from './site-i18n.js?v=165';
import {graphWorkspaceScope,readGraphDraft,writeGraphDraft,draftRecovery,createGraphDestination,graphPopupFallback} from './graph-local-workspace.js?v=153';
import {validateExtendedBlock} from './tutorial-blocks.js?v=167';
import {parseWeightedEdgeList} from './graph-edge-list.js?v=164';
import {defaultCanvasBoard} from './graph-height.js?v=164';
import {mountGraphStudio,sampleGraph} from './graph-studio.js?v=178';
import {deleteGraph,graphName,graphFileName,getGraph,listGraphs,graphOptions,renameGraph,saveGraph} from './graph-library.js?v=167';
import {graphTemplates,makeGraphTemplate} from './graph-studio-templates.js?v=151';
import {shapeElement} from './graph-shapes.js?v=164';
import {enhanceGraphMath} from './graph-math-label.js?v=149';
import {renderGraphArtboard} from './graph-artboard.js?v=175';


const $=id=>document.getElementById(id);
const workspace=graphWorkspaceScope(window.location.href);
const storage=$('gs-storage'),status=$('gs-account-status'),select=$('gs-saved-graphs'),name=$('gs-graph-name');
const open=$('gs-open-graph'),refresh=$('gs-refresh-graphs'),create=$('gs-new-graph'),home=$('gs-local-graph');
const save=$('gs-save-graph'),saveNew=$('gs-save-new-graph'),remove=$('gs-delete-graph');
const saveDialog=$('gs-save-as-dialog'),newName=$('gs-save-as-name'),newStatus=$('gs-save-as-feedback');
const newSubmit=$('gs-save-as-submit'),newCancel=$('gs-save-as-cancel');
const rename=$('gs-rename-graph'),renameDialog=$('gs-rename-dialog'),renameName=$('gs-rename-name');
const renameStatus=$('gs-rename-feedback'),renameSubmit=$('gs-rename-submit'),renameCancel=$('gs-rename-cancel');
let renameTarget=null,listedRows=[];
const file=$('gs-file'),fileMenu=$('gs-file-menu'),fileToggle=$('gs-file-menu-toggle');
const blank=$('gs-blank-canvas'),saveExisting=$('gs-save-existing'),overwriteDialog=$('gs-save-existing-dialog');
const overwriteChoice=$('gs-save-existing-choice'),overwriteStatus=$('gs-save-existing-status');
const overwriteSubmit=$('gs-save-existing-submit'),overwriteCancel=$('gs-save-existing-cancel');
const library=$('gs-library'),libraryToggle=$('gs-library-toggle');
const theme=$('theme-toggle'),themeKey='erdene-club:theme';
function placeLanguageControl(){
 const actions=document.querySelector('.gs-product-actions'),control=actions?.querySelector('[data-site-language-control]');
 if(control&&actions.lastElementChild!==control)actions.append(control);
}
// The shared language initializer can run before DOMContentLoaded or in its
// listener. Move the generated control so visual reading and tab order agree.
placeLanguageControl();
document.addEventListener('DOMContentLoaded',placeLanguageControl,{once:true});

function setTheme(value){
 const dark=value!=='light';
 document.documentElement.dataset.theme=dark?'dark':'light';
 theme.firstElementChild.textContent=dark?'☀':'☾';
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
 library.hidden=!value;libraryToggle.setAttribute('aria-expanded',String(value));
 if(focus)libraryToggle.focus({preventScroll:true});
}
libraryToggle.onclick=()=>setLibraryOpen(library.hidden);
library.addEventListener('keydown',event=>{
 if(event.key==='Escape'){event.preventDefault();setLibraryOpen(false,true);}
});

const templateDialog=$('gs-template-dialog'),templateChoice=$('gs-template-choice'),templateStatus=$('gs-template-status');
const msg=s=>{status.textContent=s;};
const comparableName=text=>text.trim().normalize('NFC').toLocaleLowerCase('mn');
let studio,client,actor=null,epoch=0,version=0,job=null,listTurn=0,listing=false;
let mode='local',record=null,savedVersion=0;
let localState={kind:'empty'},localUnsaved=false;
const dirty=()=>mode==='account'&&(!record||version!==savedVersion||name.value.trim()!==record.name);
const unsaved=()=>dirty()||(mode==='local'&&localUnsaved);
const mayLeave=()=>{studio?.finishMotion();return !unsaved()||window.confirm(translateUI('Энэ графын хадгалаагүй өөрчлөлтийг орхих уу?',document.body));};
const blankWorkspace=()=>({type:'diagram',kind:'graph',artboard:defaultCanvasBoard(),nodes:[],edges:[]});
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
recoverReload.onclick=()=>{if(mayLeave())openLocal();};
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
 if(mode==='account'){
  if(!record)draftNote('pending','Энэ графыг нэр өгч санд хадгалаарай. Хөтчийн ноорог өөрчлөгдөхгүй.');
  else if(dirty())draftNote('pending','Санд хараахан хадгалаагүй өөрчлөлт байна.');
  else draftNote('saved','Граф таны хувийн санд хадгалагдсан.');
 }
}
function updateControls(){
 $('gs-account-controls').hidden=!actor;$('gs-login').hidden=!!actor;
 home.hidden=mode==='local';save.hidden=remove.hidden=!record;
 select.disabled=!select.options.length||listing||!!job;
 open.disabled=rename.disabled=select.disabled;refresh.disabled=listing||!!job;
 for(const input of [create,home,saveNew,newSubmit,newCancel,renameSubmit,renameCancel])input.disabled=!!job;
 save.disabled=remove.disabled=!record||!!job;
 newName.readOnly=renameName.readOnly=!!job;
 $('gs-app').inert=job?.kind==='delete';
 if(blank)blank.disabled=!!job;
 if(saveExisting&&overwriteDialog){
  saveExisting.hidden=!actor;saveExisting.disabled=!!job;
  overwriteChoice.disabled=!!job;overwriteCancel.disabled=!!job;
  overwriteSubmit.disabled=!!job||!overwriteChoice.value;
 }
 $('gs-import').disabled=$('gs-template').disabled=$('gs-edge-list').disabled=$('gs-edge-list-primary').disabled=!!job;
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
function mount(doc){
 // Separate instances also isolate Undo history across documents and accounts.
 const next=mountGraphStudio($('gs-app'),doc,{graphLibrary:insertLibrary,onChange(){version++;if(mode==='local')localSave();else updateStorage();}});
 studio?.destroy();studio=next;version=0;savedVersion=0;
}
function openLocal(){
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
 mode='local';record=null;name.value='';name.removeAttribute('aria-invalid');updateControls();refreshDraftRecovery();
}
function openAccount(doc,row){
 mount(doc);mode='account';localUnsaved=false;record=row;name.value=row?.name??'';name.removeAttribute('aria-invalid');updateStorage();updateControls();
 recoveryPopup.clear();refreshDraftRecovery();
}
function renderList(rows,preferred){
 listedRows=rows;select.replaceChildren(...graphOptions(rows));
 if(rows.some(r=>r.id===preferred))select.value=preferred;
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
refresh.onclick=()=>void loadList();
open.onclick=async()=>{
 const id=select.value;if(!id)return;
 const turn=begin();if(!turn)return;msg('Графыг ачаалж байна…');
 try{
  const row=await getGraph(client,id);if(!current(turn))return;
  if(!mayLeave()){msg('Одоогийн графыг хэвээр үлдээлээ.');return;}
  openAccount(row.document,row);msg('«'+row.name+'» графыг нээлээ.');
 }catch(e){if(current(turn))msg(e.message);}
 finally{finish(turn);}
};
if(blank)blank.onclick=()=>{
 if(job)return;closeFiles(true);studio.finishMotion();
 if(unsaved()){
  const words=document.documentElement.lang==='en'
   ?'You have unsaved changes. Choose Cancel to save or export your work, or OK to open a blank canvas without saving.'
   :'Хадгалаагүй өөрчлөлт байна. Хадгалах эсвэл JSON татах бол «Болих», хадгалалгүй хоосон самбар нээх бол «OK» дарна уу.';
  if(!window.confirm(words)){msg('Одоогийн графыг хэвээр үлдээлээ.');return;}
 }
 if(mode==='account')openAccount(blankWorkspace(),null);
 else studio.replace(blankWorkspace());
 msg('100 × 100 хэмжээтэй хоосон самбар нээлээ.');
};
create.onclick=()=>{
 if(!actor||job||!mayLeave())return;
 openAccount(blankWorkspace(),null);
 msg('Шинэ граф нээлээ. Хөтчийн ноорог өөрчлөгдөөгүй.');name.focus();
};
home.onclick=()=>{
 if(!actor||job||!mayLeave())return;openLocal();msg('Энэ хөтчийн ноорог нээгдлээ.');
};
name.addEventListener('input',()=>{name.removeAttribute('aria-invalid');updateStorage();});
async function store(kind,fromDialog=false){
 if(kind==='update'&&!record)return;
 const turn=begin(kind);if(!turn)return;
 let nameError=false;
 try{
  const input=fromDialog?newName:name;
  let providedName;
  try{
   providedName=graphName(input.value);
   if(kind==='new'&&record&&comparableName(providedName)===comparableName(record.name))throw Error('Одоогийн графаас өөр нэр оруулна уу.');
  }catch(e){nameError=true;throw e;}
  const document=studio.value(),edited=version,ref=kind==='update'?record:null;
  msg('Графыг санд хадгалж байна…');
  if(fromDialog)newStatus.textContent='Шинэ графыг хадгалж байна…';
  const row=await saveGraph(client,{id:ref?.id,name:providedName,document,revision:ref?.revision,graphWriterProtocol:152},()=>current(turn));
  if(!current(turn))return;
  // Edits made while the RPC was pending are still unsaved; never rewind the canvas.
  mode='account';record=row;savedVersion=edited;
  if(fromDialog||name.value.trim()===providedName)name.value=row.name;
  if(fromDialog)saveDialog.close();
  renderList([{id:row.id,name:row.name},...listedRows.filter(r=>r.id!==row.id)],row.id);
  updateStorage();msg('«'+row.name+'» граф хадгалагдлаа.');void loadList(row.id,true);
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
saveNew.onclick=()=>{
 if(!actor||job)return;
 if(!record){void store('new');return;}
 newStatus.textContent='';newName.removeAttribute('aria-invalid');
 newName.value=comparableName(name.value)===comparableName(record.name)?'':name.value.trim();
 saveDialog.showModal();newName.focus();newName.select();
};
newName.oninput=()=>{newStatus.textContent='';newName.removeAttribute('aria-invalid');};
newCancel.onclick=()=>{if(!job)saveDialog.close();};
saveDialog.oncancel=event=>{if(job)event.preventDefault();};
$('gs-save-as-form').onsubmit=event=>{event.preventDefault();if(record&&saveDialog.open)void store('new',true);};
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
  const turn=begin('overwrite');if(!turn)return;
  try{
   const target=record?.id===id?record:await getGraph(client,id);
   if(!current(turn)||!overwriteDialog.open)return;
   if(!window.confirm(siteText('«'+target.name+'» файлын өмнөх агуулгыг одоогийн самбараар солих уу?',
    'Replace the contents of “'+target.name+'” with the current canvas?')))return;
   const document=studio.value(),edited=version;
   overwriteStatus.textContent='Графыг санд хадгалж байна…';
   const row=await saveGraph(client,{id:target.id,name:target.name,document,revision:target.revision,graphWriterProtocol:152},()=>current(turn));
   if(!current(turn))return;
   mode='account';record=row;savedVersion=edited;name.value=row.name;
   overwriteDialog.close();renderList([{id:row.id,name:row.name},...listedRows.filter(r=>r.id!==row.id)],row.id);
   updateStorage();refreshDraftRecovery();msg('«'+row.name+'» граф хадгалагдлаа.');void loadList(row.id,true);
  }catch(e){if(current(turn)){overwriteStatus.textContent=e.message;msg(e.message);}}
  finally{if(current(turn))finish(turn);}
 };
}
// Rename the selected library entry, not necessarily the open document. Keep the
// revision captured for this operation: fetching the latest revision of the
// *open* graph here would let a subsequent Save overwrite remote canvas edits.
rename.onclick=async()=>{
 const id=select.value;if(!id||renameDialog.open)return;
 const turn=begin('rename-prepare');if(!turn)return;
 try{
  const target=record?.id===id?record:await getGraph(client,id);
  if(!current(turn))return;
  renameTarget=target;renameName.value=target.name;renameName.removeAttribute('aria-invalid');
  renameStatus.textContent='';renameDialog.showModal();
 }catch(e){if(current(turn))msg(e.message);}
 finally{if(current(turn)){finish(turn);if(renameDialog.open){renameName.focus();renameName.select();}}}
};
renameName.oninput=()=>{renameStatus.textContent='';renameName.removeAttribute('aria-invalid');};
renameCancel.onclick=()=>{if(!job){renameTarget=null;renameDialog.close();rename.focus();}};
renameDialog.oncancel=event=>{if(job)event.preventDefault();else renameTarget=null;};
$('gs-rename-form').onsubmit=async event=>{
 event.preventDefault();
 const target=renameTarget;
 if(!target||!renameDialog.open)return;
 const turn=begin('rename');if(!turn)return;
 let badName=false;
 try{
  let title;try{title=graphName(renameName.value);}catch(e){badName=true;throw e;}
  if(title===target.name){renameDialog.close();renameTarget=null;msg('Графын нэр өөрчлөгдсөнгүй.');return;}
  renameStatus.textContent='Нэрийг өөрчилж байна…';
  const row=await renameGraph(client,{id:target.id,revision:target.revision,name:title});
  if(!current(turn))return;
  if(record?.id===row.id){
   if(name.value.trim()===record.name)name.value=row.name; // preserve unrelated draft title changes
   record=row;updateStorage(); // don't reset savedVersion, canvas, or undo history
  }
  // Preserve the committed title even when the independent list refresh fails.
  renderList(listedRows.map(r=>r.id===row.id?{id:row.id,name:row.name}:r),row.id);
  renameTarget=null;renameDialog.close();msg('Графын нэрийг өөрчиллөө.');void loadList(row.id,true);
 }catch(e){if(current(turn)){
  badName=badName||e.code==='GRAPH_NAME_TAKEN';
  if(badName)renameName.setAttribute('aria-invalid','true');
  renameStatus.textContent=e.message;msg(e.message);
 }}finally{if(current(turn)){
  finish(turn);
  if(badName)renameName.focus();
  else if(!renameDialog.open)(rename.disabled?libraryToggle:rename).focus({preventScroll:true});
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
  openLocal();msg('«'+target.name+'» графыг устгалаа.');void loadList(undefined,true);
 }catch(e){if(current(turn))msg(e.message);}
 finally{if(current(turn)){finish(turn);(record?remove:saveNew).focus({preventScroll:true});}}
};
const templateFrame={x:22,y:10,w:476,h:260};
const svgEl=(kind,attrs,text)=>{
 const element=document.createElementNS('http://www.w3.org/2000/svg',kind);
 for(const [key,value] of Object.entries(attrs))element.setAttribute(key,value);
 if(text!==undefined)element.textContent=text;
 return element;
};
function drawTemplatePreview(doc){
 const preview=$('gs-template-preview');
 const {x,y,w,h}=templateFrame;
 const px=p=>x+p*w/100,py=p=>y+p*h/100;
 const art=document.createDocumentFragment();
 for(const shape of doc.shapes??[])art.append(shapeElement(shape,templateFrame));
 if(!doc.shapesOnly){
  const nodes=new Map(doc.nodes.map(n=>[n.id,n]));
  for(const [i,[from,to]] of doc.edges.entries()){
   const st=doc.edgeStyles?.[i]??{},a=nodes.get(st.direction==='reverse'?to:from),b=nodes.get(st.direction==='reverse'?from:to);
   const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx*w/100,dy*h/100);
   const trim=Math.min(.35,13/Math.max(length,1));
   const stroke=st.color??'#64748B';
   art.append(shapeElement({type:'line',x1:a.x+dx*trim,y1:a.y+dy*trim,x2:b.x-dx*trim,y2:b.y-dy*trim,stroke,
    arrow:st.direction==='both'?'both':['forward','reverse'].includes(st.direction)?'end':'none'},templateFrame));
   if(st.label)art.append(enhanceGraphMath(svgEl('text',{x:px((a.x+b.x)/2),y:py((a.y+b.y)/2)-7,
    'text-anchor':'middle',fill:'currentColor','font-size':st.labelSize??11},st.label),st.label));
  }
  for(const node of doc.nodes){
   art.append(svgEl('circle',{cx:px(node.x),cy:py(node.y),r:12,fill:node.color??'#F5F8FC',stroke:'#64748B'}));
   art.append(enhanceGraphMath(svgEl('text',{x:px(node.x),y:py(node.y),fill:node.textColor??'#17263A','font-size':node.labelSize??11,
    'text-anchor':'middle','dominant-baseline':'central'},node.label),node.label));
  }
 }
 preview.replaceChildren(art);
 preview.setAttribute('aria-label',siteText('Загварын урьдчилсан харагдац: ','Template preview: ')+doc.caption);
}
function previewTemplate(){
 const entry=graphTemplates.find(t=>t.id===templateChoice.value);
 if(!entry)return;
 $('gs-template-desc').textContent=siteText(entry.descriptionMn,entry.descriptionEn);
 drawTemplatePreview(makeGraphTemplate(entry.id,siteLanguage()));
}
function localizeTemplatePicker(){
 $('gs-template').textContent=siteText('Загварууд','Templates');
 $('gs-template-title').textContent=siteText('Зураглалын загварууд','Diagram templates');
 $('gs-template-intro').textContent=siteText('Сурах бичгийн хэв маягтай жишээг сонгоод самбар дээр засна уу.',
  'Choose a textbook-style example, then edit it on the canvas.');
 $('gs-template-label').textContent=siteText('Загвар','Template');
 $('gs-template-apply').textContent=siteText('Загварыг нээх','Open template');
 $('gs-template-close').textContent=siteText('Болих','Cancel');
 const chosen=templateChoice.value;
 templateChoice.replaceChildren(...graphTemplates.map(t=>new Option(siteText(t.mn,t.en),t.id)));
 if(graphTemplates.some(t=>t.id===chosen))templateChoice.value=chosen;
 previewTemplate();
}
localizeTemplatePicker();onSiteLanguage(localizeTemplatePicker);templateChoice.onchange=previewTemplate;
$('gs-template').onclick=()=>{if(job)return;closeFiles(true);templateStatus.textContent='';templateDialog.showModal();templateChoice.focus();};
$('gs-template-close').onclick=()=>templateDialog.close();
$('gs-template-form').onsubmit=event=>{
 event.preventDefault();if(!templateDialog.open||job)return;
 try{
  const doc=makeGraphTemplate(templateChoice.value,siteLanguage());
  if(mode==='local'){
   if(!window.confirm(siteText(
    'Загварыг нээхэд хөтчийн одоогийн ноорог солигдоно. Буцаах товчоор сэргээж болно. Үргэлжлүүлэх үү?',
    'Opening a template replaces the browser draft. You can restore it with Undo. Continue?')))return;
   studio.replace(doc);
  }else{
   if(!mayLeave())return;
   openAccount(doc,null);
  }
  templateDialog.close();
  studio.message(siteText('Загварыг нээлээ. Зураглалаа самбар дээр засаж болно.',
   'Template opened. You can edit the diagram on the canvas.'));
  $('gs-app').querySelector('.gs-canvas')?.focus({preventScroll:true});
 }catch(e){templateStatus.textContent=translateUI(e.message,document.body);}
};
const edgeDialog=$('gs-edge-list-dialog'),edgeText=$('gs-edge-list-text'),edgeNote=$('gs-edge-list-feedback');
const edgeBase=$('gs-edge-list-base'),edgeDirected=$('gs-edge-list-directed'),edgeCustom=$('gs-edge-list-custom');
const edgePreview=$('gs-edge-list-preview'),edgePlaceholder=$('gs-edge-list-preview-empty'),edgeSubmit=$('gs-edge-list-open');
const edgePrimary=$('gs-edge-list-primary'),edgeDestination=createGraphDestination('new'),edgePopup=graphPopupFallback();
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
edgePrimary.onclick=()=>openEdgeDialog(edgePrimary);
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
   if(!edgePopup.launch(doc)){edgeNote.textContent='Шинэ таб автоматаар нээгдсэнгүй. Доорх холбоосоор нээнэ үү.';return;}
   edgeDialog.close();studio.message('Графыг тусдаа самбарт нээлээ. Одоогийн самбар өөрчлөгдөөгүй.');
  }else{
   if(edgeStudio!==studio||edgeEpoch!==epoch)throw Error('Самбар өөрчлөгдсөн байна. Оролтыг дахин нээнэ үү.');
   studio.insertGraph(doc,{revealExisting:edgeReveal.checked});
   edgeDialog.close();
  }
 }catch(e){
  updateEdgeSummary();
  edgeNote.textContent=e.message;
 }
};
$('gs-import').onclick=()=>{closeFiles(true);file.click();};
file.onchange=async()=>{
 const generation=epoch,snapshot=studio;
 try{
  const f=file.files?.[0];if(!f||job)return;
  if(f.size>100000)throw Error('Графын JSON файл 100KB-ээс ихгүй байна.');
  const doc=JSON.parse(await f.text());
  if(generation!==epoch||snapshot!==studio||job)return;
  if(mode==='local')studio.replace(doc);
  else if(mayLeave()){
   openAccount(doc,null);msg('JSON-ийг шинэ граф болгож нээлээ. Сан дахь өмнөх граф өөрчлөгдөөгүй.');
  }
 }catch(e){if(generation===epoch&&snapshot===studio)studio.message(e instanceof SyntaxError?'JSON файлын бүтэц буруу.':e.message);}
 finally{file.value='';}
};
$('gs-export').onclick=()=>{
 closeFiles(true);
 try{
  const doc=studio.value(),blob=new Blob([JSON.stringify(doc,null,2)],{type:'application/json'});
  if(blob.size>100000)throw Error('Графын JSON файл 100KB-ээс ихгүй байна.');
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=graphFileName(record?.name);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  studio.message('Графыг JSON хэлбэрээр татлаа.');
 }catch(e){studio.message(e.message);}
};
window.addEventListener('beforeunload',event=>{studio?.finishMotion();if(unsaved()){event.preventDefault();event.returnValue='';}});
let authKnown=false;
function authChanged(session){
 const uid=session?.user?.id??null;
 if(authKnown&&uid===actor)return;
 if(authKnown&&templateDialog.open)templateDialog.close();
 if(authKnown){studio?.closeGraphInsert();if(edgeDialog.open)edgeDialog.close();}
 authKnown=true;const previousDirty=dirty();
 actor=uid;epoch++;job=null;listTurn++;listing=false;select.replaceChildren();listedRows=[];renameTarget=null;
 if(renameDialog.open)renameDialog.close();renameName.value='';renameStatus.textContent='';
 if(overwriteDialog?.open)overwriteDialog.close();
 if(saveDialog.open)saveDialog.close();newName.value='';newStatus.textContent='';
 if(mode==='account')openLocal();else{name.value='';name.removeAttribute('aria-invalid');}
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
openLocal();$('gs-login').hidden=true;void connect();
