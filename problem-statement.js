import {loadPublicProblemDocument} from './problem-public-cache.js?v=1';
import {siteLanguage,siteText,onSiteLanguage,translateUI} from './site-i18n.js?v=165';
const confirmUI=message=>window.confirm(translateUI(message,document.getElementById('problem-statement')));
import {assertProblemStatementReady,STATEMENT_CHECKS,PROTOCOL_EXAMPLE_MODE,GRADER_API_EXAMPLE_MODE,allowsProtocolExample} from './problem-statement-policy.js?v=167';
import {validateTutorial} from './tutorial-model.js?v=167';
import {drawArticle,typeset} from './tutorials.js?v=182';
import {openGraphLibraryPicker} from './graph-library-picker.js?v=180';
import {mountBlockEditor,attachProblemPreview} from './tutorial-block-editor.js?v=184';
import {normalizeStatementIO,statementSampleView} from './problem-statement-samples.js?v=143';
import {readProblemStatement,problemBackend} from './problem-backend.js?v=86';
import {uploadTutorialImage,tutorialImageUrl} from './tutorial-media.js?v=167';
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const protocolNote={
 mn:'Энд шүүгчтэй харилцах протоколыг тайлбарласан. Erdene Club энэ шүүгчийг ажиллуулахгүй. Нөхцөлд байгаа эх сурвалж, шүүгч эсвэл турших хэрэгслийн холбоосыг ашиглана уу.',
 en:'This page documents the protocol. Erdene Club does not run this grader. Use the source, judge or testing-tool links in the statement.'
};
const protocolEditorText={
 mn:'Жишээ хэсэгт нэг бүтэн ярианы бичлэгийг нэг Text code блокт оруулна. Мөр бүрийг [grader] эсвэл [program] гэж эхлүүл. Дараа нь зай аваад эх мөрийг яг хэвээр бич. Хоосон мөр бол зөвхөн тэмдэглэгээг бич. Олон үе эсвэл зэрэг ажиллах програмыг [grader phase=1] эсвэл [grader instance=0] гэж тэмдэглэ. Хоёр хэлний бичлэг ижил байна.',
 en:'Put one complete transcript in each Text code block in the Examples section. Begin each line with [grader] or [program], then a space and the exact original line. For an empty message, write only the label. For phases or parallel programs, use labels such as [grader phase=1] or [grader instance=0]. Keep the transcript identical in both languages.'
};
const apiNote={
 mn:'Энд шалгагч функцүүдийг хэрхэн дууддагийг үзүүлэв. Erdene Club энэ шалгагчийг ажиллуулахгүй. Бодохдоо доорх гадаад шүүгчийн холбоосыг ашиглана уу.',
 en:'These examples show grader function calls. Erdene Club does not run this grader. Submit to the linked external judge.'
};
const apiEditorText={
 mn:'Жишээний хэсэгт гурван баганатай хүснэгт ашиглана: функц ажиллуулах тал (grader/program), үйлдэл (call/return), дуудлага эсвэл буцаах утга. Хоёр хэлэнд зөвхөн баганын гарчгийг орчуулна. Буцаах утгагүй функцийг <void> гэж тэмдэглэнэ.',
 en:'Use a three-column table in Examples: executing actor (grader/program), event (call/return), and the call or result. Localize only the headings. Mark a function with no return value as <void>.'
};
const clearMath=root=>{try{window.MathJax?.typesetClear?.([root]);}catch{}};

