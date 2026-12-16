import {loadPublicProblemDocument} from './problem-public-cache.js?v=1';
import {rpc} from './accounts.js?v=52';
import {siteLanguage,siteText,onSiteLanguage,translateUI} from './site-i18n.js?v=165';
const confirmUI=message=>window.confirm(translateUI(message,document.getElementById('problem-editorial')));
import {priorityLevel} from './priority.js?v=52';
import {validateTutorial} from './tutorial-model.js?v=167';
import {drawArticle,typeset} from './tutorials.js?v=182';
import {openGraphLibraryPicker} from './graph-library-picker.js?v=180';
import {mountBlockEditor,attachProblemPreview} from './tutorial-block-editor.js?v=184';
import {readProblemEditorial,problemBackend} from './problem-backend.js?v=86';
import {uploadTutorialImage,tutorialImageUrl} from './tutorial-media.js?v=167';
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const clearMath=root=>{try{window.MathJax?.typesetClear?.([root]);}catch{}};
const missing='Editorial одоогоор бэлтгэгдэж байна.';

// Catalog metadata carries only hasEditorial. Fetch the full tutorial document
// when the reader opens it; detached generations cannot update a new problem.
export function setupProblemEditorial(root,ctx){
 let turn=0,key=null,updateLanguage=null;
 onSiteLanguage(next=>updateLanguage?.(next));
 function clear(){turn++;key=null;updateLanguage=null;clearMath(root);root.replaceChildren();root.hidden=true;}
 function render(problem,scope=null){
  const viewer=ctx.user?.()?.id;
  const next=[problem.id,problem.revision,problem.priorityLevel,!!problem.hasEditorial,!!problem.editorial,viewer,scope?.groupId,scope?.setId].join('|');if(next===key)return;
  clear();key=next;const generation=turn;
  if(!scope||!viewer||!ctx.client()){mount(problem,generation,!scope);return;}
  void (async()=>{
   let practiceBody;
   try{practiceBody=await rpc(ctx.client(),'study_practice_editorial',{p_group_id:scope.groupId,p_set_id:scope.setId,p_problem_id:problem.id});
    if(practiceBody)validateTutorial(practiceBody);
   }catch{practiceBody=null;}
   if(turn!==generation||!ctx.active(problem.id)||ctx.user?.()?.id!==viewer)return;
   mount(practiceBody?{...problem,editorial:practiceBody}:problem,generation);
  })();
 }
 function mount(problem,generation,publicRoute=false){
  if(!problem.hasEditorial&&!problem.editorial)return;
  root.hidden=false;const details=node('details'),summary=node('summary','Editorial'),message=node('p','Тайлбарыг нээж унших боломжтой.','muted'),article=node('article',undefined,'tutorial-content'),language=node('select'),label=node('label','Editorial-ийн хэл');
  for(const [value,text]of [['mn','Монгол'],['en','English']]){const o=node('option',text);o.value=value;language.append(o);}language.value=siteLanguage();label.append(language);label.classList.add('internal-edition-selector');label.hidden=true;details.append(summary,label,message,article);root.append(details);
  let doc=null,pending=false;const valid=()=>turn===generation&&details.isConnected&&ctx.active(problem.id);
  async function paint(){if(!valid()||!doc)return;clearMath(article);article.replaceChildren();const requested=language.value,fallback=requested==='en'&&!doc.translations?.en,lang=fallback?'mn':requested;article.lang=lang;message.textContent=fallback?'English unavailable. Showing the Mongolian editorial.':'';const target=node('div');article.append(target);
   // Draw readable prose and literal samples now, even if a previous formula's runtime is still loading.
   const current=()=>valid()&&language.value===requested&&target.isConnected;
   try{drawArticle(doc,target,lang,{client:ctx.client(),viewerId:ctx.user?.()?.id||'public'});
    await typeset([target],undefined,current);
   }catch{if(current())message.textContent='Томьёог дүрсэлж чадсангүй; эх бичвэрийг харуулж байна.';}
  }
  function unavailable(){doc=null;clearMath(article);article.replaceChildren();label.hidden=true;message.textContent=missing;}
  function display({body}){validateTutorial(body);doc=structuredClone(body);label.hidden=false;void paint();}
  async function load(){if(pending)return;if(doc){await paint();return;}pending=true;message.textContent='Editorial ачаалж байна…';
   try{await loadPublicProblemDocument({kind:'editorial',id:problem.id,revision:problem.revision??0,enabled:publicRoute&&!!problem.hasEditorial&&!problem.editorial,valid,display,unavailable,fallback:async()=>{
    if(problem.editorial)return {body:problem.editorial};if(!ctx.client())throw Error('Онлайн editorial холболт шаардлагатай.');return readProblemEditorial(ctx.client(),problem.id);
   }});}catch{if(valid()&&!doc)message.textContent='Editorial ачаалсангүй. Дахин нээж оролдоно уу.';}finally{pending=false;}
  }
  details.addEventListener('toggle',()=>{if(details.open)void load();});language.onchange=()=>void paint();updateLanguage=next=>{language.value=next;void paint();};
 }
 return{render,clear};
}

