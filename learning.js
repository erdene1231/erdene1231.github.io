import {problemIntent,toggleLaterBookmark} from './problem-intent.js?v=1';
import {uiIcon} from './ui-icons.js?v=1';
import {bindProblemLink} from './problem-links.js?v=1';
import {readPrivateCourse,readPrivateRoadmap} from './private-course.js?v=170';
import {getPublicTutorials} from './tutorial-public-reader.js?v=154';
import {writeGraphPayload} from './graph-write-protocol.js?v=217';
import {siteLanguage,siteText,onSiteLanguage,defaultReadingLanguage,rememberReadingLanguage} from './site-i18n.js?v=165';
import {ratingColumns,highestSolvedProblem,averageSolvedRating,weeklyTutorialActivity,activityWindow} from './profile-progress.js?v=121';
import {readState,tutorialActivity,sectionActivity} from './tutorial-activity.js?v=146';
import {priorityLevel,priorityLabel} from './priority.js?v=52';
import {CHECKS,canonicalKey,problemIndex,planProblemDays,resolvePractice,orderedTutorialPractice,tutorialMastery,dayCompletion,buildStatistics,weekStatistics,dateKey,addDays,monday,loadLearningContent,validateRelations,withArchivedProblems} from './learning-model.js?v=169';
import {createLearningStore} from './learning-store.js?v=87';
import {ratingLabel,difficultyLabel} from './catalog.js?v=102';
import {avatarUrl} from './accounts.js?v=52';
import {typeset,drawArticle} from './tutorials.js?v=199';
import {view,tutorialTitle} from './tutorial-model.js?v=167';
import {renderAdvancedRoadmap,roadmapNavigation} from './advanced-roadmap.js?v=171';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
const button=(text,action,cls)=>{const x=el('button',text,cls);x.type='button';x.onclick=action;return x;};
const profileIconButton=(icon,mn,en,action)=>{const x=button('',action,'profile-icon-button');x.title=siteText(mn,en);x.setAttribute('aria-label',x.title);x.append(uiIcon(icon));return x;};
// Decorative outline icons from the reference; the control labels remain real text.
function profileGlyph(name){
 const svg=uiIcon(name);
 svg.classList.add('profile-glyph');
 return svg;
}
const link=(text,href)=>{const x=el('a',text);x.href=href;return x;};
const checkMN=['Яагаад хэрэгтэйг тайлбарлаж чадна.','Зөв ажиллах шалтгааныг баталж чадна.','Хугацаа ба санах ойн зардлыг тооцоолж чадна.','Бэлэн код харалгүй хэрэгжүүлж чадна.','Түгээмэл алдааг эсрэг жишээгээр тайлбарлаж чадна.'];
const checkEN=['I can explain why it is useful.','I can justify its correctness.','I can derive time and space complexity.','I can implement it without the reference.','I can identify common mistakes with counterexamples.'];
const stageMN={'Warm-up':'Халаалт','Standard':'Үндсэн дасгал','Observation':'Ажиглалтаа өөрчлөх','Application':'Хэрэглээ','Challenge':'Сорилт','Olympiad extension':'Олимпиадын өргөтгөл'};
const statusText=(status,en=false)=>status==='solved'?(en?'✓ Solved':'✓ Бодсон'):status==='trying'?(en?'◷ Attempting':'◷ Оролдож байгаа'):(en?'○ Not started':'○ Эхлээгүй');
export function profileHash(username){
 return typeof username==='string'&&/^[a-z0-9_]{3,24}$/i.test(username)?'#profile/'+username.toLowerCase():'';
}
export async function setupLearning(ctx) {
 document.addEventListener('pointerdown',event=>{
  for(const disclosure of document.querySelectorAll('#learning-profile-body .activity-disclosure[open]')){
   if(!disclosure.contains(event.target))disclosure.open=false;
  }
 });
 const content={...await loadLearningContent(),plan:null};let planLang=defaultReadingLanguage('erdene:plan-language');let topics=[],admin=ctx.isAdmin?.()===true,scheduled=false,importBusy=false,accountId,profileToken=0,profileData=null,viewed=null,profileLoading=false,weekOffset=0,tutorialStatusRefresh,lastTutorial;
 let activityYear=null,activityProfile=null,weekMethodOpen=false,weekMethodProfile=null;const activityScroll=new Map(),activitySelection=new Map();
 let planOwner=null,planLoad='idle',planTurn=0,roadmapLoad='idle',roadmapData=null;
 function syncPrivatePlan(){
  const owner=admin&&ctx.client()?ctx.user()?.id||null:null;
  if(owner===planOwner)return;
  planOwner=owner;content.plan=null;roadmapData=null;planLoad='idle';roadmapLoad='idle';const turn=++planTurn;
  for(const id of ['private-course-nav','private-roadmap-nav'])if($(id))$(id).hidden=true;
  if(!owner){renderPlan();ctx.redraw?.();ctx.refreshDetail?.();return;}
  planLoad=roadmapLoad='loading';renderPlan();
  void readPrivateRoadmap(ctx.client()).then(data=>{
   if(turn!==planTurn||!admin||owner!==ctx.user()?.id)return;
   roadmapData=data;roadmapLoad=data?'ready':'unavailable';if(data&&$('private-roadmap-nav'))$('private-roadmap-nav').hidden=false;
  }).catch(()=>{if(turn===planTurn)roadmapLoad='error';}).finally(()=>{
   if(turn===planTurn&&location.hash.startsWith('#plan'))renderPlan();
  });
  void readPrivateCourse(ctx.client()).then(plan=>{
   if(turn!==planTurn||!admin||owner!==ctx.user()?.id)return;
   content.plan=plan;planLoad=plan?'ready':'unavailable';if(plan&&$('private-course-nav'))$('private-course-nav').hidden=false;
  }).catch(()=>{if(turn===planTurn)planLoad='error';}).finally(()=>{
   if(turn===planTurn){render();ctx.redraw?.();ctx.refreshDetail?.();}
  });
 }

 let indexedProblems,indexedMap;
 const index=()=>{const ps=ctx.problems();if(ps!==indexedProblems){indexedProblems=ps;indexedMap=problemIndex(ps);}return indexedMap;};
 let indexedPlanCatalog,indexedPlanDays,indexedPlan;
 function planDaysFor(problem){
  if(!admin||!content.plan||planOwner!==ctx.user()?.id)return [];
  const current=index();
  if(current!==indexedPlanCatalog||content.plan!==indexedPlan){indexedPlanCatalog=current;indexedPlan=content.plan;indexedPlanDays=planProblemDays(content.plan.days,current);}
  const id=typeof problem==='string'?current.get(problem)?.id:problem?.id;
  return indexedPlanDays.get(id)?.slice()||[];
 }
 const seedIndex=problemIndex(content.catalog.problems);
 const allProblems=()=>content.catalog.problems.concat(ctx.problems());
 const message=text=>{if($('learning-save-status'))$('learning-save-status').textContent=text;if($('learning-retry-save'))$('learning-retry-save').hidden=!ctx.user();};
 const store=ctx.learningStore||createLearningStore({...ctx,message},schedule),recordFor=id=>store.get('tutorial',id);
 const activityEnabled=()=>window.THINK_CP_CONFIG?.learningActivityVersion===1;
 const activityReady=()=>activityEnabled()&&store.ready()&&(!ctx.user()||!!ctx.client());
 function markReading(t,type,section){
  if(!activityReady())return false;
  const previous=recordFor(t.id),options={guest:!ctx.user()},next=section===undefined?tutorialActivity(previous,type,t.sections.length,options):sectionActivity(previous,section,t.sections.length,options);
  if(JSON.stringify(next)!==JSON.stringify(previous))store.set('tutorial',t.id,next);else if(previous._activityEvent)void store.flush();
  schedule();return true;
 }
 let relationTopics,relationProblems,relationMap,problemLessons;
 function ensureRelations(){if(relationTopics===topics&&relationProblems===ctx.problems())return;relationTopics=topics;relationProblems=ctx.problems();relationMap=new Map();problemLessons=new Map();const known=allProblems(),knownIndex=problemIndex(known);
  const lessons=content.curriculum.lessons,byId=new Map(topics.map(t=>[t.id,t]));
  const ids=new Set([...Object.keys(lessons),...topics.filter(t=>t.learningRelations&&t.published!==false).map(t=>t.id)]);
  for(const id of ids){const base=Object.hasOwn(lessons,id)?lessons[id]:null,t=byId.get(id);let rel=base;
   if(t?.learningRelations)try{
    const native=validateRelations(t.learningRelations,id,topics,known,knownIndex);
    if(base||native.practice.length||native.variants.length||native.next)rel={...base,...native};
   }catch{/* Retain the static curriculum when a published override is invalid. */}
   if(!rel)continue;
   relationMap.set(id,rel);
   for(const row of rel.practice){const resolved=knownIndex.get(String(row.key)),linkKey=resolved?canonicalKey(resolved):row.key;const items=problemLessons.get(linkKey)||[];items.push({id,title:t?.title||id,titleEn:t?tutorialTitle(t,'en'):id,primary:content.curriculum.primaryTopics?.[linkKey]===id});problemLessons.set(linkKey,items);}
  }for(const items of problemLessons.values())items.sort((a,b)=>Number(b.primary)-Number(a.primary));
 }
 function relationsFor(id){ensureRelations();return relationMap.get(id)||null;}
 const allRelations=()=>{ensureRelations();return [...relationMap];};
 const dayState=day=>dayCompletion(day,index(),store.all('tutorial'),ctx.progress(),store.get('plan',content.plan.id).dayChecks?.[day.day]||[]);
 function planSummary(){const idx=index(),records=store.all('tutorial'),checks=store.get('plan',content.plan.id).dayChecks||{};const values=content.plan.days.map(d=>dayCompletion(d,idx,records,ctx.progress(),checks[d.day]||[]));return {values,completed:values.filter(x=>x.complete).length,missing:values.filter(x=>x.missing).length};}
 function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;render();});}
 const open=p=>ctx.openProblem(p);
 function problemCard(item,lang='mn') {
  const en=lang==='en',p=item.problem,card=el('article',undefined,'learning-problem');
  if(!p){const seed=seedIndex.get(String(item.key));if(!seed)return null;card.append(el('strong',(item.priority?'★ ':'')+seed.title),el('small',seed.source+' · '+ratingLabel(seed)),el('small',en?'Available after the teacher updates the library.':'Багш санг шинэчилсний дараа progress тэмдэглэх боломжтой.','muted'));const a=link(en?'Read on source ↗':'Эх сурвалжаас унших ↗',seed.url);a.target='_blank';a.rel='noopener noreferrer';card.append(a);return card;}
  card.dataset.problemId=p.id;card.dataset.lang=lang;
  const title=bindProblemLink(el('a',undefined,'learning-problem-open'),p,open);title.append(el('strong',(item.priority?'★ ':'')+p.title),el('small',p.source+' · '+ratingLabel(p)+' · '+difficultyLabel(p,lang)+(item.stage?' · '+(en?item.stage:(stageMN[item.stage]||item.stage)):'')));card.append(title,el('span',en?priorityLabel(p):'Ач холбогдол: '+({low:'бага',medium:'дунд',high:'өндөр'}[priorityLevel(p)]),'priority-badge priority-'+priorityLevel(p)));
  const status=ctx.progress()[p.id]?.status||'new';card.append(el('span',statusText(status,en),'badge '+status));
  const save=button('',()=>{store.set('bookmark',p.id,toggleLaterBookmark(store.get('bookmark',p.id)));updateBookmark();});save.dataset.bookmark=p.id;
  function updateBookmark(){save.textContent=store.get('bookmark',p.id).saved?(en?'Saved ✓':'Хадгалсан ✓'):(en?'Save for later':'Дараа бодох');}updateBookmark();card.append(save);return card;
 }
 function renderTutorial(t,lang,parent) {lastTutorial={t,lang,parent,catalog:ctx.problems()};tutorialStatusRefresh=null;
  const en=lang==='en',rel=relationsFor(t.id);if(!rel)return;
  const variants=el('section',undefined,'learning-extras');variants.append(el('h3',en?'Variants and related techniques':'Хувилбарууд ба холбогдох аргууд'));
  for(const v of rel.variants){const other=topics.find(t=>t.id===v.tutorialId);if(!other)continue;const row=el('div',undefined,'learning-variant');row.append(link(tutorialTitle(other,lang),'#tutorial/'+other.id),el('p',en?v.descriptionEn:v.description));variants.append(row);}
  if(!rel.variants.length)variants.append(el('p',en?'Continue with the prerequisite and next-lesson links.':'Урьдчилсан болон дараагийн хичээлийн холбоосоор үргэлжлүүлээрэй.'));parent.append(variants);
  const practice=orderedTutorialPractice(resolvePractice(rel.practice,ctx.problems(),index()),seedIndex),section=el('section',undefined,'learning-extras');section.append(el('h3',en?'Problems to master this topic':'Энэ сэдвийг эзэмших бодлогууд'),el('p',en?'Lower ratings come first; unrated problems are last. ★ marks core practice. Try each problem before opening hints.':'Бага рейтингтэйгээс нь эхэлж жагсаав. Рейтинггүй бодлогууд төгсгөлд бий. ★ нь үндсэн дасгал. Санамж нээхээс өмнө өөрөө оролдоорой.','muted'));
  for(const item of practice){const card=problemCard(item,lang);if(card)section.append(card);}
  if(admin){const detail=el('details');detail.dataset.adminReasons='true';detail.append(el('summary','Багшид · Дасгал сонгосон үндэслэл'));for(const item of practice.filter(x=>x.priority))detail.append(el('p',(item.problem?.title||item.key)+': '+item.reason));section.append(detail);}parent.append(section);
  const box=el('section',undefined,'learning-extras learning-checklist');box.append(el('h3',en?'Reading and understanding are different':'Унших ба эзэмших нь өөр'));box.dataset.tutorialId=t.id;const status=el('p',undefined,'muted');
  function refresh(){status.textContent=tutorialMastery(t.id,recordFor(t.id),practice,ctx.progress()).mastered?(en?'Self-check and priority practice completed.':'Өөрийн үнэлгээ ба үндсэн дасгалууд бүрдсэн.'):(en?'Reading alone does not complete mastery. Confirm understanding and solve the priority practice.':'Уншсан төдийд эзэмшсэн гэж тооцохгүй. Өөрийн үнэлгээ болон үндсэн дасгалуудаа бодсон тэмдэглэл хамт шаардлагатай.');}
  tutorialStatusRefresh=refresh;refresh();box.append(status);if(!activityEnabled())box.append(button(en?'Mark this lesson as read':'Энэ хичээлийг уншсан гэж тэмдэглэх',()=>{store.set('tutorial',t.id,{...recordFor(t.id),readSections:t.sections.map((_,i)=>i)});refresh();}));
  CHECKS.forEach((key,i)=>{const label=el('label'),input=el('input');input.type='checkbox';input.dataset.tutorialCheck=key;input.checked=(recordFor(t.id).checks||[]).includes(key);input.onchange=()=>{const previous=recordFor(t.id),checks=new Set(previous.checks||[]);input.checked?checks.add(key):checks.delete(key);store.set('tutorial',t.id,{...previous,checks:[...checks]});refresh();};label.append(input,el('span',(en?checkEN:checkMN)[i]));box.append(label);});parent.append(box);
 }
 function planLanguage(){const language=el('select');language.setAttribute('aria-label','Хөтөлбөрийн хэл / Course language');for(const [value,label]of [['mn','Монгол'],['en','English']]){const o=el('option',label);o.value=value;language.append(o);}language.value=planLang;language.onchange=()=>{planLang=language.value;rememberReadingLanguage('erdene:plan-language',planLang);renderPlan();$('study-plan-body').querySelector('[data-plan-language]')?.focus({preventScroll:true});};language.dataset.planLanguage='';return language;}
 // Leading underscore reserves a namespace outside published problem IDs.
 // Keep the same plan ID as progress across catalog revisions, not a title or content version.
 const dayBookmarkKey=day=>'_course_day_'+content.plan.id+'_'+day.day;
 const dayBookmarked=day=>store.get('bookmark',dayBookmarkKey(day)).saved===true;
 const dayTitle=day=>planLang==='en'?day.titleEn||day.title:day.title;
 const bookmarkText=(mn,en)=>siteLanguage()==='en'?en:mn;
 function dayBookmarkButton(day){
  const owner=ctx.user()?.id||null;
  const mark=el('span','✓');mark.setAttribute('aria-hidden','true');
  const control=button(bookmarkText('Өдрийг хавчуулах','Bookmark day'),()=>{
   if((ctx.user()?.id||null)!==owner)return;
   store.set('bookmark',dayBookmarkKey(day),{saved:!dayBookmarked(day)});
   refresh();
  },'plan-day-bookmark');
  control.prepend(mark);control.dataset.courseDayBookmark=String(day.day);
  function refresh(){const saved=dayBookmarked(day);control.setAttribute('aria-pressed',String(saved));mark.hidden=!saved;}
  refresh();return control;
 }
 function renderBookmarkedDays(expanded){
  const section=el('section',undefined,'plan-bookmarks');section.setAttribute('aria-labelledby','plan-bookmarks-title');
  const heading=el('h3',bookmarkText('Хавчуургалсан өдрүүд','Bookmarked days'));heading.id='plan-bookmarks-title';section.append(heading);
  const saved=content.plan.days.filter(dayBookmarked);
  if(!saved.length){section.append(el('p',bookmarkText('Хавчуургалсан өдөр алга. Өдрийн хуудсаас хавчуулна.','No bookmarks yet. You can bookmark any day from its lesson page.'),'muted'));return section;}
  function list(days){
   const items=el('ul');
   for(const day of days){
    const row=el('li'),a=link(undefined,'#plan/'+day.day),title=el('span',dayTitle(day));
    title.lang=planLang;title.dataset.siteNoTranslate='';
    a.append(document.createTextNode(bookmarkText('Өдөр ','Day ')+day.day+' · '),title);row.append(a);items.append(row);
   }
   return items;
  }
  section.append(list(saved.slice(0,6)));
  if(saved.length>6){
   const more=el('details');more.open=expanded;
   more.append(el('summary',bookmarkText('Бусад хавчуургалсан өдөр','More bookmarked days')+' ('+(saved.length-6)+')'),list(saved.slice(6)));section.append(more);
  }
  return section;
 }
 let advancedState;
 function renderPlan(){const root=$('study-plan-body');if(!root)return;
  const advanced=location.hash==='#plan/advanced',hasPlan=!!content.plan&&admin&&planOwner===ctx.user()?.id;
  $('plan-course-header').hidden=advanced||!hasPlan;$('plan-course-intro').hidden=advanced||!hasPlan;
  const hasRoadmap=!!roadmapData&&admin&&planOwner===ctx.user()?.id;
  if(advanced&&!hasRoadmap){
   advancedState=null;
   const copy=roadmapLoad==='loading'
    ?siteText('Замын зургийг ачаалж байна…','Loading the roadmap…')
    :roadmapLoad==='error'
     ?siteText('Замын зургийг ачаалж чадсангүй. Хуудсаа дахин ачаална уу.','Could not load the roadmap. Reload the page to try again.')
     :siteText('Advanced / IOI замын зураг одоогоор нийтэд нээлттэй биш.','The Advanced / IOI roadmap is not currently public.');
   root.replaceChildren(el('p',copy,'learning-note'));
   return;
  }
  if(!advanced&&!hasPlan){
   advancedState=null;
   const copy=planLoad==='loading'
    ?siteText('Төлөвлөгөөг ачаалж байна…','Loading the course…')
    :planLoad==='error'
     ?siteText('Төлөвлөгөөг ачаалж чадсангүй. Хуудсаа дахин ачаална уу.','Could not load the course. Reload the page to try again.')
     :siteText('100 хоногийн төлөвлөгөө одоогоор нийтэд нээлттэй биш.','The 100-day course is not currently public.');
   root.replaceChildren(el('p',copy,'learning-note'));
   return;
  }
  if(advanced){
   const problems=index();
   if(advancedState?.topics===topics&&advancedState?.problems===problems&&advancedState?.lang===planLang&&advancedState?.hasPlan===hasPlan&&advancedState?.roadmapData===roadmapData&&root.firstElementChild?.matches('.advanced-roadmap'))return;
   const entering=!root.firstElementChild?.matches('.advanced-roadmap'),focused=document.activeElement;
   const keepLanguage=root.contains(focused)&&focused.matches('[data-plan-language]');
   const keepHeading=root.contains(focused)&&focused.matches('#advanced-roadmap-title');
   const keepLink=root.contains(focused)&&focused.matches('a')?focused.hash:null;
   const language=planLanguage();root.replaceChildren(renderAdvancedRoadmap({lang:planLang,language,tutorials:topics,problems,openProblem:open,roadmapData,showCourse:hasPlan}));
   advancedState={topics,problems,lang:planLang,hasPlan,roadmapData};
   if(entering||keepHeading)root.querySelector('h2').focus({preventScroll:true});
   else if(keepLanguage)language.focus({preventScroll:true});
   else if(keepLink)[...root.querySelectorAll('a')].find(a=>a.hash===keepLink)?.focus({preventScroll:true});
   return;
  }
  const active=document.activeElement,keepBookmarkFocus=root.contains(active)?active.dataset.courseDayBookmark:null;
  const expandedBookmarks=!!root.querySelector('.plan-bookmarks details[open]');
  advancedState=null;root.replaceChildren();const state=store.get('plan',content.plan.id),summary=planSummary(),head=el('div',undefined,'learning-dashboard-head');head.append(el('div',summary.completed+' / 100 өдөр · '+summary.completed+'%','learning-count'));
  if(!state.startedAt)head.append(button('Төлөвлөгөөг эхлүүлэх',()=>{store.set('plan',content.plan.id,{startedAt:new Date().toISOString(),currentDay:1,paused:false,dayChecks:{},completedDays:[]});location.hash='#plan/1';},'primary'));
  else head.append(link('Өдөр '+(state.currentDay||1)+'-өөс үргэлжлүүлэх','#plan/'+(state.currentDay||1)),button(state.paused?'Үргэлжлүүлэх':'Түр завсарлах',()=>store.set('plan',content.plan.id,{...state,paused:!state.paused})));
  const bar=el('progress');bar.max=100;bar.value=summary.completed;bar.setAttribute('aria-label','100 өдрийн ахиц');head.append(bar);head.append(planLanguage());root.append(head,el('p',planLang==='en'?'100 days means 100 study steps, not a promise of mastery in 100 calendar days. Use one core exercise, review honestly and continue at your pace.':'100 өдөр нь100 суралцах алхам; календарийн100 хоногт бүгдийг эзэмшинэ гэсэн амлалт биш. Нэг үндсэн дасгалаа чанартай хийж, давталтаа гүйцээгээд өөрийн хурдаар үргэлжлүүлээрэй.','muted'));
  if(summary.missing)root.append(el('p','Зарим өдрийн бодлого санд хараахан идэвхжээгүй байна. Бэлэн өдрүүдээр эхэлж болно.','learning-note'));
  const match=location.hash.match(/^#plan\/(\d+)$/);if(match){const day=content.plan.days.find(d=>d.day===Number(match[1]));if(day){renderDay(day,root,state);if(keepBookmarkFocus===String(day.day))root.querySelector('[data-course-day-bookmark]')?.focus({preventScroll:true});void typeset([root]).catch(()=>{});}else root.append(el('p','Өдөр олдсонгүй.'));return;}
  root.prepend(roadmapNavigation(planLang,'course',true,hasRoadmap));
  const groups=el('div',undefined,'plan-phases');for(let phase=1;phase<=10;phase++){const days=content.plan.days.filter(d=>d.phase===phase),section=el('section',undefined,'plan-phase');section.append(el('p','ШАТ '+phase,'eyebrow'),el('h3',planLang==='en'?days[0].phaseNameEn||days[0].phaseName:days[0].phaseName));const list=el('div',undefined,'plan-day-list');for(const day of days){const complete=summary.values[day.day-1].complete,a=link((complete?'✓ ':'')+'Өдөр '+day.day+' · '+dayTitle(day),'#plan/'+day.day);a.className='plan-day'+(complete?' completed':'');list.append(a);}section.append(list);groups.append(section);}root.append(renderBookmarkedDays(expandedBookmarks),groups);
 }
 function renderDay(day,parent,state){const status=dayState(day),article=el('article',undefined,'plan-detail'),actions=el('div',undefined,'plan-day-actions');actions.append(link('← Бүх 100 өдөр','#plan'),dayBookmarkButton(day));article.append(actions,el('p','ӨДӨР '+day.day+' · '+(planLang==='en'?day.phaseNameEn||day.phaseName:day.phaseName),'eyebrow'),el('h3',dayTitle(day)),el('p',planLang==='en'?day.goalEn||day.goal:day.goal,'tutorial-lead'),el('p','Тооцоолсон хугацаа: '+day.minutes+' минут · Өөрийн хурдаар үргэлжлүүлж болно.','muted'));
  article.lang=planLang;if(day.document)article.querySelector('.tutorial-lead')?.remove();
  if(day.document){const body=el('div',undefined,'tutorial-content course-day-content');drawArticle(day.document,body,planLang,{learning:{renderEmbeddedProblem(key,target,lang){const card=problemCard({key,problem:index().get(key),priority:day.required.includes(key),stage:day.required.includes(key)?'Required':'Challenge'},lang);if(card)target.append(card);}}});article.append(body);}
  else {
  const list=el('ul');for(const text of day.observations||[])list.append(el('li',text));article.append(el('h4','Гол ажиглалт'),list);
  if(state.paused)article.append(el('p','Төлөвлөгөө түр завсарласан. Үргэлжлүүлэх товчоор идэвхжүүлээрэй.','learning-note'));
  article.append(el('h4','Үзэх хичээл'));for(const id of day.tutorials){const t=topics.find(t=>t.id===id);if(t)article.append(link(t.title,'#tutorial/'+id));}
  article.append(el('h4','Заавал бодох бодлогууд'));const idx=index();for(const key of day.required){const card=problemCard({key,problem:idx.get(key),priority:day.priority.includes(key),stage:'Required'});if(card)article.append(card);}
  if(day.challenge.length){const more=el('details');more.append(el('summary','Нэмэлт challenge'));for(const key of day.challenge){const card=problemCard({key,problem:idx.get(key),stage:'Challenge'});if(card)more.append(card);}article.append(more);}
  }
  const box=el('fieldset',undefined,'learning-checklist');box.append(el('legend','Өдрийн checklist'));(planLang==='en'?day.checklistEn||day.checklist:day.checklist).forEach((text,i)=>{const label=el('label'),input=el('input');input.type='checkbox';input.checked=(state.dayChecks?.[day.day]||[]).includes(i);input.disabled=!state.startedAt||state.paused;input.onchange=()=>{const latest=store.get('plan',content.plan.id),checks=new Set(latest.dayChecks?.[day.day]||[]);input.checked?checks.add(i):checks.delete(i);store.set('plan',content.plan.id,{...latest,dayChecks:{...latest.dayChecks,[day.day]:[...checks]}});};label.append(input,el('span',text));box.append(label);});article.append(box);
  const understood=status.understood;article.append(el('p',(status.complete?'✓ Өдөр дууссан. ':'')+'Заавал бодох: '+status.solved+'/'+status.total+(day.completionMode==='daily-practice'?' · Заасан хэсгийн уншсан тэмдэглэл: ':' · Хичээлийн өөрийн үнэлгээ: ')+(understood?'бүрдсэн':'дутуу'),'learning-note'));
  if(!state.startedAt)article.append(el('p','Эхлээд төлөвлөгөөг эхлүүлж checklist-ээ хадгалаарай.','muted'));const nav=el('nav',undefined,'learning-nav');if(day.day>1)nav.append(link('← Өдөр '+(day.day-1),'#plan/'+(day.day-1)));if(day.day<100)nav.append(link('Өдөр '+(day.day+1)+' →','#plan/'+(day.day+1)));article.append(nav);parent.append(article);
 }
 const publicProgress=rows=>Object.fromEntries((rows||[]).map(r=>[r.problem_id,{status:r.status,notes:''}]));
 const dateMap=rows=>Object.fromEntries((rows||[]).map(r=>[r.problem_id,{first_solved_at:r.first_solved_at,first_attempted_at:r.first_attempted_at}]));
 async function loadProfile(){const turn=++profileToken,uid=ctx.user()?.id,requestedHash=location.hash,route=requestedHash.match(/^#profile(?:\/([^/]+))?$/);if(!route)return;let id=route[1]||uid||null;profileLoading=true;profileData=null;viewed=id;renderProfile();if(!id){profileLoading=false;renderProfile();return;}
  try{if(!ctx.client())throw new Error('Онлайн холболт шаардлагатай.');if(!/^[a-f0-9-]{36}$/i.test(id)){const result=await ctx.client().rpc('get_profile_id',{p_username:decodeURIComponent(id)});if(result.error)throw result.error;id=result.data;}if(turn!==profileToken)return;if(!id)throw new Error('Profile олдсонгүй.');viewed=id;
   let result=await ctx.client().rpc('get_learning_profile',{p_user_id:id});if(result.error){const [p,q]=await Promise.all([ctx.client().rpc('get_public_profile',{p_user_id:id}),ctx.client().rpc('get_public_progress',{p_user_id:id})]);if(p.error||q.error)throw p.error||q.error;result={data:{profile:p.data?.[0],progress:q.data,plan:{}}};}
   if(turn!==profileToken||uid!==ctx.user()?.id||location.hash!==requestedHash)return;
   if(!result.data?.profile)throw new Error('Profile олдсонгүй.');
   profileData=result.data;weekOffset=0;
   const canonical=profileHash(result.data.profile.username);
   if(canonical&&canonical!==requestedHash)history.replaceState(history.state,'',canonical);
  }catch{if(turn===profileToken)profileData={error:'Profile ачаалсангүй эсвэл хэрэглэгч олдсонгүй.'};}finally{if(turn===profileToken){profileLoading=false;renderProfile();}}
 }
 function tile(label,value,icon,shortLabel){
  const x=el('div',undefined,'learning-stat'),name=el('span',undefined,'profile-stat-label');
  if(icon)name.append(profileGlyph(icon));
  if(shortLabel)name.append(el('span',label,'profile-stat-label-wide'),el('span',shortLabel,'profile-stat-label-short'));
  else name.append(label);
  x.append(name,el('strong',String(value)));return x;
 }
 function heatmap(stats,parent,self){
  const box=el('section',undefined,'profile-panel profile-activity'),heading=el('h3',siteText('Бодлого бодсон идэвх','Solving activity')),
    header=el('div',undefined,'activity-header'),body=el('div'),today=dateKey(new Date());
  const profile=viewed||ctx.user()?.id||'guest';
  if(profile!==activityProfile){activityProfile=profile;activityYear=null;}
  heading.id='profile-activity-heading';heading.tabIndex=-1;box.setAttribute('aria-labelledby',heading.id);
  function disclosure(button,content,cls){
   const root=el('details',undefined,'activity-disclosure '+cls),summary=el('summary');
   summary.append(...button);root.append(summary,content);
   root.addEventListener('toggle',()=>{
    if(root.open)for(const other of box.querySelectorAll('.activity-disclosure[open]'))if(other!==root)other.open=false;
   });
   root.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&root.open){event.preventDefault();root.open=false;summary.focus({preventScroll:true});}
   });
   root.addEventListener('focusout',event=>{if(event.relatedTarget&&!root.contains(event.relatedTarget))root.open=false;});
   return {root,summary};
  }
  const info=el('div',undefined,'activity-popover activity-info-panel'),bounds=el('p');
  info.append(bounds,el('p',siteText(
   'Одоогоор бодсон гэж тэмдэглэсэн бодлогыг анх бодсон огноонд нь нэг удаа тоолно. Тасархай хүрээ нь ирээдүйн өдрийг илтгэнэ.',
   'Each solved problem counts once, on its first confirmed solve date. Dashed cells indicate future days.')));
  if(self)info.append(el('p',siteText(
   'Импортолсон бодлого нийт бодсонд давхардахгүй орно. Хуанли, долоо хоногийн ахицад зөвхөн баталгаатай огноотой бодолт орно.',
   'Imported solves count once in the total. The calendar and weekly activity only include solves with a confirmed date.')));
  const help=disclosure([uiIcon('info',20)],info,'activity-info');
  help.summary.setAttribute('aria-label',siteText('Хуанлийн тайлбар','About this calendar'));help.summary.title=help.summary.getAttribute('aria-label');
  const selected=el('span'),options=el('div',undefined,'activity-popover activity-period-options');
  const picker=disclosure([selected,uiIcon('chevron-down',16)],options,'activity-period');
  const status=el('p',undefined,'activity-total'),toolbar=el('div',undefined,'activity-toolbar');
  status.setAttribute('role','status');toolbar.append(status,picker.root);header.append(heading,help.root);box.append(header,toolbar,body);
  const intensity=count=>count===0?0:count===1?1:count<4?2:count<7?3:4;
  const dateLabel=({date,count,future})=>date+' · '+(future?siteText('Ирээдүйн өдөр','Future date'):siteText(count+' бодлого',count+(count===1?' problem':' problems')));
  const periodLabel=value=>value?siteText(value+' он',String(value)):siteText('365 хоног','365 days');
  function renderWindow(){
   const range=activityWindow(stats.activity,today,activityYear);
   selected.textContent=periodLabel(range.selectedYear);
   picker.summary.setAttribute('aria-label',siteText('Хугацаа','Period')+': '+selected.textContent);
   function choose(value){
    activityYear=value;picker.root.open=false;picker.summary.focus({preventScroll:true});renderWindow();
   }
   options.replaceChildren(...['',...range.yearOptions].map(value=>{
    const active=(range.selectedYear||'')===value,option=button(periodLabel(value),()=>choose(value),'activity-period-choice');
    option.setAttribute('aria-pressed',String(active));if(active)option.append(uiIcon('check',16));return option;
   }));
   status.textContent=siteText(range.total+' огноотой бодолт',range.total+(range.total===1?' dated solve':' dated solves'));
   bounds.textContent=siteText('Харах хугацаа: ','Date range: ')+range.start+' – '+range.end+
    (!range.selectedYear?siteText(' · Ирэх 30 хоног багтсан',' · Includes the next 30 days'):'');
   const timeline=el('div',undefined,'activity-timeline'),weekdays=el('div',undefined,'activity-weekdays'),grid=el('div',undefined,'activity-grid');
   weekdays.setAttribute('aria-hidden','true');timeline.append(weekdays,grid);
   grid.setAttribute('role','group');grid.setAttribute('aria-label',siteText('Өдөр бүрийн анх бодсон бодлогын тоо, Улаанбаатарын цагаар','First solves per day, Ulaanbaatar time'));
   grid.setAttribute('aria-description',siteText('Сумтай товч, Home болон End-ээр огноо сонгоно.','Use the arrow keys, Home, or End to select a date.'));
   const startOffset=(new Date(range.start+'T12:00:00Z').getUTCDay()+6)%7;
   const weeks=Math.ceil((startOffset+range.days.length)/7);
   timeline.style.setProperty('--activity-weeks',weeks);
   const months=[];
   const scrollKey=profile+':'+(range.selectedYear||'recent');
   const chosen=activitySelection.get(scrollKey);
   const preferred=range.days.findIndex(day=>day.date===(chosen||today));
   let active=preferred===-1?range.days.length-1:preferred;
   const details=el('p',chosen?dateLabel(range.days[active]):'','activity-date');details.setAttribute('role','status');
   const cells=range.days.map((day,i)=>{
    const index=startOffset+i,column=1+Math.floor(index/7),row=2+index%7;
    const cell=el('span',undefined,'activity-cell intensity-'+intensity(day.count));
    cell.style.gridColumn=String(column);cell.style.gridRow=String(row);
    if(i===0||day.date.endsWith('-01'))months.push({month:day.date.slice(0,7),column});
    cell.dataset.date=day.date;cell.dataset.solved=String(day.count);
    if(day.future)cell.classList.add('activity-future');
    if(day.date===today){cell.dataset.today='';cell.setAttribute('aria-current','date');}
    cell.setAttribute('role','img');cell.title=dateLabel(day);cell.setAttribute('aria-label',cell.title);
    cell.tabIndex=i===active?0:-1;cell.addEventListener('pointerenter',()=>{details.textContent=dateLabel(day);});
    cell.addEventListener('focus',()=>selectDay(i));cell.onclick=()=>selectDay(i,true);return cell;
   });
   function selectDay(i,focus=false){
    i=Math.min(Math.max(0,i),cells.length-1);
    cells[active].tabIndex=-1;active=i;const cell=cells[i];cell.tabIndex=0;activitySelection.set(scrollKey,range.days[i].date);details.textContent=dateLabel(range.days[i]);
    if(focus){cell.focus({preventScroll:true});cell.scrollIntoView({block:'nearest',inline:'nearest'});}
   }
   grid.addEventListener('keydown',e=>{
    const delta={ArrowLeft:-7,ArrowRight:7,ArrowUp:-1,ArrowDown:1}[e.key];
    if(delta===undefined&&e.key!=='Home'&&e.key!=='End')return;
    e.preventDefault();selectDay(e.key==='Home'?0:e.key==='End'?cells.length-1:active+delta,true);
   });
   for(const [day,text] of [[0,siteText('Дав','Mon')],[2,siteText('Лха','Wed')],[4,siteText('Баа','Fri')]]){
    const label=el('span',text,'activity-weekday');label.dataset.weekday=String(day);
    label.setAttribute('aria-hidden','true');label.style.gridColumn='1';label.style.gridRow=String(day+2);weekdays.append(label);
   }
   // If the initial partial month occupies only one or two weeks, leave its label
   // off so the next full month's label has room.
   if(months[1]&&months[1].column-months[0].column<3)months.shift();
   for(const {month,column} of months){
    const text=siteText(Number(month.slice(5))+' сар',new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'))),label=el('span',text,'activity-month');
    label.dataset.activityMonth=month;label.setAttribute('aria-hidden','true');
    label.style.gridColumn=column+' / span '+Math.min(3,weeks-column+1);label.style.gridRow='1';grid.append(label);
   }
   grid.append(...cells);
   const legend=el('div',undefined,'activity-legend'),scale=el('ul',undefined,'activity-scale');
   scale.setAttribute('aria-label',siteText('Өнгөний тайлбар','Activity color scale'));
   ['0','1','2–3','4–6','7+'].forEach((label,i)=>{
    const item=el('li'),sample=el('span',undefined,'activity-cell intensity-'+i);
    sample.setAttribute('role','img');sample.title=siteText(label+' бодлого',label+(label==='1'?' problem':' problems'));
    sample.setAttribute('aria-label',sample.title);item.append(sample);scale.append(item);
   });
   legend.append(el('span',siteText('Бага','Less')),scale,el('span',siteText('Их','More')));
   body.replaceChildren(timeline,details,legend);
   requestAnimationFrame(()=>{
    if(!grid.isConnected)return;
    const target=cells[active];
    grid.scrollLeft=activityScroll.get(scrollKey)??Math.max(0,target.getBoundingClientRect().right-grid.getBoundingClientRect().right+8);
    const monthLabels=grid.querySelectorAll('.activity-month');
    function updateMonthLabels(){
     const viewport=grid.getBoundingClientRect();
     for(const month of monthLabels){
      const rect=month.getBoundingClientRect();
      // A partially scrolled month should not leave a fragment next to the weekday gutter.
      month.toggleAttribute('data-activity-clipped',rect.left<viewport.left-.5);
     }
    }
    updateMonthLabels();
    grid.addEventListener('scroll',()=>{
     if(grid.isConnected&&grid.clientWidth>0){activityScroll.set(scrollKey,grid.scrollLeft);updateMonthLabels();}
    },{passive:true});
   });
  }
  renderWindow();
  if(stats.unknownDate>0)box.append(el('p',siteText('Баталгаатай огноогүй бодолт: ','Solves without a confirmed date: ')+stats.unknownDate,'muted activity-unknown'));
  const row=el('div',undefined,'learning-stats profile-streaks');row.append(tile(siteText('Дараалан бодсон хоног','Current streak'),stats.current),tile(siteText('Дараалан бодсон хамгийн олон хоног','Longest streak'),stats.longest));parent.append(box,row);
 }
 function ratingChart(stats,parent){
  const box=el('section',undefined,'profile-panel profile-rating-panel'),chart=ratingColumns(stats);const heading=el('h3',undefined,'profile-card-heading');heading.append(profileGlyph('chart-column'),siteText('Бодсон бодлогын үнэлгээ','Solved problem ratings'));box.append(heading);
  if(chart.columns.length){const scroll=el('div',undefined,'rating-chart-scroll'),plot=el('div',undefined,'rating-columns');scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','Бодсон бодлогын тоо rating-ийн 100 онооны муж бүрээр; хөндлөн гүйлгэж болно');plot.style.setProperty('--rating-columns',chart.columns.length);
   for(const row of chart.columns){const column=el('div',undefined,'rating-column'),bar=el('div',undefined,'rating-column-bar');column.dataset.rating=row.rating;column.dataset.color=row.color;column.setAttribute('role','img');column.setAttribute('aria-label',row.range+': '+row.total+' бодлого; official '+row.official+', estimate '+row.estimated);column.title=column.getAttribute('aria-label');const count=el('span',row.total,'rating-column-count');bar.style.height=100*row.total/chart.max+'%';const track=el('div',undefined,'rating-column-track');track.append(bar);column.append(count,track,el('span',row.label,'rating-column-label'));plot.append(column);}
   scroll.append(plot);box.append(scroll,el('p','Багана бүр 100 онооны муж. Тоо нь бодсон бодлогын тоо; өнгө нь rating-ийн муж.','muted'));
  }else box.append(el('p','Rating-тай бодсон бодлого одоогоор байхгүй.','muted'));
  const official=chart.columns.reduce((sum,r)=>sum+r.official,0),estimated=chart.columns.reduce((sum,r)=>sum+r.estimated,0);box.append(el('p','Official: '+official+' · ≈ Estimate: '+estimated+' · Rating / metadata тодорхойгүй: '+chart.unknown,'muted'));parent.append(box);
 }
 function tagChart(stats,parent){
  const box=el('section',undefined,'profile-panel');const heading=el('h3',undefined,'profile-card-heading');heading.append(profileGlyph('tags'),siteText('Бодсон бодлогын шошго','Solved tags'));box.append(heading);
  const rows=[...stats.tags].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])),
   total=rows.reduce((sum,[,count])=>sum+count,0),palette=['#285e41','#4b8670','#73a78a','#9bc49d','#ad9a54','#6d86a3','#9b789e','#bf8c72'];
  if(!total){box.append(el('p',siteText('Одоогоор харуулах шошго алга.','No tags to show yet.'),'muted'),el('p',siteText('Шошготой бодлого бодоход тархалт энд харагдана.','The distribution appears after you solve tagged problems.'),'muted profile-chart-foot'));parent.append(box);return;}
  const tagged=stats.solved.filter(p=>p.tags?.length).length,
   body=el('div',undefined,'tag-chart'),plot=el('div',undefined,'tag-chart-plot'),donut=el('div',undefined,'tag-donut'),list=el('ul'),
   tooltip=el('div',undefined,'tag-chart-tooltip'),tooltipSwatch=el('span',undefined,'tag-chart-swatch'),tooltipText=el('span');
  tooltip.hidden=true;tooltip.setAttribute('aria-hidden','true');tooltip.append(tooltipSwatch,tooltipText);tooltipText.dataset.siteNoTranslate='';
  const stops=[],slices=[];let angle=0;
  for(const [i,[tag,count]] of rows.entries()){
   const next=i===rows.length-1?360:angle+360*count/total,color=palette[i%palette.length];
   stops.push(color+' '+angle+'deg '+next+'deg');slices.push({end:next,tag,count,color});angle=next;
   const row=el('li'),label=el('span',undefined,'tag-chart-label'),swatch=el('span',undefined,'tag-chart-swatch'),name=el('span',tag);
   swatch.setAttribute('aria-hidden','true');swatch.style.backgroundColor=color;
   name.dataset.siteNoTranslate='';label.append(swatch,name);row.append(label,el('strong',String(count)));list.append(row);
  }
  donut.style.background='conic-gradient('+stops.join(',')+')';
  donut.setAttribute('aria-hidden','true'); // The adjacent list exposes every tag and count without color.
  function showSlice(event){
   const rect=donut.getBoundingClientRect(),radius=rect.width/2;
   const x=event.clientX-rect.left-radius,y=event.clientY-rect.top-radius,distance=Math.hypot(x,y);
   const ringWidth=parseFloat(getComputedStyle(donut).getPropertyValue('--tag-ring-width'));
   if(distance>radius||distance<radius-ringWidth){tooltip.hidden=true;return;}
   const degrees=(Math.atan2(x,-y)*180/Math.PI+360)%360;
   const slice=slices.find(s=>degrees<s.end);
   if(!slice){tooltip.hidden=true;return;}
   tooltipText.textContent=slice.tag+': '+slice.count;
   tooltipSwatch.style.backgroundColor=slice.color;
   tooltip.hidden=false;
   const limit=body.getBoundingClientRect(),width=tooltip.offsetWidth;
   const left=Math.max(limit.left,Math.min(event.clientX+10,limit.right-width));
   tooltip.style.left=(left-rect.left)+'px';
   tooltip.style.top=(event.clientY-rect.top-tooltip.offsetHeight-8)+'px';
  }
  donut.addEventListener('pointermove',event=>{if(event.pointerType!=='touch')showSlice(event);});
  donut.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')showSlice(event);});
  donut.addEventListener('pointerleave',event=>{if(event.pointerType!=='touch')tooltip.hidden=true;});
  plot.append(donut,tooltip);body.append(plot,list);
  box.append(body,el('p','Нийт '+stats.solved.length+' бодсон бодлогоос '+tagged+' нь шошготой. Нийт шошгоны тэмдэглэгээ: '+total+'.','muted tag-chart-total'),
   el('p','Диаграмын хэсэг бүр нь нийт шошгоны тэмдэглэгээнд тухайн шошгоны эзлэх хувийг харуулна. Нэг бодлого хэд хэдэн шошготой байж болно.','muted'));
  parent.append(box);
 }
 function weekly(stats,dates,parent,self){
  const start=addDays(monday(dateKey(new Date())),weekOffset*7),end=addDays(start,6);
  const week=weekStatistics(stats,dates,start),previous=weekStatistics(stats,dates,addDays(start,-7));
  const loading=profileLoading;
  const box=el('section',undefined,'profile-panel weekly-progress'),nav=el('div',undefined,'weekly-nav');
  const header=el('div',undefined,'profile-week-heading'),heading=el('h3',siteText('Долоо хоногийн ахиц','Weekly progress'));
  heading.id='profile-week-heading';heading.tabIndex=-1;box.setAttribute('aria-labelledby',heading.id);box.dataset.siteNoTranslate='';
  box.setAttribute('aria-busy',String(loading));
  const period=el('strong',undefined,'weekly-period');
  const from=el('time',start.replaceAll('-','.')),to=el('time',(start.slice(0,4)===end.slice(0,4)?end.slice(5):end).replaceAll('-','.'));
  from.dateTime=start;to.dateTime=end;
  period.title=start+' — '+end;period.setAttribute('aria-live','polite');
  period.append(profileGlyph('calendar-days'),from,' — ',to);
  function step(offset,key){
   weekOffset=Math.min(0,offset);renderProfile();
   const target=$('profile-week-'+key);
   (target&&!target.disabled?target:$('profile-week-prev'))?.focus({preventScroll:true});
  }
  const prev=profileIconButton('chevron-left','Өмнөх 7 хоног','Previous week',()=>step(weekOffset-1,'prev'));
  const next=profileIconButton('chevron-right','Дараагийн 7 хоног','Next week',()=>step(weekOffset+1,'next'));
  prev.id='profile-week-prev';next.id='profile-week-next';prev.disabled=loading;next.disabled=loading||weekOffset===0;
  nav.append(prev,period,next);
  if(weekOffset<0){
   const current=button(siteText('Одоогийн 7 хоног','Current week'),()=>step(0,'current'),'weekly-current');
   current.id='profile-week-current';current.disabled=loading;nav.append(current);
  }
  header.append(heading,nav);box.append(header);
  if(loading){const note=el('p',siteText('Ахиц ачаалж байна…','Loading progress…'),'weekly-loading');note.setAttribute('role','status');box.append(note);}
  const shown=value=>loading?'—':String(value??'—');
  const kpis=el('dl',undefined,'weekly-kpis');
  const change=week.solved.length-previous.solved.length;
  function kpi(label,value,icon,tone=''){
   const tile=el('div',undefined,'weekly-kpi'),name=el('dt'),number=el('dd',shown(value),tone);
   if(icon)name.append(uiIcon(icon,16));
   name.append(el('span',label));
   if(tone&&!loading)number.prepend(uiIcon(change>0?'arrow-up-right':'arrow-down',20));
   tile.append(name,number);kpis.append(tile);
  }
  kpi(siteText('Шинээр оролдсон','New attempts'),week.attempted.length,'clock');
  kpi(siteText('Бодсон','Solved'),week.solved.length,'circle-check');
  kpi(siteText('Өмнөх 7 хоногоос','Vs. previous week'),(change>0?'+':'')+change,null,change===0?'':change>0?'weekly-positive':'weekly-negative');
  box.append(kpis);
  const details=el('div',undefined,'weekly-card-grid');
  function card(label,icon,extra=''){
   const block=el('div',undefined,'weekly-card '+extra),head=el('h4');
   head.append(profileGlyph(icon),el('span',label));block.append(head);details.append(block);return block;
  }
  function metric(list,label,value){
   const row=el('div');row.append(el('dt',label,'weekly-metric-label'),el('dd',shown(value),'weekly-metric-value'));list.append(row);
  }
  const difficulty=card(siteText('Хүндрэл','Difficulty'),'chart-column');
  const ratings=el('dl',undefined,'weekly-card-metrics');metric(ratings,siteText('Дундаж rating','Average rating'),averageSolvedRating(week));
  const highest=loading?null:highestSolvedProblem(week),maxRating=el('div',undefined,'weekly-hardest');
  maxRating.append(el('dt',siteText('Хамгийн өндөр rating','Highest rating')));
  const highestValue=el('dd');
  if(highest){
   const a=bindProblemLink(el('a',undefined,'weekly-highest'),highest,open);a.title=highest.title;
   a.append(el('span',highest.title,'weekly-problem-title'),el('span',ratingLabel(highest),'weekly-problem-rating'),uiIcon('chevron-right',14));highestValue.append(a);
  }else highestValue.textContent='—';
  maxRating.append(highestValue);ratings.append(maxRating);difficulty.append(ratings);
  const tutorials=card(siteText('Хичээл','Lessons'),'book-open'),lessonMetrics=el('dl',undefined,'weekly-card-metrics');
  const records=self?store.all('tutorial'):null;
  const activity=records&&(store.ready()||Object.keys(records).length)?weeklyTutorialActivity(records,start,addDays(start,7),dateKey):null;
  const privateValue=self?null:siteText('Хувийн мэдээлэл','Private');
  metric(lessonMetrics,siteText('Үзсэн · давхардалгүй','Viewed · unique'),activity?.viewed.length??privateValue);
  metric(lessonMetrics,siteText('Бүрэн дуусгасан','Completed'),activity?.completed.length??privateValue);tutorials.append(lessonMetrics);
  const challenge=card(siteText('100 хоног','100 days'),'calendar-days','weekly-challenge');
  const days=self&&content.plan?planSummary().completed:null;
  challenge.querySelector('h4').append(el('small',siteText('Нийт дууссан өдөр','Total days completed')));
  const dayValue=el('strong',shown(days),'weekly-days');
  if(!loading&&days!==null)dayValue.append(el('small','/100'));
  challenge.append(dayValue);
  if(!loading&&days!==null){
   const bar=el('progress');bar.max=100;bar.value=days;bar.setAttribute('aria-label',siteText('100 хоногийн нийт ахиц','Total 100-day plan progress'));challenge.append(bar);
  }else{
   const bar=el('div',undefined,'weekly-missing-track');bar.setAttribute('aria-hidden','true');challenge.append(bar);
  }
  box.append(details);
  const list=el('section',undefined,'profile-week-solves'),solvedHead=el('div',undefined,'weekly-list-head');
  const solvedTitle=el('h4');solvedTitle.id='profile-week-solves-heading';list.setAttribute('aria-labelledby',solvedTitle.id);
  solvedTitle.append(uiIcon('circle-check',17),siteText('Бодсон бодлого','Solved problems'),el('span',shown(week.solved.length),'weekly-list-count'));
  solvedHead.append(solvedTitle);list.append(solvedHead);
  if(!loading&&week.solved.length){
   const actions=el('div',undefined,'weekly-list-actions');
   const title=siteText('Энэ долоо хоногт бодсон бодлогууд','Problems solved this week');
   actions.append(el('span','Rating','weekly-list-rating-head'),profileListExpand(parent,title,week.solved,weeklyProblemRow));
   solvedHead.append(actions);
   const rows=el('ul',undefined,'weekly-solved-list');
   for(const p of week.solved.slice(0,10)){
    const item=el('li');
    item.append(weeklyProblemRow(p));rows.append(item);
   }
   list.append(rows);
  }else list.append(el('p',loading?'—':siteText('Энэ долоо хоногт бодсон бодлого алга.','No problems solved this week.'),'weekly-list-empty'));
  box.append(list);
  const profileKey=viewed||ctx.user()?.id||'guest';
  if(weekMethodProfile!==profileKey){weekMethodProfile=profileKey;weekMethodOpen=false;}
  const methods=el('details',undefined,'profile-week-method'),summary=el('summary'),methodName=el('span'),summaryEnd=el('span');
  methods.open=weekMethodOpen;methods.addEventListener('toggle',()=>{if(methods.isConnected)weekMethodOpen=methods.open;});
  methodName.append(uiIcon('info',16),siteText('Тооцооллын тайлбар','How it’s calculated'));
  if(self)summaryEnd.append(el('span',siteText('Огноогүй уншилт: ','Undated reads: ')+shown(activity?.unknownRead)));
  summaryEnd.append(uiIcon('chevron-down',15));summary.append(methodName,summaryEnd);
  const explain=el('div',undefined,'weekly-method-copy');
  const description=el('p');
  description.append(el('strong',siteText('Улаанбаатарын цагаар. ','Ulaanbaatar time. ')),
   siteText('Бодлого: анх оролдсон, анх бодсон огноо. Хичээл: хадгалсан үзсэн, дууссан огноо. Огноогүй хуучин тэмдэглэлийг долоо хоногт нөхөж тооцохгүй.','Problems count on their first attempt or solve date; lessons on their recorded view or completion date. Older undated records do not count toward a week.'));
  explain.append(description);
  if(activity)explain.append(el('p',siteText('Огноо тодорхойгүй өмнөх уншилтын тэмдэглэл: ','Older reading records without a confirmed date: ')+shown(activity.unknownRead)+'.'));
  explain.append(el('p',siteText('Сайтын “Бодсон” тэмдэглэгээнд үндэслэнэ. Шалгах системийн илгээлт, AC/WA/TLE үр дүнг энд хадгалдаггүй.','Counts use the site’s “Solved” status. Judge submissions and AC/WA/TLE results are not recorded here.')));
  methods.append(summary,explain);box.append(methods);parent.append(box);
 }
 function profileProblemRow(p){
  const item=p.archived?el('div',undefined,'profile-problem-row'):bindProblemLink(el('a',undefined,'profile-problem-row'),p,open);
  const title=el('span',p.title,'profile-problem-title');title.dataset.siteNoTranslate='';
  item.append(title,el('span',ratingLabel(p),'profile-problem-rating'));
  if(!p.archived)item.append(uiIcon('chevron-right',16));return item;
 }
 let profileListDialog=null;
 function weeklyProblemRow(p){
  const row=profileProblemRow(p);row.querySelector('.profile-problem-title').title=p.title;
  if(p.ratingKind==='unrated'||!Number.isFinite(p.rating))row.querySelector('.profile-problem-rating').textContent='—';
  return row;
 }
 const emptyProfileProblemList=()=>el('p',siteText('Одоогоор бодлого алга.','No problems yet.'),'muted');
 function profileListExpand(root,title,items,renderRow=profileProblemRow){
  const expand=profileIconButton('arrow-up-right','Бүх бодлогыг харах: '+title,'View all problems: '+title,()=>showProfileList(root,title,items,expand,renderRow));
  expand.setAttribute('aria-haspopup','dialog');
  return expand;
 }
 function showProfileList(root,title,items,trigger,renderRow){
  if(profileListDialog?.open)return;
  const dialog=el('dialog',undefined,'profile-list-dialog'),head=el('header',undefined,'profile-list-header'),name=el('h2',title),count=el('span',String(items.length),'profile-list-count');
  name.id='profile-list-dialog-title';dialog.setAttribute('aria-labelledby',name.id);
  const close=profileIconButton('x','Хаах','Close',()=>dialog.close());close.autofocus=true;
  head.append(name,count,close);
  const body=el('div',undefined,'profile-list-dialog-body');body.tabIndex=0;body.setAttribute('role','region');body.setAttribute('aria-labelledby',name.id);
  if(!items.length)body.append(emptyProfileProblemList());
  else for(const p of items)body.append(renderRow(p));
  body.addEventListener('click',event=>{
   if(!event.button&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&event.target.closest('a.site-problem-link'))dialog.close();
  });
  dialog.addEventListener('close',()=>{dialog.remove();if(profileListDialog===dialog)profileListDialog=null;if(trigger.isConnected&&location.hash.startsWith('#profile'))trigger.focus({preventScroll:true});},{once:true});
  dialog.append(head,body);root.append(dialog);profileListDialog=dialog;dialog.showModal();
 }
 function renderProblemCollections(root,sections){
  const lists=el('div',undefined,'profile-charts profile-problem-lists');
  for(const [icon,title,items] of sections){
   const panel=el('section',undefined,'profile-panel profile-list-panel'),head=el('div',undefined,'profile-list-header'),heading=el('h3',undefined,'profile-card-heading'),count=el('span',String(items.length),'profile-list-count');
   const expand=profileListExpand(root,title,items);
   heading.append(profileGlyph(icon),el('span',title));head.append(heading,count,expand);panel.append(head);
   for(const p of items.slice(0,6)){const row=profileProblemRow(p);row.title=p.title;panel.append(row);}
   if(!items.length)panel.append(emptyProfileProblemList());
   lists.append(panel);
  }
  root.append(lists);
 }
 function renderProfile(){const root=$('learning-profile-body');if(!root)return;profileListDialog?.close();root.replaceChildren();const self=!viewed||viewed===ctx.user()?.id,profile=profileData?.profile||(self?ctx.profile():null)||{full_name:siteText('Миний progress','My progress')},recordedProgress=self?ctx.progress():publicProgress(profileData?.progress),progress=self&&ctx.profileProgress?ctx.profileProgress():recordedProgress,dates=dateMap(profileData?.progress);if(self)for(const[id,value]of Object.entries(store.dates())){const remote=dates[id]||{};dates[id]={first_solved_at:remote.first_solved_at||value.first_solved_at,first_attempted_at:remote.first_attempted_at||value.first_attempted_at};}
  if(profileData?.error){root.append(el('p',profileData.error),button('Дахин ачаалах',()=>void loadProfile()));return;}
  const head=el('header',undefined,'profile-page-head'),url=avatarUrl(ctx.client(),profile);
  if(url){const img=el('img');img.src=url;img.alt=siteText('Профайлын зураг','Profile picture');img.className='profile-page-avatar';head.append(img);}
  else{const initials=el('span',([...(profile.full_name||profile.username||'?').trim()][0]||'?').toLocaleUpperCase(),'profile-page-avatar profile-page-initial');initials.setAttribute('aria-hidden','true');head.append(initials);}
  const info=el('div',undefined,'profile-page-identity'),name=el('h2',profile.full_name||profile.username||siteText('Профайл','Profile'));
  name.id='profile-identity';name.tabIndex=-1;if(profile.full_name||profile.username)name.dataset.siteNoTranslate='';
  const handle=el('p',profile.username?'@'+profile.username:ctx.user()?siteText('Username тохируулаагүй','Username not set'):siteText('Зочны ахиц','Guest progress'),'muted');
  if(profile.username)handle.dataset.siteNoTranslate='';
  const meta=el('div',undefined,'profile-identity-meta'),school=el('span',profile.school||siteText('Сургууль оруулаагүй','School not set'));
  if(profile.school)school.dataset.siteNoTranslate='';
  const affiliation=el('span');affiliation.append(profileGlyph('school'),school);meta.append(affiliation);
  if(profile.joined_at){const joined=el('span');joined.append(profileGlyph('calendar-days'),siteText('Бүртгүүлсэн өдөр','Joined')+' · '+dateKey(profile.joined_at));meta.append(joined);}
  info.append(name,handle,meta);
  if(profile.bio&&!(self&&ctx.user())){const bio=el('p',profile.bio,'profile-public-bio');bio.dataset.siteNoTranslate='';info.append(bio);}
  head.append(info);
  if(self&&ctx.user()){
   const actions=el('div',undefined,'profile-head-actions');
   actions.append(profileIconButton('pencil-line','Профайл засах','Edit profile',()=>ctx.openAccount('profile')),profileIconButton('settings','Тохиргоо','Settings',()=>ctx.openAccount('settings')));head.append(actions);
  }else if(self)head.append(button(siteText('Нэвтрэх','Sign in'),()=>ctx.openAccount()));
  else if(viewed)head.append(button(siteText('Найзууд / Дагаж буй','Friends / Following'),()=>ctx.socialProfile?.(viewed)));
  root.append(head);if(profileLoading)root.append(el('p','Онлайн profile ачаалж байна…','muted'));
  const stats=buildStatistics(withArchivedProblems(ctx.problems(),progress),progress,dates),datedStats=progress===recordedProgress?stats:buildStatistics(withArchivedProblems(ctx.problems(),recordedProgress),recordedProgress,dates),priority=ctx.problems().filter(p=>p.priority),row=el('div',undefined,'learning-stats profile-summary-stats');row.append(
   tile(siteText('Нийт бодсон','Total solved'),stats.solved.length,'circle-check',siteText('Бодсон','Solved')),
   tile(siteText('Оролдож байгаа','Attempting'),stats.trying.length,'clock-3',siteText('Оролдож буй','Trying')),
   tile(siteText('Ач холбогдолтой бодлого','Priority problems'),priority.filter(p=>progress[p.id]?.status==='solved').length+'/'+priority.length,'bookmark','Priority')
  );if(self&&content.plan)row.append(tile(siteText('100 хоног','100 days'),planSummary().completed+'/100'));root.append(row);const inactive=stats.solved.concat(stats.trying).filter(p=>p.archived).length;if(inactive)root.append(el('p','Идэвхгүй '+inactive+' бодлогын progress хадгалагдсан. Rating/tag metadata нь одоогийн санд байхгүй тул зохиож нөхөөгүй.','muted'));
  if(self&&ctx.user()){const form=el('form',undefined,'profile-bio-form'),label=el('label','Богино танилцуулга'),input=el('textarea');input.maxLength=300;input.rows=1;input.value=profile.bio||'';input.placeholder=siteText('Өөрийнхөө тухай товч бичнэ үү.','Write a short note about yourself.');label.append(input);const save=el('button',undefined,'primary profile-bio-save');save.title=siteText('Танилцуулга хадгалах','Save bio');save.setAttribute('aria-label',save.title);save.append(profileGlyph('save'));save.type='submit';const msg=el('p',undefined,'muted');msg.setAttribute('role','status');form.append(label,save,msg);form.onsubmit=async e=>{e.preventDefault();const uid=ctx.user()?.id;save.disabled=true;try{const{error}=await ctx.client().from('profiles').update({bio:input.value.trim()}).eq('user_id',uid);if(error)throw error;if(uid!==ctx.user()?.id)return;ctx.bioUpdated?.(input.value.trim());void loadProfile();}catch{msg.textContent='Хадгалж чадсангүй. Дахин оролдоорой.';}finally{save.disabled=false;}};root.append(form);}
  heatmap(datedStats,root,self);
  const charts=el('div',undefined,'profile-charts profile-stat-charts');ratingChart(stats,charts);tagChart(stats,charts);root.append(charts);
  weekly(datedStats,dates,root,self);
  const sections=[['circle-check',siteText('Бодсон бодлогууд','Solved problems'),stats.solved],['clock-3',siteText('Оролдож байгаа','Attempting'),stats.trying]];
  if(self)sections.push(['bookmark',siteText('Дараа бодох','Solve later'),ctx.problems().filter(p=>store.get('bookmark',p.id).saved)],['refresh-cw',siteText('Дахин бодох','Retry'),ctx.problems().filter(p=>problemIntent(store.get('bookmark',p.id),progress[p.id]?.status)==='retry')]);
  renderProblemCollections(root,sections);
 }
 function renderAdmin(){const root=$('learning-admin-body');if(!root)return;root.replaceChildren();if(!admin){root.append(el('p','Admin эрх шаардлагатай.'));return;}const idx=index(),missing=content.catalog.problems.filter(p=>!idx.has(canonicalKey(p))),rels=allRelations(),unlinked=ctx.problems().filter(p=>!rels.some(([,r])=>r.practice.some(i=>(i.key===canonicalKey(p)||String(i.key)===String(p.number)))));root.append(el('h3',siteText('Контентын чанар ба импорт','Content quality and imports')));
  const metrics=el('dl',undefined,'quality-metrics');
  for(const [title,value] of [
   [siteText('Санд нэмэх мэдээлэл','Catalog entries to import'),missing.length],
   [siteText('Дасгалд холбоогүй','Not linked to practice'),unlinked.length],
   [siteText('Нийтэлсэн хичээл','Published tutorials'),topics.length],
   [siteText('Нийтлээгүй сэдэв','Backlog topics'),content.curriculum.backlog.length],
  ]){
   const tile=el('div');tile.append(el('dt',title),el('dd',String(value)));metrics.append(tile);
  }
  root.append(metrics,el('h4',siteText('Бодлого импортлох','Import problems'),'quality-import-heading'));
  const controls=el('div',undefined,'quality-import-controls'),label=el('label',siteText('Нэг удаад оруулах тоо','Batch size')),size=el('input');size.type='number';size.min=1;size.max=50;size.value=20;label.append(size);root.append(controls);const msg=el('p',undefined,'learning-import-log');msg.setAttribute('role','status');
  async function importProblems(dry){if(importBusy)return;const batchSize=Number(size.value);if(!Number.isInteger(batchSize)||batchSize<1||batchSize>50){msg.textContent='Batch 1–50 байна.';return;}const uid=ctx.user()?.id;importBusy=true;msg.textContent=dry?'Dry run…':'Импортолж байна…';try{const snapshot=await ctx.client().rpc('get_catalog');if(snapshot.error)throw snapshot.error;if(!Array.isArray(snapshot.data?.problems))throw new Error('Онлайн catalog ачаалсангүй.');const actual=problemIndex(snapshot.data.problems),pending=content.catalog.problems.filter(p=>!actual.has(canonicalKey(p))),log=[];let done=0;for(let i=0;i<pending.length;i+=batchSize){if(uid!==ctx.user()?.id)return;const rows=pending.slice(i,i+batchSize),{data,error}=await ctx.client().rpc('admin_import_learning_problems',{p_problems:rows,p_dry_run:dry});if(error)throw error;if(uid!==ctx.user()?.id)return;done+=rows.length;log.push((dry?'Dry run':'Import')+': '+done+'/'+pending.length+' · '+JSON.stringify((data||[]).map(x=>({ref:x.ref,status:x.status}))));msg.textContent=log.slice(-20).join('\n');}if(!dry)await ctx.refreshCatalog();msg.textContent+=dry?'\nDry run дууслаа. Бичилт хийгээгүй.':'\nИмпорт дууслаа. Existing бодлого болон progress-ийг өөрчлөөгүй.';}catch(e){msg.textContent+='\nТухайн batch зогслоо: '+(e.message||'Алдаа')+'. Амжилттай batch-ууд хадгалагдсан. Давтан ажиллуулахад existing мөрүүд алгасагдана.';}finally{importBusy=false;}}
  const dryRun=button(siteText('Бичилтгүй шалгах','Dry run'),()=>void importProblems(true));
  const runImport=button(siteText('Шинэ бодлогууд импортлох','Import new problems'),()=>void importProblems(false),'primary');
  dryRun.prepend(uiIcon('list-checks'));runImport.prepend(uiIcon('upload'));
  controls.append(label,dryRun,runImport);
  const addLessons=button(siteText('Шинэ хичээл нэмэх','Add new lessons'),async()=>{if(importBusy)return;importBusy=true;const uid=ctx.user()?.id;try{const{data,error}=await getPublicTutorials(ctx.client());if(error)throw error;const ids=new Set((data||[]).map(x=>x.body.id));let count=0;for(const t of topics.filter(t=>!ids.has(t.id))){if(uid!==ctx.user()?.id)return;const body=structuredClone(t);delete body.revision;delete body.searchText;const result=await writeGraphPayload(ctx.client(),'admin_store_learning_tutorial',{p_body:body,p_revision:0},{graphWriterProtocol:152,current:()=>uid===ctx.user()?.id});if(result.error)throw result.error;count++;}msg.textContent=count+' шинэ tutorial нэмлээ. Existing хичээлийг өөрчлөөгүй.';}catch(e){msg.textContent=e.message||'Импорт амжилтгүй.';}finally{importBusy=false;}});
  addLessons.prepend(uiIcon('plus'));
  root.append(msg,el('h4',siteText('Шинэ хичээл бүртгэх','Register new lessons')),
    el('p',siteText('Зөвхөн шинэ ID-тай хичээл нэмнэ. Одоо байгаа хичээлийг өөрчлөхгүй.','Only new lesson IDs are added. Existing lessons stay unchanged.'),'muted'),addLessons);
  const checks=el('section',undefined,'learning-quality');checks.append(el('h4','Хянах шаардлагатай контент'));
  function reviewList(title,items){const details=el('details');const summary=el('summary'),row=el('span',undefined,'quality-review-row');row.append(el('span',title),el('span',String(items.length),'quality-review-count'));summary.append(uiIcon('chevron-right',16),row);details.append(summary);const list=el('ul');for(const text of items.slice(0,50))list.append(el('li',text));details.append(list);if(items.length>50)details.append(el('p','Эхний 50 мөр. Бүтэн мэдээлэл version-controlled JSON файлуудад бий.','muted'));checks.append(details);}
  const reviewPool=new Map(content.catalog.problems.concat(ctx.problems()).map(p=>[canonicalKey(p),p])),pool=[...reviewPool.values()];
  reviewList('Урьдчилсан rating estimate',pool.filter(p=>p.ratingConfidence==='rough').map(p=>p.title+' · '+ratingLabel(p)));
  reviewList('Tutorial-тай холбогдоогүй бодлого',unlinked.map(p=>p.title+' · '+p.source+' '+p.ref));
  reviewList('Practice-гүй tutorial',topics.filter(t=>!relationsFor(t.id)?.practice.length).map(t=>t.title));
  reviewList('Санд дутуу practice холбоос',rels.flatMap(([id,rel])=>rel.practice.filter(p=>!idx.has(p.key)).map(p=>id+' → '+p.key)));
  if(content.plan) reviewList('Санд дутуу 100 хоногийн бодлого',[...new Set(content.plan.days.flatMap(d=>d.required.concat(d.challenge)).filter(key=>!idx.has(key)))]);
  reviewList('Бүрэн бус metadata',pool.filter(p=>!p.title||!p.ref||!p.url||!p.tags?.length||!Number.isFinite(p.rating)).map(p=>p.id));
  const seen=new Set(),duplicates=[];for(const p of ctx.problems()){const key=canonicalKey(p);if(seen.has(key))duplicates.push(p.title+' · '+key);seen.add(key);}reviewList('Давхардсан source/ID',duplicates);root.append(checks);
  reviewList(siteText('Нийтлээгүй сэдэв','Unpublished topics'),content.curriculum.backlog.map(t=>t.id+' — '+t.reason));
 }
 function render(){
  if(lastTutorial&&lastTutorial.catalog!==ctx.problems()&&location.hash.split('/').slice(0,2).join('/')==='#tutorial/'+lastTutorial.t.id){
   const {t,lang,parent}=lastTutorial;parent.replaceChildren();renderTutorial(t,lang,parent);
  }
  window.dispatchEvent(new Event('erdene-learning-records'));for(const box of document.querySelectorAll('#tutorial-learning-extras [data-tutorial-id]'))for(const input of box.querySelectorAll('[data-tutorial-check]'))input.checked=(recordFor(box.dataset.tutorialId).checks||[]).includes(input.dataset.tutorialCheck);if(location.hash==='#tutorials')ctx.refreshTutorialLibrary?.();for(const card of document.querySelectorAll('#tutorial-learning-extras .learning-problem[data-problem-id],#tutorial-content .learning-problem[data-problem-id],#tutorial-preview-content .learning-problem[data-problem-id]')){const id=card.dataset.problemId,status=ctx.progress()[id]?.status||'new',en=card.dataset.lang==='en',badge=card.querySelector('.badge');if(badge){badge.className='badge '+status;badge.textContent=statusText(status,en);}const saved=card.querySelector('[data-bookmark]');if(saved)saved.textContent=store.get('bookmark',id).saved?(en?'Saved ✓':'Хадгалсан ✓'):(en?'Save for later':'Дараа бодох');}tutorialStatusRefresh?.();const state=content.plan&&store.get('plan',content.plan.id);if(state?.startedAt){const summary=planSummary(),completedDays=content.plan.days.filter((_,i)=>summary.values[i].complete).map(d=>d.day),firstIncomplete=summary.values.findIndex(x=>!x.complete),currentDay=firstIncomplete<0?100:firstIncomplete+1;if(JSON.stringify(state.completedDays||[])!==JSON.stringify(completedDays)||state.currentDay!==currentDay)store.set('plan',content.plan.id,{...state,completedDays,currentDay});}if(location.hash.startsWith('#plan'))renderPlan();if(location.hash.startsWith('#profile'))renderProfile();if(location.hash==='#learning-admin'&&!importBusy)renderAdmin();}
 async function accountChanged(){const next=ctx.user()?.id||null;if(next===accountId)return;accountId=next;syncPrivatePlan();const loading=store.accountChanged();if(location.hash.startsWith('#profile'))void loadProfile();await loading;}
 onSiteLanguage(next=>{planLang=next;rememberReadingLanguage('erdene:plan-language',next);if(location.hash.startsWith('#plan'))renderPlan();if(location.hash.startsWith('#profile'))renderProfile();ctx.redraw?.();});
 window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#profile'))void loadProfile();else{profileListDialog?.close();profileToken++;render();}});window.addEventListener('erdene-admin',e=>{const next=e.detail===true,changed=admin!==next;admin=next;syncPrivatePlan();if(!admin)document.querySelectorAll('[data-admin-reasons]').forEach(x=>x.remove());if(changed&&lastTutorial){const {t,lang,parent}=lastTutorial;parent.replaceChildren();renderTutorial(t,lang,parent);}render();});$('learning-retry-save')?.addEventListener('click',()=>void store.flush());syncPrivatePlan();await store.accountChanged();if(location.hash.startsWith('#profile'))void loadProfile();render();
 return {store,content,activityEnabled,activityReady,markViewed:t=>markReading(t,'viewed'),markCompleted:t=>markReading(t,'completed'),markSection:(t,index)=>markReading(t,'viewed',index),readingState:t=>readState(recordFor(t.id),t.sections.length),render,storeChanged:schedule,accountChanged,relationsFor,problemsForRelations:()=>ctx.problems(),progressForPicker:()=>ctx.progress(),renderTutorial,lessonRecord:recordFor,
  renderEmbeddedProblem(key,parent,lang='mn'){const problem=index().get(key);if(problem)parent.append(problemCard({key,problem},lang));else parent.append(el('p',lang==='en'?'Linked problem is unavailable.':'Холбосон бодлого одоогоор боломжгүй.','learning-note'));},
  setTopics(value){topics=value;render();ctx.redraw?.();},
  planDaysFor,
  linksForProblem:p=>{ensureRelations();const links=problemLessons.get(canonicalKey(p))||[];return siteLanguage()==='en'?links.map(x=>({...x,title:x.titleEn})):links;},
  renderProblemLinks(p,parent,actions=parent){for(const day of planDaysFor(p)){const a=link('Өдөр '+day,'#plan/'+day);parent.append(a);}if(actions!==parent)actions.replaceChildren();const bookmark=button(store.get('bookmark',p.id).saved?siteText('Хадгалсан ✓','Bookmarked ✓'):siteText('Дараа бодох','Bookmark for later'),()=>{store.set('bookmark',p.id,toggleLaterBookmark(store.get('bookmark',p.id)));ctx.refreshDetail?.();});bookmark.prepend(uiIcon('bookmark'));actions.append(bookmark);},
  progressChanged(id,before,after){store.recordTransition(id,before,after);schedule();},profileUpdated(previousUsername){
   if(!location.hash.startsWith('#profile'))return;
   const own=ctx.profile(),current=profileHash(own?.username);
   if(current&&viewed===ctx.user()?.id&&location.hash===profileHash(previousUsername)&&location.hash!==current){
    history.replaceState(history.state,'',current);
   }
   void loadProfile();
  },
  mastery:t=>tutorialMastery(t.id,recordFor(t.id),resolvePractice(relationsFor(t.id)?.practice||[],ctx.problems(),index()),ctx.progress())
 };
}
