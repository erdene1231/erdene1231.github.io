import {assertGraphAccountSupport} from './graph-write-protocol.js?v=217';
import {mountProblemStudio,isProblemStudio,problemStudioUrl} from './problem-studio.js?v=13';
import {validateTutorial} from './tutorial-model.js?v=167';
import {drawArticle,typeset} from './tutorials.js?v=199';
import {statementSampleView} from './problem-statement-samples.js?v=143';
import {siteText,siteLanguage,onSiteLanguage,translateUI} from './site-i18n.js?v=165';
const confirmUI=message=>window.confirm(translateUI(message,document.getElementById('admin-section')));
import {createProblemDocumentBases,problemMetadata,documentSavePayload} from './problem-document-actions.js?v=87';
import {problemBackend,prepareProblemSave,readProblemStatement,readProblemEditorial,requireProblemMetadataBackend,requireInlineStatementBackend,requireInlineEditorialBackend} from './problem-backend.js?v=86';
import {assertProblemStatementReady} from './problem-statement-policy.js?v=167';
import {setupProblemStatementEditor} from './problem-statement.js?v=193';
import {problemUrlIdentity} from './problem-url.js?v=52';
import {setupProblemEditorialEditor} from './problem-editorial.js?v=193';
import {assertNewProblemRatingReady,assertProblemContentReady} from './problem-content-policy.js?v=167';
import {priorityLevel} from './priority.js?v=52';
import {openProblemSelection} from './problem-selection-dialog.js?v=146';
import {setAdminRoute} from './navigation.js?v=177';
import {rpc,accountError} from './accounts.js?v=52';
import {validateProblem,parseProblemImport,validateSource,getSources} from './problem-store.js?v=167';
export function setupAdmin(ctx) {
 const capabilities=problemBackend();const $=id=>document.getElementById(id);let rows=[],selected=null,admin=false,accountId=null,token=0,busy=false,pendingImport=[],fileToken=0,documentTurn=0,metadataDirty=false;
 const documentBases=createProblemDocumentBases(),dedicated=isProblemStudio();let studio=null,draftExtras={},roleGeneration=0;
 const provenance=document.createElement('fieldset');provenance.className='admin-rating-provenance';const legend=document.createElement('legend');legend.textContent='Rating-ийн эх сурвалж ба үндэслэл';provenance.append(legend);for(const[id,label,type,max]of[['admin-rating-basis','Алгоритм, ажиглалт, хэрэгжүүлэлтийн хүндрэлээр тайлбарласан үндэслэл','text',500],['admin-rating-source','Тулгасан эх сурвалжийн HTTPS URL','url',500],['admin-rating-date','Тулгасан / баримжаалсан огноо','date',10],['admin-rating-confidence','Баримжааны итгэлцэл (rough гэх мэт)','text',500]]){const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.id=id;input.type=type;input.maxLength=max;l.append(input);provenance.append(l);}$('admin-rating-kind').closest('label').after(provenance);
 const ratingBasis=$('admin-rating-basis'),basisError=document.createElement('p');
 basisError.id='admin-rating-basis-error';basisError.className='admin-field-error';basisError.hidden=true;
 ratingBasis.closest('label').after(basisError);
 const submitFeedback=$('admin-message'),fixRating=$('admin-rating-fix');
 fixRating.onclick=()=>ratingBasis.focus();
 function resetRatingError(){basisError.hidden=true;basisError.textContent='';ratingBasis.removeAttribute('aria-invalid');ratingBasis.removeAttribute('aria-describedby');fixRating.hidden=true;}
 function submitError(message,{basis=false}={}){
  resetRatingError();submitFeedback.dataset.error='true';submitFeedback.textContent=message;
  if(basis){basisError.textContent=message;basisError.hidden=false;ratingBasis.setAttribute('aria-invalid','true');ratingBasis.setAttribute('aria-describedby',basisError.id);fixRating.hidden=false;}
  submitFeedback.focus({preventScroll:true});submitFeedback.scrollIntoView({block:'nearest'});
 }
 ratingBasis.addEventListener('input',()=>{if(ratingBasis.value.trim()&&!basisError.hidden){resetRatingError();submitFeedback.textContent='';delete submitFeedback.dataset.error;}});
 const editorialRoot=document.createElement('div');editorialRoot.id='admin-editorial-document';$('admin-editorial').closest('label').after(editorialRoot);const editorialEditor=setupProblemEditorialEditor(editorialRoot,{studio:dedicated,changed:()=>studio?.changed(),locked:()=>busy||!admin||!capabilities.editorial,user:ctx.user,client:ctx.client,problems:()=>rows,progress:()=>ctx.progress?.()||{},personalStatus:ctx.personalStatus,requireBackend:()=>requireEditorialBackend()});
 const statementRoot=document.createElement('div');statementRoot.id='admin-statement-document';editorialRoot.before(statementRoot);const statementEditor=setupProblemStatementEditor(statementRoot,{studio:dedicated,changed:()=>studio?.changed(),locked:()=>busy||!admin||!capabilities.statement,user:ctx.user,client:ctx.client,problems:()=>rows,progress:()=>ctx.progress?.()||{},personalStatus:ctx.personalStatus,requireBackend:()=>requireStatementBackend(),statementProblem:()=>selected||{level:$('admin-level').value,tags:$('admin-tags').value.split(',')}});
 async function requireStatementBackend(client=ctx.client()){if(!capabilities.statement)throw Error('Statement backend шинэчлэл идэвхжээгүй.');if(capabilities.inlineStatement){await requireInlineStatementBackend(client);return;}try{await rpc(client,'get_problem_statement',{p_problem_id:selected?.id||'__package4_capability_probe__'});}catch{throw Error('Statement backend шинэчлэл идэвхжээгүй. Өөрчлөлт хадгалагдаагүй.');}}
 async function requireEditorialBackend(client=ctx.client()){if(!capabilities.editorial)throw Error('Editorial backend шинэчлэл идэвхжээгүй.');if(capabilities.inlineEditorial){await requireInlineEditorialBackend(client);return;}try{await rpc(client,'get_problem_editorial',{p_problem_id:selected?.id||'__package4_capability_probe__'});}catch{throw Error('Багц 4-ийн бодлогын backend шинэчлэл идэвхжээгүй байна. Засвар хадгалагдаагүй; админдаа мэдэгдээрэй.');}}
 const documentEditors={statement:statementEditor,editorial:editorialEditor},documentRoots={statement:statementRoot,editorial:editorialRoot},documentActions={};
 function documentPreview(kind,host,valid){
  const body=documentEditors[kind]?.snapshot().doc,requested=siteLanguage(),actor=ctx.user()?.id;
  if(!body||!admin||!actor||!valid())return false;
  const locale=requested==='en'&&!body.translations?.en?'mn':requested;
  const {document,captions:sampleCaptions}=kind==='statement'?statementSampleView(body):{document:body};
  const current=()=>valid()&&admin&&ctx.user()?.id===actor;
  if(!current())return false;
  drawArticle(document,host,locale,{client:ctx.client(),viewerId:actor,adminPreview:true,draftPreview:true,sampleCaptions});
  const heading=(locale==='en'?document.translations.en.title:document.title)||siteText('Гарчиггүй','Untitled');
  const title=window.document.createElement('h2');title.textContent=heading;host.prepend(title);host.lang=locale;
  if(requested!==locale){const note=window.document.createElement('p');note.className='muted';note.textContent='No English draft yet. Showing the Mongolian draft.';host.prepend(note);}
  void typeset([host],undefined,current).catch(()=>{if(current())host.classList.add('ps-preview-text-only');});
  return true;
 }
 function documentLabels(){
  const names={statement:siteText('Өгүүлбэр','Statement'),editorial:siteText('Бодолт','Editorial')};
  for(const kind of Object.keys(names)){
   const {save,reload}=documentActions[kind],name=names[kind];
   save.textContent=siteText(name+' хадгалах','Save '+name.toLowerCase());
   reload.textContent=siteText('Дахин ачаалах','Reload');reload.title=siteText(name+' дахин ачаалах','Reload '+name.toLowerCase());
   reload.setAttribute('aria-label',reload.title);save.dataset.siteNoTranslate=reload.dataset.siteNoTranslate='';
  }
 }
 for(const kind of['statement','editorial']){const actions=document.createElement('div'),save=document.createElement('button'),reload=document.createElement('button'),status=document.createElement('p'),name=kind==='statement'?'Statement':'Editorial';actions.className='auth-actions';save.type=reload.type='button';save.id='admin-save-'+kind;reload.id='admin-reload-'+kind;save.textContent=name+' хадгалах';reload.textContent=name+' дахин ачаалах';status.className='muted';status.setAttribute('aria-live','polite');actions.append(save,reload);documentRoots[kind].append(actions,status);documentActions[kind]={save,reload,status};if(dedicated){actions.classList.add('ps-document-actions');save.classList.add('primary');}save.onclick=()=>void saveDocument(kind);reload.onclick=()=>void reloadDocument(kind);}
 if(dedicated){documentLabels();onSiteLanguage(documentLabels);}
 function keepSavedMetadata(kind,saved){selected=documentBases.saved(kind,saved);const meta=problemMetadata(saved),index=rows.findIndex(p=>p.id===meta.id);if(index<0)rows.push(meta);else rows[index]=meta;renderChoices();}
 async function saveDocument(kind){
  if(!admin||busy||!selected||!capabilities[kind])return;if(kind==='statement'&&!confirmReview())return;const editor=documentEditors[kind],target=documentBases.document(kind),uid=ctx.user()?.id,turn=documentTurn,id=selected.id,view=documentActions[kind];let payload;
  try{const doc=editor.dirty()?editor.collect():undefined;if(doc===undefined){view.status.textContent='Хадгалах өөрчлөлт алга.';return;}payload=prepareProblemSave(validateProblem(documentSavePayload(target,kind,doc,kind==='statement'&&doc?statementEditor.provenance():undefined)),target,capabilities);}catch(e){view.status.textContent=e.message;return;}
  setBusy(true);view.status.textContent='Хадгалж байна…';
  try{if(kind==='statement')await requireStatementBackend();else await requireEditorialBackend();if(uid!==ctx.user()?.id||turn!==documentTurn||selected?.id!==id)return;
   assertGraphAccountSupport(payload);
   const saved=await rpc(ctx.client(),'admin_save_problem',{p_body:payload,p_number:target.number,p_revision:target.revision});if(uid!==ctx.user()?.id||turn!==documentTurn||selected?.id!==id)return;
   keepSavedMetadata(kind,saved);editor.markSaved();studio?.saved(saved,{clearDraft:true});await ctx.refreshCatalog();if(uid!==ctx.user()?.id||turn!==documentTurn)return;view.status.textContent=(kind==='statement'?'Statement':'Editorial')+' хадгалагдлаа · хувилбар '+saved.revision+'.';
  }catch(e){if(uid===ctx.user()?.id&&turn===documentTurn)view.status.textContent=accountError(e);}finally{if(uid===ctx.user()?.id&&turn===documentTurn)setBusy(false);}
 }
 async function reloadDocument(kind){
  if(!admin||busy||!selected||!capabilities[kind])return;const editor=documentEditors[kind];if(editor.dirty()&&!confirmUI('Энэ '+kind+'-ийн хадгалаагүй өөрчлөлтийг орхих уу?'))return;
  const uid=ctx.user()?.id,turn=documentTurn,id=selected.id,view=documentActions[kind];setBusy(true);view.status.textContent='Ачаалж байна…';
  try{const list=await rpc(ctx.client(),'get_admin_catalog');if(uid!==ctx.user()?.id||turn!==documentTurn||selected?.id!==id)return;const fresh=list.find(p=>p.id===id);if(!fresh)throw Error('Бодлого олдсонгүй.');rows=list;documentBases.reload(kind,fresh);await editor.edit(fresh);if(uid!==ctx.user()?.id||turn!==documentTurn)return;renderChoices();view.status.textContent='Серверийн хувилбар '+fresh.revision+' ачааллаа. Нөгөө editor-ийн бичвэр өөрчлөгдөөгүй.';
  }catch(e){if(uid===ctx.user()?.id&&turn===documentTurn)view.status.textContent=accountError(e);return;}finally{if(uid===ctx.user()?.id&&turn===documentTurn)setBusy(false);}
  studio?.documentReloaded();
 }
 function metadataValidity(){return[...$('admin-form').elements].filter(e=>!statementRoot.contains(e)&&!editorialRoot.contains(e)).every(e=>typeof e.reportValidity!=='function'||e.reportValidity());}
 $('admin-form').addEventListener('input',e=>{if(!statementRoot.contains(e.target)&&!editorialRoot.contains(e.target))metadataDirty=true;if(['admin-level','admin-tags'].includes(e.target.id))statementEditor.refreshControls();});
 $('admin-form').addEventListener('change',e=>{if(!statementRoot.contains(e.target)&&!editorialRoot.contains(e.target))metadataDirty=true;if(['admin-level','admin-tags'].includes(e.target.id))statementEditor.refreshControls();});
 function setBusy(value){busy=value;for(const el of $('admin-form').querySelectorAll('input,select,textarea,button'))el.disabled=value;$('admin-choose').disabled=value;$('admin-new').disabled=value;$('admin-reload').disabled=value;for(const id of ['admin-source-name','admin-source-add','admin-import-file'])$(id).disabled=value;$('admin-import-submit').disabled=value||!pendingImport.length||!capabilities.bulkImport;applyCapabilities();}
 function refreshSources(chosen=$('admin-source').value){$('admin-source').replaceChildren();for(const name of getSources(rows,[...ctx.sources(),...(chosen?[chosen]:[])])){const option=document.createElement('option');option.value=name;option.textContent=name;$('admin-source').append(option);}$('admin-source').value=[...$('admin-source').options].some(o=>o.value===chosen)?chosen:'Codeforces';}
 function renderChoices(){const query=$('admin-search').value.trim().toLowerCase();$('admin-choose').replaceChildren();const option=(value,label)=>{const n=document.createElement('option');n.value=value;n.textContent=label;$('admin-choose').append(n);};option('','Шинэ бодлого нэмэх');
  for(const p of rows.filter(p=>(!p.archived||$('admin-show-archived').checked||p.number===selected?.number)&&([p.title,p.number,'#'+p.number,'#'+String(p.number).padStart(3,'0'),...p.tags].join(' ').toLowerCase().includes(query)||p.number===selected?.number)))option(String(p.number),'#'+p.number+' · '+p.title+(p.archived?' · Хассан':''));$('admin-choose').value=selected?String(selected.number):'';
 }
 function edit(p){if((metadataDirty||editorialEditor.dirty()||statementEditor.dirty())&&!confirmUI('Хадгалаагүй өөрчлөлтүүдийг орхих уу?')){renderChoices();return false;}documentTurn++;metadataDirty=false;resetRatingError();submitFeedback.textContent='';delete submitFeedback.dataset.error;selected=problemMetadata(p);documentBases.reset(p);for(const view of Object.values(documentActions))view.status.textContent='';$('admin-form').reset();$('admin-title').value=p?.title||'';refreshSources(p?.source||'Codeforces');$('admin-ref').value=p?.ref||'';$('admin-url').value=p?.url||'';$('admin-rating').value=p?.rating||1400;if(p?.ratingKind==='unrated'&&![...$('admin-rating-kind').options].some(o=>o.value==='unrated'))$('admin-rating-kind').add(new Option('Unrated','unrated'));$('admin-rating-kind').value=p?.ratingKind||'official';$('admin-rating').required=$('admin-rating-kind').value!=='unrated';$('admin-rating').disabled=$('admin-rating-kind').value==='unrated';if(p?.ratingKind==='unrated')$('admin-rating').value='';$('admin-rating-basis').value=p?.ratingBasis||'';$('admin-rating-source').value=p?.ratingSource||'';$('admin-rating-confidence').value=p?.ratingConfidence||'rough';$('admin-rating-date').value=p?(p.ratingKind==='estimated'?p.ratingEstimatedAt:p.ratingVerifiedAt)||'':new Date().toISOString().slice(0,10);$('admin-level').value=p?.level||'Practice';$('admin-priority').value=priorityLevel(p);$('admin-priority-reason').value=p?.priorityReason||'';$('admin-tags').value=p?.tags?.join(', ')||'';$('admin-lesson').value=p?.lesson||'';$('admin-editorial').value=p?.editorialUrl||'';
  for(let i=0;i<3;i++){ $('admin-hint-mn-'+i).value=p?.hints?.[i]||'';$('admin-hint-en-'+i).value=p?.hintsEn?.[i]||'';}
  $('admin-problem-id').textContent=p?'Бодлогын ID: #'+p.number+' · '+(p.archived?'Хассан':'Идэвхтэй'):'Шинэ бодлогын ID хадгалах үед автоматаар олгогдоно.';
  $('admin-archive').hidden=!p;$('admin-archive').textContent=p?.archived?'Бодлогыг сэргээх':'Бодлогыг хасах';$('admin-save').textContent=p?'Үндсэн мэдээлэл хадгалах':'Бодлого нэмэх';renderChoices();if(capabilities.editorial)void editorialEditor.edit(p);if(capabilities.statement)void statementEditor.edit(p);applyCapabilities();
 }
 async function load(){if(!admin||busy)return;const request=++token,uid=ctx.user()?.id;$('admin-catalog-status').textContent='Бодлогуудыг ачаалж байна…';
  try{const list=await rpc(ctx.client(),'get_admin_catalog');if(request!==token||uid!==ctx.user()?.id)return;rows=list||[];if(studio){renderChoices();ctx.filterChanged();studio.resolveRequest(rows);}else{const next=selected?rows.find(p=>p.number===selected.number)||null:null;edit(next);}$('admin-catalog-status').textContent=rows.length+' бодлого · Хассан бодлогыг сэргээж болно.';}
  catch(e){if(request===token)$('admin-catalog-status').textContent=accountError(e);}
 }
 async function checkRole(){roleGeneration++;const request=++token,uid=ctx.user()?.id;admin=false;rows=[];selected=null;applyCapabilities();studio?.access(false);setAdminRoute(false);if(!uid||!ctx.client())return;
  try{const allowed=await rpc(ctx.client(),'is_admin');if(request!==token||uid!==ctx.user()?.id)return;admin=allowed===true;setAdminRoute(admin);if(admin){if(studio)studio.access(true);else edit(null);void load();}}
  catch{ /* No client-side email or metadata fallback can grant admin rights. */ }
 }
 function input({all=false}={}){const editorial=capabilities.editorial&&(!selected||all&&editorialEditor.dirty())?editorialEditor.collect():undefined,statement=capabilities.statement&&(!selected||all&&statementEditor.dirty())?statementEditor.collect():undefined;const payload=validateProblem({...draftExtras,...problemMetadata(selected),ratingBasis:$('admin-rating-basis').value.trim(),...($('admin-rating-source').value.trim()?{ratingSource:$('admin-rating-source').value.trim()}:{}),...($('admin-rating-kind').value==='estimated'?{ratingConfidence:$('admin-rating-confidence').value.trim(),ratingEstimatedAt:$('admin-rating-date').value}:{ratingVerifiedAt:$('admin-rating-date').value}),title:$('admin-title').value,source:$('admin-source').value,ref:$('admin-ref').value,url:$('admin-url').value.trim(),rating:$('admin-rating').value,ratingKind:$('admin-rating-kind').value,level:$('admin-level').value,priorityLevel:$('admin-priority').value,priority:$('admin-priority').value==='high',priorityReason:$('admin-priority-reason').value.trim(),tags:$('admin-tags').value.split(','),hints:Array.from({length:3},(_,i)=>$('admin-hint-mn-'+i).value.trim()).filter((v,_,all)=>all.some(Boolean)),hintsEn:Array.from({length:3},(_,i)=>$('admin-hint-en-'+i).value.trim()).filter((v,_,all)=>all.some(Boolean)),...(editorial!==undefined?{editorial}:{}),...(statement!==undefined?{statement,...(statement?{statementProvenance:statementEditor.provenance()}:{} )}:{}),lesson:$('admin-lesson').value,editorialUrl:$('admin-editorial').value.trim()});if(!selected){assertNewProblemRatingReady(payload);assertProblemStatementReady(payload);}if(!selected||priorityLevel(payload)==='high')assertProblemContentReady(payload);return prepareProblemSave(payload,selected,capabilities);}
 $('admin-form').addEventListener('invalid',e=>{if(!statementRoot.contains(e.target)&&!editorialRoot.contains(e.target))studio?.selectPanel('metadata');},true);
 function confirmReview(){
  if(!capabilities.statement||!statementEditor.dirty()||!statementEditor.reviewPending())return true;
  if(!window.confirm(siteText('Та эх нөхцөл, оролт/гаралт, хязгаарлалт, жишээ, хоёр хэлний утга болон ашиглах эрхийг шалгасан уу? Баталгаажуулбал өгүүлбэрийг хадгална.','Have you checked the source task, input/output, constraints, examples, meaning in both languages, and usage rights? Confirm to save the statement.')))return false;
  statementEditor.approveReview();return true;
 }
 async function saveMain(all=false){if(!admin||busy||!metadataValidity())return;const uid=ctx.user()?.id,turn=documentTurn,creating=!selected;let payload;
  if(creating&&rows.some(r=>problemUrlIdentity(r.url)===problemUrlIdentity($('admin-url').value)||(r.source.toLowerCase()===$('admin-source').value.toLowerCase()&&r.ref.toLowerCase()===$('admin-ref').value.trim().toLowerCase()))){studio?.selectPanel('metadata');submitError(siteText('Энэ холбоос эсвэл эх бодлогын ID санд бүртгэлтэй байна.','This URL or source problem ID is already in the catalog.'));return;}
  if(creating&&!provenance.hidden&&!ratingBasis.value.trim()){submitError('Шинэ бодлогын rating-ийн үндэслэлийг бичнэ үү.',{basis:true});return;}
  if((creating||all)&&!confirmReview())return;
  try{
   if(all&&selected)for(const kind of ['statement','editorial'])if(documentEditors[kind].dirty()&&documentBases.document(kind)?.revision!==selected.revision)throw Error(siteText('Серверийн хувилбар өөрчлөгдсөн байна. Засвараа хуулж аваад хамгийн сүүлийн хувилбарыг нээнэ үү.','This problem changed on the server. Copy your edits and open the latest revision before saving.'));
   payload=input({all});assertInlineEditorialLanguages(payload);
  }catch(e){submitError(e.message);return;}
  resetRatingError();delete submitFeedback.dataset.error;setBusy(true);submitFeedback.textContent='Хадгалж байна…';
  try{if(capabilities.priority)await requireProblemMetadataBackend(ctx.client(),payload);if(Object.hasOwn(payload,'editorial'))await requireEditorialBackend();if(Object.hasOwn(payload,'statement'))await requireStatementBackend();if(uid!==ctx.user()?.id||turn!==documentTurn)return;
   assertGraphAccountSupport(payload);
   const saved=await rpc(ctx.client(),'admin_save_problem',{p_body:payload,p_number:selected?.number||null,p_revision:selected?.revision||null});if(uid!==ctx.user()?.id||turn!==documentTurn)return;
   keepSavedMetadata('metadata',saved);metadataDirty=false;for(const kind of ['statement','editorial'])if(creating||Object.hasOwn(payload,kind))documentEditors[kind].markSaved();studio?.saved(saved,{clearDraft:true});await ctx.refreshCatalog();if(creating&&!studio){setBusy(false);await load();}if(uid!==ctx.user()?.id)return;$('admin-problem-id').textContent='#'+saved.number+' · '+saved.title;$('admin-archive').hidden=false;
   $('admin-message').textContent=siteText('Бодлого #'+saved.number+' хадгалагдлаа.','Problem #'+saved.number+' saved.');
  }catch(e){if(uid===ctx.user()?.id&&turn===documentTurn)submitError(accountError(e));}finally{if(uid===ctx.user()?.id&&turn===documentTurn)setBusy(false);}
 }
 $('admin-form').onsubmit=event=>{event.preventDefault();void saveMain(false);};
 $('admin-archive').onclick=async()=>{if(!selected||!admin||busy)return;const p=selected,wasArchived=p.archived,uid=ctx.user()?.id;if(!wasArchived&&!confirmUI('#'+p.number+' · '+p.title+' бодлогыг жагсаалтаас хасах уу? Сэргээж болно; progress хадгалагдана.'))return;setBusy(true);
  try{await rpc(ctx.client(),'admin_archive_problem',{p_number:p.number,p_revision:p.revision,p_archived:!wasArchived});if(uid!==ctx.user()?.id)return;if(studio){const saved={...p,archived:!wasArchived,revision:p.revision+1};keepSavedMetadata('metadata',saved);studio.saved(saved);$('admin-archive').textContent=saved.archived?'Бодлогыг сэргээх':'Бодлогыг хасах';}
   await ctx.refreshCatalog();setBusy(false);await load();$('admin-message').textContent=wasArchived?'Бодлого сэргээгдлээ.':'Бодлогыг жагсаалтаас хаслаа. Progress хадгалагдсан.';}
  catch(e){if(uid===ctx.user()?.id)$('admin-message').textContent=accountError(e);}finally{setBusy(false);}
 };
 const reasonLabel=document.createElement('label');reasonLabel.textContent='Priority сонголтын үндэслэл';const reason=document.createElement('textarea');reason.id='admin-priority-reason';reason.maxLength=1000;reason.rows=2;reasonLabel.append(reason);$('admin-priority').closest('label').after(reasonLabel);
 const compatibilityMessage=document.createElement('p');compatibilityMessage.className='muted';compatibilityMessage.id='admin-backend-status';$('admin-form').before(compatibilityMessage);
 function applyCapabilities(){
  editorialRoot.hidden=!capabilities.editorial;statementRoot.hidden=!capabilities.statement;provenance.hidden=!capabilities.priority;
  for(const kind of['statement','editorial'])for(const button of[documentActions[kind].save,documentActions[kind].reload])button.disabled=busy||!admin||!selected||!capabilities[kind];
  if(studio)updateRating();editorialEditor.refreshControls?.();statementEditor.refreshControls?.();
  for(const id of ['admin-priority','admin-priority-reason'])$(id).disabled=busy||!capabilities.priority;
  $('admin-new').disabled=busy||!capabilities.priority;$('admin-import-file').disabled=busy||!capabilities.bulkImport;
  if(!capabilities.bulkImport)$('admin-import-submit').disabled=true;studio?.update();
  compatibilityMessage.hidden=capabilities.statement;
  compatibilityMessage.textContent=!capabilities.priority?'Одоогийн backend: байгаа бодлогын үндсэн мэдээллийг засаж болно. Шинэ priority, rich content болон batch нэмэлт нь backend шинэчлэлийн дараа идэвхжинэ.':'Rich content / batch нэмэлт нь тохирох backend шинэчлэлийн дараа идэвхжинэ.';
 }
 applyCapabilities();
 const chooseProblem=document.createElement('button');chooseProblem.type='button';chooseProblem.textContent='Засах бодлого сонгох…';$('admin-choose').closest('label').hidden=true;$('admin-search').closest('label').hidden=true;$('admin-choose').closest('.admin-picker').append(chooseProblem);
 chooseProblem.onclick=()=>{if(!admin||busy)return;const actor=ctx.user()?.id;openProblemSelection({problems:()=>rows,progress:()=>ctx.progress?.()||{},personalStatus:ctx.personalStatus,multiple:false,includeArchived:$('admin-show-archived').checked,valid:()=>admin&&!busy&&actor===ctx.user()?.id,onSelect:items=>{if(items[0])edit(items[0]);}});};
 $('admin-choose').onchange=()=>{edit(rows.find(p=>p.number===Number($('admin-choose').value))||null);$('admin-message').textContent='';};$('admin-new').onclick=()=>{edit(null);$('admin-message').textContent='';};$('admin-reload').onclick=()=>void load();$('admin-search').addEventListener('input',renderChoices);$('admin-show-archived').onchange=renderChoices;
 function updateRating({defaultValue=false}={}){const rated=$('admin-rating-kind').value!=='unrated';$('admin-rating').required=rated;$('admin-rating').disabled=busy||!rated;if(defaultValue&&rated&&!$('admin-rating').value)$('admin-rating').value='1400';}
 $('admin-rating-kind').onchange=()=>updateRating({defaultValue:true});
 $('admin-source').onchange=()=>{if($('admin-source').value!=='Codeforces'&&$('admin-rating-kind').value==='official')$('admin-rating-kind').value='estimated';updateRating({defaultValue:true});};

 $('admin-source-form').onsubmit=async event=>{event.preventDefault();if(!admin||busy||!$('admin-source-form').reportValidity())return;const uid=ctx.user()?.id;let name;try{name=validateSource($('admin-source-name').value);}catch(e){$('admin-source-message').textContent=e.message;return;}setBusy(true);$('admin-source-message').textContent='Хадгалж байна…';try{const saved=await rpc(ctx.client(),'admin_add_source',{p_name:name});if(uid!==ctx.user()?.id)return;await ctx.refreshCatalog();if(uid!==ctx.user()?.id)return;if(studio){refreshSources();ctx.filterChanged();}else{refreshSources(saved);$('admin-source').dispatchEvent(new Event('change'));}$('admin-source-name').value='';$('admin-source-message').textContent=saved+' source хадгалагдлаа.';}catch(e){if(uid===ctx.user()?.id)$('admin-source-message').textContent=accountError(e);}finally{if(uid===ctx.user()?.id)setBusy(false);}};

 function assertInlineEditorialLanguages(problem){
  if(!capabilities.inlineEditorial||!problem.editorial)return;
  for(const version of [problem.editorial,problem.editorial.translations?.en]){
   if(!version?.title?.trim()||!version.sections?.some(section=>section.blocks.some(block=>
    (['p','code'].includes(block.type)&&block.text?.trim())||
    (block.type==='rich'&&block.content.some(part=>part.text?.trim()))||
    ['math','list','ordered','table'].includes(block.type)
   )))throw Error(problem.title+siteText(': Бодолтод Монгол, Англи гарчиг ба агуулга шаардлагатай.',': the editorial needs a title and content in Mongolian and English.'));
  }
 }
 async function readLibraryImport(file){
  if(file.size>2097152)throw Error(siteText('JSON файл 2 MB хүртэл байна.','JSON files must be at most 2 MB.'));
  let document;try{document=JSON.parse((await file.text()).replace(/^\uFEFF/,''));}catch{throw Error(siteText('JSON файлын бичлэг буруу байна.','Invalid JSON file.'));}
  const list=parseProblemImport(document);
  for(const p of list){assertNewProblemRatingReady(p);assertProblemContentReady(p);assertProblemStatementReady(p);assertInlineEditorialLanguages(p);}
  return list;
 }
 function checkLibraryImportDuplicates(list,catalog){
  for(const p of list)if(catalog.some(r=>problemUrlIdentity(r.url)===problemUrlIdentity(p.url)||(r.source.toLowerCase()===p.source.toLowerCase()&&r.ref.trim().toLowerCase()===p.ref.toLowerCase())))
   throw Error(p.title+siteText(': энэ бодлого санд байна (хассан бодлого ч багтана).',': this problem is already in the library (including archived problems).'));
 }
 const studioLibraryImportSupported=()=>capabilities.statement&&capabilities.editorial&&
  (capabilities.bulkImport||(capabilities.inlineStatement&&capabilities.inlineEditorial));
 function studioLibraryImportAccess(){
  const actor=ctx.user()?.id,client=ctx.client(),generation=roleGeneration;
  if(!admin||!actor||!client||busy||!studioLibraryImportSupported())return null;
  return {client,current:()=>admin&&actor===ctx.user()?.id&&client===ctx.client()&&generation===roleGeneration};
 }
 async function previewStudioLibraryImport(file,valid){
  const access=studioLibraryImportAccess();if(!access)return null;
  const list=await readLibraryImport(file);
  if(!access.current()||!valid())return null;
  const catalog=await rpc(access.client,'get_admin_catalog');
  if(!access.current()||!valid())return null;
  checkLibraryImportDuplicates(list,catalog);
  return list;
 }
 async function commitStudioLibraryImport(list,valid){
  const access=studioLibraryImportAccess();if(!access||!valid())return null;
  const {client,current}=access,canSubmit=()=>current()&&valid();
  setBusy(true);
  let saved;
  try{
   const catalog=await rpc(client,'get_admin_catalog');
   if(!canSubmit())return null;
   checkLibraryImportDuplicates(list,catalog);
   await requireEditorialBackend(client);
   if(!canSubmit())return null;
   await requireStatementBackend(client);
   if(!canSubmit())return null;
   try{saved=await rpc(client,'admin_import_problems',{p_problems:list});}
   catch(e){
    if(e.code==='PGRST202'||e.code==='42883')throw Error(siteText('Санд бөөнөөр импортлох серверийн үйлдэл байхгүй байна.','The server does not offer Problem Library bulk import.'));
    if(e.code==='42501')throw Error(siteText('Санд импортлоход админ эрх шаардлагатай.','An administrator session is required to import into the library.'));
    if(e.code==='23505')throw Error(siteText('Бодлогын ID эсвэл холбоос давхардсан байна.','A problem ID or URL already exists in the library.'));
    throw e;
   }
   if(!current())return null;
   if(!Array.isArray(saved)||saved.length!==list.length)throw Error(siteText('Сервер импортын бүрэн үр дүнг буцаасангүй.','The server did not return the full batch result.'));
  }finally{if(current())setBusy(false);}
  // The transaction is already committed. A refresh failure must not suggest retrying it.
  if(current()){
   try{await ctx.refreshCatalog();if(current())await load();}catch{ /* Saved results are still authoritative. */ }
  }
  return current()?saved:null;
 }
 $('admin-import-file').onchange=async()=>{const request=++fileToken,uid=ctx.user()?.id;pendingImport=[];$('admin-import-submit').disabled=true;$('admin-import-preview').replaceChildren();$('admin-import-message').textContent='';const file=$('admin-import-file').files[0];if(!file||!admin||!capabilities.bulkImport)return;
  try{const list=await readLibraryImport(file);if(request!==fileToken||uid!==ctx.user()?.id)return;checkLibraryImportDuplicates(list,rows);pendingImport=list;for(const p of list){const li=window.document.createElement('li');li.textContent=p.title+' · '+p.source+' '+p.ref+' · '+p.rating;$('admin-import-preview').append(li);}$('admin-import-message').textContent=list.length+' бодлого бэлэн. Нэмэх товчийг дарж хадгална.';$('admin-import-submit').disabled=busy;}
  catch(e){if(request===fileToken&&uid===ctx.user()?.id)$('admin-import-message').textContent=e.message;}
 };
 $('admin-import-submit').onclick=async()=>{if(!admin||busy||!pendingImport.length||!capabilities.bulkImport)return;const uid=ctx.user()?.id,payload=pendingImport;setBusy(true);$('admin-import-message').textContent='Нэмж байна…';
  try{await requireEditorialBackend();await requireStatementBackend();if(uid!==ctx.user()?.id)return;const saved=await rpc(ctx.client(),'admin_import_problems',{p_problems:payload});if(uid!==ctx.user()?.id)return;pendingImport=[];$('admin-import-file').value='';$('admin-import-preview').replaceChildren();await ctx.refreshCatalog();setBusy(false);await load();$('admin-import-message').textContent=saved.length+' бодлого нэмэгдлээ. ID: '+saved.map(p=>'#'+p.number).join(', ');}
  catch(e){if(uid===ctx.user()?.id)$('admin-import-message').textContent=accountError(e);}finally{setBusy(false);}
 };

 const form=$('admin-form'),fieldSelector='input[id],select[id],textarea[id]';
 const metadataFields=()=>[...form.querySelectorAll(fieldSelector)].filter(e=>!statementRoot.contains(e)&&!editorialRoot.contains(e));
 const dirty=()=>metadataDirty||statementEditor.dirty()||editorialEditor.dirty();
 function snapshot(){return {selected,bases:documentBases.snapshot(),draftExtras:structuredClone(draftExtras),metadataDirty,dirty:dirty(),fields:Object.fromEntries(metadataFields().map(e=>[e.id,e.value])),docs:Object.fromEntries(Object.entries(documentEditors).map(([kind,editor])=>[kind,editor.snapshot()]))};}
 function release(){documentTurn++;metadataDirty=false;draftExtras={};selected=null;documentBases.reset(null);statementEditor.invalidate();editorialEditor.invalidate();form.reset();resetRatingError();submitFeedback.textContent='';}
 function restore(state){
  release();selected=state.selected;draftExtras=state.draftExtras||{};documentBases.restore(state.bases);
  refreshSources(state.fields['admin-source']||'Codeforces');
  for(const field of metadataFields())if(Object.hasOwn(state.fields,field.id))field.value=state.fields[field.id];
  for(const [kind,doc] of Object.entries(state.docs))documentEditors[kind].restore(doc);
  metadataDirty=state.metadataDirty;
  $('admin-problem-id').textContent=selected?'#'+selected.number+' · '+selected.title:siteText('Хадгалаагүй шинэ бодлого','Unsaved new problem');
  $('admin-archive').hidden=!selected;$('admin-archive').textContent=selected?.archived?'Бодлогыг сэргээх':'Бодлогыг хасах';
  $('admin-save').textContent=siteText('Хадгалах','Save');
  for(const view of Object.values(documentActions))view.status.textContent='';
  applyCapabilities();
 }
 function restoreDraft(edits){
  const state=snapshot();
  const docs=Object.fromEntries(Object.entries(state.docs).map(([kind,base])=>[kind,
   capabilities[kind]&&edits.docs[kind]?{...base,...edits.docs[kind],target:selected,loading:false,failed:false}:base]));
  restore({...state,metadataDirty:edits.metadataDirty,fields:edits.metadataDirty?edits.fields:state.fields,draftExtras:edits.draftExtras,docs});
 }
 function rawDraft(state){
  const f=state.fields,docs=state.docs;
  if(Object.values(docs).some(d=>d.loading||d.failed||d.stages?.size))throw Error(siteText('Баримт бичгүүдийг бүрэн ачаалж, хүлээгдэж буй дүрсүүдээ шийднэ үү.','Load both documents and resolve pending visuals first.'));
  const body={...state.draftExtras,...problemMetadata(state.selected),title:f['admin-title'],source:f['admin-source'],ref:f['admin-ref'],url:f['admin-url'],rating:f['admin-rating'],ratingKind:f['admin-rating-kind'],ratingBasis:f['admin-rating-basis'],ratingConfidence:f['admin-rating-confidence'],[f['admin-rating-kind']==='estimated'?'ratingEstimatedAt':'ratingVerifiedAt']:f['admin-rating-date'],level:f['admin-level'],priorityLevel:f['admin-priority'],priorityReason:f['admin-priority-reason'],tags:f['admin-tags'].split(','),lesson:f['admin-lesson'],editorialUrl:f['admin-editorial']};
  if(f['admin-rating-source'])body.ratingSource=f['admin-rating-source'];else delete body.ratingSource;
  for(const [key,lang] of [['hints','mn'],['hintsEn','en']])body[key]=[0,1,2].map(i=>f['admin-hint-'+lang+'-'+i]).filter((_,i,a)=>a.some(Boolean));
  for(const key of ['id','number','revision','archived','hasStatement','hasEditorial','updatedAt','createdAt'])delete body[key];
  return {...body,...(docs.statement.doc?{statement:docs.statement.doc,statementProvenance:docs.statement.provenance}:{}),...(docs.editorial.doc?{editorial:docs.editorial.doc}:{})};
 }
 const freshBases=()=>({metadata:null,documents:{statement:null,editorial:null}});
 function draftFor(raw,{copy=false}={}){
  // Build a detached draft. Objects and provenance are validated again by the normal save action.
  const p=copy?raw:validateProblem(Object.fromEntries(Object.entries(raw).filter(([k])=>!['statement','statementProvenance','editorial'].includes(k))));
  const fields={'admin-title':p.title,'admin-source':p.source,'admin-ref':copy?'':p.ref,'admin-url':copy?'':p.url,'admin-rating':p.rating??'','admin-rating-kind':p.ratingKind,'admin-rating-basis':p.ratingBasis||'','admin-rating-source':p.ratingSource||'','admin-rating-date':(p.ratingKind==='estimated'?p.ratingEstimatedAt:p.ratingVerifiedAt)||new Date().toISOString().slice(0,10),'admin-rating-confidence':p.ratingConfidence||'rough','admin-level':p.level,'admin-priority':priorityLevel(p),'admin-priority-reason':p.priorityReason||'','admin-tags':p.tags.join(', '),'admin-lesson':p.lesson||'','admin-editorial':p.editorialUrl||''};
  for(const [key,lang] of [['hints','mn'],['hintsEn','en']])for(let i=0;i<3;i++)fields['admin-hint-'+lang+'-'+i]=p[key]?.[i]||'';
  const docs={};
  for(const kind of ['statement','editorial']){
   const doc=raw[kind]==null?null:structuredClone(raw[kind]);
   if(doc){if(!copy)validateTutorial(doc);doc.id='problem-'+kind+'-'+crypto.randomUUID();}
   const provenance=kind==='statement'?{...structuredClone(raw.statementProvenance||{}),...(copy?{checks:{}}:{})}:undefined;
   docs[kind]={doc,provenance,target:null,lang:'mn',touched:!!doc,open:true};
  }
  const extras=Object.fromEntries((copy?['sourceCategory','difficultyCategory','sourceTags']:['sourceId','sourceCategory','verifiedAt','difficultyCategory','sourceTags']).filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]]));
  return {selected:null,bases:freshBases(),draftExtras:extras,metadataDirty:true,dirty:true,fields,docs};
 }
 function importDrafts(raw){
  const list=Array.isArray(raw)?raw:Array.isArray(raw?.problems)?raw.problems:[raw];
  if(!list.length||list.length>200)throw Error(siteText('Нэг удаад 1–200 бодлого оруулна уу.','Import between 1 and 200 problems.'));
  return list.map((p,index)=>{try{if(!p||typeof p!=='object'||Array.isArray(p)||!Array.isArray(p.tags))throw Error('Problem object with tags required');return draftFor(p);}catch(e){throw Error('#'+(index+1)+': '+e.message);}});
 }
 // A library copy reads the saved revision only. Never switch the current
 // editor to the source or silently discard a document omitted by the list.
 async function copyLibraryDraft(row){
  const actor=ctx.user()?.id,raw={...row};
  const current=()=>admin&&actor&&actor===ctx.user()?.id&&!busy&&capabilities.priority&&rows.includes(row);
  if(!current())return null;
  for(const [kind,has,read] of [['statement',row.hasStatement,readProblemStatement],['editorial',row.hasEditorial,readProblemEditorial]]){
   if(!has&&!raw[kind])continue;
   if(!capabilities[kind])return null;
   if(!raw[kind]){
    const result=await read(ctx.client(),row.id,capabilities);
    if(!current()||!result?.body||result.problemRevision!==row.revision)return null;
    raw[kind]=result.body;
    if(kind==='statement')raw.statementProvenance=result.provenance;
   }
   if(kind==='statement'&&!raw.statementProvenance?.rightsBasis)return null;
  }
  return draftFor(structuredClone(raw),{copy:true});
 }
 function revisionAccess(valid){
  const access=studioLibraryImportAccess();
  if(!access||!capabilities.inlineStatement||!capabilities.inlineEditorial)return null;
  const {client,current}=access;
  return {
   capabilities,current:()=>current()&&valid(),
   catalog:()=>rpc(client,'get_admin_catalog'),
   readStatement:id=>readProblemStatement(client,id,capabilities),
   readEditorial:id=>readProblemEditorial(client,id,capabilities),
   async requireNative(){
    if(!current()||!valid())throw Error('The administrator session changed.');
    await requireInlineEditorialBackend(client);
    if(!current()||!valid())throw Error('The administrator session changed.');
    await requireInlineStatementBackend(client);
   },
   save(body,number,revision){
    if(!current()||!valid()||!number||!revision)throw Error('Missing current administrator or revision.');
    assertGraphAccountSupport(body);
    return rpc(client,'admin_save_problem',{p_body:body,p_number:number,p_revision:revision});
   }
  };
 }
 if(dedicated){
  studio=mountProblemStudio({documents:documentRoots,documentPreview,account:()=>ctx.user()?.id,busy:()=>busy,supports:key=>key==='new'?capabilities.priority:key==='metadata'||capabilities[key],filterChanged:()=>ctx.filterChanged(),dirty,snapshot,release,restore,restoreDraft,
   edit(row){release();edit(row);$('admin-save').textContent=siteText('Хадгалах','Save');},
   expand:kind=>documentEditors[kind]?.open(),save:()=>saveMain(true),exportDraft:()=>rawDraft(snapshot()),copyDraft:()=>draftFor(rawDraft(snapshot()),{copy:true}),copyLibraryDraft,importDrafts,studioLibraryImportSupported,previewStudioLibraryImport,commitStudioLibraryImport,revisionAccess});
 }
 return {
  rows(){return dedicated&&admin?rows.filter(p=>$('admin-show-archived').checked||!p.archived):[];},
  rowMenu(row){if(dedicated&&admin)return studio.rowMenu(row);},
  open(id){const p=rows.find(p=>p.id===id);if(admin&&p)studio?.add(p);},
  editProblem(id){if(admin)window.open(problemStudioUrl(id),'_blank','noopener');},
  sourcesChanged(){refreshSources();},
  accountChanged(){const id=ctx.user()?.id||null;if(id===accountId)return;accountId=id;documentTurn++;metadataDirty=false;documentBases.reset(null);editorialEditor.invalidate();statementEditor.invalidate();token++;fileToken++;pendingImport=[];$('admin-import-file').value='';$('admin-import-preview').replaceChildren();for(const key of ['admin-import-message','admin-source-message'])$(key).textContent='';setBusy(false);$('admin-form').reset();$('admin-source-form').reset();void checkRole();},
  connected(){accountId=ctx.user()?.id||null;void checkRole();}
 };
}
