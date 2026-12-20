import {uiIcon} from './ui-icons.js?v=1';
import {translateUI,siteText,siteLanguage,setSiteLanguage,onSiteLanguage} from './site-i18n.js?v=165';
import {editorAutosaveEnabled,onEditorAutosaveChange} from './editor-autosave.js?v=1';
const confirmUI=message=>window.confirm(translateUI(message,document.getElementById('admin-tutorials')));
import {mountTutorialStudio} from './tutorial-studio.js?v=170';
import {priorityLevel} from './priority.js?v=52';
import {mountTutorialReset} from './tutorial-reset.js?v=52';
import {sameEditorBody} from './tutorial-workflow.js?v=146';
import {mountBackupImport} from './tutorial-backup.js?v=168';
import {normalizeProblemReferences} from './learning-model.js?v=146';
import {openProblemSelection} from './problem-selection-dialog.js?v=176';
import {tutorialSlug} from './tutorial-slug.js?v=52';
import {mountTutorialLifecycle} from './tutorial-lifecycle.js?v=53';
import {createBlock} from './tutorial-blocks.js?v=168';
import {uploadTutorialImage,tutorialImageUrl} from './tutorial-media.js?v=168';
import {mountPublication} from './tutorial-publication.js?v=168';
import {mountBlockEditor} from './tutorial-block-editor.js?v=191';
import {mountDraftRecovery} from './tutorial-draft-recovery.js?v=156';
import {createDraftSession} from './tutorial-drafts.js?v=157';
import {editableVersion} from './tutorial-editor-compat.js?v=52';
import {validateRelations} from './learning-model.js?v=146';
import {validateTutorial,view,levelNames,levels} from './tutorial-model.js?v=168';
import {node,drawArticle,typeset} from './tutorials.js?v=199';
import {openGraphLibraryPicker} from './graph-library-picker.js?v=182';
const $=id=>document.getElementById(id);
export function setupTutorialEditor(ctx){
 let allowed=false,token=0,draft=null,revision=0,lang='mn',busy=false,accountId,blockEditor,workspace=[],catalogCurrent=null;
 const tabIds=new Map(),editions=new Map();
 let intentionallyEmpty=true,librarySeen=false,workspaceReady=false;
 const onStudioRoute=()=>location.hash==='#admin-tutorials';
 const linkedLesson=()=>{
  const id=new URLSearchParams(location.search).get('tutorial-editor');
  return onStudioRoute()&&/^[a-z0-9-]{1,80}$/.test(id??'')?id:null;
 };
 const editorParams=new URLSearchParams(location.search);
 let dedicated=location.hash==='#admin-tutorials'&&(editorParams.get('studio')==='tutorial'||/^[a-z0-9-]{1,80}$/.test(editorParams.get('tutorial-editor')??''));
 function editorURL(id,edition){
  const url=new URL(location.href);url.hash='admin-tutorials';
  url.searchParams.set('tutorial-editor',id);url.searchParams.set('edition',edition);return url;
 }
 function setWindowLayout(value){
  dedicated=value;
  const url=editorURL(draft.id,lang);
  if(!value){url.searchParams.delete('studio');url.searchParams.delete('tutorial-editor');url.searchParams.delete('edition');}
  history.replaceState(history.state,'',url);updateSave();
 }
 async function openWindow(){
  if(!allowed||busy||session.saving()||!draft)return;
  if(dedicated){setWindowLayout(false);return;}
  const href=editorURL(draft.id,lang).href,turn=token,actor=ctx.user()?.id,dirty=session.dirty();
  if(dirty&&!editorAutosaveEnabled()){setWindowLayout(true);return;}
  let tab;
  try{tab=window.open('about:blank','_blank');if(tab)tab.opener=null;}catch{tab?.close();tab=null;}
  if(!tab||tab.closed){setWindowLayout(true);message('Шинэ таб нээгдээгүй тул энэ цонхонд засварлагчаа нээлээ.');return;}
  let navigated=false;
  try{
   if(dirty){
    setBusy(true);await session.flush();
    // Keep the source editor and its original draft when saving fails or conflicts.
    if(session.dirty())return;
   }
   if(turn!==token||actor!==ctx.user()?.id||location.hash!=='#admin-tutorials'||tab.closed)return;
   tab.location.replace(href);navigated=true;
  }catch{if(turn===token&&allowed){setWindowLayout(true);message('Шинэ таб нээгдээгүй тул энэ цонхонд засварлагчаа нээлээ.');}}
  finally{if(!navigated)tab.close();if(dirty&&turn===token)setBusy(false);}
 }
 // Staged files/canvas copies are memory-only, scoped by actor, lesson and
 // edition; they are never written into the tutorial or sent automatically.
 const visualStagesByScope=new Map();
 function visualStages(){
  const scope=JSON.stringify([ctx.user()?.id,draft.id,lang]);
  if(!visualStagesByScope.has(scope))visualStagesByScope.set(scope,new Map());
  return visualStagesByScope.get(scope);
 }
 const removedIds=new Set();
 const isPublished=()=>catalogCurrent?.published===true;
 const differsFromPublished=()=>isPublished()&&!sameEditorBody(draft,catalogCurrent.body,availableProblems());
 const availableProblems=()=>ctx.problems?.()||ctx.learning()?.problemsForRelations()||[];
 const currentProgress=()=>ctx.pickerProgress?.()||ctx.progress?.()||ctx.learning()?.progressForPicker?.()||{};

 $('tutorial-admin-form').hidden=true;
 const relationsBox=node('details',undefined,'tutorial-edit-section'),relationsLabel=node('label','Сургалтын холбоос ба practice — JSON'),relationsInput=node('textarea');
 relationsInput.id='tutorial-admin-relations';relationsInput.rows=16;relationsInput.maxLength=30000;relationsInput.spellcheck=false;
 relationsLabel.append(relationsInput);relationsBox.append(node('summary','Variants, дараагийн хичээл, priority practice засах'),node('p','tutorialId нь нийтлэгдсэн хичээлийн ID; key нь бодлогын дугаар (жишээ 1). Reason тайлбар сонголттой. Stage: Warm-up, Standard, Observation, Application, Challenge, Olympiad extension.'),relationsLabel);$('tutorial-admin-sections').before(relationsBox);
 const selectPractice=node('button','Practice бодлого сонгох…');selectPractice.type='button';relationsBox.before(selectPractice);
 selectPractice.onclick=()=>{if(!draft||busy||!allowed)return;const actor=ctx.user()?.id,turn=token;let rel;try{rel=normalizeProblemReferences({learningRelations:JSON.parse(relationsInput.value)},availableProblems()).learningRelations;}catch{message('Сургалтын холбоосын JSON-ийг эхлээд засна уу.');return;}
 openProblemSelection({problems:availableProblems,progress:currentProgress,personalStatus:ctx.personalStatus,valid:()=>allowed&&!busy&&turn===token&&actor===ctx.user()?.id,maxSelected:30,selected:(rel.practice||[]).map(p=>p.key),onSelect:(rows,keys)=>{const old=new Map((rel.practice||[]).map(p=>[p.key,p]));rel.practice=keys.map(key=>old.get(key)||{key,stage:'Warm-up',priority:false});relationsInput.value=JSON.stringify(rel,null,2);changed();}});};
 let failedDraftSave=null;
 const compactMessages=new Set(['Онлайн ноорог ачааллаа.','Нийтлэгдсэн хувилбараас ноорог үүсгэнэ.','Ноорог хадгалагдлаа.','Хадгалаагүй засвар байна…','Шинэ засварыг хадгалж байна…']);
 const message=s=>{for(const id of ['tutorial-admin-message','tutorial-save-feedback']){const target=$(id);if(target){target.textContent=s;target.style.whiteSpace=String(s).includes('\n')?'pre-line':'';if(id==='tutorial-admin-message')target.classList.toggle('ts-quiet-feedback',compactMessages.has(s));}}queueMicrotask(updateSave);};
 const autoSave=()=>!isPublished()&&editorAutosaveEnabled();
 const session=createDraftSession({graphWriterProtocol:152,client:ctx.client,user:ctx.user,message,error:()=>{failedDraftSave=session.snapshot()?.id||null;queueMicrotask(updateSave);},stateChanged:()=>queueMicrotask(updateSave),autoSave,persistUnsaved:autoSave});
 onEditorAutosaveChange(()=>{session.scheduleAutosave();updateSave();});
 const form=$('tutorial-admin-form');form.noValidate=true;
 const priorityLabel=node('label','Priority'),prioritySelect=node('select'),priorityReasonLabel=node('label','Priority үндэслэл'),priorityReason=node('textarea');prioritySelect.id='tutorial-admin-priority';for(const value of ['low','medium','high']){const o=node('option',value[0].toUpperCase()+value.slice(1)+' priority');o.value=value;prioritySelect.append(o);}priorityReason.id='tutorial-admin-priority-reason';priorityReason.maxLength=1000;priorityReason.rows=2;priorityLabel.append(prioritySelect);priorityReasonLabel.append(priorityReason);form.querySelector('.admin-fields').append(priorityLabel,priorityReasonLabel);prioritySelect.onchange=()=>{if(draft&&!busy&&allowed){draft.priorityLevel=prioritySelect.value;changed();}};
 const saveLabel=node('span','Ноорог хадгалах');
 $('tutorial-admin-save').replaceChildren(uiIcon('save',16),saveLabel);
 const backup=node('button','JSON export');backup.id='tutorial-backup-export';backup.type='button';
 let recovery=null;
 function downloadBody(body){if(!body){message('Backup олдсонгүй.');return;}const url=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:'application/json'}));const a=node('a');a.href=url;a.download=body.id+'-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 backup.onclick=()=>downloadBody(recovery?.body||session.snapshot()?.body);
 form.prepend(backup);
 const recoveryNotice=node('section');recoveryNotice.className='recovery-notice';recoveryNotice.hidden=true;
 const resumeRecovery=node('button','Хувилбараа сонгоод засвараа үргэлжлүүлэх');resumeRecovery.type='button';resumeRecovery.dataset.recoveryResume='true';
 const recoveryBackup=node('button','Төхөөрөмжийн засварыг JSON backup татах');recoveryBackup.type='button';recoveryBackup.dataset.recoveryBackup='true';recoveryBackup.onclick=()=>downloadBody(recovery?.body);
 recoveryNotice.append(node('p','Төхөөрөмжийн засвар хадгалагдсан. Үргэлжлүүлэх хувилбараа сонгох эсвэл өөр хичээл нээж болно.'),resumeRecovery,recoveryBackup);form.before(recoveryNotice);
 const comparisonRoot=node('section');comparisonRoot.id='tutorial-draft-comparison';form.before(comparisonRoot);
 const compareConflict=node('button','Зөрсөн нооргуудыг харьцуулах');compareConflict.id='tutorial-compare-draft';compareConflict.type='button';compareConflict.hidden=true;recoveryNotice.after(compareConflict);
 const comparison=mountDraftRecovery(comparisonRoot,{graphWriterProtocol:152,client:ctx.client,user:ctx.user,allowed:()=>allowed,session,lock:setBusy,message,backup:downloadBody,
  capture(){if(draft&&!sameEditorBody(collect(false),session.snapshot()?.body,availableProblems()))session.changed(collect(false));},candidate:()=>recovery||session.snapshot(),
  accept(result,actor,id){draft=structuredClone(result.body);recovery=null;revision=result.base_revision;
   session.open({actor,id,body:draft,baseRevision:result.base_revision,draftRevision:result.revision});session.checkpoint();
   lang=siteLanguage();$('tutorial-admin-language').value=lang;$('tutorial-admin-choose').value=id;$('tutorial-admin-level').value=draft.levelKey;$('tutorial-admin-order').value=draft.order;$('tutorial-admin-category').value=draft.category;paint();}
 });
 resumeRecovery.onclick=compareConflict.onclick=()=>void comparison.open();
 const publicationRoot=node('section');publicationRoot.id='tutorial-publication';form.before(publicationRoot);
 const publication=mountPublication(publicationRoot,{graphWriterProtocol:152,client:ctx.client,user:ctx.user,allowed:()=>allowed,session,lock:setBusy,message,topics:ctx.topics,problems:availableProblems,
  capture(){session.changed(collect(false));},published:row=>{rememberCatalog(row);ctx.saved?.(row);},
  accept(result,actor,id){draft=structuredClone(result.draft?.body||result.body);recovery=null;revision=result.revision;catalogCurrent={...result,published:true};
   session.open({actor,id,body:draft,baseRevision:result.revision,draftRevision:result.draft?.revision||0});session.checkpoint();paint();}
 });
 const publish=node('button','Нийтлэх');publish.type='button';publish.id='tutorial-publish-review';publish.onclick=()=>void publication.open({immediate:true});backup.after(publish);
 const lifecycleRoot=node('section');lifecycleRoot.id='tutorial-lifecycle';lifecycleRoot.className='tutorial-lifecycle';form.before(lifecycleRoot);
 const lifecycle=mountTutorialLifecycle(lifecycleRoot,{client:ctx.client,user:ctx.user,allowed:()=>allowed,session,lock:setBusy,message,
  capture(){session.changed(collect(false));},updated:ctx.saved,
  accept(result,actor,id){
   // A visibility change preserves the private body returned by the server.
   // Never interpret a null draft as permission to overwrite a stale local edit.
   if(!result.draft)throw Error('Нооргийн шинэ төлөвийг дахин ачаална уу.');
   draft=structuredClone(result.draft.body);recovery=null;revision=result.draft.base_revision;rememberCatalog(result);
   session.open({actor,id,body:draft,baseRevision:revision,draftRevision:result.draft.revision});session.checkpoint();paint();
  },
  removed(result,actor,id){if(result?.id!==id||result?.deleted!==true)throw Error('Устгалтын хариуг баталгаажуулж чадсангүй. Дахин ачаална уу.');
   session.invalidate({saveLocal:false});
   try{const key='erdene:tutorial-draft:v3:'+actor+':'+id;localStorage.removeItem(key);localStorage.removeItem(key+':before-rebase');}catch{}
   recovery=null;catalogCurrent=null;tabIds.delete(id);editions.delete(id);removedIds.add(id);workspace=workspace.filter(row=>row.id!==id);clearDocument();$('tutorial-admin-choose').value='';ctx.deleted?.(id);queueMicrotask(()=>void refresh());
  }
 });
 const lifecycleActions=node('div');lifecycleActions.className='tutorial-lifecycle-actions';
 const visibility=node('button','Нийтэлснийг болиулах'),permanentDelete=node('button','Ноорог устгах');visibility.type=permanentDelete.type='button';
 visibility.id='tutorial-visibility-review';visibility.hidden=true;visibility.onclick=()=>void lifecycle.open('hide');
 permanentDelete.id='tutorial-delete-review';permanentDelete.className='tutorial-danger';permanentDelete.onclick=()=>void lifecycle.open('delete');
 const lifecycleState=node('p'),lifecycleBadge=node('strong');lifecycleState.id='tutorial-lifecycle-state';lifecycleBadge.className='ts-lifecycle-badge';
 lifecycleState.dataset.siteNoTranslate=lifecycleBadge.dataset.siteNoTranslate='';
 lifecycleActions.append(lifecycleBadge,lifecycleState,visibility,permanentDelete);publish.after(lifecycleActions);
 const toolbar=node('div');toolbar.className='tutorial-editor-toolbar';toolbar.append(backup);form.prepend(toolbar);
 const importInput=node('input');importInput.type='file';importInput.accept='.json,application/json';importInput.hidden=true;importInput.id='tutorial-backup-file';const importButton=node('button','JSON import');importButton.type='button';importButton.id='tutorial-backup-import';importButton.onclick=()=>importInput.click();toolbar.append(importButton,importInput);
 const importRoot=node('section');importRoot.id='tutorial-import-review';form.before(importRoot);
 const importer=mountBackupImport(importRoot,importInput,{client:ctx.client,user:ctx.user,allowed:()=>allowed,session,lock:setBusy,message,
  accept(body,current){draft=normalizeProblemReferences(body,availableProblems());recovery=null;revision=current.baseRevision;lang='mn';session.open({...current,body:draft,unsynced:true});session.checkpoint();$('tutorial-admin-language').value=lang;$('tutorial-admin-level').value=draft.levelKey;$('tutorial-admin-order').value=draft.order;$('tutorial-admin-category').value=draft.category;paint();}
 });
 const advanced=node('details');advanced.className='tutorial-editor-settings';advanced.append(node('summary','ID, хайлтын түлхүүр үг ба холбоотой хичээлүүд'));for(const id of ['tutorial-admin-id','tutorial-admin-aliases','tutorial-admin-related'])advanced.append($(id).closest('label'));toolbar.after(advanced);
 $('tutorial-admin-sections').after(lifecycleActions);
 const resetRoot=node('section');resetRoot.id='tutorial-reset-review';form.before(resetRoot);
 const resetter=mountTutorialReset(resetRoot,{client:ctx.client,user:ctx.user,allowed:()=>allowed,session,lock:setBusy,message,
  accept(result,actor,id){draft=normalizeProblemReferences(result.body,availableProblems());recovery=null;revision=result.revision;catalogCurrent=result;session.open({actor,id,body:draft,baseRevision:revision,draftRevision:0});session.checkpoint();try{localStorage.removeItem('erdene:tutorial-draft:v3:'+actor+':'+id+':before-rebase');}catch{}lang=siteLanguage();$('tutorial-admin-language').value=lang;$('tutorial-admin-level').value=draft.levelKey;$('tutorial-admin-order').value=draft.order;$('tutorial-admin-category').value=draft.category;paint();rememberCatalog(result);ctx.saved?.(result);}
 });
 const reset=node('button','Reset');reset.type='button';reset.id='tutorial-reset';reset.onclick=()=>void resetter.open();form.append(reset);
 const saveFeedback=node('span');saveFeedback.id='tutorial-save-feedback';saveFeedback.hidden=true;$('tutorial-admin-message').after(saveFeedback);
 const studio=mountTutorialStudio({form,toolbar,advanced,relationsBox,selectPractice,lifecycleActions,onWindow:openWindow,onOpen:openTab,onClose:closeTab,onReview:reviewLesson});
 // Only an unpublished catalog item can be republished without its draft.
 function libraryLessons(){
  const english=siteLanguage()==='en';
  const unpublished=new Set(workspace.filter(item=>item.published===false).map(item=>item.id));
  if(catalogCurrent?.published===false)unpublished.add(catalogCurrent.body.id);
  return choices().map(({id,title,translations,category,published})=>({
   id,category,title:english&&translations?.en?.title||title,
   alternateTitle:english?title:translations?.en?.title,
   status:published===true?'published':unpublished.has(id)?'unpublished':'draft'
  }));
 }
 function reviewLesson(id,status){
  if(!allowed||busy||!onStudioRoute()||session.saving()||draft?.id!==id||session.snapshot()?.actor!==ctx.user()?.id)return;
  // Recheck the fetched document. A library entry may be stale.
  if(status==='published'&&isPublished()&&!visibility.disabled)return void lifecycle.open('hide');
  if(status==='unpublished'&&catalogCurrent?.published===false)return void lifecycle.open('restore');
  if(status==='draft'&&!catalogCurrent&&!publish.disabled)return void publication.open();
  message(siteText('Хичээлийн төлөв өөрчлөгдсөн байна. Санг дахин нээнэ үү.','The tutorial status changed. Reopen the library to review it.'));
 }
 function showDefaultLibrary(){
  if(!workspaceReady||!allowed||busy||draft||recovery||!onStudioRoute()||librarySeen||linkedLesson())return;
  librarySeen=true;studio.showLibrary();
 }
 window.addEventListener('hashchange',()=>{
  if(!onStudioRoute()){librarySeen=false;studio.closeLibrary();studio.closeReader();}
  else if(workspaceReady&&!draft&&!recovery)void refresh();
 });
 function rememberCatalog(row){catalogCurrent=row;workspace=workspace.filter(t=>t.id!==row.body.id);workspace.push({id:row.body.id,title:row.body.title,revision:row.revision,published:row.published});void refresh();}
 function changed(){if(!draft||busy||!allowed)return;try{const body=collect(false);if(!sameEditorBody(body,session.snapshot()?.body,availableProblems()))session.changed(body);recovery=null;updateSave();refreshPreviewSoon();}catch(e){message(e.message);}}
 form.addEventListener('input',event=>{if(event.target!==importInput&&!event.target.closest('#tutorial-admin-sections'))changed();});
 window.addEventListener('online',()=>{void session.autoFlush();});
 window.addEventListener('beforeunload',e=>{if(session.dirty()){e.preventDefault();e.returnValue='';}});

 function tabRow(id){return choices().find(row=>row.id===id);}
 async function saveBeforeTabChange(){
  if(!allowed||busy||session.saving())return false;
  if(!session.dirty())return true;
  if(!editorAutosaveEnabled())return confirmDiscardUnsaved();
  const turn=token,actor=ctx.user()?.id;
  setBusy(true);
  try{
   await session.flush();
   if(turn!==token||ctx.user()?.id!==actor||!allowed)return false;
   if(session.dirty()){message('Ноорог хадгалагдсангүй. Одоогийн хичээлийг нээлттэй үлдээлээ.');return false;}
   return true;
  }finally{if(turn===token)setBusy(false);}
 }
 const confirmDiscardUnsaved=()=>window.confirm(siteText('Хадгалаагүй өөрчлөлтийг орхих уу? Үргэлжлүүлэхээсээ өмнө Хадгалах товчийг дарж болно.','Discard unsaved changes? You can use Save before continuing.'));
 async function openTab(id){
  if(!allowed||busy||session.saving()||!tabRow(id))return false;
  if(id===(draft?.id||recovery?.id))return true;
  if(!await saveBeforeTabChange())return false;
  intentionallyEmpty=false;
  await edit(id,{discardConfirmed:true});
  if(id!==(draft?.id||recovery?.id))return false;
  $('admin-tutorials').closest('main').scrollTop=0;
  return true;
 }
 async function closeTab(id){
  if(!allowed||busy||session.saving())return;
  const active=draft?.id||recovery?.id;
  if(id===active){
   const next=[...tabIds.keys()].find(other=>other!==id&&tabRow(other));
   if(next){if(!await openTab(next))return;}
   else {
    if(!await saveBeforeTabChange())return;
    intentionallyEmpty=true;recovery=null;session.invalidate({saveLocal:false});clearDocument();
    if(dedicated){
     const url=new URL(location.href);url.searchParams.set('studio','tutorial');
     url.searchParams.delete('tutorial-editor');url.searchParams.delete('edition');history.replaceState(history.state,'',url);
    }
   }
  }
  tabIds.delete(id);editions.delete(id);updateSave();
  if(!draft&&!recovery&&intentionallyEmpty){message('');librarySeen=true;studio.showLibrary();}
 }
 async function edit(id,{discardConfirmed=false}={}){
  const actor=ctx.user()?.id;if(!allowed||!actor)return;
  if(session.dirty()&&!editorAutosaveEnabled()){
   if(!discardConfirmed&&!confirmDiscardUnsaved()){$('tutorial-admin-choose').value=draft?.id||'';return;}
   session.invalidate({saveLocal:false});
  }
  if(session.dirty()&&isPublished()){if(!confirmUI('Хадгалаагүй засварыг орхих уу? Үргэлжлүүлэхийн өмнө Түр хадгалах боломжтой.')){$('tutorial-admin-choose').value=draft?.id||'';return;}session.invalidate({saveLocal:false});}
  if(session.dirty()){await session.flush();if(session.dirty()){message('Хадгалаагүй ноорог байна. JSON backup татаад хадгалалтыг дахин оролдоно уу.');$('tutorial-admin-choose').value=draft?.id||'';return;}}
  if(!allowed||ctx.user()?.id!==actor)return;
  const row=choices().find(t=>t.id===id)||(!id?choices()[0]:null);if(!row){message('Хичээл сонгоно уу.');return;}
  publication.invalidate();comparison.invalidate();lifecycle.invalidate();importer.invalidate();resetter.invalidate();const turn=++token,uid=ctx.user()?.id;clearDocument();setBusy(true);
  try{const {data,error}=await ctx.client().rpc('admin_tutorial_document',{p_id:row.id});if(error)throw error;if(turn!==token||uid!==ctx.user()?.id)return;
   if(data.deleted)throw Error('Энэ хичээл үүрд устгагдсан. Өөр хичээл сонгоно уу.');catalogCurrent=data.current;const server=data.draft,base=server?.base_revision??data.current?.revision??row.revision??0,rev=server?.revision||0;
   const local=session.local(uid,row.id);recovery=session.recoveries(uid,row.id)[0]||null;
   // A device recovery record may belong to another still-open tab. Even
   // when its revision matches the server, do not silently resume/save it.
   if(recovery||(server&&data.current&&base!==data.current.revision)){recovery??=local||{actor:uid,id:row.id,body:server.body,baseRevision:base,draftRevision:rev};session.invalidate({saveLocal:false});message('Local ба онлайн ноорог зөрсөн. Хувилбаруудаа харьцуулж засвараа сэргээнэ үү.');queueMicrotask(()=>{if(turn===token&&recovery)void comparison.open();});return;}
   if(!server?.body&&!data.current?.body)throw Error('Хичээлийн онлайн агуулга олдсонгүй. Дахин ачаалж оролдоно уу.');
   draft=structuredClone(recovery?.body||server?.body||data.current?.body);delete draft.searchText;delete draft.revision;revision=base;
   session.open({actor:uid,id:row.id,body:draft,baseRevision:base,draftRevision:rev,unsynced:!!recovery});
   const route=new URLSearchParams(location.search);
   const preferred=editions.get(row.id)||(dedicated&&row.id===route.get('tutorial-editor')?route.get('edition'):null);
   if(preferred&&dedicated&&row.id===route.get('tutorial-editor')&&!editions.has(row.id))setSiteLanguage(preferred);
   lang=siteLanguage();
   $('tutorial-admin-language').value=lang;$('tutorial-admin-choose').value=row.id;$('tutorial-admin-level').value=draft.levelKey;$('tutorial-admin-order').value=draft.order;$('tutorial-admin-category').value=draft.category;paint();message(recovery?'Local ноорог сэргээгдлээ.':server?'Онлайн ноорог ачааллаа.':'Нийтлэгдсэн хувилбараас ноорог үүсгэнэ.');
  }catch(e){if(turn===token){clearDocument();message(e.message);}}finally{if(turn===token)setBusy(false);}
 }
 let pendingEnglish;
 const edition=()=>lang==='en'&&!draft.translations?.en?(pendingEnglish??={title:'',summary:'',prerequisites:'',sections:[]}):editableVersion(draft,lang);
 function paint(){if(!draft)return;pendingEnglish=null;
  if(dedicated&&location.hash==='#admin-tutorials'){
   const href=editorURL(draft.id,lang).href;if(href!==location.href)history.replaceState(history.state,'',href);
  }
  prioritySelect.value=priorityLevel(draft);priorityReason.value=draft.priorityReason||'';draft=normalizeProblemReferences(draft,availableProblems());$('tutorial-admin-id').value=draft.id;$('tutorial-admin-aliases').value=draft.aliases||'';$('tutorial-admin-related').value=(draft.related||[]).join(', ');const v=edition();$('tutorial-admin-title').value=v.title;$('tutorial-admin-summary').value=v.summary??'';$('tutorial-admin-prerequisites').value=v.prerequisites??'';$('tutorial-admin-prerequisite-ids').value=(draft.prerequisiteIds||[]).join(', ');const rel=draft.learningRelations;relationsInput.disabled=busy||!allowed;relationsInput.value=draft._draftRelationsText??JSON.stringify(rel?{variants:rel.variants,next:rel.next,practice:rel.practice}:{variants:[],next:null,practice:[]},null,2);$('tutorial-admin-sections').replaceChildren();
  blockEditor?.destroy();blockEditor=mountBlockEditor($('tutorial-admin-sections'),v.sections,{typeset,changed,message,outlineChanged:studio.outlineChanged,attachPreview:studio.attachPreview,locked:()=>busy||!allowed,visualStages:visualStages(),
   openGraphLibrary:(opener,sectionLabel,onChoose,actions)=>{
    const actor=ctx.user()?.id,turn=token,client=ctx.client(),activeEditor=blockEditor,route=location.hash;
    const valid=()=>turn===token&&actor===ctx.user()?.id&&activeEditor===blockEditor&&allowed&&!busy&&location.hash===route&&!form.hidden&&!$('admin-tutorials').hidden&&actions.destinationValid?.()!==false;
    if(!actor||!client||!valid())return;
    return openGraphLibraryPicker({client,opener,sectionLabel,onChoose,...actions,valid});
   },
   uploadImage:(file,blockCurrent)=>{const actor=ctx.user()?.id,turn=token,id=draft.id;return uploadTutorialImage(ctx.client(),id,file,actor,()=>turn===token&&actor===ctx.user()?.id&&draft?.id===id&&allowed&&!busy&&blockCurrent());},
   imageUrl:path=>tutorialImageUrl(ctx.client(),path,ctx.user()?.id,true),topics:ctx.topics,problems:availableProblems,progress:currentProgress,personalStatus:ctx.personalStatus});
  refreshPreviewSoon();
 }
 function collect(validate=true){if(!draft)return;if(draft.priorityLevel!==undefined||prioritySelect.value!==priorityLevel(draft))draft.priorityLevel=prioritySelect.value;if(draft.priorityReason!==undefined||priorityReason.value.trim())draft.priorityReason=priorityReason.value.trim();draft.aliases=$('tutorial-admin-aliases').value.trim();draft.related=$('tutorial-admin-related').value.split(',').map(x=>x.trim()).filter(Boolean);draft.levelKey=$('tutorial-admin-level').value;draft.level=levelNames.mn[levels.indexOf(draft.levelKey)];draft.order=Number($('tutorial-admin-order').value||1);draft.category=$('tutorial-admin-category').value.trim();draft.prerequisiteIds=$('tutorial-admin-prerequisite-ids').value.split(',').map(x=>x.trim()).filter(Boolean);const v=edition();v.title=$('tutorial-admin-title').value.trim();v.summary=$('tutorial-admin-summary').value.trim();v.prerequisites=$('tutorial-admin-prerequisites').value.trim();if(lang==='en'&&!draft.translations?.en&&(v.title||v.summary||v.prerequisites||v.sections.length)){draft.translations??={};draft.translations.en=v;}
  if(!validate){draft._draftRelationsText=relationsInput.value;return draft;}
  const published=ctx.topics(),ids=new Set(published.map(t=>t.id));for(const id of draft.prerequisiteIds)if(!ids.has(id)||id===draft.id)throw new Error('Урьдчилсан хичээлийн ID байхгүй эсвэл өөрийгөө заасан: '+id);
  const graph=new Map(published.map(t=>[t.id,t.id===draft.id?draft.prerequisiteIds:t.prerequisiteIds||[]])),visiting=new Set(),done=new Set();
  function walk(id){if(visiting.has(id))throw new Error('Prerequisite cycle үүсэж байна.');if(done.has(id))return;visiting.add(id);for(const next of graph.get(id)||[])walk(next);visiting.delete(id);done.add(id);}walk(draft.id);
  if(ctx.learning()&&relationsInput.value.trim()){let rel;try{rel=JSON.parse(relationsInput.value);}catch{throw new Error('Сургалтын холбоосын JSON буруу байна.');}if(draft.learningRelations||rel.practice?.length||rel.variants?.length||rel.next)draft.learningRelations=validateRelations(rel,draft.id,published,ctx.learning().problemsForRelations());}
  if([draft,draft.translations?.en].some(v=>v?.sections.some(s=>s.blocks.some(b=>b.type==='graph-studio'))))
   throw Error('Graph Studio-ийн хоосон блок бүрт дүрс оруулах эсвэл блокийг хасна уу.');
  return validateTutorial(draft);
 }
 function clearDocument(){blockEditor?.destroy();blockEditor=null;draft=null;catalogCurrent=null;studio.clear();
  for(const id of ['id','title','summary','prerequisites','prerequisite-ids','aliases','related','category','order'])$('tutorial-admin-'+id).value='';
 }
 function setBusy(value){busy=value;form.hidden=!allowed||!draft;recoveryNotice.hidden=!allowed||!recovery||!comparisonRoot.hidden||busy;const editable=allowed&&!!draft&&!busy;
  for(const el of form.querySelectorAll('input,textarea,select,button,[contenteditable]')){
   if(el.hasAttribute('contenteditable'))el.contentEditable=String(editable);
   else el.disabled=!editable;
  }
  relationsInput.disabled=!editable;
  backup.disabled=busy||!allowed||!(recovery||session.snapshot());
  publish.disabled=!editable;
  const existing=!!draft&&catalogCurrent?.body?.id===draft.id;
  permanentDelete.hidden=!draft||catalogCurrent?.published===true;permanentDelete.disabled=!editable;
  lifecycleState.textContent=!existing?'Шинэ хувийн ноорог — хараахан нийтлэгдээгүй.':catalogCurrent.published===false?'Ноорог төлөв. Нийтлэх эсвэл нооргийг бүрмөсөн устгах боломжтой.':'Нийтлэгдсэн хичээл. Үүрд устгахын өмнө нийтэлснийг болиулна.';
  updateSave();
  blockEditor?.refreshControls();
  if(!busy&&queuedLocale){const locale=queuedLocale;queuedLocale=null;queueMicrotask(()=>applyEdition(locale));}
  $('tutorial-admin-choose').disabled=busy||!allowed;$('tutorial-admin-reload').disabled=busy||!allowed;$('tutorial-admin-new').disabled=busy||!allowed;for(const el of $('tutorial-new-form').querySelectorAll('input,button'))el.disabled=busy||!allowed;
 }
 function updateSave(){const snapshot=session.snapshot(),saving=session.saving?.(),saved=!!snapshot?.draftRevision&&!session.dirty(),published=isPublished(),button=$('tutorial-admin-save');
  studio.windowState(dedicated,session.dirty(),busy||!allowed||!draft||saving);
  if(!session.dirty()||failedDraftSave!==snapshot?.id)failedDraftSave=null;
  studio.saveState(!allowed||!draft?'idle':saving?'saving':failedDraftSave||session.conflicted()?'error':!published&&!editorAutosaveEnabled()?(session.dirty()?'dirty-manual':'manual'):session.dirty()?'dirty':snapshot?.draftRevision||published?'saved':'idle');
  const active=draft?.id||recovery?.id;
  if(allowed&&active){tabIds.set(active,draft?.title||recovery?.body?.title||tabRow(active)?.title||active);if(draft)editions.set(active,lang);}
  $('admin-tutorials').classList.toggle('ts-empty-workspace',intentionallyEmpty&&!draft&&!recovery);
  studio.documents({tabs:[...tabIds].map(([id,title])=>({id,title})),active,dirty:session.dirty(),locked:busy||!allowed||saving,lessons:allowed?libraryLessons():[]});
  compareConflict.hidden=!allowed||!draft||!session.conflicted();compareConflict.disabled=busy||saving;
  saveLabel.textContent=saving?'Хадгалж байна…':published?'Түр хадгалах':saved?'Хадгалагдсан':'Хадгалах';button.disabled=busy||!allowed||!draft||!ctx.ready()||saving||(published?!session.dirty():saved);
  for(const id of ['tutorial-admin-choose','tutorial-admin-reload','tutorial-admin-new'])$(id).disabled=busy||!allowed||saving;reset.hidden=!published;reset.disabled=busy||!allowed||!published||saving||(!differsFromPublished()&&!(snapshot?.draftRevision&&!sameEditorBody(session.savedBody(),catalogCurrent.body,availableProblems())));
  $('tutorial-admin-preview').disabled=busy||!allowed||!draft;
  publish.disabled=busy||!allowed||!draft||saving||(published&&!differsFromPublished());
  visibility.hidden=!allowed||!draft||!published;visibility.disabled=visibility.hidden||busy||!!saving;
  lifecycleBadge.textContent=published?siteText('Нийтэлсэн','Published'):siteText('Ноорог','Draft');
  lifecycleState.textContent=published?(session.dirty()?siteText('Хадгалаагүй өөрчлөлттэй','Unsaved changes'):differsFromPublished()?siteText('Түр хадгалсан засвар нийтлэгдээгүй','Saved changes are not published'):siteText('Хадгалагдсан','Saved')):siteText('Зөвхөн танд харагдана','Only you can see this');
 }

 function choices(){const rows=new Map(ctx.topics().map(t=>[t.id,{...t,published:t.published!==false}]));for(const t of workspace){const previous=rows.get(t.id);rows.set(t.id,{...previous,...t,published:t.published??previous?.published??false});}
  if(draft)rows.set(draft.id,{...rows.get(draft.id),...draft,published:catalogCurrent?.published===true});if(recovery)rows.set(recovery.id,{...rows.get(recovery.id),...recovery.body});return [...rows.values()].filter(t=>!removedIds.has(t.id));
 }
 async function loadWorkspace(){const actor=ctx.user()?.id,turn=token;try{const {data,error}=await ctx.client().rpc('admin_tutorial_workspace');if(error)throw error;
   if(turn!==token||actor!==ctx.user()?.id||!allowed)return;
   workspace=[...(data?.catalog||[]),...(data?.drafts||[]).map(d=>({...d,id:d.tutorial_id,title:(d.title||d.tutorial_id)+' · ноорог'}))];
  }catch{/* Existing public choices remain usable when workspace metadata cannot load. */}
 }
 async function refresh(){const deepLink=linkedLesson(),old=draft?.id||recovery?.id||deepLink||$('tutorial-admin-choose').value;$('tutorial-admin-choose').replaceChildren();
  for(const t of choices()){const o=node('option',(t.title||t.id)+' · '+t.id+(t.published===false?' · ноорог':''));o.value=t.id;$('tutorial-admin-choose').append(o);}
  if(choices().some(t=>t.id===old))$('tutorial-admin-choose').value=old;
  if(allowed&&workspaceReady&&!busy&&!draft&&!recovery&&deepLink&&tabRow(deepLink)){
   intentionallyEmpty=false;studio.closeLibrary();await edit(deepLink);
  }else {setBusy(busy);showDefaultLibrary();}
 }
 const idHint=node('p','ID нь хичээлийн нэрээс автоматаар үүснэ.');idHint.className='muted';$('tutorial-new-id').closest('label').after(idHint);$('tutorial-new-id').oninput=()=>{const id=tutorialSlug($('tutorial-new-id').value);idHint.textContent=id?'Хичээлийн ID: '+id:'Нэрэнд үсэг оруулна уу.';};
 $('tutorial-admin-new').onclick=()=>{$('tutorial-new-form').hidden=false;$('tutorial-new-id').focus();};
 $('tutorial-new-cancel').onclick=()=>{$('tutorial-new-form').hidden=true;if(!draft&&!recovery)studio.showLibrary();};
 $('tutorial-new-form').onsubmit=async event=>{event.preventDefault();const actor=ctx.user()?.id,title=$('tutorial-new-id').value.trim(),id=tutorialSlug(title);
  if(!allowed||busy||!actor)return;if(!/^[a-z0-9-]{1,80}$/.test(id)){message('Хичээлийн нэр оруулна уу. Нэрэнд үсэг байх шаардлагатай.');return;}
  if(choices().some(t=>t.id===id)){message('Энэ ID-тай tutorial/ноорог байна. Жагсаалтаас нээгээрэй.');return;}
  if(!await saveBeforeTabChange()||!allowed||ctx.user()?.id!==actor)return;
  intentionallyEmpty=false;
  const turn=++token;setBusy(true);
  try{const {data,error}=await ctx.client().rpc('admin_tutorial_document',{p_id:id});if(error)throw error;if(turn!==token||actor!==ctx.user()?.id)return;
   if(data?.deleted)throw Error('Энэ ID-тай хичээл үүрд устгагдсан. Шинэ ID сонгоно уу.');
   if(data?.current||data?.draft)throw Error('Энэ ID аль хэдийн ашиглагдсан байна. Өөр ID сонгоно уу.');
   publication.invalidate();comparison.invalidate();lifecycle.invalidate();importer.invalidate();resetter.invalidate();
   draft={id,title,summary:'',prerequisites:'',aliases:'',category:'',levelKey:'beginner',level:levelNames.mn[0],order:Math.min(1000,Math.max(0,...ctx.topics().map(t=>t.order))+1),related:[],prerequisiteIds:[],sections:[]};
   recovery=null;removedIds.delete(id);catalogCurrent=null;revision=0;lang=siteLanguage();$('tutorial-admin-language').value=lang;session.invalidate({saveLocal:false});session.open({actor,id,body:draft,baseRevision:0,draftRevision:0});
   $('tutorial-admin-level').value=draft.levelKey;$('tutorial-admin-order').value=draft.order;$('tutorial-admin-category').value=draft.category;
   paint();await refresh();if(turn!==token||actor!==ctx.user()?.id)return;session.changed(collect(false));$('tutorial-new-form').hidden=true;$('tutorial-new-id').value='';message('Шинэ хувийн ноорог үүслээ. Гарчиг, тайлбар, бүлэг болон агуулгаа бөглөөрэй.');
  }catch(e){if(turn===token)message(e.message);}finally{if(turn===token){setBusy(false);$('tutorial-admin-title').focus();}}
 };
 async function accountChanged(force=false){const id=ctx.user()?.id||null;if(!force&&id===accountId)return;blockEditor?.destroy();publication.invalidate();comparison.invalidate();lifecycle.invalidate();importer.invalidate();resetter.invalidate();session.invalidate();recovery=null;recoveryNotice.hidden=true;workspace=[];tabIds.clear();editions.clear();intentionallyEmpty=true;librarySeen=false;workspaceReady=false;studio.closeLibrary();$('tutorial-new-form').hidden=true;accountId=id;const turn=++token;allowed=false;clearDocument();$('tutorial-admin-choose').replaceChildren();setBusy(false);$('tutorial-admin-form').hidden=true;$('tutorial-admin-save').disabled=true;if(!ctx.client()||!ctx.user())return;
  try{const {data,error}=await ctx.client().rpc('is_admin');if(error)throw error;if(turn!==token)return;allowed=data===true;$('tutorial-admin-form').hidden=!allowed;if(allowed){setBusy(false);await loadWorkspace();if(turn!==token)return;workspaceReady=true;await refresh();}}catch{if(turn===token)message('Админ эрхийг шалгаж чадсангүй. Дахин нэвтэрч оролдоорой.');}
 }
 let queuedLocale;
 function applyEdition(next){if(!draft||!allowed||next===lang)return;if(busy){queuedLocale=next;return;}queuedLocale=null;
  try{collect(false);lang=next;$('tutorial-admin-language').value=lang;paint();updateSave();message('');}
  catch(e){$('tutorial-admin-language').value=lang;message(e.message);}
 }
 onSiteLanguage(applyEdition);
 $('tutorial-admin-language').onchange=()=>applyEdition($('tutorial-admin-language').value);
 $('tutorial-admin-choose').onchange=()=>{edit($('tutorial-admin-choose').value);};
 $('tutorial-admin-reload').onclick=async()=>{if(!allowed||busy)return;await loadWorkspace();await edit($('tutorial-admin-choose').value);};
 let previewTimer=0,previewGeneration=0,readerGeneration=0;
 function refreshPreviewSoon(){
  clearTimeout(previewTimer);previewGeneration++;
  if(studio.previewOpen())previewTimer=setTimeout(drawPreview,220);
 }
 function drawDraftPreview(target,open,request){
  if(!allowed||!draft||!open())return;
  const snapshot=structuredClone(collect(false)),selectedLang=lang,turn=token,actor=ctx.user()?.id;
  const missing=selectedLang==='en'&&!snapshot.translations?.en;
  const current=()=>request()&&turn===token&&allowed&&actor===ctx.user()?.id&&open();
  if(!current())return;
  const scroller=target.closest('.ts-preview-pane')||target,previousScroll=scroller.scrollTop;
  try{window.MathJax?.typesetClear?.([target]);}catch{}
  const v=missing?{title:'',summary:'',sections:[]}:view(snapshot,selectedLang);
  drawArticle(missing?{...snapshot,sections:[]}:snapshot,target,selectedLang,{client:ctx.client(),viewerId:actor||'public',adminPreview:true,draftPreview:true,learning:ctx.learning()});
  target.prepend(node('h2',v.title||siteText('Гарчиггүй хичээл','Untitled tutorial')), ...(v.summary?[node('p',v.summary)]:[]));
  scroller.scrollTop=previousScroll;
  void typeset([target],undefined,current).catch(e=>{if(current())message(e.message);});
 }
 function drawPreview(){
  const request=++previewGeneration;
  drawDraftPreview($('tutorial-preview-content'),studio.previewOpen,()=>request===previewGeneration);
 }
 $('tutorial-admin-preview').onclick=()=>{if(!allowed||busy||!draft)return;try{if(studio.previewOpen())studio.closePreview({restore:true});else {studio.openPreview();drawPreview();}}catch(e){message(e.message);}};
 $('tutorial-reader-preview-command').onclick=()=>{
  if(!allowed||busy||!draft)return;
  try{const target=studio.readerModal(),request=++readerGeneration;drawDraftPreview(target,studio.readerOpen,()=>request===readerGeneration&&target.isConnected);}
  catch(e){studio.closeReader();message(e.message);}
 };
 $('tutorial-admin-form').onsubmit=async event=>{event.preventDefault();if(!allowed||busy||!draft)return;if(!session.dirty()&&!session.snapshot()?.draftRevision)session.changed(collect(false));updateSave();await session.flush();updateSave();};
 refresh();return {refresh,accountChanged};
}
