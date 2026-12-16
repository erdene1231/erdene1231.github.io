import {projectTutorialIndex,readTutorialIndex,writeTutorialIndex,clearTutorialIndex} from './tutorial-catalog-cache.js?v=1';
import {getPublicTutorials} from './tutorial-public-reader.js?v=154';
import {loadOpenedTutorial,forgetOpenedTutorial} from './tutorial-opened-cache.js?v=1';
import {onSiteLanguage,siteLanguage,setSiteLanguage} from './site-i18n.js?v=165';
import {graphIndependentReadingSize} from './graph-format.js?v=168';
import {siteMathJaxLoader as loader} from './mathjax-loader.js?v=149';
import {orderTutorials,handbookChapterNumbers} from './tutorial-order.js?v=95';
import {refreshInlineMath} from './tutorial-math-layout.js?v=102';
import {priorityLevel,priorityLabel,priorityRank} from './priority.js?v=52';
import {renderExtendedBlock} from './tutorial-block-renderer.js?v=179';
import {clearMediaCache} from './tutorial-media.js?v=168';
import {loadLearningContent,bodyHash} from './learning-model.js?v=146';
import {algorithmDemo} from './algorithm-demos.js?v=52';
import {segmentTreeDemo} from './segment-tree-demo.js?v=52';
import {levels,levelNames,validateTutorial,view,tutorialTitle} from './tutorial-model.js?v=168';
import {setupTutorialEditor} from './tutorial-editor.js?v=191';
import {mountPrerequisiteMap} from './tutorial-prerequisite-map.js?v=168';
import {lessonCopyControl,decorateLessonVisualizations} from './tutorial-reader-media.js?v=3';
import {mountTutorialReader} from './tutorial-reader.js?v=2';
const $=id=>document.getElementById(id);
const handbookChapter=id=>Object.hasOwn(handbookChapterNumbers,id)?handbookChapterNumbers[id]:null;
const normalizedLabel=value=>String(value??'').normalize('NFKC').trim().toLowerCase();
const hideSupplementsKey='erdene:tutorial-hide-supplements';
export const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
let mathQueue=Promise.resolve();
function mathjax(){return loader().ready();}
// Clear registered MathItems while their old output nodes are still descendants.
// Clearing after replaceChildren() cannot find detached nodes for the contextual menu.
function clearMath(elements){window.MathJax?.typesetClear?.(elements);}
const readingTimes=new WeakMap();
function readingMinutes(sections){
 if(!readingTimes.has(sections))readingTimes.set(sections,Math.max(10,Math.round(graphIndependentReadingSize(sections)/1500)));
 return readingTimes.get(sections);
}

