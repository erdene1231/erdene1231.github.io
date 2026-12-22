import {setupProblemStatus} from './problem-detail-status.js?v=1';
import {detailTagVisibility,renderDetailTopics} from './problem-detail-topics.js?v=1';
import {problemIntent,problemIntentLabels,planProblemChoice} from './problem-intent.js?v=1';
import {uiIcon} from './ui-icons.js?v=1';
import {createCatalogListTags} from './catalog-list.js?v=4';
import {createCatalogStatusMenu} from './catalog-status-menu.js?v=3';
import {setupAccountUI,rememberSignupUsername,signupUsernameFor,clearSignupUsername,offerBrowserPasswordSave} from './account-ui.js?v=7';
import {setupCatalogResponsive} from './catalog-responsive.js?v=10';
import {setupExternalProgress} from './external-progress.js?v=12';
import {combineSolved,judges} from './external-judges.js?v=1';
import {createCsesView} from './cses.js?v=5';
import {olympiadTree,renderOlympiads} from './olympiads.js?v=3';
import {problemPracticePath,problemPracticeScope,bindProblemLink,siteRouteHash} from './problem-links.js?v=5';
import {groupHash} from './group-links.js?v=4';
import {siteLanguage,siteText,onSiteLanguage,translateUI} from './site-i18n.js?v=165';
import {autoColumns} from './minimalist.js?v=122';
import {setupAdminProfiles} from './admin-profile.js?v=168';
import {createLearningStore} from './learning-store.js?v=87';
import {setupProblemStatement} from './problem-statement.js?v=199';
import {setupProblemEditorial} from './problem-editorial.js?v=199';
import {appendHintText} from './hint-content.js?v=52';
import {canonicalProblemUrl} from './problem-url.js?v=52';
import {priorityLevel,priorityLabel,isHighPriority,ratingClass} from './priority.js?v=52';
import {profileHash,setupLearning} from './learning.js?v=192';
import {setupTutorials,typeset} from './tutorials.js?v=199';
import {setupGroups} from './groups.js?v=214';
let tutorialUI, learningUI=null,hintRenderTurn=0,problemEditorialUI,problemStatementUI,learningProgressStore;
import {CURRENT_EMPTY,cleanProgress,parseCurrentBackup,progressRows,updateProgress,progressScore,parseProgressScore,progressMaxScore,personalScorePatch} from './progress.js?v=200';
import {setupProblemSolvers} from './problem-solvers.js?v=1';
import {setupAdmin} from './admin.js?v=186';
import {isProblemStudio,problemStudioUrl} from './problem-studio.js?v=13';
const problemStudioWindow=isProblemStudio();
import {parseCatalog,hintTexts,getSources} from './problem-store.js?v=168';
import {rpc,ownProfile,saveOwnProfile,avatarUrl,accountError} from './accounts.js?v=53';
import {setupSocial} from './social.js?v=186';
import {bindCatalogQuery,filterProblems, getTags, ratingLabel,difficultyLabel} from './catalog.js?v=106';
import {createCatalogFacet} from './catalog-facet.js?v=113';
let sourceFacet,tagFacet,statusFacet,priorityFacet,externalProgress,catalogQuery;
const importedSolve=id=>externalProgress?.imported().get(id);
const ownStatus=id=>importedSolve(id)?'solved':entry(id).status;
const visibleProgress=()=>externalProgress?combineSolved(state,externalProgress.imported()):state;
const $ = id => document.getElementById(id);
const readRouteHash=()=>siteRouteHash(location.hash,location.pathname,location.search);
const STATUS = {new:'Эхлээгүй',trying:'Оролдож байгаа',solved:'Бодсон'};
let scoreTarget=null,detailScoreSnapshot=null,detailStatusUI=null;
let data, selectedProblem, state={}, dirty={}, user=null, client=null, loading=false, syncing=false, syncAgain=false, epoch=0;
let progressSyncDone=Promise.resolve();
let username=null, profileLoading=false, profileSaving=false, problemSolversUI=null;
let detailTagsShown=null,hintPanelOpen=false,revealedHintCount=0,problemPage=0,lastFilterKey='',activityPending={},problemAdminAllowed=false,previousProblemHash=readRouteHash();
const PROBLEMS_PER_COLUMN=100;
let catalogPageSize=PROBLEMS_PER_COLUMN;
function updateMinimalColumns(){
  const root=$('problems'),width=root.getBoundingClientRect().width;
  // The catalog keeps its last layout while a different route hides it.
  const effective=width>0?autoColumns(width):(Number(root.dataset.columns)||1);
  root.style.setProperty('--problem-columns',effective);root.dataset.columns=String(effective);
  return effective;
}