// Catalog metadata carries only hasStatement. Fetch the full tutorial document
// when the reader opens it; detached generations cannot update a new problem.
export function setupProblemStatement(root,ctx){
 let turn=0,key=null,updateLanguage=null;
 onSiteLanguage(next=>updateLanguage?.(next));
 function clear(){turn++;key=null;updateLanguage=null;clearMath(root);root.replaceChildren();root.hidden=true;}
 function render(problem,scope=null){
  const next=[problem.id,problem.revision,problem.priorityLevel,!!problem.hasStatement,!!problem.statement,scope?.groupId,scope?.setId].join('|');if(next===key)return;
  clear();key=next;if(!problem.hasStatement&&!problem.statement)return;
  root.hidden=false;const generation=turn,details=node('details'),summary=node('summary',siteText('Бодлогын нөхцөл','Problem statement')),message=node('p','Бодлогын нөхцөл, оролт/гаралт, хязгаарлалт, жишээ.','muted'),article=node('article',undefined,'tutorial-content'),language=node('select'),label=node('label','Statement-ийн хэл');
  for(const [value,text]of [['mn','Монгол'],['en','English']]){const o=node('option',text);o.value=value;language.append(o);}language.value=siteLanguage();message.setAttribute('role','status');label.append(language);label.classList.add('internal-edition-selector');label.hidden=true;details.append(summary,label,message,article);root.append(details);
  summary.dataset.siteNoTranslate='';
  let doc=null,sampleCaptions=null,pending=false,rights=null;const attribution=node('p',undefined,'muted public-statement-attribution');attribution.dataset.siteNoTranslate='';details.insertBefore(attribution,article);
  function labelStatement(){
   summary.textContent=siteText('Бодлогын нөхцөл','Problem statement');
   if(!rights){attribution.replaceChildren();return;}
   const source=node('a',siteText('Эх сурвалж','Source'));source.href=rights.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';
   const label={
    licensed:siteText('Зөвшөөрөлтэй','Licensed'),
    'public-domain':siteText('Нийтийн өмч','Public domain'),
    'original-functional-restatement':siteText('Бие даан найруулсан нөхцөл','Original functional restatement'),
   }[rights.rightsBasis]||rights.rightsBasis;
   attribution.replaceChildren(source,document.createTextNode(' · '+label));
  }
 const valid=()=>turn===generation&&details.isConnected&&ctx.active(problem.id);
  async function paint(){if(!valid()||!doc)return;clearMath(article);article.replaceChildren();const requested=language.value,fallback=requested==='en'&&!doc.translations?.en,lang=fallback?'mn':requested;article.lang=lang;
   const target=node('div');article.append(target);
   message.textContent=(fallback?'English unavailable. Showing the Mongolian statement. ':'')+(doc.exampleMode===PROTOCOL_EXAMPLE_MODE?protocolNote[requested]:doc.exampleMode===GRADER_API_EXAMPLE_MODE?apiNote[requested]:'');article.lang=lang;
   // Draw readable prose and literal samples now, even if a previous formula's runtime is still loading.
   const current=()=>valid()&&language.value===requested&&target.isConnected;
   try{drawArticle(doc,target,lang,{client:ctx.client(),viewerId:ctx.user?.()?.id||'public',sampleCaptions});
    const first=target.querySelector(':scope > section:first-child > h3:first-child');
    if(first&&['бодлогын нөхцөл','даалгавар','problem statement','statement','task'].includes(first.textContent.trim().toLowerCase()))first.hidden=true;
    await typeset([target],undefined,current);
   }catch{if(current())message.textContent='Томьёог дүрсэлж чадсангүй; эх бичвэрийг харуулж байна.';}
  }
  const unavailable=()=>{doc=null;sampleCaptions=null;rights=null;clearMath(article);article.replaceChildren();attribution.replaceChildren();label.hidden=true;message.textContent='Монгол/English statement хараахан бүрдээгүй. Эх бодлогын холбоосоор бүрэн нөхцөлийг үзнэ үү.';};
  function display({body,provenance}){
   assertProblemStatementReady({...problem,statement:body,statementProvenance:provenance});rights=provenance;labelStatement();({document:doc,captions:sampleCaptions}=statementSampleView(body));label.hidden=false;void paint();
  }
  async function load(){if(pending)return;if(doc){await paint();return;}pending=true;message.textContent='Statement ачаалж байна…';
   try{await loadPublicProblemDocument({kind:'statement',id:problem.id,revision:problem.revision??0,enabled:!scope&&!!problem.hasStatement&&!problem.statement,valid,display,unavailable,fallback:async()=>{
    if(problem.statement)return {body:problem.statement,provenance:problem.statementProvenance};if(!ctx.client())throw Error('Онлайн statement холболт шаардлагатай.');return readProblemStatement(ctx.client(),problem.id);
   }});}catch{if(valid()&&!doc)message.textContent='Statement ачаалсангүй. Дахин нээж оролдоно уу.';}finally{pending=false;}
  }
  details.addEventListener('toggle',()=>{if(details.open)void load();});language.onchange=()=>void paint();updateLanguage=next=>{language.value=next;labelStatement();void paint();};details.open=true;
 }
 return{render,clear};
}