export function renderBlock(b,parent,lang='mn',options={}){
 if(renderExtendedBlock(b,parent,lang,{...options,typeset}))return;
 if(b.type==='p')parent.append(node('p',b.text));
 else if(b.type==='note'){const a=node(b.collapsible?'details':'aside',undefined,'tutorial-note'+(b.collapsible?' tutorial-disclosure':''));if(b.collapsible)a.append(node('summary',b.label||(lang==='en'?'Show explanation':'Тайлбар харах')));a.append(node('p',b.text));parent.append(a);}
 else if(b.type==='math')parent.append(node('div','$$'+b.tex+'$$','tutorial-math'));
 else if(b.type==='list'||b.type==='ordered'){const list=node(b.type==='list'?'ul':'ol');for(const x of b.items)list.append(node('li',x));parent.append(list);}
 else if(b.type==='code'&&['Input','Output'].includes(b.language))renderSample(b,parent,lang,options.sampleCaptions?.get(b),options.readerUi);
 else if(b.type==='code'){const cpp=!b.language||['C++17','cpp','C++'].includes(b.language),wrap=node('div',undefined,'tutorial-code'),bar=node('div',undefined,'code-toolbar'),pre=node('pre'),code=node('code',b.text||'',cpp?'language-cpp':'language-plaintext'),button=node('button',lang==='en'?(cpp?'Copy code':'Copy'):(cpp?'Код хуулах':'Хуулах'));button.type='button';button.onclick=()=>void copy(b.text||'',button,lang==='en'?'Copied':'Хуулагдлаа');bar.append(node('span',cpp?'C++17':b.language||'Text'),button);pre.append(code);wrap.append(bar,pre);if(options.readerUi)wrap.append(lessonCopyControl(button,b.text||'',options.readerUi==='en'?(cpp?'Copy code':'Copy'):(cpp?'Код хуулах':'Хуулах'),options.readerUi));parent.append(wrap);if(cpp)try{window.hljs?.highlightElement(code);}catch{/* Plain code remains readable. */}}
 else if(b.type==='links'){const list=node('ul',undefined,'tutorial-reading-links');for(const x of b.items){let u;try{u=new URL(x.url);}catch{continue;}if(u.protocol!=='https:'||u.username||u.password)continue;const li=node('li'),a=node('a',x.label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';li.append(a);list.append(li);}parent.append(list);}
 else parent.append(node('aside',lang==='en'?'Unsupported block; editor review required.':'Дэмжигдээгүй block: editor дээр шалгана уу.','tutorial-note'));
}
function renderSample(b,parent,lang,sourceCaption,readerUi){
 const english=lang==='en',input=b.language==='Input',panel=node('figure',undefined,'tutorial-sample-panel sample-'+(input?'input':'output'));
 const bar=node('figcaption',undefined,'sample-toolbar'),label=node('span',undefined,'sample-label'),dot=node('span',undefined,'sample-dot');dot.setAttribute('aria-hidden','true');
 label.append(dot,node('strong',b.language));if(!english)label.append(node('span',input?'Оролт':'Гаралт','sample-label-local'));
 const button=node('button',english?'Copy':'Хуулах','sample-copy');button.type='button';button.setAttribute('aria-label',english?'Copy '+b.language:b.language+' хуулах');
 const status=node('span',undefined,'sample-copy-status');status.setAttribute('role','status');
 let reset;button.onclick=async()=>{clearTimeout(reset);try{await navigator.clipboard.writeText(b.text);button.textContent=english?'Copied':'Хуулагдлаа';status.textContent=english?b.language+' copied.':b.language+' хуулагдлаа.';reset=setTimeout(()=>{button.textContent=english?'Copy':'Хуулах';status.textContent='';},1800);}catch{button.textContent=english?'Copy':'Хуулах';status.textContent=english?'Copy unavailable. Select the sample text to copy it.':'Хуулах боломжгүй байна. Жишээний текстийг сонгон хуулна уу.';}};
 const pre=node('pre'),code=node('code',b.text||'','language-plaintext');pre.tabIndex=0;pre.setAttribute('aria-label',english?b.language+' sample':b.language+' жишээ');pre.append(code);
 bar.append(label,button);panel.append(bar);
 if(sourceCaption)renderBlock(sourceCaption,panel,lang,{});
 if(readerUi)lessonCopyControl(button,b.text,readerUi==='en'?'Copy '+b.language:b.language+' хуулах',readerUi,status);
 panel.append(pre,status);parent.append(panel);
}
export function drawArticle(t,parent,lang,options={}){const v=view(t,lang);parent.replaceChildren();for(const [i,s] of v.sections.entries()){
 const draw=(b,target)=>{if(!options.draftPreview){renderBlock(b,target,lang,options);return;}try{renderBlock(b,target,lang,options);}catch{target.append(node('aside','Дутуу '+(b?.type||'block')+' — editor дээр бөглөнө үү.','tutorial-note'));}};
 const part=node('section');part.id='tutorial-'+t.id+'-'+i;if(s.title?.trim())part.append(node('h3',s.title));
 for(let j=0;j<s.blocks.length;j++){
  const b=s.blocks[j],next=s.blocks[j+1],before=part.childElementCount;
  if(b?.type==='code'&&b.language==='Input'&&next?.type==='code'&&next.language==='Output'){
   const pair=node('div',undefined,'tutorial-samples');pair.setAttribute('role','group');pair.setAttribute('aria-label',lang==='en'?'Sample input and output':'Жишээ оролт ба гаралт');draw(b,pair);draw(next,pair);part.append(pair);j++;
  }else draw(b,part);
  if(part.childElementCount>before)part.children[before].dataset.readerBlock=[t.id,i,b?.type==='code'&&b.language==='Input'&&next?.language==='Output'?j-1:j].join(':');
 }
 if(t.id==='segment-tree'&&i===3)part.append(segmentTreeDemo(lang,typeset));if(i===3&&t.automaticDemo!==false){const demo=algorithmDemo(t.id,lang,typeset);if(demo)part.append(demo);}parent.append(part);
}}
// Our configured TeX input (including escapes, environments and references)
// always has a dollar or backslash. No second TeX parser: false positives
// are fine, the real safe MathJax configuration handles those unchanged.
const mathCandidates=elements=>elements.filter(el=>/[$\\]/.test(el.textContent));
export function typeset(elements,build,valid=()=>true){
 // Do not make a plain-text hint/list wait behind an unrelated slow bootstrap.
 if(!build&&!mathCandidates(elements).length)return Promise.resolve();
 mathQueue=mathQueue.catch(()=>{}).then(async()=>{
  if(!valid())return;
  if(build){clearMath(elements);if(build()===false)return;}
  const roots=mathCandidates(elements);
  if(!roots.length)return;
  const mj=await mathjax();
  if(!valid())return;
  await mj.typesetPromise(roots);
  if(!valid())mj.typesetClear?.(roots);else refreshInlineMath(roots);
 });
 return mathQueue;
}
async function copy(text,button,success){try{await navigator.clipboard.writeText(text);const previous=button.textContent;button.textContent=success;setTimeout(()=>button.textContent=previous,1800);}catch{$('tutorial-message').textContent='Хуулах боломжгүй байна / Copy unavailable.';}}
export function setupTutorials(ctx){
 const requiresOnline=ctx.requiresOnline??!!ctx.client();
 // Authoritative public tutorials must not wait for the unrelated 100-day plan
 // or the legacy 2 MB offline seed. Their published bodies/order are complete.
 const fallbackContent={curriculum:{order:[]},editions:{editions:{}}};
 const lessonSeed=requiresOnline?Promise.resolve([]):fetch('./tutorials.json?v=24').then(r=>{if(!r.ok)throw new Error('Tutorials ачаалсангүй.');return r.json();}).then(d=>d.tutorials);
 const contentReady=requiresOnline?Promise.resolve([fallbackContent,[]]):Promise.all([loadLearningContent().catch(()=>fallbackContent),lessonSeed]);let acceptTurn=0;

 let openedRead=null,publishedCatalogIds=null,readerClient=null;
 let previewIndex=requiresOnline?readTutorialIndex()?.map(t=>({...t,searchText:normalizedLabel(t.searchText)}))??null:null,catalogPending=requiresOnline;
 let topics=[],publicPrerequisiteTopics=[],current=null,renderTurn=0,resultTurn=0,loadTurn=0,lang=siteLanguage(),readingMode='full',activePart=0,requestedPart,onlineReady=false,hasLive=false,editor,mediaAccountId=ctx.user()?.id||null;
 $('tutorial-language').value=lang;
 const hideSupplements=$('tutorial-hide-supplements');
 try{hideSupplements.checked=localStorage.getItem(hideSupplementsKey)==='true';}catch{}
 const prerequisiteMap=mountPrerequisiteMap($('tutorial-source-credit'));prerequisiteMap(publicPrerequisiteTopics,lang);
 try{readingMode=localStorage.getItem('erdene:tutorial-reading-mode')==='step'?'step':'full';}catch{}$('tutorial-reading-mode').value=readingMode;
 const tr=(mn,en)=>siteLanguage()==='en'?en:mn;
 const readerNav=mountTutorialReader({reader:$('tutorial-reader'),content:$('tutorial-content'),toc:$('tutorial-toc'),tr,onSection:part=>reading(part),onAnchor:goPart});
 const tocPanel=readerNav.panel;
 const readerCopy=$('tutorial-copy-link'),readerCopyStatus=node('span');
 readerCopy.closest('.tutorial-reader-actions').after(readerCopyStatus);
 let copyLanguage;
 function labelReaderCopy(){
  const ui=siteLanguage();if(copyLanguage===ui)return;
  copyLanguage=ui;delete readerCopy.dataset.copied;readerCopyStatus.textContent='';delete readerCopyStatus.dataset.error;
  lessonCopyControl(readerCopy,()=>location.href,tr('Холбоос хуулах','Copy link'),ui,readerCopyStatus,'link');
 }

 const languageField=$('tutorial-language').closest('label'),languageOptions=languageField.parentElement;
 const readerToolbar=$('tutorial-reader').querySelector('.tutorial-reader-actions');
 const readerBack=readerToolbar.querySelector('.tutorial-back');
 const levelField=$('tutorial-level').closest('label');
 languageField.classList.add('tutorial-language-field');
 function placeReadingOptions(inLesson){
  const target=inLesson?readerToolbar:languageOptions;
  const label=$('tutorial-language-label');label.textContent=inLesson?tr('Унших хэл','Reading language'):'Унших хэл / Reading language';
  if(languageField.parentElement!==target){
   if(inLesson)readerBack.after(languageField);
   else languageOptions.prepend(languageField);
  }
  levelField.hidden=inLesson;
 }
 const categories={'Суурь':'Fundamentals','Array ба search':'Arrays & searching'};
 const categoryMN={'Array ба search':'Дараалал ба хайлт','DP':'Динамик програмчлал'};
 const categoryKey=c=>{
  const key=normalizedLabel(c);
  if(['graphs','graph','граф','графууд'].includes(key))return 'graphs';
  if(['strings','string','тэмдэгт мөр','тэмдэгт мөрүүд'].includes(key))return 'strings';
  return c;
 };
 const categoryName=(c,selected=lang)=>{
  const key=categoryKey(c);
  if(key==='graphs')return selected==='en'?'Graphs':'Граф';
  if(key==='strings')return selected==='en'?'Strings':'Тэмдэгт мөр';
  return selected==='en'?(categories[c]||c):(categoryMN[c]||c);
 };
 const priorityName=(t,selected=lang)=>selected==='en'?priorityLabel(t):'Ач холбогдол: '+({low:'бага',medium:'дунд',high:'өндөр'}[priorityLevel(t)]);
 const labels=()=>{$('tutorial-library-intro').textContent=tr('Өгөгдлийн бүтэц, алгоритмыг санаанаас нь код хүртэл судлаарай.','Learn data structures and algorithms from idea to code.');$('tutorial-supplement-label').textContent=tr('Нэмэлт хичээлүүдийг нуух','Hide supplementary lessons');$('tutorial-supplement-scope').textContent=tr('Зөвхөн энэ жагсаалтад үйлчилнэ.','Applies only to this list.');const credit=$('tutorial-source-credit');if(credit){const book=node('a',"Competitive Programmer’s Handbook");book.href='https://cses.fi/book/index.php';book.target='_blank';book.rel='noopener noreferrer';const license=node('a','CC BY-NC-SA 4.0');license.href='https://creativecommons.org/licenses/by-nc-sa/4.0/';license.target='_blank';license.rel='noopener noreferrer';credit.replaceChildren(document.createTextNode(tr('Хичээлүүдийг Antti Laaksonen-ийн ','Tutorials are being revised using Antti Laaksonen’s ')),book,document.createTextNode(tr(' номыг жишиг болгон үе шаттай шинэчилж байна. Түүнд тулгуурласан MN/EN найруулга, жишээнүүд ',' as a benchmark. Adapted MN/EN prose and examples are under ')),license,document.createTextNode(tr(' нөхцөлтэй. Кодын тайлбар, дасгалууд нэмсэн; албан ёсны орчуулга биш.','; code walkthroughs and practice have been added. Not an official translation.')));} $('tutorial-learning-guide').replaceChildren(node('strong',tr('Хаанаас эхлэх вэ?','Where should I start?')),node('p',tr('Шинээр эхэлж байгаа бол Анхан шатны хичээлүүдийг дугаараар нь үз. Жишээг гараар дагаж, кодоо уншаад, бүтэн программыг ажиллуул. Санамж нээхээс өмнө дасгалаа өөрөө оролд. Урт хичээлийг “Хэсэг хэсгээр” горимоор уншиж болно. Дунд, ахисан шатанд орохын өмнө урьдчилсан хичээлүүдээ шалга.','Start with the Beginner lessons in numbered order. Trace the example, read the code and run the complete program. Try the exercises before opening hints. Use section-by-section mode for a long lesson. Check prerequisites before moving to Intermediate or Advanced.')));for(const o of $('tutorial-category').options)o.textContent=o.value?categoryName(o.value):tr('Бүх бүлэг','All categories');labelReaderCopy();$('tutorial-search').placeholder=tr('Хоёртын хайлт, динамик програмчлал, мод…','Binary search, dp, tree, shortest path…');$('tutorial-reading-label').textContent=tr('Унших горим','Reading mode');$('tutorial-reading-mode').options[0].textContent=tr('Бүтэн хичээл','Full lesson');$('tutorial-reading-mode').options[1].textContent=tr('Хэсэг хэсгээр','Section by section');$('tutorial-section-prev').textContent=tr('← Өмнөх хэсэг','← Previous section');$('tutorial-section-next').textContent=tr('Дараагийн хэсэг →','Next section →');readerNav.label();$('tutorial-toc').setAttribute('aria-label',tr('Хичээлийн агуулга','Lesson contents'));$('tutorial-section-nav').setAttribute('aria-label',tr('Хэсгийн дараалал','Section navigation'));document.querySelectorAll('.tutorial-back').forEach(a=>a.textContent=tr('← Бүх хичээл','← All tutorials'));};
 function reading(part,scroll=false){
  if(!current)return;const sections=[...$('tutorial-content').children],count=sections.length;if(!count){activePart=0;$('tutorial-section-nav').hidden=true;$('tutorial-toc').hidden=true;tocPanel.hidden=true;readButton.disabled=true;$('tutorial-section-position').textContent='';readingActivity();return;}$('tutorial-toc').hidden=false;tocPanel.hidden=false;
  activePart=Number.isInteger(part)&&part>=0&&part<count?part:0;readButton.disabled=!ctx.learning();readButton.textContent=tr('Энэ хэсгийг уншсан','Mark section read');
  sections.forEach((section,i)=>section.hidden=readingMode==='step'&&i!==activePart);
  $('tutorial-section-nav').hidden=readingMode!=='step';$('tutorial-section-prev').disabled=activePart===0;$('tutorial-section-next').disabled=activePart===count-1;
  const readCount=(ctx.learning()?.lessonRecord(current.id).readSections||[]).filter(i=>Number.isInteger(i)&&i>=0&&i<count).length;$('tutorial-section-position').textContent=tr('Хэсэг ','Section ')+(activePart+1)+' / '+count+' · '+tr('Уншсан ','Read ')+readCount+'/'+count;
  [...$('tutorial-toc').querySelectorAll('a')].forEach((a,i)=>{if(i===activePart)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current');});
  readingActivity();
  readerNav.refresh({section:activePart,sectionBySection:readingMode==='step'});
  if(scroll)readerNav.jump(sections[activePart]);
 }
 const readButton=node('button',tr('Энэ хэсгийг уншсан','Mark section read'));readButton.type='button';readButton.dataset.readCurrent='true';readButton.onclick=()=>{if(!current||!ctx.learning())return;const previous=ctx.learning().lessonRecord(current.id);if(ctx.learning().activityEnabled?.())ctx.learning().markSection(current,activePart);else ctx.learning().store.set('tutorial',current.id,{...previous,readSections:[...new Set([...(previous.readSections||[]),activePart])]});reading(activePart);};$('tutorial-section-nav').append(readButton);
 const activityBar=node('div',undefined,'tutorial-activity-actions'),viewedButton=node('button'),completeButton=node('button'),activityStatus=node('span',undefined,'muted'),activityRetry=node('button');
 activityBar.id='tutorial-activity-actions';activityStatus.setAttribute('role','status');
 for(const button of[viewedButton,completeButton,activityRetry])button.type='button';
 viewedButton.classList.add('tutorial-mark-viewed');completeButton.classList.add('tutorial-mark-complete');
 viewedButton.onclick=()=>{if(current)ctx.learning()?.markViewed(current);readingActivity();};
 completeButton.onclick=()=>{if(current)ctx.learning()?.markCompleted(current);readingActivity();};
 activityRetry.onclick=()=>void ctx.learning()?.store.reload();
 activityBar.append(viewedButton,completeButton,activityStatus,activityRetry);$('tutorial-summary').after(activityBar);
 const readerPhone=matchMedia('(max-width:700px)'),prerequisitePanel=$('tutorial-prerequisite-panel');
 const labelActivity=(button,full,short)=>{button.setAttribute('aria-label',full);button.textContent=readerPhone.matches?short:full;};
 readerPhone.addEventListener('change',()=>{prerequisitePanel.open=!readerPhone.matches;readingActivity();});
 function readingActivity(){
  const learning=ctx.learning();activityBar.hidden=!current||!learning?.activityEnabled?.();if(activityBar.hidden)return;
  const record=learning.lessonRecord(current.id),state=learning.readingState(current),ready=learning.activityReady(),pending=!!record._activityEvent;
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ulaanbaatar',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const day=stamp=>stamp&&!Number.isNaN(Date.parse(stamp))?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ulaanbaatar',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp)):null;
  const viewedToday=day(record.viewedAt)===today;
  labelActivity(viewedButton,viewedToday?tr('Өнөөдөр үзсэн ✓','Viewed today ✓'):tr('Үзсэн гэж тэмдэглэх','Mark viewed'),viewedToday?tr('Үзсэн ✓','Viewed ✓'):tr('Үзсэн','Viewed'));viewedButton.disabled=!ready||viewedToday;
  labelActivity(completeButton,state.complete?tr('Бүрэн уншсан ✓','Reading completed ✓'):tr('Бүрэн уншсан гэж тэмдэглэх','Complete reading'),state.complete?tr('Бүрэн уншсан ✓','Read ✓'):tr('Бүрэн уншсан','Complete reading'));completeButton.disabled=!ready||(state.complete&&!pending)||!current.sections.length;
  readButton.disabled=!ready||(record.readSections||[]).includes(activePart)||activePart>=current.sections.length;
  activityStatus.textContent=pending?tr('Огноог хадгалж байна…','Saving activity date…'):record.completedAt?tr('Дууссан: ','Completed: ')+day(record.completedAt):state.complete?tr('Өмнөх уншилт · огноо тодорхойгүй','Earlier reading · date unknown'):tr('Үзсэн/уншсан тэмдэглэгээ нь эзэмшлийн шалгалтаас тусдаа.','Reading activity is separate from mastery checks.');
  activityRetry.hidden=ready;activityRetry.textContent=tr('Ахиц дахин ачаалах','Reload progress');
 }
 window.addEventListener('erdene-learning-records',()=>{if(current)reading(activePart);});
 function goPart(part){if(!current)return;const hash='#tutorial/'+current.id+'/part/'+part;if(location.hash===hash)reading(part,true);else location.hash=hash;}
 function learningLinks(t,selectedLang){
  const isEn=selectedLang==='en',pre=$('tutorial-prerequisite-links'),nav=$('tutorial-lesson-navigation');pre.replaceChildren();nav.replaceChildren();
  const prerequisites=(t.prerequisiteIds||[]).map(id=>topics.find(x=>x.id===id)).filter(Boolean);
  if(prerequisites.length){pre.append(node('strong',isEn?'Read these first:':'Эхлээд эдгээрийг уншаарай:'));for(const p of prerequisites){const a=node('a',tutorialTitle(p,selectedLang));a.href='#tutorial/'+p.id;pre.append(a);}}
  const index=topics.findIndex(x=>x.id===t.id);
  for(const [offset,label] of [[-1,isEn?'← Previous lesson: ':'← Өмнөх хичээл: '],[1,isEn?'Next lesson: ':'Дараагийн хичээл: ']]){const next=offset===1&&ctx.learning()?.relationsFor(t.id)?.next?topics.find(x=>x.id===ctx.learning().relationsFor(t.id).next):topics[index+offset];if(next){const a=node('a',label+tutorialTitle(next,selectedLang));a.href='#tutorial/'+next.id;nav.append(a);}}
 }
 async function accept(list,authoritative=false,verifiedCatalog=false){const turn=++acceptTurn,[content,seed]=await contentReady;
  const rows=list.map(x=>x.body?x:{body:x,revision:0}),ids=new Set(rows.map(x=>x.body.id));for(const body of seed)if(!authoritative&&!ids.has(body.id))rows.push({body,revision:0});
  const valid=await Promise.all(rows.map(async row=>{let body=row.body;const editions=content.editions.editions,edition=Object.hasOwn(editions,body.id)?editions[body.id]:null;if(edition&&body.contentEdition!==edition.body.contentEdition){try{if(edition.baseHashes.includes(await bodyHash(body)))body=edition.body;}catch{}}
   try{const t=validateTutorial(body);return {...t,revision:row.revision||0,searchText:normalizedLabel(JSON.stringify(t))};}catch{return null;}
  }));if(turn!==acceptTurn)return;const input=valid.filter(Boolean);if(!input.length&&!authoritative)throw new Error('Published tutorial олдсонгүй.');
  topics=orderTutorials(input,content.curriculum.order);
  const publishedIds=authoritative?new Set(rows.filter(row=>row.published!==false).map(row=>row.body.id)):null;
  publicPrerequisiteTopics=publishedIds?topics.filter(t=>publishedIds.has(t.id)&&t.published!==false):[];
  if(verifiedCatalog){
   publishedCatalogIds=publishedIds;
   if(openedRead&&!publishedIds.has(openedRead.id)){
    void forgetOpenedTutorial(openedRead.id);openedRead.lesson=null;openedRead.cached=false;openedRead.unavailable=true;
   }
  }
  ctx.learning()?.setTopics(topics);
  updateCatalogCategories(topics);editor?.refresh();route();
 }
 function updateCatalogCategories(list){
  const old=$('tutorial-category').value,all=node('option',tr('Бүх бүлэг','All categories'));all.value='';$('tutorial-category').replaceChildren(all);for(const c of new Set(list.map(t=>categoryKey(t.category)).filter(Boolean))){const option=node('option',categoryName(c));option.value=c;$('tutorial-category').append(option);}$('tutorial-category').value=[...$('tutorial-category').options].some(o=>o.value===old)?old:'';
 }
 const listActive=()=>!current&&/^#tutorial(?:s$|\/)/.test(location.hash);
 function containsTutorialTerms(t,words){
  const translated=normalizedLabel(categoryName(t.category,'mn')+' '+categoryName(t.category,'en'));
  return words.every(w=>t.searchText.includes(w)||translated.includes(w));
 }
 function results(){
  // Status/catalog refreshes also fire on the home page, problem details and reader.
  // The browser route rebuilds the current list when opened; never render it hidden.
  if(!listActive())return;
  const fromCache=!hasLive&&previewIndex!==null,list=fromCache?previewIndex:topics;
  if(catalogPending&&!fromCache&&!list.length){
   $('tutorial-count').textContent='';$('tutorial-grid').replaceChildren();return;
  }
  prerequisiteMap(publicPrerequisiteTopics,lang);
  const query=normalizedLabel($('tutorial-search').value),words=query.split(/\s+/).filter(Boolean),category=$('tutorial-category').value,level=$('tutorial-level').value;
  // A display preference only: direct lesson links, editor choices and the prerequisite map still use all topics.
  const matches=list.filter(t=>(!hideSupplements.checked||handbookChapter(t.id)!==null)&&(!category||categoryKey(t.category)===category)&&(!level||t.levelKey===level)&&(!$('tutorial-priority-filter').value||priorityLevel(t)===$('tutorial-priority-filter').value)&&(!words.length||containsTutorialTerms(t,words)));
  $('tutorial-count').textContent=matches.length+' / '+list.length+tr(' хичээл',' tutorials');
  const selectedLang=lang,turn=++resultTurn,prioritize=$('tutorial-priority-sort').value==='priority';
  const exact=t=>query!==''&&[t.id,t.title,t.translations?.en?.title].some(value=>normalizedLabel(value)===query);
  const snapshot=(query||prioritize)?[...matches].sort((a,b)=>Number(exact(b))-Number(exact(a))||(prioritize?priorityRank(b)-priorityRank(a):0)):matches;
  const grid=$('tutorial-grid'),cards=document.createDocumentFragment();for(const key of ['all']){const group=key==='all'?snapshot:snapshot.filter(t=>t.levelKey===key);if(!group.length)continue;const title=node('h3',key==='all'?($('tutorial-priority-sort').value==='priority'?(selectedLang==='en'?'Priority order':'Ач холбогдлоор'):(selectedLang==='en'?'Handbook learning order':'Номын сургалтын дарааллаар')):levelNames[selectedLang][levels.indexOf(key)],'tutorial-level-heading');cards.append(title);for(const t of group){const v=view(t,selectedLang),a=node('a',undefined,'tutorial-card');a.href='#tutorial/'+t.id;a.append(node('span',priorityName(t,selectedLang),'priority-badge priority-'+priorityLevel(t)));a.append(node('p',categoryName(t.category,selectedLang),'eyebrow'),node('h4',(handbookChapter(t.id)!==null?handbookChapter(t.id)+'. ':(selectedLang==='en'?'Supplement · ':'Нэмэлт · '))+tutorialTitle(t,selectedLang),'tutorial-card-title'),node('p',selectedLang==='en'&&!t.translations?.en?'English lesson not published yet.':v.summary||'','tutorial-card-summary'),node('small',selectedLang==='en'?'Small example · Walkthrough · Code · Practice →':'Жижиг жишээ · Алхамууд · Код · Дасгал →'));const mastery=!fromCache&&ctx.learning()?.mastery(t);if(mastery)a.append(node('span',mastery.mastered?(selectedLang==='en'?'✓ Self-check + practice':'✓ Өөрийн үнэлгээ + дадлага'):mastery.read?(selectedLang==='en'?'Read':'Уншсан'):(selectedLang==='en'?'Not read':'Уншаагүй'),'tutorial-learning-state'));a.append(node('small','≈ '+(fromCache?(v.minutes||t.minutes):readingMinutes(v.sections))+(selectedLang==='en'?' min':' минут')));const prerequisiteCount=(t.prerequisiteIds||[]).length;a.append(node('small',prerequisiteCount?(selectedLang==='en'?'Prerequisites: ':'Урьдчилсан хичээл: ')+prerequisiteCount:(selectedLang==='en'?'No prerequisite lessons':'Урьдчилсан хичээл шаардлагагүй')));for(const p of a.querySelectorAll('p'))if(!p.textContent.trim())p.hidden=true;if(!(fromCache?v.hasLesson:v.sections.length)){for(const small of a.querySelectorAll('small'))if(small.textContent.includes('≈')||small.textContent.includes('→'))small.hidden=true;}cards.append(a);}}if(!snapshot.length)cards.append(node('p',hideSupplements.checked?tr('Тохирох хичээл олдсонгүй. Нэмэлт хичээлээ харуулах эсвэл шүүлтүүрээ өөрчлөөрэй.','No matching tutorials. Show supplementary lessons or change your filters.'):tr('Тохирох хичээл олдсонгүй. Шүүлтүүрээ өөрчлөөрэй.','No matching tutorials. Try changing your filters.'),'muted'));clearMath([grid]);grid.replaceChildren(cards);
  // Paint the list synchronously. A pending MathJax job must never retain an
  // older empty-state DOM after the current filter/count has already changed.
  void typeset([grid],undefined,()=>turn===resultTurn&&listActive()&&grid.isConnected).catch(()=>{});
 }
 function relatedLinks(t,selectedLang){$('tutorial-related').replaceChildren(node('h3',selectedLang==='en'?'Related topics':'Холбоотой сэдвүүд'));$('tutorial-related').hidden=!(t.related||[]).length;for(const id of t.related||[]){const o=topics.find(x=>x.id===id);if(o){const a=node('a',tutorialTitle(o,selectedLang));a.href='#tutorial/'+id;$('tutorial-related').append(a);}}}
 const readerMathRoots=()=>['tutorial-title','tutorial-summary','tutorial-prerequisites','tutorial-prerequisite-links','tutorial-lesson-navigation','tutorial-content','tutorial-learning-extras','tutorial-toc','tutorial-related'].map($);
 function renderTopic(t,part,{preservePosition=false}={}){
  if(current?.id!==t.id)prerequisitePanel.open=!readerPhone.matches;
  current=t;requestedPart=part;readerClient=ctx.client();const turn=++renderTurn,missingEnglish=lang==='en'&&!t.translations?.en,selectedLang=missingEnglish?'mn':lang,v=view(t,selectedLang);labels();$('tutorial-browser').hidden=true;$('tutorial-reader').hidden=false;readerNav.route(true);placeReadingOptions(true);
  document.title=v.title+' — Erdene Club';$('tutorial-message').textContent='';$('tutorial-content').setAttribute('aria-busy','true');$('tutorial-math-message').textContent=tr('Томьёог дүрсэлж байна…','Rendering mathematics…');$('tutorial-math-retry').hidden=true;
  const elements=readerMathRoots();
  // Build readable lesson content independently of the MathJax work queue.
  void Promise.resolve().then(()=>{if(turn!==renderTurn)return false;clearMath(elements);$('tutorial-title').textContent=v.title;$('tutorial-summary').textContent=v.summary||'';$('tutorial-summary').hidden=!v.summary?.trim();$('tutorial-prerequisites').textContent=v.prerequisites?(selectedLang==='en'?'Prerequisites: ':'Урьдчилан мэдэх: ')+v.prerequisites:'';$('tutorial-prerequisites').hidden=!v.prerequisites?.trim();$('tutorial-meta').textContent=(t.category?categoryName(t.category)+' · ':'')+levelNames[selectedLang][levels.indexOf(t.levelKey)]+' · '+priorityName(t,selectedLang)+(v.sections.length?' · ≈ '+readingMinutes(v.sections)+(selectedLang==='en'?' min reading':' минут унших'):'');learningLinks(t,selectedLang);prerequisitePanel.hidden=!v.prerequisites?.trim()&&!$('tutorial-prerequisite-links').childElementCount;$('tutorial-prerequisite-label').textContent=tr('Урьдчилан мэдэх зүйл','Before you start');drawArticle(t,$('tutorial-content'),selectedLang,{client:ctx.client(),viewerId:ctx.user()?.id||'public',learning:ctx.learning(),readerUi:siteLanguage()});
  if(missingEnglish){const note=node('p','English unavailable. Showing the Mongolian lesson.','tutorial-note');note.lang='en';note.setAttribute('role','status');$('tutorial-content').prepend(note);}
  decorateLessonVisualizations($('tutorial-content'),siteLanguage());$('tutorial-learning-extras').replaceChildren();ctx.learning()?.renderTutorial(t,selectedLang,$('tutorial-learning-extras'));$('tutorial-content').lang=selectedLang;$('tutorial-toc').replaceChildren();v.sections.forEach((s,i)=>{const a=node('a',s.title||((selectedLang==='en'?'Section ':'Хэсэг ')+(i+1)));a.href='#tutorial/'+t.id+'/part/'+i;$('tutorial-toc').append(a);});relatedLinks(t,selectedLang);reading(requestedPart);return typeset(elements,undefined,()=>turn===renderTurn);})
  .then(()=>{if(turn!==renderTurn)return false;$('tutorial-math-message').textContent='';if(preservePosition)return;const target=Number.isInteger(requestedPart)?$('tutorial-'+t.id+'-'+requestedPart):null;if(target)readerNav.jump(target);
  else{readerNav.jump(readerToolbar,{focus:false});$('tutorial-title').focus({preventScroll:true});}})
  .catch(e=>{if(turn===renderTurn){$('tutorial-math-message').textContent=e.message+tr(' Томьёог түр LaTeX хэлбэрээр харуулж байна.',' Showing raw LaTeX temporarily.');$('tutorial-math-retry').hidden=false;}}).finally(()=>{if(turn===renderTurn)$('tutorial-content').setAttribute('aria-busy','false');});
 }
 const tutorialRoute=/^#tutorial\/([a-z0-9-]+)(?:\/part\/(\d+))?$/;
 function readOpenTutorial(id){
  const session={id,lesson:null,cached:false,unavailable:false};
  openedRead=session;
  const valid=()=>openedRead===session&&location.hash.match(tutorialRoute)?.[1]===id;
  void loadOpenedTutorial({
   id,valid,
   validate:row=>({...validateTutorial(row.body),revision:row.revision}),
   show(lesson,cached){
    if(cached&&publishedCatalogIds&&!publishedCatalogIds.has(id)){void forgetOpenedTutorial(id);return;}
    session.lesson=lesson;session.cached=cached;session.unavailable=false;route();
   },
   unavailable(){
    session.lesson=null;session.cached=false;session.unavailable=true;route();
   },
  });
 }
 function route(){
  labels();
  const m=location.hash.match(tutorialRoute);
  if(!m)openedRead=null;
  if(m){
   const id=m[1],part=m[2]===undefined?undefined:Number(m[2]);
   if(requiresOnline&&openedRead?.id!==id)readOpenTutorial(id);
   const listed=topics.find(x=>x.id===id),opened=openedRead?.lesson;
   const t=openedRead?.unavailable?null:listed&&(!opened||listed.revision>=opened.revision)?listed:opened;
   if(t){
    if(current?.id===t.id&&current.revision===t.revision&&readerClient===ctx.client()){
     current=t;learningLinks(t,lang);relatedLinks(t,lang);
     if(part!==requestedPart){requestedPart=part;reading(part,part!==undefined);}
    }else renderTopic(t,part,{preservePosition:current?.id===t.id&&requestedPart===part});
    return;
   }
   if(openedRead?.unavailable||publishedCatalogIds||(!requiresOnline&&topics.length)){
    $('tutorial-message').textContent=tr('Хичээл олдсонгүй. Жагсаалтаас сонгоно уу.','Tutorial not found. Choose from the list.');
   }
  }
  ++renderTurn;current=null;readerNav.route(false);
  if(!topics.length||location.hash==='#tutorials'||m){$('tutorial-browser').hidden=false;$('tutorial-reader').hidden=true;placeReadingOptions(false);results();}
 }
 async function connected(){
  if(!ctx.client())return;const turn=++loadTurn;
  try{
   const {data,error}=await getPublicTutorials(ctx.client());if(error)throw error;if(turn!==loadTurn)return;
   if(!Array.isArray(data))throw new Error('Tutorial data missing');
   await accept(data,true,true);if(turn!==loadTurn)return;
   catalogPending=false;onlineReady=true;hasLive=true;previewIndex=null;
   writeTutorialIndex(projectTutorialIndex(topics,readingMinutes));
   $('tutorial-message').textContent='';editor?.refresh();route();
  }catch{
   if(turn===loadTurn){
    catalogPending=false;onlineReady=false;editor?.refresh();
    if(!hasLive&&!previewIndex){route();if(!current)$('tutorial-message').textContent=tr('Хичээлийн санг баталгаажуулж чадсангүй. Холболтоо шалгаад хуудсаа дахин ачаална уу.','Could not verify the tutorial library. Check your connection and reload.');}
   }
  }
  editor?.accountChanged(true);
 }
 $('tutorial-language').onchange=()=>setSiteLanguage($('tutorial-language').value);$('tutorial-search').addEventListener('input',results);$('tutorial-category').onchange=results;$('tutorial-level').onchange=results;$('tutorial-priority-filter').onchange=results;$('tutorial-priority-sort').onchange=results;
 hideSupplements.onchange=()=>{try{localStorage.setItem(hideSupplementsKey,String(hideSupplements.checked));}catch{}results();};
 $('tutorial-reading-mode').onchange=()=>{readingMode=$('tutorial-reading-mode').value;try{localStorage.setItem('erdene:tutorial-reading-mode',readingMode);}catch{}requestedPart=activePart;reading(activePart,true);};$('tutorial-section-prev').onclick=()=>goPart(activePart-1);$('tutorial-section-next').onclick=()=>goPart(activePart+1);
$('tutorial-math-retry').onclick=()=>{void loader().retry().catch(()=>{});if(current)renderTopic(current,activePart);};
 onSiteLanguage(next=>{
  lang=next;$('tutorial-language').value=next;
  if(location.hash.startsWith('#tutorial')){const topic=current;labels();if(topic)renderTopic(topic,activePart,{preservePosition:true});else results();}
 });
 window.addEventListener('erdene-mathjax-ready',()=>{if(!current||$('tutorial-math-retry').hidden)return;const turn=renderTurn;void typeset(readerMathRoots(),undefined,()=>turn===renderTurn).then(()=>{if(turn!==renderTurn)return;$('tutorial-math-message').textContent='';$('tutorial-math-retry').hidden=true;$('tutorial-content').setAttribute('aria-busy','false');}).catch(()=>{});});window.addEventListener('hashchange',route);
 function forgetUnpublishedTutorial(id){
  clearTutorialIndex();
  if(previewIndex)previewIndex=previewIndex.filter(t=>t.id!==id);
  void forgetOpenedTutorial(id);publishedCatalogIds?.delete(id);
  if(openedRead?.id===id)openedRead={id,lesson:null,unavailable:true};
 }
 editor=setupTutorialEditor({...ctx,topics:()=>topics,ready:()=>onlineReady,reload:connected,
  saved(row){
   if(row.published===false)forgetUnpublishedTutorial(row.body.id);
   else {
    publishedCatalogIds?.add(row.body.id);
    if(openedRead?.id===row.body.id)openedRead.unavailable=false;
   }
   accept([...topics.filter(t=>t.id!==row.body.id).map(t=>({body:t,revision:t.revision})),...(row.published===false?[]:[row])],true);
  },
  deleted(id){forgetUnpublishedTutorial(id);accept(topics.filter(t=>t.id!==id).map(t=>({body:t,revision:t.revision})),true);}
 });
 if(requiresOnline){
  if(previewIndex)updateCatalogCategories(previewIndex);
  else $('tutorial-message').textContent=tr('Хичээлийн санг ачаалж байна…','Loading the tutorial library…');
  route();
 }
 void lessonSeed.then(list=>{if(!requiresOnline&&!hasLive&&!ctx.client())return accept(list);}).catch(()=>{$('tutorial-grid').textContent='Tutorials ачаалсангүй / Could not load tutorials.';});
 return {connected,refreshStatus(){if(!current)results();},refreshLearning(){ctx.learning()?.setTopics(topics);if(current)renderTopic(current,activePart);else results();},accountChanged(){editor.accountChanged();const id=ctx.user()?.id||null;if(id!==mediaAccountId){mediaAccountId=id;clearMediaCache();if(current)renderTopic(current,activePart);}}};
}