// The document and block editor are the tutorial editor's actual schema and
// component, including bilingual blocks, formatting, math, code and safe media.
export function setupProblemEditorialEditor(root,ctx){
 let turn=0,doc=null,editor=null,loading=false,failed=false,lang='mn',target=null,touched=false,stages=new Map();
 const details=node('details'),summary=node('summary','Tutorial бүтэцтэй editorial'),message=node('p','', 'muted'),controls=node('div',undefined,'auth-actions'),create=node('button','Editorial үүсгэх'),remove=node('button','Editorial салгах'),language=node('select'),label=node('label','Хэл'),title=node('input'),titleLabel=node('label','Editorial гарчиг'),body=node('div');
 create.type=remove.type='button';if(ctx.studio)create.classList.add('primary');for(const [value,text]of[['mn','Монгол'],['en','English']]){const o=node('option',text);o.value=value;language.append(o);}label.append(language);title.maxLength=200;titleLabel.append(title);label.classList.add('internal-edition-selector');controls.append(create,remove,label);details.append(summary,message,controls,titleLabel,body);root.append(details);
 const emptyArt=node('div',undefined,'ps-editorial-empty-art'),emptyTitle=node('h2'),emptyHelp=node('p');
 if(ctx.studio){
  emptyArt.hidden=true;emptyArt.dataset.siteNoTranslate='';
  const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))icon.setAttribute(key,value);
  path.setAttribute('d','M6 2h8l4 4v16H6zM14 2v5h4m-8 5-2 2 2 2m4-4 2 2-2 2');icon.append(path);
  emptyArt.append(icon,emptyTitle,emptyHelp);summary.after(emptyArt);
  controls.classList.add('ps-document-command');message.classList.add('ps-document-note');
  for(const el of [summary,create,remove,titleLabel])el.dataset.siteNoTranslate='';
  const sync=()=>{summary.textContent=siteText('Бодолт','Editorial');create.textContent=siteText('+ Бодолт үүсгэх','+ Create editorial');emptyTitle.textContent=siteText('Бодолт үүсгээгүй байна','No editorial yet');emptyHelp.textContent=siteText('Тайлбар, баталгаа, C++ код нэмээрэй.','Add an explanation, proof, and C++ code.');remove.textContent=siteText('Бодолт салгах','Detach editorial');titleLabel.firstChild.textContent=siteText('Гарчиг','Title');remove.title=remove.textContent;remove.classList.add('danger');};
  sync();onSiteLanguage(sync);
 }
 const locked=()=>loading||ctx.locked();
 let pendingEdition;
 function version(){if(lang==='mn')return doc;return doc.translations?.en??(pendingEdition??={title:'',sections:[]});}
 function paint(){if(ctx.studio){details.classList.toggle('ps-doc-empty',!doc);details.dataset.pendingRemoval=String(!doc&&touched);emptyArt.hidden=!!doc||loading||failed||touched;}pendingEdition=null;editor?.destroy();editor=null;body.replaceChildren();titleLabel.hidden=remove.hidden=label.hidden=!doc;create.hidden=!!doc;create.disabled=locked();remove.disabled=locked();language.disabled=locked();title.disabled=locked();if(!doc)return;const v=version();title.value=v.title||'';const generation=turn,actor=ctx.user()?.id,id=doc.id;
  editor=mountBlockEditor(body,v.sections,{typeset,locked,compact:!!ctx.studio,visualStages:stages,attachPreview:ctx.studio?attachProblemPreview:null,
   ...(ctx.studio?{openGraphLibrary:(opener,sectionLabel,onChoose,actions)=>{
    const client=ctx.client(),activeEditor=editor;
    const valid=()=>generation===turn&&actor===ctx.user()?.id&&activeEditor===editor&&!locked()&&root.getClientRects().length>0&&actions.destinationValid?.()!==false;
    if(!client||!actor||!valid())return;
    return openGraphLibraryPicker({client,opener,sectionLabel,onChoose,...actions,valid});
   }}:{}),changed:()=>{promoteEdition();touched=true;},message:t=>message.textContent=t,problems:ctx.problems,progress:ctx.progress,
   uploadImage:async(file,current)=>{if(problemBackend().inlineEditorial)throw Error('Энэ editorial хадгалалтад зураг дэмжигдээгүй.');await ctx.requireBackend?.();return uploadTutorialImage(ctx.client(),id,file,actor,()=>generation===turn&&!locked()&&ctx.user()?.id===actor&&doc?.id===id&&current());},
   imageUrl:path=>tutorialImageUrl(ctx.client(),path,ctx.user()?.id,true)});
 }
 async function edit(problem){const generation=++turn;editor?.destroy();doc=null;target=problem;stages=new Map();lang=siteLanguage();language.value=lang;touched=false;failed=false;loading=!!problem?.hasEditorial&&!problem.editorial;message.textContent=loading?siteText('Бодолт ачаалж байна…','Loading editorial…'):ctx.studio?(problem?.editorial?'':siteText('Энэ бодлогод одоогоор бодолт байхгүй.','There is no editorial for this problem yet.')):'Tutorial бүтэцтэй Монгол/English бодолт, баталгаа, complexity болон код.';details.open=false;paint();
  if(problem?.editorial){doc=structuredClone(problem.editorial);paint();return;}
  if(!loading)return;
  const actor=ctx.user()?.id;
  try{const result=await readProblemEditorial(ctx.client(),problem.id);if(generation!==turn||actor!==ctx.user()?.id)return;
   if(result?.problemRevision!==problem.revision)throw Error('REVISION_CONFLICT');validateTutorial(result?.body);doc=structuredClone(result.body);message.textContent=ctx.studio?'':siteText('Бодолтыг тусдаа хадгална.','The editorial is saved separately.');
  }catch{if(generation===turn){failed=true;message.textContent='Editorial ачаалсангүй. Энэ document-ийг хадгалах боломжгүй; дахин ачаална уу.';}}
  finally{if(generation===turn){loading=false;lang=siteLanguage();language.value=lang;paint();}}
 }
 create.onclick=()=>{if(locked()||failed)return;doc={id:'problem-editorial-'+crypto.randomUUID(),title:(target?.title||'Бодлого')+' — Editorial',levelKey:'intermediate',order:1,category:'Problem editorial',sections:[{title:'Тайлбар',blocks:[]}]};touched=true;details.open=true;paint();};
 remove.onclick=()=>{if(locked()||!doc||!confirmUI('Editorial холбоосыг салгах уу? Хадгалах хүртэл серверийн хувилбар өөрчлөгдөхгүй.'))return;doc=null;touched=true;paint();};
 function promoteEdition(){if(lang==='en'&&pendingEdition&&!doc.translations?.en){doc.translations??={};doc.translations.en=pendingEdition;}}
 function applyEdition(next){if(locked()||!doc||next===lang)return;lang=next;language.value=next;paint();}
 onSiteLanguage(applyEdition);
 language.onchange=()=>applyEdition(language.value);title.oninput=()=>{if(locked()||!doc)return;version().title=title.value;promoteEdition();touched=true;};
 window.addEventListener('beforeunload',e=>{if(touched||stages.size){e.preventDefault();e.returnValue='';}});
 return{edit,snapshot(){return {doc:structuredClone(doc),target,lang,touched,loading,failed,open:details.open,stages};},
  restore(snapshot){if(!snapshot||snapshot.loading)return edit(snapshot?.target||null);turn++;doc=structuredClone(snapshot.doc);target=snapshot.target;lang=siteLanguage();language.value=lang;touched=snapshot.touched;failed=snapshot.failed;loading=false;details.open=snapshot.open;stages=snapshot.stages||new Map();message.textContent=failed?'Editorial ачаалсангүй. Дахин ачаална уу.':'';paint();},
  open(value=true){details.open=value;},markSaved(){touched=false;},collect(){if(loading||failed)throw Error('Editorial бүрэн ачаалагдаагүй байна. Дахин ачаална уу.');if(doc){if(stages.size)throw Error(siteLanguage()==='en'?'Insert or discard the pending Graph Studio visual before saving.':'Graph Studio-ийн хүлээгдэж буй дүрсийг оруулах эсвэл цуцална уу.');validateTutorial(doc);return structuredClone(doc);}return touched?null:undefined;},invalidate(){turn++;editor?.destroy();stages=new Map();doc=null;target=null;loading=false;failed=false;touched=false;paint();},dirty:()=>touched||stages.size>0,refresh:paint,refreshControls(){if(!locked()&&doc&&lang!==siteLanguage())applyEdition(siteLanguage());for(const input of controls.querySelectorAll('input,select,button'))input.disabled=locked();title.disabled=locked();editor?.refreshControls();}};
}