// The document and block editor are the tutorial editor's actual schema and
// component, including bilingual blocks, formatting, math, code and safe media.
export function setupProblemStatementEditor(root,ctx){
 let turn=0,doc=null,editor=null,loading=false,failed=false,lang='mn',target=null,touched=false,stages=new Map(),baseProvenance={};
 const details=node('details'),summary=node('summary','Tutorial бүтэцтэй statement'),message=node('p','', 'muted'),controls=node('div',undefined,'auth-actions'),create=node('button','Statement үүсгэх'),remove=node('button','Statement салгах'),language=node('select'),label=node('label','Хэл'),title=node('input'),titleLabel=node('label','Statement гарчиг'),body=node('div');
 create.type=remove.type='button';for(const [value,text]of[['mn','Монгол'],['en','English']]){const o=node('option',text);o.value=value;language.append(o);}label.append(language);title.maxLength=200;titleLabel.append(title);label.classList.add('internal-edition-selector');controls.append(create,remove,label);details.append(summary,message,controls,titleLabel,body);root.append(details);
 if(ctx.studio){
  controls.classList.add('ps-document-command');message.classList.add('ps-document-note');
  for(const el of [summary,create,remove,titleLabel])el.dataset.siteNoTranslate='';
  const sync=()=>{summary.textContent=siteText('Өгүүлбэр','Statement');create.textContent=siteText('Өгүүлбэр үүсгэх','Create statement');remove.textContent=siteText('Өгүүлбэр салгах','Detach statement');titleLabel.firstChild.textContent=siteText('Гарчиг','Title');remove.title=remove.textContent;remove.classList.add('danger');};
  sync();onSiteLanguage(sync);
 }
 const metadata=node('fieldset'),metaLegend=node('legend','Statement эх сурвалж ба review'),sourceInput=node('input'),hashInput=node('input'),rights=node('select'),rightsReference=node('input'),reviewDate=node('input'),reviewed=node('input'),exampleMode=node('select'),modeLabel=node('label'),modeHelp=node('p',undefined,'muted');metadata.append(metaLegend);
 for(const[value,text]of[['original-functional-restatement','Өөрийн functional restatement'],['licensed','License / permission'],['public-domain','Public domain']]){const option=node('option',text);option.value=value;rights.append(option);}
 sourceInput.type=rightsReference.type='url';sourceInput.maxLength=rightsReference.maxLength=1000;hashInput.maxLength=64;reviewDate.type='date';reviewed.type='checkbox';
 for(const[text,input]of[['Authoritative source URL',sourceInput],['Source SHA-256',hashInput],['Rights basis',rights],['License/permission reference',rightsReference],['Reviewed date',reviewDate]]){const label=node('label',text);label.append(input);metadata.append(label);input.addEventListener('input',()=>{touched=true;if(input!==reviewed)reviewed.checked=false;describeReview();});}details.insertBefore(metadata,body);
 const sourceReview=ctx.studio?node('details',undefined,'ps-source-review'):null,reviewBadge=node('span',undefined,'ps-review-badge');
 let updateReviewActions=()=>{};
 function reviewIcon(path){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),stroke=document.createElementNS(ns,'path');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,value);
  stroke.setAttribute('d',path);svg.append(stroke);return svg;
 }
 if(sourceReview){
  const sourceSummary=node('summary'),sourceCaption=node('span'),reviewNotice=node('p',undefined,'ps-source-action-notice');
  sourceCaption.dataset.siteNoTranslate=reviewNotice.dataset.siteNoTranslate='';reviewNotice.role='status';
  sourceSummary.append(sourceCaption,reviewBadge);metadata.append(reviewNotice);
  const labels=[
   [sourceInput,'Эх сурвалжийн URL','Authoritative source URL'],
   [hashInput,'Эх файлын SHA-256','Source SHA-256'],
   [rights,'Ашиглах эрх','Rights basis'],
   [rightsReference,'Зөвшөөрлийн холбоос','License or permission URL'],
   [reviewDate,'Хянасан огноо','Reviewed date'],
  ];
  function attachReviewAction(input,action){
   const field=input.closest('label'),wrap=node('div',undefined,'ps-review-action-field');field.before(wrap);wrap.append(field,action);
  }
  const links=[sourceInput,rightsReference].map(input=>{
   const anchor=node('a',undefined,'ps-review-field-action');anchor.target='_blank';anchor.rel='noopener noreferrer';anchor.dataset.siteNoTranslate='';
   anchor.append(reviewIcon('M13 5h6v6m0-6-9 9m7 0v5H5V7h5'));
   attachReviewAction(input,anchor);
   anchor.onclick=event=>event.stopPropagation();return {input,anchor};
  });
  const copy=node('button',undefined,'ps-review-field-action');copy.type='button';copy.dataset.siteNoTranslate='';
  copy.append(reviewIcon('M8 8h12v12H8zM16 5V4H4v12h1'));attachReviewAction(hashInput,copy);
  copy.onclick=async event=>{
   event.preventDefault();event.stopPropagation();
   try{await navigator.clipboard.writeText(hashInput.value);if(sourceReview.open)reviewNotice.textContent=siteText('Хууллаа','Copied');}
   catch{hashInput.focus();hashInput.select();reviewNotice.textContent=siteText('Утгыг тэмдэглэлээ. Хуулж авна уу.','Hash selected. Copy it with your keyboard.');}
  };
  updateReviewActions=()=>{
   sourceCaption.textContent=siteText('Эх сурвалж ба хяналт','Source and review');
   for(const [input,mn,en] of labels){const field=input.closest('label');field.dataset.siteNoTranslate='';field.firstChild.textContent=siteText(mn,en);}
   ['Бие даан найруулсан нөхцөл','Лиценз / зөвшөөрөл','Нийтийн өмч'].forEach((mn,i)=>rights.options[i].textContent=siteText(mn,['Original functional restatement','License / permission','Public domain'][i]));
   for(const {input,anchor} of links){
    anchor.title=siteText('Холбоосыг шинэ табд нээх','Open link in a new tab');anchor.setAttribute('aria-label',anchor.title);
    try{const url=new URL(input.value);if(url.protocol!=='https:')throw Error('invalid');anchor.href=url.href;anchor.hidden=false;}
    catch{anchor.removeAttribute('href');anchor.hidden=true;}
   }
   copy.title=siteText('SHA-256 хуулах','Copy SHA-256');copy.setAttribute('aria-label',copy.title);copy.hidden=!hashInput.value.trim();
  };
  metadata.before(sourceReview);sourceReview.append(sourceSummary,metadata);
  metadata.addEventListener('invalid',()=>{sourceReview.open=true;},true);
 }
 const batchOption=node('option'),protocolOption=node('option'),apiOption=node('option');batchOption.value='';protocolOption.value=PROTOCOL_EXAMPLE_MODE;apiOption.value=GRADER_API_EXAMPLE_MODE;exampleMode.append(batchOption,protocolOption,apiOption);
 modeLabel.append(document.createTextNode(''),exampleMode);modeHelp.id='admin-statement-example-mode-help';exampleMode.setAttribute('aria-describedby',modeHelp.id);metadata.append(modeLabel,modeHelp);
 const reviewNote=node('p',undefined,'muted');reviewNote.dataset.siteNoTranslate='';metadata.append(reviewNote);
 const describeReview=()=>{updateReviewActions();reviewBadge.dataset.siteNoTranslate='';reviewBadge.textContent=reviewed.checked?(siteLanguage()==='en'?'Reviewed':'Шалгасан'):'';reviewNote.textContent=siteLanguage()==='en'?'Review confirmation is requested only when saving a changed statement.':'Өгүүлбэрийг өөрчилсөн бол хадгалах үед л хяналтыг баталгаажуулна.';};
 onSiteLanguage(describeReview);describeReview();
 const problemContext=()=>ctx.statementProblem?.()||target||{};
 function refreshExampleMode(){
  const en=siteLanguage()==='en',eligible=allowsProtocolExample(problemContext()),mode=doc?.exampleMode;
  modeLabel.firstChild.textContent=en?'Example format':'Жишээний формат';batchOption.textContent=en?'Input / output pairs':'Оролт / гаралтын хос';protocolOption.textContent=en?'Interactive protocol transcript':'Интерактив протоколын бичлэг';
  apiOption.textContent=en?'Grader function calls':'Шалгагчийн функцийн дуудлага';
  modeLabel.hidden=!doc;protocolOption.disabled=!eligible;exampleMode.disabled=locked();
  modeHelp.hidden=!mode;modeHelp.textContent=(mode===GRADER_API_EXAMPLE_MODE?apiEditorText:protocolEditorText)[en?'en':'mn'];
 }
 exampleMode.onchange=()=>{
  if(!doc||locked())return;
  if(exampleMode.value===PROTOCOL_EXAMPLE_MODE){
   if(!allowsProtocolExample(problemContext())){exampleMode.value=doc.exampleMode||'';return;}
   doc.exampleMode=PROTOCOL_EXAMPLE_MODE;
  }else if(exampleMode.value===GRADER_API_EXAMPLE_MODE)doc.exampleMode=GRADER_API_EXAMPLE_MODE;
  else delete doc.exampleMode;
  touched=true;reviewed.checked=false;describeReview();refreshExampleMode();editor?.refresh();
 };
 onSiteLanguage(refreshExampleMode);

 function setProvenance(value){baseProvenance=structuredClone(value||{});sourceInput.value=value?.sourceUrl||target?.url||'';hashInput.value=value?.sourceSha256||'';rights.value=value?.rightsBasis||'original-functional-restatement';rightsReference.value=value?.rightsReference||'';reviewDate.value=value?.reviewedAt||new Date().toISOString().slice(0,10);reviewed.checked=STATEMENT_CHECKS.every(key=>value?.checks?.[key]===true);describeReview();}
 function collectProvenance(){const value={...structuredClone(baseProvenance),sourceUrl:sourceInput.value.trim(),sourceSha256:hashInput.value.trim(),rightsBasis:rights.value,reviewedAt:reviewDate.value,checks:{...baseProvenance.checks,...Object.fromEntries(STATEMENT_CHECKS.map(key=>[key,reviewed.checked]))}};if(rightsReference.value.trim())value.rightsReference=rightsReference.value.trim();else delete value.rightsReference;return value;}
 const locked=()=>loading||ctx.locked();
 let pendingEdition;
 function version(){if(lang==='mn')return doc;return doc.translations?.en??(pendingEdition??={title:'',sections:['Task','Input','Output','Constraints','Samples'].map(title=>({title,blocks:[]}))});}
 function paint(){pendingEdition=null;metadata.hidden=!doc;for(const input of metadata.querySelectorAll('input,select'))input.disabled=locked();editor?.destroy();editor=null;body.replaceChildren();titleLabel.hidden=remove.hidden=label.hidden=!doc;create.hidden=!!doc;create.disabled=locked();remove.disabled=locked();language.disabled=locked();title.disabled=locked();exampleMode.value=doc?.exampleMode||'';refreshExampleMode();if(!doc)return;const v=version();title.value=v.title||'';const generation=turn,actor=ctx.user()?.id,id=doc.id;
  editor=mountBlockEditor(body,v.sections,{typeset,locked,compact:!!ctx.studio,visualStages:stages,attachPreview:ctx.studio?attachProblemPreview:null,
   ...(ctx.studio?{openGraphLibrary:(opener,sectionLabel,onChoose,actions)=>{
    const client=ctx.client(),activeEditor=editor;
    const valid=()=>generation===turn&&actor===ctx.user()?.id&&activeEditor===editor&&!locked()&&root.getClientRects().length>0&&actions.destinationValid?.()!==false;
    if(!client||!actor||!valid())return;
    return openGraphLibraryPicker({client,opener,sectionLabel,onChoose,...actions,valid});
   }}:{}),gridPresentationAllowed:si=>doc?.exampleMode!==GRADER_API_EXAMPLE_MODE||si!==4,changed:()=>{promoteEdition();touched=true;reviewed.checked=false;describeReview();},message:t=>message.textContent=t,problems:ctx.problems,progress:ctx.progress,
   uploadImage:async(file,current)=>{if(problemBackend().inlineStatement)throw Error('Энэ statement хадгалалтад зураг дэмжигдээгүй.');await ctx.requireBackend?.();return uploadTutorialImage(ctx.client(),id,file,actor,()=>generation===turn&&!locked()&&ctx.user()?.id===actor&&doc?.id===id&&current());},
   imageUrl:path=>tutorialImageUrl(ctx.client(),path,ctx.user()?.id,true)});
 }
 async function edit(problem){const generation=++turn;editor?.destroy();doc=null;target=problem;setProvenance(problem?.statementProvenance);stages=new Map();lang=siteLanguage();language.value=lang;touched=false;failed=false;loading=!!problem?.hasStatement&&!problem.statement;message.textContent=loading?siteText('Өгүүлбэр ачаалж байна…','Loading statement…'):ctx.studio?'':'Priority-гаас үл хамааран statement нь Монгол/English task, I/O, constraints, samples-тай байна.';details.open=false;paint();
  if(problem?.statement){doc=normalizeStatementIO(structuredClone(problem.statement));paint();return;}
  if(!loading)return;
  const actor=ctx.user()?.id;
  try{const result=await readProblemStatement(ctx.client(),problem.id);if(generation!==turn||actor!==ctx.user()?.id)return;
   if(result?.problemRevision!==problem.revision)throw Error('REVISION_CONFLICT');validateTutorial(result?.body);doc=normalizeStatementIO(structuredClone(result.body));setProvenance(result.provenance);message.textContent=ctx.studio?'':siteText('Өгүүлбэрийг тусдаа хадгална.','The statement is saved separately.');
  }catch{if(generation===turn){failed=true;message.textContent='Statement ачаалсангүй. Энэ document-ийг хадгалах боломжгүй; дахин ачаална уу.';}}
  finally{if(generation===turn){loading=false;lang=siteLanguage();language.value=lang;paint();}}
 }
 create.onclick=()=>{if(locked()||failed)return;doc={id:'problem-statement-'+crypto.randomUUID(),title:(target?.title||'Бодлого')+' — Statement',levelKey:'intermediate',order:1,category:'Problem statement',sections:['Бодлогын нөхцөл','Оролт','Гаралт','Хязгаарлалт','Жишээ'].map(title=>({title,blocks:[]}))};touched=true;details.open=true;paint();};
 remove.onclick=()=>{if(locked()||!doc||!confirmUI('Statement холбоосыг салгах уу? Хадгалах хүртэл серверийн хувилбар өөрчлөгдөхгүй.'))return;doc=null;touched=true;paint();};
 function promoteEdition(){if(lang==='en'&&pendingEdition&&!doc.translations?.en){doc.translations??={};doc.translations.en=pendingEdition;}}
 function applyEdition(next){if(locked()||!doc||next===lang)return;lang=next;language.value=next;paint();}
 onSiteLanguage(applyEdition);
 language.onchange=()=>applyEdition(language.value);title.oninput=()=>{if(locked()||!doc)return;version().title=title.value;promoteEdition();touched=true;reviewed.checked=false;describeReview();};
 window.addEventListener('beforeunload',e=>{if(touched||stages.size){e.preventDefault();e.returnValue='';}});
 return{edit,snapshot(){return {doc:structuredClone(doc),target,lang,touched,loading,failed,open:details.open,stages,provenance:collectProvenance()};},
  restore(snapshot){if(!snapshot||snapshot.loading)return edit(snapshot?.target||null);turn++;doc=structuredClone(snapshot.doc);target=snapshot.target;lang=siteLanguage();language.value=lang;touched=snapshot.touched;failed=snapshot.failed;loading=false;details.open=snapshot.open;stages=snapshot.stages||new Map();setProvenance(snapshot.provenance);message.textContent=failed?'Statement ачаалсангүй. Дахин ачаална уу.':'';paint();},
  open(value=true){details.open=value;},markSaved(){touched=false;},collect(){if(loading||failed)throw Error('Statement бүрэн ачаалагдаагүй байна. Дахин ачаална уу.');if(doc){if(stages.size)throw Error(siteLanguage()==='en'?'Insert or discard the pending Graph Studio visual before saving.':'Graph Studio-ийн хүлээгдэж буй дүрсийг оруулах эсвэл цуцална уу.');assertProblemStatementReady({...problemContext(),statement:doc,statementProvenance:collectProvenance()});return structuredClone(normalizeStatementIO(doc));}return touched?null:undefined;},invalidate(){turn++;editor?.destroy();stages=new Map();doc=null;target=null;baseProvenance={};loading=false;failed=false;touched=false;paint();},provenance:collectProvenance,dirty:()=>touched||stages.size>0,reviewPending:()=>!!doc&&!reviewed.checked,approveReview(){reviewed.checked=true;describeReview();},
  refresh:paint,refreshControls(){if(!locked()&&doc&&lang!==siteLanguage())applyEdition(siteLanguage());for(const input of controls.querySelectorAll('input,select,button'))input.disabled=locked();for(const input of metadata.querySelectorAll('input,select'))input.disabled=locked();title.disabled=locked();refreshExampleMode();editor?.refreshControls();}};
}