const hiddenHints=new Set();
let accountUI=null,authBusy=false;
let adminProfileUI=null,social=null, adminUI=null, groupUI=null, myProfile=null, avatarPreviewUrl=null, catalogLoading=false,catalogRefreshing=false,catalogRequest=0,catalogFresh=false;
let catalogIds=new Set(),hintLanguage=siteLanguage();
const cfg=window.THINK_CP_CONFIG || {};
const configured=Boolean(cfg.supabaseUrl && cfg.supabaseKey);
const key=()=> 'think-cp:v2:'+(user?.id || 'guest');
function notice(message) { $('notice').textContent=message; }
const validProgressId=id=>typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(id)&&!['constructor','prototype'].includes(id);
function readLocal() {
  state={};dirty={};activityPending={};let damaged=false;
  const read=name=>{try{const value=JSON.parse(localStorage.getItem(name)||'{}');return value&&typeof value==='object'?value:{};}catch{damaged=true;return{};}};
  const legacy=read('think-cp:v1:'+(user?.id||'guest')),current=read(key());
  for(const saved of [legacy,current])for(const[id,value]of Object.entries(saved.progress||{})){if(!validProgressId(id))continue;try{state[id]=cleanProgress(value,id);}catch{damaged=true;}}
  for(const id of Array.isArray(legacy.dirty)?legacy.dirty:[])if(state[id]&&!Object.hasOwn(current.progress||{},id))dirty[id]=state[id];
  for(const id of Array.isArray(current.dirty)?current.dirty:[])if(state[id])dirty[id]=state[id];
  for(const id of Array.isArray(current.activityPending)?current.activityPending:[])if(validProgressId(id)&&dirty[id])activityPending[id]={};
  if(damaged)notice('Зарим progress-ийн хуулбарыг уншиж чадсангүй. Хүчинтэй төлөв, тэмдэглэлийг хадгаллаа.');
}
function persist() {
  try {localStorage.setItem(key(),JSON.stringify({progress:state,dirty:Object.keys(dirty),activityPending:Object.keys(activityPending)}));return true;}
  catch {notice('Browser хадгалалт боломжгүй байна. Хуудсаа хаахаас өмнө progress-оо татаж аваарай.');return false;}
}
function entry(id) {return state[id] || {...CURRENT_EMPTY};}
function setEntry(id, patch) {if(loading)return; const before=entry(id).status;state[id]=updateProgress(entry(id),patch,id);if(learningUI)learningUI.progressChanged(id,before,state[id].status);else learningProgressStore?.recordTransition(id,before,state[id].status);if(before!==state[id].status){if(['trying','solved'].includes(state[id].status))activityPending[id]={};else delete activityPending[id];}if(Object.hasOwn(patch,'score')&&patch.score!==null)activityPending[id]={};dirty[id]=state[id];const saved=persist();render();if(user)void sync();else if(saved)notice('Progress энэ browser-т хадгалагдлаа.');}
async function reflectPracticeScore(id, memberId){
  if(!user||user.id!==memberId||!validProgressId(id))return;
  const turn=epoch,owner=user.id;
  try{
    const {data:remote,error}=await client.from('progress').select('status,score,max_score').eq('user_id',owner).eq('problem_id',id).maybeSingle();
    if(error||!remote||turn!==epoch||user?.id!==owner)return;
    const previous=entry(id),next=cleanProgress({...previous,...remote},id);
    state[id]=next;
    if(previous.status!==next.status){
      if(learningUI)learningUI.progressChanged(id,previous.status,next.status);
      else learningProgressStore?.recordTransition(id,previous.status,next.status);
    }
    if(dirty[id]){dirty[id]=next;void sync();}
    persist();render();if(problemPageActive())renderDetail();
  }catch{/* A later account load reads the same authoritative result. */}
}
function el(tag, cls, text) {const node=document.createElement(tag); if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
function scoreButtonText(button,p) {
  const progress=entry(p.id),score=progressScore(importedOnly(p.id)&&choiceFor(p.id)==='retry'?{status:'solved'}:progress,p.id),shown=(score??'—')+'/'+progressMaxScore(p.id);
  button.textContent=shown;button.dataset.scoreSet=String(score!==null);
  const label=siteText('Оноо засах','Edit score')+' · '+p.title+' · '+shown;
  button.title=label;button.setAttribute('aria-label',label);
}
function openScoreEditor(problem){
  if(loading||!problem||$('progress-score-dialog').open)return;
  scoreTarget={id:problem.id,epoch};
  $('progress-score-editor-title').textContent=siteText('Миний оноо','My score');
  $('progress-score-editor-problem').textContent=problem.title;
  const progress=entry(problem.id),max=progressMaxScore(problem.id);
  $('progress-score-editor-label').textContent=siteText('Оноо','Score');
  $('progress-score-editor-help').textContent=siteText(`Дээд оноо: ${max}.`,`Maximum score: ${max}.`);
  $('progress-score-editor-clear').textContent=siteText('Оноог арилгах','Clear score');
  $('progress-score-editor-save').textContent=siteText('Хадгалах','Save');
  $('progress-score-editor-close').setAttribute('aria-label',siteText('Хаах','Close'));
  const field=$('progress-score-input'),score=progressScore(progress,problem.id);field.max=String(max);
  $('progress-score-editor-clear').hidden=score===null;field.value=score??'';field.setCustomValidity('');
  $('progress-score-dialog').showModal();field.select();
}
function saveScore(score){
  const target=scoreTarget;if(!target||target.epoch!==epoch||loading||!$('progress-score-dialog').open)return;
  setEntry(target.id,personalScorePatch(entry(target.id),score));$('progress-score-dialog').close();scoreTarget=null;
  if(selectedProblem?.id===target.id&&problemPageActive())renderDetail();
  const control=$('problems').querySelector('.catalog-score[data-problem-id="'+CSS.escape(target.id)+'"]');
  if(control)control.focus({preventScroll:true});else statusFacet.focus();
}
function renderDetailScore(id,value){
  const field=$('problem-score'),max=progressMaxScore(id),score=progressScore(value,id);
  const snapshot=JSON.stringify([epoch,id,score,max]);
  // Refresh only on a different problem, account or saved score, not on an
  // unrelated panel render while the learner is entering a value.
  if(snapshot!==detailScoreSnapshot){
    detailScoreSnapshot=snapshot;field.value=score??'';field.setCustomValidity('');
    $('problem-score-feedback').textContent='';
  }
  field.disabled=loading;field.max=String(max);
  $('problem-score-limit').textContent='/ '+max;
  $('problem-score-save').disabled=loading;$('problem-score-clear').disabled=loading;
  $('problem-score-clear').hidden=score===null;
}
function saveDetailScore(score){
  if(loading||!problemPageActive())return;
  const field=$('problem-score');
  setEntry(selectedProblem.id,personalScorePatch(entry(selectedProblem.id),score));
  renderDetail();
  $('problem-score-feedback').textContent=score===null
    ?siteText('Оноог арилгалаа.','Score cleared.')
    :siteText('Оноог шинэчиллээ.','Score updated.');
  if(score===null)field.focus({preventScroll:true});
}
function renderHome() {
  const active=data.problems.filter(problem=>ownStatus(problem.id)==='trying');
  const list=$('home-continue-list');if(!list)return;list.replaceChildren();
  $('home-trying-count').textContent=active.length+' бодлого';
  for(const problem of active.slice(0,3)) {
    const button=bindProblemLink(el('a','home-recent'),problem,openProblem,catalogLoading);
    const info=el('span','home-recent-info');
    const name=el('strong','',problem.title);name.dataset.siteNoTranslate='';
    info.append(name,el('small','',problem.source+' · '+ratingLabel(problem)));
    const arrow=el('span','home-recent-arrow');arrow.setAttribute('aria-hidden','true');
    arrow.append(uiIcon('arrow-up-right'));
    button.append(info,arrow);list.append(button);
  }
  if(!active.length) {
    const empty=el('div','home-empty');
    empty.append(el('strong','','Оролдож байгаа бодлого алга.'),el('p','','“Оролдож байгаа” гэж тэмдэглэсэн бодлогууд энд харагдана.'));
    list.append(empty);
  }
}
let olympiadCatalog, olympiadIndex;
function renderOlympiadRoute(){
  $('olympiads-nav').querySelector('span').textContent=siteText('Олимпиадууд','Olympiads');
  const hash=readRouteHash();
  if(!/^#olympiads(?:\/|$)/.test(hash)||!data?.problems)return;
  if(olympiadCatalog!==data.problems){olympiadCatalog=data.problems;olympiadIndex=olympiadTree(olympiadCatalog);}
  renderOlympiads({root:$('olympiads'),tree:olympiadIndex,hash,loading:catalogLoading,siteText,openProblem,getStatus:ownStatus,ratingLabel});
}
let csesView;
function renderCsesRoute(){
  if(readRouteHash()!=='#cses'||!data?.problems)return;
  csesView??=createCsesView($('cses'),{siteText,openProblem,getStatus:ownStatus});
  csesView(data.problems,catalogLoading);
}
function render() {
  const solved=data.problems.filter(p=>ownStatus(p.id)==='solved').length;
  const trying=data.problems.filter(p=>ownStatus(p.id)==='trying').length;
  const percent=(data.problems.length?Math.round(solved/data.problems.length*100):0);
  $('total').textContent=data.problems.length;$('solved').textContent=solved;$('trying').textContent=trying;$('percent').textContent=percent+'%';$('progress').value=percent;
  social?.refreshOwnTotal(user&&!loading?solved:null);externalProgress?.render();renderHome();learningUI?.render();renderCatalog();renderOlympiadRoute();renderCsesRoute();
}
let shuffleSeed=null;
function shuffleCatalog(rows,seed){
  // Keep one random order across pagination, rerenders, and Back navigation.
  let state=seed|0||1;
  for(let i=rows.length-1;i>0;i--){
    state^=state<<13;state^=state>>>17;state^=state<<5;
    const j=Math.floor((state>>>0)/4294967296*(i+1));
    [rows[i],rows[j]]=[rows[j],rows[i]];
  }
}
let catalogListTags,catalogStatusMenu;
const catalogStatusLabels={new:()=>siteText('Эхлээгүй','Not started'),trying:()=>siteText('Оролдож байгаа','In progress'),solved:()=>siteText('Бодсон','Solved'),
  ...Object.fromEntries(Object.entries(problemIntentLabels).map(([key,labels])=>[key,()=>siteText(...labels)]))};
const choiceFor=(id,status=ownStatus(id))=>problemIntent(learningProgressStore?.get('bookmark',id),status)||status;
const importedOnly=id=>!!importedSolve(id)&&entry(id).status!=='solved';
function chooseProblemStatus(id,choice){
 if(loading||catalogLoading||!learningProgressStore)return;
 const record=learningProgressStore.get('bookmark',id);
 const next=planProblemChoice(record,ownStatus(id),choice,{importOnly:importedOnly(id)});
 if(!next)return;
 if((record.saved===true)!==next.record.saved||record.intent!==next.record.intent){
  learningProgressStore.set('bookmark',id,next.record);
 }
 if(next.status)setEntry(id,{status:next.status});
 else {renderCatalog();if(problemPageActive())renderDetail();}
}

function normalizeCatalogView(value){return value==='compact'?'compact':'minimalist';}
function renderCatalogView(){
  const view=$('problem-density');
  for(const button of document.querySelectorAll('[data-catalog-view]')){
    const card=button.dataset.catalogView==='minimalist',label=card?siteText('Карт','Cards'):siteText('Жагсаалт','List');
    button.setAttribute('aria-pressed',String(view.value===button.dataset.catalogView));
    button.setAttribute('aria-label',label);button.title=label;
    button.querySelector('span').textContent=label;
    view.querySelector('option[value="'+button.dataset.catalogView+'"]').textContent=label;
  }
  for(const toolbar of document.querySelectorAll('.catalog-view-switch'))toolbar.setAttribute('aria-label',siteText('Харагдах байдал','View mode'));
  $('catalog-inline-filter').querySelector('span').textContent=siteText('Шүүлтүүр','Filters');
  $('catalog-list-page-title').textContent=siteText('Бодлогууд','Problems');
}
function renderCatalog(restorePage,restorePageSize,restoreId) {
  const filters={query:catalogQuery.value,sources:sourceFacet.values(),statuses:statusFacet.values(),tags:tagFacet.values(),requireAllTags:tagFacet.requireAll,minRating:$('min-rating').value,maxRating:$('max-rating').value,priorities:priorityFacet.values(),sort:$('sort').value};
  const filterKey=JSON.stringify([filters,shuffleSeed]);if(filterKey!==lastFilterKey){problemPage=0;lastFilterKey=filterKey;}
  const minimalist=$('problem-density').value==='minimalist',list=!minimalist,cards=minimalist;
  catalogListTags?.reset();catalogStatusMenu?.close();renderCatalogView();
  $('problems').classList.toggle('catalog-list',list);
  $('problems').classList.toggle('catalog-reference-cards',cards);
  $('problems').classList.toggle('compact',$('problem-density').value==='compact');$('problems').classList.toggle('minimalist',minimalist);const rows=document.createDocumentFragment();
  const invalidRange=!$('min-rating').checkValidity()||!$('max-rating').checkValidity()||($('min-rating').value!==''&&$('max-rating').value!==''&&Number($('min-rating').value)>Number($('max-rating').value));
  const catalogProblems=problemStudioWindow?(adminUI?.rows()||[]):data.problems;
  const filtered=invalidRange?[]:filterProblems(catalogProblems,visibleProgress(),filters,problemStudioWindow?undefined:choiceFor);
  if(shuffleSeed!==null)shuffleCatalog(filtered,shuffleSeed);
  $('shuffle-catalog').disabled=filtered.length<2;
  $('results-count').textContent=filtered.length+' / '+catalogProblems.length+' бодлого';
  const effective=updateMinimalColumns(),pageSize=PROBLEMS_PER_COLUMN*(minimalist?effective:1);
  if(Number.isInteger(restorePage)){
   const at=typeof restoreId==='string'?filtered.findIndex(p=>p.id===restoreId):-1;
   problemPage=Math.floor((at>=0?at:restorePage*(restorePageSize||catalogPageSize))/pageSize);
  }
  else if(catalogPageSize!==pageSize)problemPage=Math.floor(problemPage*catalogPageSize/pageSize);
  catalogPageSize=pageSize;
  const pageCount=Math.ceil(filtered.length/pageSize);problemPage=Math.max(0,Math.min(problemPage,pageCount-1));
  const start=problemPage*pageSize,end=Math.min(start+pageSize,filtered.length);
  $('problem-prev').disabled=problemPage===0||!pageCount;$('problem-next').disabled=!pageCount||problemPage>=pageCount-1;
  $('problem-page').textContent=pageCount?(problemPage+1)+' / '+pageCount+' хуудас · '+(start+1)+'–'+end+' / '+filtered.length+' бодлого':'0 бодлого';
  $('rating-range-message').textContent=invalidRange?'Rating хязгаар 0–4000 бүхэл тоо байна. Min rating нь Max rating-аас их байж болохгүй.':'';
  if(list&&filtered.length){
    const labels=el('div','catalog-list-columns');labels.setAttribute('aria-hidden','true');
    const signals=el('div','catalog-list-signal-labels');
    signals.append(el('span','','Rating'),el('span','',siteText('Төлөв','Status')),el('span','',siteText('Оноо','Score')));
    if(problemStudioWindow)signals.append(el('span','',siteText('Нийтлэл','Visibility')));
    signals.append(el('span'));
    labels.append(el('span','',siteText('Бодлого','Problem')),el('span','','Tags'),signals);rows.append(labels);
  }
  for(const p of filtered.slice(start,end)) {
    const row=el('article','problem'+(isHighPriority(p)?' is-priority':'')), n=el('span','number','#'+String(p.number).padStart(3,'0')), b=bindProblemLink(el('a','open'),p,openProblem,catalogLoading);
    const heading=el('h3','',p.title);
    if(list||cards){
      const level=priorityLevel(p),title=el('span','catalog-list-title',p.title);
      title.dataset.siteNoTranslate='';title.title=p.title;
      heading.replaceChildren();
      const star=el('span','catalog-list-star '+level);
      if(level==='high'||level==='medium'){
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
        const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.9-6.2-3.3-6.2 3.3L7 14.2 2 9.3l6.9-1z');svg.append(path);
        const label=level==='high'?siteText('Өндөр ач холбогдол','High priority'):siteText('Дунд ач холбогдол','Medium priority');
        star.append(svg);star.title=label;star.setAttribute('role','img');star.setAttribute('aria-label',label);
      }else star.setAttribute('aria-hidden','true');
      heading.append(star,title);
    }else if(isHighPriority(p)){const star=el('span','priority-star','★');star.title='Priority бодлого';star.setAttribute('aria-label','Priority');heading.prepend(star);}
    const meta=el('div','problem-meta');const rating=el('span','rating '+ratingClass(p),ratingLabel(p));rating.title=p.ratingKind==='unrated'?'Түвшин тогтоогоогүй':p.ratingKind==='official'?'Codeforces-ийн албан rating':(($('show-tags').checked||(!minimalist&&ownStatus(p.id)==='solved'))&&p.ratingBasis&&(siteLanguage()!=='en'||!/\p{Script=Cyrillic}/u.test(p.ratingBasis))?p.ratingBasis:'Зохиогчийн CF difficulty-ийн estimate; official биш');
    const priority=el('span','priority-badge priority-'+priorityLevel(p));
    priority.append(el('span','catalog-wide-label',priorityLabel(p)),el('span','catalog-phone-label',priorityLabel(p).split(' ')[0]));
    meta.append(rating,priority,el('small','',p.source+' · '+p.ref+' · '+difficultyLabel(p,siteLanguage())+(p.level==='Interactive'?' · Interactive':'')));
    if(problemStudioWindow){b.href=problemStudioUrl(p.id);b.onclick=e=>{if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey){e.preventDefault();adminUI?.open(p.id);}};}
    if(!problemStudioWindow){const id=el('small','catalog-phone-label',n.textContent+' · '+p.source);meta.append(id);meta.querySelector('small').classList.add('catalog-wide-label');}
    b.dataset.problemId=p.id;
    if(list||cards){
      const source=el('small','catalog-list-source',['#'+p.number,p.source,p.ref].filter(Boolean).join(' · '));
      source.dataset.siteNoTranslate='';source.title=source.textContent;
      b.append(heading,source);
    }else b.append(heading,meta);
    if(!list&&p.tags.length&&($('show-tags').checked||(!minimalist&&ownStatus(p.id)==='solved'))){
      if(cards){
        const tags=el('div','catalog-card-tags',p.tags.join(' · '));
        tags.dataset.siteNoTranslate='';
        b.append(tags);
      }else{
        const tags=el('div','tag-chips');
        if(minimalist)tags.classList.add('catalog-tag-strip');
        for(const tag of p.tags)tags.append(el('span','tag-chip',tag));
        tags.title=p.tags.join(' · ');
        b.append(tags);
      }
    }
    if(problemStudioWindow){
      const status=ownStatus(p.id),signals=el('div','problem-signals');
      const dot=el('span','minimal-status ps-progress-dot');dot.dataset.status=status;
      dot.title=siteText(STATUS[status],{new:'Not started',trying:'In progress',solved:'Solved'}[status]);
      dot.setAttribute('role','img');dot.setAttribute('aria-label',dot.title);
      const points=progressScore(entry(p.id),p.id);
      const score=el('span','catalog-score',(points??'—')+'/'+progressMaxScore(p.id));score.dataset.scoreSet=String(points!==null);
      const visibility=el('span',p.archived?'ps-archived':'ps-active',p.archived?siteText('Хассан','Archived'):siteText('Идэвхтэй','Active'));
      const menu=adminUI.rowMenu(p);
      if(list)signals.append(rating,dot,score,visibility,menu);
      else signals.append(rating,visibility,score,dot);
      row.append(b);
      if(list&&p.tags.length&&($('show-tags').checked||status==='solved'))row.append(catalogListTags.make(p));
      if(cards)row.append(menu);
      row.append(signals);rows.append(row);continue;
    }
    const actual=ownStatus(p.id),value=choiceFor(p.id,actual),importOnly=importedOnly(p.id);
    const disabled=loading||catalogLoading;
    const change=status=>{
      chooseProblemStatus(p.id,status);
      const current=$('problems').querySelector('.catalog-status-select[data-problem-id="'+CSS.escape(p.id)+'"]');
      if(current)current.focus({preventScroll:true});else statusFacet.focus();
    };
    const score=el('button','catalog-score');score.type='button';score.dataset.problemId=p.id;score.disabled=loading||catalogLoading;
    scoreButtonText(score,p);score.onclick=()=>openScoreEditor(p);
    const signals=el('div','problem-signals');
    if(list||cards){
      const control=el('button','minimal-status catalog-status-trigger catalog-status-select');control.type='button';
      control.dataset.problemId=p.id;control.dataset.status=value;control.disabled=disabled;
      control.title=catalogStatusLabels[value]();
      control.setAttribute('aria-label',p.title+' — '+control.title);
      catalogStatusMenu.bind(control,value,change,status=>!importOnly||!["new","trying"].includes(status));
      const arrow=bindProblemLink(el('a','catalog-list-arrow'),p,openProblem,catalogLoading);
      arrow.setAttribute('aria-label',siteText('Нээх','Open')+' · '+p.title);arrow.append(uiIcon('arrow-up-right',15));
      if(list){
        const tags=p.tags.length&&($('show-tags').checked||actual==='solved')?catalogListTags.make(p):el('div','catalog-list-tags catalog-list-tags-empty');
        signals.append(rating,control,score,arrow);row.append(b,tags,signals);
      }else{
        signals.append(rating,score,control);row.append(b,arrow,signals);
      }
    }
    const learningLinks=el('div','problem-learning-links');for(const t of (!minimalist&&($('show-tags').checked||ownStatus(p.id)==='solved')?learningUI?.linksForProblem(p)||[]:[])){const a=el('a','',(t.primary?'Үндсэн · ':'')+t.title);a.href='#tutorial/'+t.id;learningLinks.append(a);}const days=minimalist?[]:learningUI?.planDaysFor(p)||[];if(days.length){const a=el('a','','Өдөр '+days.slice(0,3).join(', ')+(days.length>3?'…':''));a.href='#plan/'+days[0];learningLinks.append(a);}if(learningLinks.children.length)row.append(learningLinks);rows.append(row);
  }
  if(!filtered.length)rows.append(el('p','muted','Тохирох бодлого олдсонгүй. Шүүлтүүрээ өөрчлөөрэй.'));
  $('problems').replaceChildren(rows);
}
function renderCatalogKeepingAnchor(preserveScroll=false){
  const previousScroll=window.scrollY;
  const root=$('problems'),headerBottom=document.querySelector('body > .top')?.getBoundingClientRect().bottom??0;
  const currentPage=problemPage,previousPageSize=catalogPageSize;
  const first=[...root.querySelectorAll('a.open[data-problem-id]')].find(link=>{
    const y=link.getBoundingClientRect();return y.height>0&&y.bottom>headerBottom&&y.top<innerHeight;
  });
  const top=first?.getBoundingClientRect().top,id=first?.dataset.problemId;
  renderCatalog(currentPage,previousPageSize,id);
  if(preserveScroll){
    // Cards and List have different row headers. Switching with the toolbar
    // should keep that toolbar in place, not align the first row to its old Y.
    window.scrollTo({top:previousScroll,behavior:'instant'});
    return;
  }
  if(id){
    const next=root.querySelector('a.open[data-problem-id="'+CSS.escape(id)+'"]');
    if(next&&top!=null)window.scrollBy({top:next.getBoundingClientRect().top-top,behavior:'instant'});
  }
}
const problemFilterIds=['search','min-rating','max-rating','sort','problem-density'];
function currentProblemId(){try{const m=/^#problem\/([^/]+)\/?$/.exec(readRouteHash());return m?decodeURIComponent(m[1]):null;}catch{return null;}}
function problemPageActive(){return !!selectedProblem&&currentProblemId()===selectedProblem.id&&!$('detail').hidden;}
function problemSnapshot(){return{hash:readRouteHash()||'#library',scroll:scrollY,page:problemPage,pageSize:catalogPageSize,shuffleSeed,filters:{...Object.fromEntries(problemFilterIds.map(id=>[id,$(id).value])),source:sourceFacet.values(),'tag-filter':tagFacet.values(),'status-filter':statusFacet.values(),'priority-filter':priorityFacet.values(),requireAllTags:tagFacet.requireAll},showTags:$('show-tags').checked,problemId:selectedProblem?.id};}
function openProblem(p,practiceScope=null){
 const path=problemPracticePath(p.id,practiceScope);if(location.pathname+location.search+location.hash===path){showProblemPage(p);return;}
 const origin={...problemSnapshot(),problemId:p.id};history.replaceState({...history.state,erdeneProblemReturn:origin},'');history.pushState({erdeneProblemOrigin:origin},'',path);window.dispatchEvent(new HashChangeEvent('hashchange'));
}
function resetHintView(){revealedHintCount=0;hiddenHints.clear();hintPanelOpen=false;}
function updatePracticeReturnLink(link,scope){
 link.hidden=!scope;
 if(!scope){link.removeAttribute('href');return;}
 link.setAttribute('href',groupHash(scope.groupId,'tasks',scope.setId));
 const name=siteText('Сангийн бодлогууд руу буцах','Back to set problems');
 link.setAttribute('aria-label',name);link.title=name;
}
function leaveProblem(){updatePracticeReturnLink($('problem-practice-back'),null);detailScoreSnapshot=null;resetHintView();detailStatusUI?.close();problemSolversUI?.reset();selectedProblem=null;hintRenderTurn++;problemEditorialUI?.clear();problemStatementUI?.clear();try{window.MathJax?.typesetClear?.([$ ('hint-list')]);}catch{}$('hint-list').replaceChildren();}
function syncProblemRoute(){
 const previous=previousProblemHash;previousProblemHash=readRouteHash();
 if(!/^#problem\//.test(readRouteHash())){
  leaveProblem();const back=history.state?.erdeneProblemReturn;if(/^#problem\//.test(previous)&&back&&back.hash===location.hash){
   if(location.hash==='#library'&&back.filters){shuffleSeed=Number.isInteger(back.shuffleSeed)?back.shuffleSeed:null;sourceFacet.setValues(back.filters.source);tagFacet.setValues(back.filters['tag-filter']);statusFacet.setValues(back.filters['status-filter']);priorityFacet.setValues(back.filters['priority-filter']);tagFacet.setRequireAll(back.filters.requireAllTags);for(const id of problemFilterIds){const value=back.filters[id];if(typeof value==='string'&&value.length<=1000)$(id).value=id==='problem-density'?normalizeCatalogView(value):value;}catalogQuery.reset();$('show-tags').checked=back.showTags===true;}
   requestAnimationFrame(()=>{
    if(location.hash!==back.hash)return;
    if(back.hash==='#library'&&back.filters)renderCatalog(Number.isInteger(back.page)?back.page:0,back.pageSize,back.problemId);
    const target=location.hash==='#library'?document.querySelector('#problems [data-problem-id="'+CSS.escape(back.problemId||'')+'"]'):null;
    if(target&&back.pageSize&&back.pageSize!==catalogPageSize)target.scrollIntoView({block:'center',behavior:'instant'});
    else window.scrollTo({top:Math.max(0,Number(back.scroll)||0),behavior:'instant'});
    target?.focus({preventScroll:true});
   });
  }return;
 }
 const id=currentProblemId(),p=data?.problems.find(p=>p.id===id)||data?.problems.find(p=>String(p.number)===id);
 if(p){showProblemPage(p);return;}
 const waiting=catalogLoading||catalogRefreshing;leaveProblem();$('problem-share').disabled=true;$('problem-admin-edit').hidden=true;delete $('detail-title').dataset.siteNoTranslate;$('detail-title').textContent=waiting?'Бодлого ачаалж байна…':'Бодлого олдсонгүй';$('detail-source').textContent='БОДЛОГЫН САН';$('detail-note').replaceChildren();$('problem-detail-body').hidden=true;$('problem-retry').hidden=waiting;$('problem-route-state').textContent=waiting?'Онлайн санг шалгаж байна…':'Энэ бодлого байхгүй эсвэл жагсаалтаас хасагдсан байж болно. ID-г шалгах эсвэл жагсаалт руу буцна уу.';
}
function renderProblemHeading(p){
  const title=$('detail-title'),level=priorityLevel(p),priority=siteText(
    {high:'Өндөр ач холбогдол',medium:'Дунд ач холбогдол',low:'Бага ач холбогдол'}[level],priorityLabel(p)
  );
  title.dataset.siteNoTranslate='';title.replaceChildren();
  if(level!=='low'){
    const star=el('span','problem-title-star is-'+level,level==='high'?'★':'☆');star.setAttribute('aria-hidden','true');
    title.append(star);
  }
  title.append(el('span','',p.title));
  const source=$('detail-source');source.dataset.siteNoTranslate='';
  source.textContent=[Number.isInteger(p.number)?'#'+p.number:null,p.source,p.ref||p.sourceId].filter(Boolean).join(' · ');
  const rated=p.ratingKind!=='unrated'&&Number.isFinite(p.rating);
  const origin=!rated?siteText('Үнэлгээгүй','Unrated'):p.ratingKind==='official'
    ?(p.source==='Codeforces'?siteText('CF албан rating','Official CF rating'):siteText('Албан үнэлгээ','Official rating'))
    :siteText(p.ratingConfidence==='rough'?'Урьдчилсан баримжаа үнэлгээ':'Баримжаа үнэлгээ',p.ratingConfidence==='rough'?'Preliminary estimate':'Estimated rating');
  const meta=$('detail-note');meta.dataset.siteNoTranslate='';
  const bits=[origin,priority,p.level==='Interactive'?'Interactive':null,p.source==='EGOI'?siteText('Дэд даалгавраас эхэл','Start with subtasks'):null].filter(Boolean).join(' · ');
  const rating=el('span','rating '+ratingClass(p),ratingLabel(p));rating.title=origin;
  meta.replaceChildren(rating,el('span','',bits));
}
function showProblemPage(p) {
  $('problem-share').disabled=false;
  const scope=problemPracticeScope(location.hash,location.search,location.pathname);
  const path=problemPracticePath(p.id,scope?.problemId===p.id?scope:null);
  if(location.pathname+location.search+location.hash!==path)history.replaceState(history.state,'',path);
  previousProblemHash=readRouteHash();
  const changed=selectedProblem?.id!==p.id;selectedProblem=p;
  if(changed){detailTagsShown=null;resetHintView();$('problem-share-message').textContent='';$('problem-share-url').hidden=true;}
  $('problem-detail-body').hidden=false;$('problem-route-state').textContent='';$('problem-retry').hidden=true;
  renderProblemHeading(p);
  $('problem-link').href=p.url;
  if(changed)$('notes').value=entry(p.id).notes;
  $('detail-feedback').textContent='';document.title=p.title+' — Erdene Club';
  renderDetail();
  if(changed){void loadSolvers();requestAnimationFrame(()=>$('detail-title').focus({preventScroll:true}));}
}
function openTagFilter(tag){
 tagFacet.setValues([tag]);
 history.pushState({},'','/#library');
 window.dispatchEvent(new HashChangeEvent('hashchange'));
 renderCatalog();tagFacet.focus();
}
function renderSubmissionActions(p,scope){
  const link=$('problem-link'),existing=$('submission-actions-2242');
  const active=!scope&&!p.archived&&p.source==='Original'&&p.id==='task-2242'&&p.ref==='ec-starter-001'&&
    location.pathname+location.search+location.hash==='/#problem/task-2242';
  if(!active){
    if(existing){existing.remove();link.hidden=false;}
    return;
  }
  if(existing?.lang===siteLanguage())return;
  existing?.remove();
  const actions=el('div'),notice=el('small'),panel=el('small');
  actions.id='submission-actions-2242';actions.lang=siteLanguage();actions.dataset.siteNoTranslate='';
  notice.id='submission-help-2242';
  notice.textContent=siteText('Бодолтыг зөвхөн Desktop шүүгчээр илгээнэ. Шүүгч холбогдоогүй, багц хараахан бэлэн болоогүй.',
    'Submitting requires the Desktop judge. The judge is not connected and the package is not ready yet.');
  panel.id='submission-info-2242';panel.setAttribute('role','status');panel.hidden=true;
  function button(label){
    const control=el('button','',label);control.type='button';actions.append(control);return control;
  }
  const mine=button(siteText('Миний илгээлтүүд','My Submissions'));
  const all=button(siteText('Бүх илгээлт','All Submissions'));
  for(const control of [mine,all]){
    control.setAttribute('aria-controls',panel.id);
    control.setAttribute('aria-expanded','false');
    control.onclick=()=>{
      const open=control.getAttribute('aria-expanded')!=='true';
      for(const item of [mine,all])item.setAttribute('aria-expanded',String(open&&item===control));
      panel.hidden=!open;
      panel.textContent=open?control.textContent+' · '+siteText('Илгээлтийн түүх хараахан холбогдоогүй.','Submission history is not connected yet.'):'';
    };
  }
  const submit=button(siteText('Бодолт илгээх','Submit Solution'));
  const download=button(siteText('Багц татах','Download judge package'));
  for(const control of [submit,download]){
    control.disabled=true;
    control.setAttribute('aria-describedby',notice.id);
  }
  actions.append(notice,panel);
  link.hidden=true;link.after(actions);
}
function renderDetail() {
  if(!selectedProblem)return;const parsedScope=problemPracticeScope(location.hash,location.search,location.pathname),scope=parsedScope?.problemId===selectedProblem.id?parsedScope:null;updatePracticeReturnLink($('problem-practice-back'),scope);problemEditorialUI?.render(selectedProblem,scope);problemStatementUI?.render(selectedProblem,scope);const p=selectedProblem,e=entry(p.id),imported=scope?null:importedSolve(p.id),status=imported?'solved':e.status,tagsVisible=detailTagVisibility(detailTagsShown,$('show-tags').checked,status);
  renderSubmissionActions(p,scope);
  renderDetailTopics({problem:p,tagsVisible,siteText,learning:learningUI,
    bookmarked:learningProgressStore?.get('bookmark',p.id).saved,filterTag:openTagFilter});
  const hintCount=hintTexts(p,'mn').length;$('hint-list').closest('.hints').hidden=priorityLevel(p)==='low'||!hintPanelOpen;$('problem-hints-button').hidden=priorityLevel(p)==='low'||!hintCount;$('problem-hints-button').setAttribute('aria-expanded',String(hintPanelOpen));$('problem-editorial-button').hidden=!p.hasEditorial&&!p.editorial;$('problem-admin-edit').hidden=!problemAdminAllowed;$('problem-admin-edit').href=problemStudioUrl(p.id);$('hint-language').closest('label').hidden=!hintCount;const detailStatus=$('problem-status'),locked=!!(imported&&e.status!=='solved');
  for(const option of detailStatus.options){
   const reminder=Object.hasOwn(problemIntentLabels,option.value);
   option.hidden=reminder&&!!scope;option.disabled=option.hidden||locked&&['new','trying'].includes(option.value);
   if(catalogStatusLabels[option.value])option.textContent=catalogStatusLabels[option.value]();
  }
  detailStatus.value=scope?status:choiceFor(p.id,status);detailStatus.disabled=loading;
  const currentStatus=detailStatus.value||'new', statusMark=$('detail-status-mark');
  statusMark.dataset.status=currentStatus;
  const statusIcon={new:'circle',trying:'clock',solved:'circle-check',later:'bookmark',retry:'rotate-cw',skipped:'x'}[currentStatus]||'circle';
  statusMark.replaceChildren(uiIcon(statusIcon,16));
  $('problem-progress-current').textContent=catalogStatusLabels[currentStatus]?.()||'';detailStatusUI?.render();
  const judgeStatus=$('problem-judge-status');judgeStatus.hidden=!imported;judgeStatus.textContent=imported?judges[imported.provider]+' · '+(imported.score>0?siteText('Шүүгчийн оноо: ','Judge score: ')+imported.score:siteText('Татсан бодолт (AC)','Imported solve (AC)')):'';renderDetailScore(p.id,e);$('notes').disabled=loading;$('save-note').disabled=loading;const hintTurn=++hintRenderTurn;try{window.MathJax?.typesetClear?.([$ ('hint-list')]);}catch{}const hintBody=el('div','hint-render-body');$('hint-list').replaceChildren(hintBody);
  hintTexts(p,hintLanguage).slice(0,revealedHintCount).forEach((hint,i)=>{const h=el('div','hint');const text=el('span');appendHintText(text,hint);h.append(el('b','','HINT '+(i+1)),text);hintBody.append(h);});
  const hintsVisible=!hiddenHints.has(p.id);
  $('hint-list').hidden=!hintsVisible;
  $('toggle-hints').hidden=!hintCount||revealedHintCount===0;
  $('toggle-hints').textContent=hintsVisible?'Hint-үүдийг нуух':'Нээсэн hint-үүдийг харуулах';
  $('toggle-hints').setAttribute('aria-expanded',String(hintsVisible&&revealedHintCount>0));
  $('next-hint').hidden=revealedHintCount>=hintCount;$('next-hint').textContent='Дараагийн hint нээх';$('reflection').hidden=status!=='solved';$('lesson').textContent=status==='solved'?(siteLanguage()==='en'&&/\p{Script=Cyrillic}/u.test(p.lesson||'')?'A post-solve note is not available in English yet.':p.lesson||''):'';$('lesson').hidden=!$('lesson').textContent;
  $('editorial-link').hidden=!p.editorialUrl;if(p.editorialUrl)$('editorial-link').href=p.editorialUrl;
  if(hintCount&&revealedHintCount>0&&hintsVisible){const id=p.id,language=hintLanguage,target=hintBody;void typeset([target],undefined,()=>hintTurn===hintRenderTurn&&selectedProblem?.id===id&&hintLanguage===language&&problemPageActive()&&priorityLevel(selectedProblem)!=='low'&&target.isConnected).catch(()=>{if(hintTurn===hintRenderTurn)$('detail-feedback').textContent='Томъёог одоогоор дүрсэлж чадсангүй; эх бичвэр хэвээр байна.';});}

}
async function switchUser(next) {
  if(user?.id===next?.id)return;
  scoreTarget=null;$('progress-score-dialog').close();notice('');
  const turn=++epoch;user=next;adminProfileUI?.accountChanged();username=null;myProfile=null;if(avatarPreviewUrl){URL.revokeObjectURL(avatarPreviewUrl);avatarPreviewUrl=null;}for(const id of ['full-name','first-name','last-name','school','avatar-file','account-bio'])$(id).value='';$('legacy-name-note').textContent='';$('remove-avatar').checked=false;renderOwnAvatar();profileLoading=false;profileSaving=false;$('username').value='';$('profile-feedback').textContent='';loading=!!user;resetHintView();problemStatementUI?.clear();problemEditorialUI?.clear();readLocal();void externalProgress?.accountChanged();void learningProgressStore?.accountChanged();render();updateAccount();if(selectedProblem){$('notes').value=entry(selectedProblem.id).notes;renderDetail();void loadSolvers();}
  if(user) {
    void loadProfile();
    try {
      const uid=user.id,remote={},pageSize=500;
      for(let start=0;;start+=pageSize){
        const {data:rows,error}=await client.from('progress').select('problem_id,status,notes,score,max_score')
          .eq('user_id',uid).order('problem_id').range(start,start+pageSize-1);
        if(error)throw error;if(turn!==epoch)return;
        if(!Array.isArray(rows))throw Error(siteText('Онооны өгөгдөл дутуу ирлээ.','The progress response was incomplete.'));
        for(const row of rows)if(validProgressId(row.problem_id))remote[row.problem_id]=cleanProgress(row,row.problem_id);
        if(rows.length<pageSize)break;
      }
      state={...remote,...dirty};persist();
    } catch(error) {if(turn===epoch)notice('Онлайн progress ачаалагдсангүй. Энэ төхөөрөмжийн хуулбарыг ашиглаж байна: '+error.message);}
    finally {if(turn===epoch){loading=false;render();if(selectedProblem){$('notes').value=entry(selectedProblem.id).notes;renderDetail();}void sync();}}
  } else {notice('Зочин горим. Progress энэ browser-т хадгалагдана.');}
}
async function sync() {
  if(!user || !client || loading)return;
  if(syncing){syncAgain=true;return;}if(!Object.keys(dirty).length)return;
  syncing=true;let done;progressSyncDone=new Promise(resolve=>{done=resolve;});
  const turn=epoch,uid=user.id, batch={...dirty},activityBatch={...activityPending};notice('Онлайнаар хадгалж байна…');
  try {
    const pending=progressRows(uid,batch,activityBatch);
    for(let offset=0;offset<pending.length;offset+=2000){
      const {error}=await client.rpc('save_scored_progress',{p_rows:pending.slice(offset,offset+2000)});
      if(error)throw error;if(turn!==epoch)return;
    }
    for(const id of Object.keys(batch)){if(dirty[id]===batch[id])delete dirty[id];if(activityPending[id]===activityBatch[id])delete activityPending[id];}persist();notice(Object.keys(dirty).length?'Өөрчлөлтийг хадгалж байна…':'Онлайн progress хадгалагдлаа.');
    if(problemPageActive() && batch[selectedProblem?.id])void loadSolvers();learningUI?.profileUpdated();
  } catch(error) {if(turn===epoch)notice('Онлайн хадгалалт амжилтгүй. Browser-т хадгалсан; дахин оролдох боломжтой. '+error.message);}
  finally {syncing=false;done();updateAccount();if(syncAgain){syncAgain=false;void sync();}}
}
async function flushPracticeProgress(){
  const turn=epoch;
  if(!syncing&&Object.keys(dirty).length)await sync();
  while(syncing&&epoch===turn)await progressSyncDone;
}
function renderOwnAvatar() {
  const url=avatarPreviewUrl||avatarUrl(client,myProfile);$('own-avatar').hidden=!url;if(url)$('own-avatar').src=url;else $('own-avatar').removeAttribute('src');$('own-avatar-fallback').hidden=!!url;$('own-avatar-fallback').textContent=((myProfile?.full_name||myProfile?.username||'?')[0]||'?').toUpperCase();
}
function setAccountMenu(open,restoreFocus=false) {
  const button=$('account');
  $('account-menu').hidden=!open;
  if(user)button.setAttribute('aria-expanded',String(open));
  $('account-menu-feedback').textContent='';
  if(restoreFocus)button.focus({preventScroll:true});
}
function renderAccountBadge() {
  const button=$('account'),image=$('account-avatar'),fallback=$('account-avatar-fallback'),
   initial=$('account-avatar-initial'),icon=$('account-avatar-icon'),label=$('account-label');
  const profile=user&&myProfile?.user_id===user.id?myProfile:null;
  const letter=Array.from((profile?.full_name||profile?.username||'').trim())[0]?.toUpperCase()||'';
  const url=avatarUrl(client,profile),signin=siteText('Нэвтрэх','Sign in');
  const name=siteText('Профайлын цэс','Profile menu')+(profile?.username?' (@'+profile.username+')':'');
  button.classList.toggle('account-with-avatar',!!user);
  button.setAttribute('aria-label',user?name:signin);
  button.title=user?name:signin;
  if(user){
    button.removeAttribute('aria-haspopup');
    button.setAttribute('aria-controls','account-menu');
    button.setAttribute('aria-expanded',String(!$('account-menu').hidden));
  }else{
    setAccountMenu(false);
    button.setAttribute('aria-haspopup','dialog');
    button.removeAttribute('aria-controls');
    button.removeAttribute('aria-expanded');
  }
  $('account-view-profile').setAttribute('href',profileHash(profile?.username)||'#profile');
  $('account-view-profile').lastElementChild.textContent=siteText('Миний профайл','My profile');
  $('account-edit-profile').lastElementChild.textContent=siteText('Профайл засах','Edit profile');
  $('account-menu-settings').lastElementChild.textContent=siteText('Тохиргоо','Settings');
  $('account-menu-signout').lastElementChild.textContent=siteText('Гарах','Sign out');
  label.textContent=signin;label.hidden=!!user;
  initial.textContent=letter;initial.hidden=!letter;icon.toggleAttribute('hidden',!!letter);
  if(!url)image.removeAttribute('src');
  else if(image.getAttribute('src')!==url){image.removeAttribute('data-failed-url');image.setAttribute('src',url);}
  image.hidden=!url||image.dataset.failedUrl===url;
  fallback.hidden=!user||!image.hidden;
}
function discardAccountEdits(){
  if(!myProfile||profileSaving)return;
  for(const [id,key] of [['first-name','first_name'],['last-name','last_name'],['full-name','full_name'],['school','school'],['username','username'],['account-bio','bio']])$(id).value=myProfile[key]||'';
  if(!myProfile.username)$('username').value=signupUsernameFor(user?.id);
  $('avatar-file').value='';$('remove-avatar').checked=false;
  if(avatarPreviewUrl){URL.revokeObjectURL(avatarPreviewUrl);avatarPreviewUrl=null;}
  renderOwnAvatar();$('profile-feedback').textContent='';
}
function openAccountDialog(tab){updateAccount();accountUI.open(tab);}
function updateAccount() {
  social?.accountChanged();adminProfileUI?.accountChanged();adminUI?.accountChanged();tutorialUI?.accountChanged();groupUI?.accountChanged();learningUI?.accountChanged();
  for(const id of ['full-name','first-name','last-name','school','avatar-file','remove-avatar','account-bio','account-file-open'])$(id).disabled=profileLoading||profileSaving||!myProfile;
  $('reload-profile').hidden=!user||!!myProfile;$('reload-profile').disabled=profileLoading;
  renderAccountBadge();
  $('signout').hidden=!user;$('retry-sync').hidden=!user||!Object.keys(dirty).length;
  $('profile-form').hidden=!client||!user;$('save-username').disabled=profileLoading||profileSaving||!myProfile;$('username').disabled=profileLoading||profileSaving||!myProfile;
  $('current-username').textContent=username?'':'Username-ээ тохируулсны дараа бодсон хүмүүсийн жагсаалтад гарна.';
  $('save-username').dataset.saving=String(profileSaving);
  $('remove-avatar').closest('label').hidden=!myProfile?.avatar_path&&!$('avatar-file').files?.length;
  $('auth-info').textContent=client?siteText('Зочны ахиц автоматаар шилжихгүй. Ахицаа татаж аваад нэвтэрсний дараа сэргээж болно.','Guest progress does not transfer automatically. Export it now, then restore it after signing in.'):siteText('Бүртгэл одоогоор боломжгүй. Ахицаа энэ төхөөрөмж дээр хадгалах эсвэл файл болгож татаж болно.','Accounts are unavailable right now. Your progress stays on this device and can be exported.');
  accountUI?.render();
}
async function loadProfile() {
  const turn=epoch, uid=user?.id;if(!client||!uid)return;
  profileLoading=true;updateAccount();
  try {const profile=await ownProfile(client,uid);if(turn!==epoch)return;myProfile=profile;username=myProfile.username;if(username)clearSignupUsername(uid);const proposed=username?'':signupUsernameFor(uid);$('username').value=username||proposed;if(proposed)$('profile-feedback').textContent=siteText('Санал болгосон нэрээ шалгаад хадгална уу.','Review your suggested username and save to claim it.');$('full-name').value=myProfile.full_name||'';$('first-name').value=myProfile.first_name||'';$('last-name').value=myProfile.last_name||'';$('legacy-name-note').textContent=!myProfile.first_name&&!myProfile.last_name&&myProfile.full_name?'Өмнө хадгалсан овог нэр: '+myProfile.full_name+'. Excel тайланд овог, нэрээ тусад нь гаргахын тулд дээрх хоёр талбарыг бөглөөрэй.':'';$('school').value=myProfile.school||'';$('account-bio').value=myProfile.bio||'';renderOwnAvatar();}
  catch(error){if(turn===epoch)$('profile-feedback').textContent=accountError(error);}
  finally {if(turn===epoch){profileLoading=false;updateAccount();}}
}
async function saveProfile(event) {
  event.preventDefault();if(!user||!client||!myProfile||profileLoading||profileSaving||!$('profile-form').reportValidity())return;
  const turn=epoch, uid=user.id;profileSaving=true;updateAccount();$('profile-feedback').textContent='Profile хадгалж байна…';
  let profileSaved=false;const previousUsername=myProfile.username;
  const bio=$('account-bio').value.trim();
  try {
    const previousBio=myProfile.bio||'';
    const saved=await saveOwnProfile(client,uid,{username:$('username').value,full_name:(myProfile.first_name||myProfile.last_name)?'':$('full-name').value,first_name:$('first-name').value,last_name:$('last-name').value,school:$('school').value,avatar_path:$('remove-avatar').checked?null:myProfile?.avatar_path},$('remove-avatar').checked?null:$('avatar-file').files?.[0],myProfile?.avatar_path);
    if(turn!==epoch)return;myProfile={...saved,bio:previousBio};profileSaved=true;clearSignupUsername(uid);
    username=saved.username;$('username').value=username;$('full-name').value=saved.full_name;$('legacy-name-note').textContent='';$('avatar-file').value='';$('remove-avatar').checked=false;
    if(avatarPreviewUrl){URL.revokeObjectURL(avatarPreviewUrl);avatarPreviewUrl=null;}renderOwnAvatar();
    // Keep the existing owner-scoped Bio write separate from profile/avatar upserts.
    if(bio!==previousBio){
      const {error}=await client.from('profiles').update({bio}).eq('user_id',uid);
      if(turn!==epoch)return;if(error)throw error;
      myProfile.bio=bio;$('account-bio').value=bio;
    }
    $('profile-feedback').textContent=siteText('Профайл хадгалагдлаа.','Profile saved.');
  } catch(error){if(turn===epoch)$('profile-feedback').textContent=profileSaved?siteText('Профайл хадгалагдсан. Танилцуулгыг хадгалж чадсангүй. Дахин оролдоно уу.','Profile saved, but the bio could not be saved. Try again.'):accountError(error);}
  finally {if(turn===epoch){profileSaving=false;updateAccount();if(profileSaved){social?.connected();groupUI?.connected();learningUI?.profileUpdated(previousUsername);}}}
}
function loadSolvers(){return problemSolversUI?.load();}
async function authAction(signup) {
  if(authBusy||!client||!accountUI.validate())return;
  const proposed=signup?accountUI.signupUsername():'';
  if((signup&&!proposed)||!$('auth-form').reportValidity())return;
  authBusy=true;accountUI.busy(true);$('auth-feedback').textContent='Түр хүлээнэ үү…';
  try {
    const entry=$('email').value.trim(),password=$('password').value;
    const emailCheck=document.createElement('input');
    emailCheck.type='email';emailCheck.required=true;emailCheck.value=entry;
    let result;
    if (emailCheck.checkValidity()) {
      const credentials={email:entry,password};
      result=signup?await client.auth.signUp({...credentials,options:{emailRedirectTo:location.origin+'/'}}):await client.auth.signInWithPassword(credentials);
    } else {
      if (signup) throw Error(siteText('Бүртгүүлэхийн тулд имэйл хаягаа оруулна уу.','Enter your email address to create an account.'));
      const handle=entry.replace(/^@/,'').toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(handle)) throw Error(siteText('Имэйл хаяг эсвэл username-ээ зөв оруулна уу.','Enter a valid email address or username.'));
      const {data,error}=await client.functions.invoke('username-sign-in',{body:{username:handle,password}});
      if (error||!data?.access_token||!data?.refresh_token) {
        const status=error?.context?.status;
        throw Error(status===429?siteText('Хэт олон оролдлого хийсэн байна. Түр хүлээгээд дахин оролдоно уу.','Too many attempts. Wait a moment and try again.'):status===400||status===401?siteText('Username эсвэл нууц үг буруу байна.','Incorrect username or password.'):siteText('Username-аар нэвтрэх боломж түр алга. Имэйлээрээ нэвтэрч үзээрэй.','Username sign-in is temporarily unavailable. Try signing in with your email.'));
      }
      result=await client.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
    }
    if(result.error)throw result.error;
    const suggested=signup&&rememberSignupUsername(result.data.user?.id,proposed);
    const session=result.data.session;
    // An existing address can return an obfuscated user, not a successful signup.
    const newEmailAccount=signup&&!!result.data.user?.id&&result.data.user.identities?.length>0;
    if(session?.user||newEmailAccount)offerBrowserPasswordSave(entry,password);
    if(session)accountUI.finishSignIn();
    else{
      if(!newEmailAccount)accountUI.clearSecrets();
      if(signup)accountUI.awaitEmailConfirmation();
    }
    accountUI.clearSecrets();
    const baseMessage=result.data.session?siteText('Амжилттай нэвтэрлээ.','Signed in.'):siteText('Баталгаажуулах email дээрх холбоос дээр дарна уу.','Open the confirmation link in your email.');
    $('auth-feedback').textContent=baseMessage+(suggested?' '+siteText('Имэйлээ баталгаажуулсны дараа хэрэглэгчийн нэрээ Профайл хэсгээс хадгална уу.','After confirming your email, save your username in Profile.'):signup?' '+siteText('Хэрэглэгчийн нэрээ Профайл хэсгээс хадгална уу.','Save your username in Profile.'):'' );
    await switchUser(session?.user || null);
  } catch(error){$('auth-feedback').textContent=error.message;}finally{authBusy=false;accountUI.busy(false);}
}
function populateSources(){
  const sources=getSources((problemStudioWindow?adminUI?.rows():null)||data.problems,data.sources||[]),adminSelect=$('admin-source'),chosen=adminSelect.value;
  sourceFacet.setOptions(sources);adminSelect.replaceChildren();
  for(const source of sources){const option=el('option','',source);option.value=source;adminSelect.append(option);}
  adminSelect.value=sources.includes(chosen)?chosen:'Codeforces';adminUI?.sourcesChanged();
}
function populateTags(){tagFacet.setOptions(getTags((problemStudioWindow?adminUI?.rows():null)||data.problems));}
function catalogStatus(message=''){
 const status=$('catalog-sync-status');status.textContent=message;status.hidden=!message;
}
async function refreshCatalog(){
 const source=client,request=++catalogRequest,isCurrent=()=>request===catalogRequest&&client===source;
 if(!source){catalogLoading=false;catalogRefreshing=false;render();catalogStatus(siteText('Бодлогын сангийн онлайн холболт алга.','The online catalog is unavailable.'));return false;}
 catalogRefreshing=true;catalogLoading=!data.problems.length;$('refresh-catalog').disabled=true;catalogStatus();
 const cold=catalogLoading;let updated=false;
 try{
  let pending=source.rpc('get_catalog',{});
  if(pending?.abortSignal&&globalThis.AbortSignal?.timeout)pending=pending.abortSignal(AbortSignal.timeout(18000));
  const response=await pending;
  if(!isCurrent())return false;
  if(response.error)throw response.error;
  const document=parseCatalog(response.data);
  data.problems=document.problems;data.sources=document.sources||[];catalogFresh=true;updated=true;
  for(const id of document.knownIds)catalogIds.add(id);
  try{localStorage.setItem('think-cp:online-catalog',JSON.stringify(document));}catch{}
  populateTags();populateSources();return true;
 }catch{
  // A failed background refresh is silent while an existing catalog is usable.
  if(isCurrent()&&!data.problems.length)catalogStatus(siteText('Бодлогын сан ачаалагдсангүй. Дахин оролдоно уу.','Could not load the catalog. Please retry.'));
  return false;
 }finally{
  if(isCurrent()){
   catalogLoading=false;catalogRefreshing=false;$('refresh-catalog').disabled=false;
   if(cold||updated)render();
   syncProblemRoute();
  }
 }
}
async function init() {
  catalogQuery=bindCatalogQuery($('search'),renderCatalog);
  sourceFacet=createCatalogFacet($('source'),'source',renderCatalog,siteText);tagFacet=createCatalogFacet($('tag-filter'),'tag',renderCatalog,siteText);
  statusFacet=createCatalogFacet($('status-filter'),'status',renderCatalog,siteText,problemStudioWindow?{}:problemIntentLabels);priorityFacet=createCatalogFacet($('priority-filter'),'priority',renderCatalog,siteText);
  if(!problemStudioWindow)setupCatalogResponsive({siteText,onSiteLanguage});
  const densityControl=$('problem-density');
  catalogListTags=createCatalogListTags({siteText,el,icon:uiIcon});
  catalogStatusMenu=createCatalogStatusMenu({el,icon:uiIcon,siteText,labels:catalogStatusLabels});
  try{densityControl.value=normalizeCatalogView(localStorage.getItem(problemStudioWindow?'erdene:studio-problem-density':'erdene:problem-density')||(problemStudioWindow?'compact':''));}catch{}
  for(const button of document.querySelectorAll('[data-catalog-view]')){
    button.onclick=()=>{if(densityControl.value!==button.dataset.catalogView){densityControl.value=button.dataset.catalogView;densityControl.onchange();}};
  }
  densityControl.onchange=()=>{try{localStorage.setItem(problemStudioWindow?'erdene:studio-problem-density':'erdene:problem-density',densityControl.value);}catch{}renderCatalogKeepingAnchor(true);};
  data={problems:[],sources:[]};catalogLoading=configured;catalogFresh=!configured;loading=configured;
  // Configured clients use the authoritative catalog, without first downloading
  // a seed that cannot be used until that request completes.
  if(!configured){const response=await fetch('./problems.json?v=16',{cache:'no-store'});if(!response.ok)throw new Error('Бодлогын санг ачаалж чадсангүй.');data=await response.json();data.problems=data.problems.map(p=>({...p,url:canonicalProblemUrl(p.url)}));}
  catalogIds=new Set(data.problems.map(p=>p.id));
  try{const cached=parseCatalog(JSON.parse(localStorage.getItem('think-cp:online-catalog')||'null'));data.problems=cached.problems;data.sources=cached.sources||[];for(const id of cached.knownIds)catalogIds.add(id);if(cached.problems.length)catalogLoading=false;}catch{}
  let bookmarkState='',bookmarkRender=false;
  learningProgressStore=createLearningStore({client:()=>client,user:()=>user,message:text=>{if($('learning-save-status'))$('learning-save-status').textContent=text;if($('learning-retry-save'))$('learning-retry-save').hidden=!user;}},()=>{
   learningUI?.storeChanged();
   const current=JSON.stringify(learningProgressStore.all('bookmark'));
   if(current===bookmarkState)return;
   bookmarkState=current;
   if(bookmarkRender)return;bookmarkRender=true;
   queueMicrotask(()=>{
    bookmarkRender=false;
    const id=document.activeElement?.matches('.catalog-status-trigger')?document.activeElement.dataset.problemId:null;
    if(!problemStudioWindow){
     renderCatalog();
     if(id)$('problems').querySelector('.catalog-status-trigger[data-problem-id="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});
     if(problemPageActive())renderDetail();
    }
   });
  });void learningProgressStore.accountChanged();
  const authForm=$('auth-form');
  accountUI=setupAccountUI({siteText,onSiteLanguage,user:()=>user,online:()=>!!client,savedUsername:()=>username,discardProfile:discardAccountEdits});
  externalProgress=setupExternalProgress({root:$('external-judge-progress'),client:()=>client,user:()=>user,problems:()=>data.problems,catalogReady:()=>catalogFresh&&data.problems.length>0,siteText,changed:()=>{render();if(problemPageActive())renderDetail();},leaderboardChanged:()=>{if(location.hash==='#community')social?.connected();}});
  readLocal();render();updateAccount();
  populateTags();populateSources();
  $('hint-language').value=hintLanguage;
  $('hint-language').onchange=()=>{hintLanguage=$('hint-language').value;renderDetail();};
  $('hint-language')?.closest('label')?.classList.add('internal-edition-selector');
  onSiteLanguage(next=>{statusFacet.refreshLabels();priorityFacet.refreshLabels();hintLanguage=next;$('hint-language').value=next;renderCatalog();renderOlympiadRoute();renderCsesRoute();social?.refreshOwnTotal();externalProgress?.render();if(selectedProblem&&problemPageActive())renderDetail();});
  $('refresh-catalog').onclick=()=>void refreshCatalog();
  try {const prefs=JSON.parse(localStorage.getItem('think-cp:catalog-preferences')||'{}');$('show-tags').checked=prefs.showTags===true;if(['rating-asc','rating-desc','priority','title','number-asc'].includes(prefs.sort))$('sort').value=prefs.sort;}catch{}
  const savePreferences=()=>{if(problemStudioWindow)return;try{localStorage.setItem('think-cp:catalog-preferences',JSON.stringify({showTags:$('show-tags').checked,sort:$('sort').value}));}catch{}};
  savePreferences(); // Discard obsolete priority-only preference keys; explicit level filtering stays visible.
  for(const id of ['min-rating','max-rating'])$(id).addEventListener('input',renderCatalog);
  for(const [id,delta] of [['problem-prev',-1],['problem-next',1]])$(id).onclick=()=>{problemPage+=delta;renderCatalog();$('library').scrollIntoView({block:'start'});};
  $('sort').addEventListener('change',()=>{shuffleSeed=null;savePreferences();renderCatalog();});
  $('show-tags').addEventListener('change',()=>{detailTagsShown=null;savePreferences();renderCatalog();if(selectedProblem)renderDetail();});
  $('reveal-detail-tags').onclick=()=>{detailTagsShown=$('reveal-detail-tags').getAttribute('aria-expanded')!=='true';renderDetail();};
  const updateCatalogActions=()=>{
    document.querySelector('#catalog-filter-panel > summary > span').textContent=siteText('Шүүлтүүр','Filters');
    for(const [id,mn,en] of [['shuffle-catalog','Санамсаргүй эрэмбэлэх','Shuffle results'],['reset-filters','Шүүлтүүр арилгах','Clear filters']]){
      const button=$(id);button.title=siteText(mn,en);button.setAttribute('aria-label',button.title);
    }
  };
  updateCatalogActions();onSiteLanguage(updateCatalogActions);
  $('shuffle-catalog').onclick=()=>{shuffleSeed=crypto.getRandomValues(new Uint32Array(1))[0];problemPage=0;renderCatalog();};
  $('reset-filters').onclick=()=>{shuffleSeed=null;sourceFacet.reset();tagFacet.reset();statusFacet.reset();priorityFacet.reset();for(const id of ['search','min-rating','max-rating'])$(id).value='';catalogQuery.reset();$('sort').value='rating-asc';savePreferences();renderCatalog();};
  render();
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
  const updateProblemIconLabels=()=>{
    for(const [id,mn,en] of [
      ['problem-hints-button','Hint харах','Show hints'],
      ['problem-solvers-button','Бодсон хүмүүс','View solvers'],
      ['problem-editorial-button','Editorial харах','Read editorial'],
      ['problem-share','Холбоос хуулах','Copy link']
    ]) {
      const button=$(id);
      button.title=siteText(mn,en);
      button.setAttribute('aria-label',button.title);
    }
  };
  updateProblemIconLabels();onSiteLanguage(updateProblemIconLabels);
  const railMedia=matchMedia('(max-width:800px)');
  const railCards=[$('problem-progress-card'),$('problem-notes-card')];
  const railPreferences={wide:[true,true],narrow:[false,false]};
  let railMode;
  function fitProblemRail(){
    if(railMode)railPreferences[railMode]=railCards.map(card=>card.open);
    railMode=railMedia.matches?'narrow':'wide';
    railCards.forEach((card,i)=>{card.open=railPreferences[railMode][i];});
  }
  fitProblemRail();railMedia.addEventListener('change',fitProblemRail);
  const updateProblemLabels=()=>{
    $('detail-library-link').textContent=siteText('Бодлогууд','Problems');
    $('problem-progress-heading').textContent=siteText('Миний ахиц','My progress');
    if(selectedProblem)renderProblemHeading(selectedProblem);
    $('save-note').replaceChildren(uiIcon('check',16),siteText('Тэмдэглэл хадгалах','Save note'));
    $('problem-more-label').textContent=siteText('Бусад үйлдэл','More actions');
    $('problem-score-label').textContent=siteText('Хэсэгчилсэн оноо','Partial score');
    $('problem-link-label').textContent=siteText('Эх бодлого руу орох','Open original problem');
    $('problem-score-save').replaceChildren(uiIcon('check',16),siteText('Оноо хадгалах','Save score'));
    $('problem-score-clear').replaceChildren(uiIcon('x',16),siteText('Арилгах','Clear score'));
  };
  updateProblemLabels();onSiteLanguage(updateProblemLabels);
  $('problem-retry').onclick=()=>location.reload();
  $('problem-hints-button').onclick=()=>{if(!selectedProblem||priorityLevel(selectedProblem)==='low')return;hintPanelOpen=!hintPanelOpen;renderDetail();if(hintPanelOpen){$('problem-hints-panel').scrollIntoView({block:'start'});$('problem-hints-panel').focus({preventScroll:true});}};
  problemSolversUI=setupProblemSolvers({
    slot:$('problem-solvers-slot'),shortcut:$('problem-solvers-button'),
    context:()=>problemPageActive()?{id:selectedProblem.id,key:JSON.stringify([epoch,selectedProblem.id,location.pathname,location.search,location.hash])}:null,
    client:()=>client,ownUsername:()=>username,profileHref:profileHash,
    openProfile:name=>void social?.byUsername(name)
  });
  $('problem-editorial-button').onclick=()=>{const details=$('problem-editorial').querySelector('details');if(details){details.open=true;details.scrollIntoView({block:'start'});details.querySelector('summary').focus({preventScroll:true});}};

  window.addEventListener('erdene-admin',e=>{problemAdminAllowed=e.detail===true;$('problem-admin-edit').hidden=!problemAdminAllowed;});
  $('problem-share').onclick=async()=>{if(!selectedProblem)return;const scope=problemPracticeScope(location.hash,location.search,location.pathname);const url=new URL(problemPracticePath(selectedProblem.id,scope?.problemId===selectedProblem.id?scope:null),location.origin).href;try{await navigator.clipboard.writeText(url);$('problem-share-message').textContent='Бодлогын холбоос хуулагдлаа.';}catch{$('problem-share-url').hidden=false;$('problem-share-url').value=url;$('problem-share-url').select();$('problem-share-message').textContent='Холбоосыг сонгон хуулна уу.';}};
  window.addEventListener('popstate',syncProblemRoute);
  window.addEventListener('hashchange',syncProblemRoute);
  window.addEventListener('hashchange',renderOlympiadRoute);
  window.addEventListener('hashchange',renderCsesRoute);
  window.addEventListener('popstate',renderCsesRoute);
  $('account-avatar').addEventListener('error',event=>{
    const img=event.currentTarget;
    if(img.getAttribute('src'))img.dataset.failedUrl=img.getAttribute('src');
    renderAccountBadge();
  });
  function labelHomeActions(){
    $('home-lessons-heading').textContent=siteText('Алгоритмын хичээл','Algorithm tutorials');
    $('home-tutorials-label').textContent=siteText('Хичээл','Tutorials');
    $('home-cms-link-label').textContent=siteText('Тэмцээнүүд','Contests');
    $('home-cms-account-note').textContent=siteText('CMS тусдаа бүртгэлтэй.','The CMS uses a separate account.');
    $('home-intro-label').textContent=siteText('Тэмцээний бодлого, өгөгдлийн бүтэц, алгоритмын хичээл болон сургалтын тэмдэглэл.','Competitive programming problems, DSA lessons, and study notes.');
  }
  labelHomeActions();onSiteLanguage(labelHomeActions);
  const labelAdminHome=()=>{
   $('public-admin-title').textContent=siteText('Админ удирдлага','Administration');
   $('public-admin-intro').textContent=siteText('Удирдах хэсгээ сонгоно уу.','Choose an area to manage.');
   for(const text of $('admin').querySelectorAll('[data-admin-en]')){
    text.textContent=siteText(text.dataset.adminMn,text.dataset.adminEn);
   }
  };
  labelAdminHome();onSiteLanguage(labelAdminHome);
  onSiteLanguage(renderAccountBadge);
  $('account').onclick=()=>{
    if(!user){openAccountDialog();return;}
    const open=$('account-menu').hidden;
    setAccountMenu(open);
  };
  $('account-edit-profile').onclick=()=>{setAccountMenu(false,true);openAccountDialog('profile');};
  $('account-menu-settings').onclick=()=>{setAccountMenu(false,true);openAccountDialog('settings');};
  $('account-view-profile').onclick=()=>setAccountMenu(false,true);
  const dismissAccountMenu=event=>{
    if(!$('account-menu').hidden&&!$('account-nav').contains(event.target))setAccountMenu(false);
  };
  document.addEventListener('pointerdown',dismissAccountMenu);
  document.addEventListener('focusin',dismissAccountMenu);
  window.addEventListener('hashchange',()=>{if(!$('account-menu').hidden)setAccountMenu(false);});
  $('account-nav').addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!$('account-menu').hidden){event.preventDefault();setAccountMenu(false,true);}
  });
  groupUI=setupGroups({client:()=>client,user:()=>user,problems:()=>data.problems,progress:()=>state,pickerProgress:visibleProgress,personalStatus:choiceFor,openProblem,onPracticeScore:reflectPracticeScore,flushPracticeProgress,openAccount:openAccountDialog});
  problemStatementUI=setupProblemStatement($('problem-statement'),{client:()=>client,user:()=>user,active:id=>selectedProblem?.id===id&&problemPageActive()});
  problemEditorialUI=setupProblemEditorial($('problem-editorial'),{client:()=>client,user:()=>user,active:id=>selectedProblem?.id===id&&problemPageActive()});
  social=setupSocial({client:()=>client,user:()=>user,problems:()=>data.problems,openProblem,viewProfile:id=>{if(learningUI)location.hash='#profile/'+id;else void social?.openProfile(id);},openAccount:openAccountDialog,notice});
  adminUI=setupAdmin({progress:visibleProgress,personalStatus:choiceFor,client:()=>client,user:()=>user,refreshCatalog,filterChanged:()=>{populateTags();sourceFacet.setOptions(getSources(adminUI?.rows()||[],data.sources||[]));renderCatalog();},sources:()=>getSources(data.problems,data.sources||[])});
  adminProfileUI=setupAdminProfiles($('admin-users'),{client:()=>client,user:()=>user,navigation:allowed=>{$('admin-users-link').hidden=!allowed;},saved:profile=>{if(profile.user_id===user?.id)void loadProfile();social?.connected();}});
  let studyStarted=false;
  function startStudy(){if(studyStarted)return;studyStarted=true;
  tutorialUI=setupTutorials({requiresOnline:configured,problems:()=>data.problems,progress:()=>state,pickerProgress:visibleProgress,personalStatus:choiceFor,client:()=>client,user:()=>user,learning:()=>learningUI});
  if(client)void tutorialUI.connected();
  void setupLearning({learningStore:learningProgressStore,isAdmin:()=>problemAdminAllowed,client:()=>client,user:()=>user,profile:()=>myProfile,problems:()=>data.problems,progress:()=>state,profileProgress:visibleProgress,openProblem,refreshCatalog,redraw:render,refreshDetail:renderDetail,refreshTutorialLibrary:()=>tutorialUI?.refreshStatus(),openAccount:openAccountDialog,bioUpdated(value){if(myProfile)myProfile.bio=value;if(!$('auth').open)$('account-bio').value=value;}}).then(ui=>{learningUI=ui;learningUI.accountChanged();tutorialUI.refreshLearning();render();if(selectedProblem)renderDetail();}).catch(()=>{for(const id of ['learning-profile-body','study-plan-body','learning-admin-body'])$(id).textContent='Сургалтын хэсэг түр ачаалсангүй. Хуудсаа дахин ачаална уу.';});
  }
  const studyRoute=()=>/^#(?:tutorial|plan|profile|learning-admin)/.test(location.hash)||location.hash==='#admin-tutorials';
  if(!configured||studyRoute())startStudy();window.addEventListener('hashchange',()=>{if(studyRoute())startStudy();});
  const resizeCatalog=()=>{
    if($('problems').getBoundingClientRect().width<=0)return;
    const columns=updateMinimalColumns();
    if($('problem-density').value==='minimalist'&&catalogPageSize!==columns*PROBLEMS_PER_COLUMN)renderCatalogKeepingAnchor();
  };
  if(typeof ResizeObserver==='function')new ResizeObserver(resizeCatalog).observe($('problems'));else window.addEventListener('resize',resizeCatalog);
  render();
  $('avatar-file').onchange=()=>{if(avatarPreviewUrl)URL.revokeObjectURL(avatarPreviewUrl);avatarPreviewUrl=null;const file=$('avatar-file').files?.[0];if(file){avatarPreviewUrl=URL.createObjectURL(file);$('remove-avatar').checked=false;}renderOwnAvatar();$('remove-avatar').closest('label').hidden=!myProfile?.avatar_path&&!file;};
  $('remove-avatar').onchange=()=>{if($('remove-avatar').checked){$('avatar-file').value='';if(avatarPreviewUrl)URL.revokeObjectURL(avatarPreviewUrl);avatarPreviewUrl=null;$('own-avatar').hidden=true;$('own-avatar-fallback').hidden=false;}else renderOwnAvatar();};
  $('profile-form').onsubmit=event=>void saveProfile(event);
  $('reload-profile').onclick=()=>void loadProfile();
  for(const value of Object.keys(problemIntentLabels)){
   const option=el('option','',catalogStatusLabels[value]());option.value=value;$('problem-status').append(option);
  }
  $('problem-status').onchange=()=>{
   if(!selectedProblem)return;
   if(problemPracticeScope(location.hash,location.search,location.pathname))setEntry(selectedProblem.id,{status:$('problem-status').value});
   else chooseProblemStatus(selectedProblem.id,$('problem-status').value);
   renderDetail();
  };
  detailStatusUI=setupProblemStatus($('problem-status'),siteText);
  if(selectedProblem)renderDetail();
  $('problem-score').oninput=event=>{
    const field=event.target;field.setCustomValidity('');$('problem-score-feedback').textContent='';

  };
  $('problem-score-clear').onclick=()=>saveDetailScore(null);
  $('problem-score-form').onsubmit=event=>{
    event.preventDefault();if(loading||!problemPageActive())return;
    const field=$('problem-score'),max=progressMaxScore(selectedProblem.id),score=parseProgressScore(field.value,max);
    if(score===null){field.setCustomValidity(siteText(`0–${max} хооронд, дээд тал нь 2 орны бутархай оруулна уу.`,`Enter 0–${max} with at most two decimal places.`));field.reportValidity();return;}
    saveDetailScore(score);
  };
  $('progress-score-editor-clear').onclick=()=>saveScore(null);
  $('progress-score-input').oninput=event=>event.target.setCustomValidity('');
  $('progress-score-editor').onsubmit=event=>{
    event.preventDefault();const field=$('progress-score-input'),max=progressMaxScore(scoreTarget?.id),score=parseProgressScore(field.value,max);
    if(score===null){field.setCustomValidity(siteText(`0–${max} хооронд, дээд тал нь 2 орны бутархай оруулна уу.`,`Enter 0–${max} with at most two decimal places.`));field.reportValidity();return;}
    saveScore(score);
  };
  $('toggle-hints').onclick=()=>{const id=selectedProblem.id;if(hiddenHints.has(id))hiddenHints.delete(id);else hiddenHints.add(id);renderDetail();};
  $('next-hint').onclick=()=>{if(!selectedProblem||!problemPageActive()||priorityLevel(selectedProblem)==='low'||!selectedProblem.hints?.length)return;hiddenHints.delete(selectedProblem.id);revealedHintCount=Math.min(revealedHintCount+1,selectedProblem.hints.length);renderDetail();};
  $('save-note').onclick=()=>{setEntry(selectedProblem.id,{notes:$('notes').value});$('detail-feedback').textContent='Тэмдэглэлийг progress-д нэмлээ. Хадгалалтын төлөвийг үндсэн хуудаснаас харна уу.';};
  $('export').onclick=()=>{const blob=new Blob([JSON.stringify({version:3,progress:state},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='erdene-club-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $('import').onchange=async event=>{
    const file=event.target.files[0],turn=epoch;if(!file)return;
    try {if(loading)throw new Error('Account ачаалагдаж байна. Түр хүлээгээд дахин сонгоно уу.');if(file.size>2_000_000)throw new Error('Файл хэт том байна.');const imported=parseCurrentBackup(JSON.parse(await file.text()),catalogIds);if(turn!==epoch)throw new Error('Account солигдлоо. Файлаа дахин сонгоно уу.');if(!confirm(translateUI('Файлд байгаа бодлогуудын progress-ийг сэргээх үү? Одоогийн ижил бодлогын төлөв солигдоно.')))return;for(const [id,e] of Object.entries(imported)){state[id]=e;dirty[id]=e;delete activityPending[id];}const saved=persist();render();if(selectedProblem&&problemPageActive()){$('notes').value=entry(selectedProblem.id).notes;renderDetail();}if(saved)notice('Progress сэргээгдлээ.');void sync();}
    catch(error){notice(error.message);}finally{event.target.value='';}
  };
  const sectionRefresh=$('site-refresh'),refreshLabel=()=>{
    const label=siteText('Энэ хэсгийг шинэчлэх','Refresh this section');sectionRefresh.setAttribute('aria-label',label);sectionRefresh.title=label;
  };
  refreshLabel();onSiteLanguage(refreshLabel);
  document.documentElement.classList.add('has-site-refresh');sectionRefresh.hidden=false;
  sectionRefresh.onclick=async()=>{
    if(sectionRefresh.disabled)return;
    sectionRefresh.disabled=true;sectionRefresh.setAttribute('aria-busy','true');
    try{
      switch(document.body.dataset.sitePage){
       case 'groups':await groupUI.refresh();break;
       case 'community':await social.connected();break;
       case 'tutorials':await tutorialUI?.connected();break;
       case 'detail':
        if(selectedProblem)await loadSolvers();
        else $('problem-retry').click();
        break;
       case 'profile':
        learningUI?.profileUpdated();
        await learningUI?.store.reload();
        break;
       case 'plan':await learningUI?.store.reload();break;
       case 'admin':
       case 'admin-section':
       case 'admin-users':
       case 'admin-tutorials':
       case 'learning-admin':
        // Refresh shared reference data, not the document being edited.
        if(readRouteHash()==='#admin-users')await adminProfileUI?.refresh();else await refreshCatalog();break;
       default:await refreshCatalog();
      }
    }catch{notice(siteText('Хэсгийг шинэчилж чадсангүй. Дахин оролдоно уу.','Could not refresh this section. Try again.'));}
    finally{sectionRefresh.removeAttribute('aria-busy');sectionRefresh.disabled=false;}
  };
  authForm.onsubmit=event=>{event.preventDefault();void authAction(accountUI.isRegistration());};
  let signingOut=false;
  async function signOutFrom(feedback,fromMenu=false){
    if(!user||!client||signingOut)return;
    if(syncing){feedback.textContent=siteText('Хадгалалт дуусахыг хүлээгээрэй.','Wait for saving to finish.');return;}
    signingOut=true;
    const result=await client.auth.signOut().catch(()=>({error:true}));
    signingOut=false;
    if(result.error){feedback.textContent=siteText('Гарч чадсангүй. Дахин оролдоно уу.','Could not sign out. Try again.');return;}
    if(fromMenu&&!$('account-menu').hidden)setAccountMenu(false,true);
    await switchUser(null);
    $('auth-feedback').textContent=siteText('Бүртгэлээс гарлаа.','Signed out.');
  }
  $('signout').onclick=()=>void signOutFrom($('auth-feedback'));
  $('account-menu-signout').onclick=()=>void signOutFrom($('account-menu-feedback'),true);
  $('retry-sync').onclick=()=>void sync();window.addEventListener('online',()=>void sync());
  // A cached ordinary problem can render even before the SDK is available.
  if(!catalogLoading&&data.problems.length&&!problemPracticeScope(location.hash,location.search,location.pathname))syncProblemRoute();
  if(configured) {
    try {
      const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');client=createClient(cfg.supabaseUrl,cfg.supabaseKey);
      client.auth.onAuthStateChange((event,session)=>{social.authEvent(event,session);setTimeout(()=>void switchUser(session?.user || null),0);});
      const refreshing=refreshCatalog();
      if(tutorialUI)void tutorialUI.connected();
      if(!catalogLoading)startStudy();else void refreshing.then(startStudy);
      const {data:sessionData,error}=await client.auth.getSession();
      if(error)throw error;
      await switchUser(sessionData.session?.user || null);
      if(!user){loading=false;render();if(problemPageActive())renderDetail();}
      updateAccount();social.connected();adminUI.connected();groupUI.connected();
      await refreshing;startStudy();
    } catch(error){client=null;loading=false;catalogLoading=false;catalogRefreshing=false;$('refresh-catalog').disabled=false;render();updateAccount();notice('Account холболт ажилласангүй: '+error.message);}
  }
  startStudy();syncProblemRoute();
}
init().catch(error=>{$('problems').textContent=error.message;$('detail-title').textContent='Бодлого ачаалсангүй';$('problem-route-state').textContent='Холболтоо шалгаад хуудсаа дахин ачаална уу.';$('problem-retry').hidden=false;notice('Хуудсаа дахин ачаалаарай.');});
