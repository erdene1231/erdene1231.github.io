import {uiIcon} from './ui-icons.js?v=1';
import {groupHash,groupShareUrl,copyGroupLink} from './group-links.js?v=3';
import {groupProfileLink} from './group-profile-link.js?v=1';
import {rpc} from './accounts.js?v=52';
import {todayInMongolia} from './group-export.js?v=52';
import {siteText,onSiteLanguage} from './site-i18n.js?v=165';
import {bindProblemLink,problemPracticePath} from './problem-links.js?v=5';
import {problemReferenceKey} from './learning-model.js?v=146';
import {openProblemSelection} from './problem-selection-dialog.js?v=175';
import {MAX_TASKS,MAX_SCORE,parseScore,standings,canSortSavedSet,practiceRating,restorePracticeOrder,sortPracticeTasks} from './group-practice-model.js?v=2';
import {attachGroupCalendar} from './group-calendar.js?v=2';

const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,run,cls)=>{const b=node('button',text,cls);b.type='button';b.onclick=run;return b;};
const label=(title,input,cls)=>{const l=node('label',title,cls);l.append(input);return l;};
import {problemMaxScore} from './problem-score-limits.js?v=1';
const tr=siteText, taskMax=t=>t.max_score??problemMaxScore(t.id);
const problemMeta=p=>[p?.number!=null?'#'+p.number:'',p?.source,p?.ref].filter(Boolean).join(' · ');
const taskLetter=i=>i<26?String.fromCharCode(65+i):String(i+1);
function ratingText(p){
 const rating=practiceRating(p);
 return rating===null?'—':(p.ratingKind==='estimated'?'≈ ':'')+rating;
}
function iconButton(name,icon,run){
 const b=button('',run,'practice-control-icon');
 b.append(uiIcon(icon,18));b.title=name;b.setAttribute('aria-label',name);return b;
}
const toolbarIcons={back:'arrow-left',ranking:'chart-column',tasks:'list',share:'link',refresh:'rotate-cw',edit:'edit-3'};
function labelToolbarIcon(control,label,key){
 control.title=label;control.setAttribute('aria-label',label);control.classList.add('practice-action-icon');
 if(control.dataset.icon===key)return;control.dataset.icon=key;
 control.replaceChildren(uiIcon(toolbarIcons[key],20));
}

const fmt=new Intl.NumberFormat('en',{maximumFractionDigits:2,useGrouping:false});
const scoreText=value=>fmt.format(value);
const numberInput=(value,max=MAX_SCORE,min=0)=>{const i=node('input');i.type='number';i.step='0.01';i.min=min;i.max=max;i.value=value??'';return i;};

function errorMessage(e){
 const errors={
  GROUP_PRACTICE_ORDER_ACCESS:['Зөвхөн энэ группийн админ хадгалсан сангийн дарааллыг өөрчилнө.','Only an admin of this group can reorder a saved set.'],
  GROUP_PRACTICE_INVALID:['Сангийн нэр, огноо болон бодлогуудыг шалгана уу.','Check the set name, date and selected problems.'],
  GROUP_PRACTICE_ACCESS:['Энэ санг харах эсвэл өөрчлөх эрхгүй.','You do not have access to this set.'],
  GROUP_PRACTICE_SIZE:['1–30 бодлого сонгоно уу.','Select 1–30 problems.'],
  GROUP_PRACTICE_TASK:['Бодлого давхардсан эсвэл боломжгүй байна.','A problem is duplicated or unavailable.'],
  GROUP_PRACTICE_SCORE:['Оноог зөв хязгаарт, хоёр хүртэл орны бутархайгаар оруулна уу.','Enter a valid score with at most two decimal places.'],
  GROUP_PRACTICE_REVISION:['Өөр хүн санг зассан байна. Шинэчлээд дахин оролдоорой.','This set was changed. Refresh and try again.'],
  GROUP_PRACTICE_SCORED_TASK:['Оноо бүртгэсэн бодлогыг хасах эсвэл дээд оноог авсан онооноос доош буулгах боломжгүй.','A scored problem cannot be removed, or its maximum lowered below a recorded score.'],
 };
 const message=errors[e?.message]||['Хадгалж эсвэл ачаалж чадсангүй. Дахин оролдоорой.','Could not save or load. Please try again.'];
 return tr(...message);
}

export function setupGroupPractice(root,ctx){
 // Keep the set list, assignment, and ranking distinct. Pending requests
 // belong to the current member, group and view, not just a set ID.
 let group=null, gen=0, setGen=0, page=0, sets=[], current=null, currentId=null, listBusy=false, readBusy=false;
 let view='sets',returnId=null,editor=null,scoreEditor=null,picker=null,boardResize=null;
 const catalogProblem=id=>ctx.problems().find(p=>p.id===id);
 const heading=node('h3',undefined),lead=node('p',undefined,'muted'),actions=node('div',undefined,'practice-toolbar'),
   list=node('ul',undefined,'practice-set-list'),create=button('',()=>editSet(),'primary'),edit=button('',()=>editSet(current)),
   reload=button('',()=>void refresh()),back=button('',backToSets),
   changeView=button('',()=>{if(current){const target=view==='tasks'?'ranking':'tasks';setRoute(target,current.set.link_slug||currentId);renderView(target,true);}}),
   share=button('',()=>{if(group&&current)void copyGroupLink(groupShareUrl(group.key,current.set.link_slug||current.set.id),message);}),
   previous=button('',()=>{if(!listBusy&&page>0){page--;void loadList(null,true);}}),
   next=button('',()=>{if(!listBusy&&sets.length>30){page++;void loadList(null,true);}}),
   message=node('p',undefined,'muted'),panel=node('div',undefined,'practice-board'),
   setDialog=node('dialog',undefined,'practice-dialog'),scoreDialog=node('dialog',undefined,'practice-dialog');
 heading.tabIndex=-1;
 message.setAttribute('role','status');message.setAttribute('aria-live','polite');
 setDialog.setAttribute('aria-labelledby','practice-edit-title');scoreDialog.setAttribute('aria-labelledby','practice-score-title');
 reload.classList.add('group-practice-reload');
 const titleRow=node('div',undefined,'practice-title-row'),headingBlock=node('div',undefined,'practice-heading-block'),headingActions=node('div',undefined,'practice-heading-actions'),meta=node('div',undefined,'practice-current-meta'),intro=node('div',undefined,'practice-intro'),pagination=node('div',undefined,'practice-pagination');
 const listHeader=node('div',undefined,'practice-set-table-head');listHeader.setAttribute('aria-hidden','true');
 headingBlock.append(heading,meta);headingActions.append(create,actions);titleRow.append(headingBlock,headingActions);intro.append(uiIcon('info',17),lead);pagination.append(previous,next);
 actions.append(back,changeView,share,reload,edit);
 root.append(titleRow,message,listHeader,list,panel,pagination,intro,setDialog,scoreDialog);
 setDialog.addEventListener('close',()=>{if(!setDialog.open){editor?.calendar?.destroy?.();editor=null;picker?.close();picker=null;}});
 function text(){
  heading.textContent=view==='sets'?tr('Бодлогын сангууд','Practice sets'):current?.set?.title||(view==='ranking'?tr('Чансаа','Ranking'):tr('Сангийн бодлогууд','Assigned problems'));
  listHeader.replaceChildren(...[[tr('Сангийн нэр','Name'),''],[tr('Гүйцэтгэл','Progress'),''],[tr('Огноо','Date'),'practice-set-date-head'],[tr('Чансаа','Ranking'),'practice-set-rank-head']].map(([caption,cls])=>node('span',caption,cls)));
  lead.textContent=tr('Энэ сангийн бодлогын оноо үндсэн сантай ижил. Ranking дээр эдгээр бодлогын оноог группийн гишүүд харна.','Scores are shared with the main catalog. Group members can see the scores for these problems in Ranking.');
  previous.textContent=tr('Шинэ өдрүүд','Newer');next.textContent=tr('Хуучин өдрүүд','Older');
  create.setAttribute('aria-label',tr('+ Шинэ сан','+ New set'));
  create.replaceChildren(uiIcon('plus'),tr('Шинэ сан','New set'));
  labelToolbarIcon(reload,tr('Шинэчлэх','Refresh'),'refresh');
  labelToolbarIcon(edit,tr('Санг засах','Edit set'),'edit');
  labelToolbarIcon(back,tr('← Бүх сан','← All sets'),'back');
  labelToolbarIcon(share,tr('Сангийн линк хуулах','Copy set link'),'share');
  labelToolbarIcon(changeView,view==='ranking'?tr('Бодлогууд','Problems'):tr('Чансаа','Ranking'),view==='ranking'?'tasks':'ranking');
 }
 function controls(){
  const browsing=view==='sets';
  root.dataset.practiceView=view;
  list.hidden=!browsing;panel.hidden=browsing;
  meta.hidden=browsing||!current;intro.hidden=view==='ranking';listHeader.hidden=!browsing||!sets.length||listBusy;pagination.hidden=!browsing||(!page&&sets.length<=30);
  share.hidden=browsing||!current;back.hidden=browsing;changeView.hidden=browsing||!current;changeView.disabled=readBusy;
  create.hidden=!browsing||!group?.manage;edit.hidden=view!=='tasks'||!group?.manage;edit.disabled=!current||readBusy;
  previous.disabled=listBusy||page===0;next.disabled=listBusy||sets.length<=30;
  previous.hidden=!browsing||page===0;next.hidden=!browsing||sets.length<=30;
  reload.disabled=listBusy||readBusy;
 }
 function paintList(){
  list.replaceChildren();
  for(const item of sets.slice(0,30)){
   const row=node('li',undefined,'practice-set-row');
   const open=node('a',item.title,'practice-set-open');open.href=groupShareUrl(group.key,item.link_slug||item.id);
   open.onclick=e=>{if(e.button===0&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();openSet(item.id,'tasks',item.link_slug);}};
   open.setAttribute('aria-label',tr('Санг нээх: ','Open set: ')+item.title);
   open.dataset.practiceSet=item.id;
   const date=node('time',item.practice_date,'muted practice-set-date');date.dateTime=item.practice_date;
   date.prepend(uiIcon('calendar-days',15));
   const rankLabel=tr('Чансаа','Ranking'),rank=node('a',rankLabel);
   rank.href=location.origin+'/'+groupHash(group.key,'ranking',item.link_slug||item.id);
   rank.onclick=e=>{if(e.button===0&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();openSet(item.id,'ranking',item.link_slug);}};
   labelToolbarIcon(rank,rankLabel+' · '+item.title,'ranking');
   rank.classList.add('practice-ranking-link');rank.append(node('span',rankLabel));
   const info=node('div',undefined,'practice-set-summary'),stats=node('div',undefined,'practice-set-progress');info.append(uiIcon('folder',18),open);
   const total=Number(item.task_count),solved=Number(item.my_solved_count);
   if(Number.isInteger(total)&&total>0&&Number.isInteger(solved)&&solved>=0&&solved<=total){
    const summary=tr(`${total} бодлогоос ${solved} бодсон`,`${solved} of ${total} problems solved`);
    const bar=node('progress');
    bar.max=total;bar.value=solved;bar.setAttribute('aria-label',summary);
    const count=node('span',solved+'/'+total,'practice-set-progress-count');count.title=summary;count.setAttribute('aria-hidden','true');
    if(solved===total)row.dataset.complete='true';
    stats.append(bar,count);
   }
   if(!stats.childNodes.length)stats.textContent='—';
   row.append(info,stats,date,rank);list.append(row);
  }
 }
 function live(token){return token===gen&&group&&ctx.user()?.id===group.actor;}
 function clearBoard(){
  boardResize?.disconnect();boardResize=null;panel.replaceChildren();
 }
 function reset(){
  gen++;setGen++;group=null;page=0;sets=[];current=null;currentId=returnId=null;view='sets';listBusy=readBusy=false;editor?.calendar?.destroy?.();editor=scoreEditor=null;
  picker?.close();picker=null;setDialog.close();scoreDialog.close();
  setDialog.replaceChildren();scoreDialog.replaceChildren();clearBoard();list.replaceChildren();message.textContent='';root.hidden=true;text();controls();
 }
 function show(id,detail,target){
  reset();if(!ctx.user()||!detail||(!detail.is_member&&!detail.can_manage))return;
  const actor=ctx.user().id;
  group={id,key:detail.group.link_slug||id,actor,manage:detail.can_manage,isMember:detail.is_member,scoreAdmin:(detail.members||[]).some(m=>m.user_id===actor&&m.role==='admin')};root.hidden=false;if(target?.setId){returnId=target.setId;void loadSet(target.setId,target.view,true);}else void loadList();
 }
 function setRoute(target,key=null,replace=false){
  const hash=groupHash(group.key,target,key);
  if(location.hash!==hash){if(replace)history.replaceState(history.state,'',hash);else history.pushState(null,'',hash);}
 }
 function openSet(id,target,key){returnId=id;setRoute(target,key||id);void loadSet(id,target,true);}
 function backToSets(){setRoute('sets');void loadList(returnId,true);}
 async function loadList(focusId=null,focus=false){
  if(!group)return;const token=gen,request=++setGen;
  view='sets';listBusy=true;current=null;currentId=null;readBusy=false;clearBoard();list.replaceChildren();
  message.textContent=tr('Ачаалж байна…','Loading…');text();controls();
  try{
   await ctx.flushPracticeProgress?.();if(!live(token)||setGen!==request)return;
   const rows=await rpc(ctx.client(),'study_practice_list',{p_group_id:group.id,p_offset:page*30});
   if(!live(token)||setGen!==request)return;
   sets=Array.isArray(rows)?rows:[];paintList();
   message.textContent=sets.length?'':tr('Одоогоор бодлогын сан алга.','No practice sets yet.');
   if(focus)([...list.querySelectorAll('[data-practice-set]')].find(open=>open.dataset.practiceSet===focusId)||heading).focus();
  }catch(e){if(live(token)&&setGen===request)message.textContent=errorMessage(e);}
  finally{if(live(token)&&setGen===request){listBusy=false;controls();}}
 }
 async function loadSet(id,target=view,focus=false){
  if(!id||!group||!['tasks','ranking'].includes(target))return;
  const token=gen,request=++setGen,openingHash=location.hash;
  view=target;current=null;currentId=id;listBusy=false;readBusy=true;clearBoard();
  message.textContent=tr('Санг ачаалж байна…','Loading set…');text();controls();
  try{
   await ctx.flushPracticeProgress?.();if(!live(token)||setGen!==request)return;
   const result=await rpc(ctx.client(),'study_practice_read',{p_group_id:group.id,p_set_id:id});
   if(!live(token)||setGen!==request)return;
   current=result;if(location.hash===openingHash)setRoute(target,result.set.link_slug||id,true);message.textContent='';renderView(target,focus);
  }catch(e){if(live(token)&&setGen===request)message.textContent=errorMessage(e);}
  finally{if(live(token)&&setGen===request){readBusy=false;controls();}}
 }
 function renderView(target,focus=false){
  view=target;text();controls();clearBoard();
  if(current){
   const {set,tasks}=current;
   const max=tasks.reduce((sum,t)=>sum+Math.round(taskMax(t)*100),0)/100;
   const date=node('time',set.practice_date);date.dateTime=set.practice_date;date.prepend(uiIcon('calendar-days',16));
   meta.replaceChildren(date,node('span',tasks.length+' '+tr('бодлого','problems')),node('span',tr('Нийт дээд оноо: ','Total available: ')+scoreText(max)));
   if(view==='ranking')renderBoard();else if(view==='tasks')renderTasks();
  }
  if(focus)heading.focus();
 }
 function practiceProblemLink(anchor,t){
  const p=catalogProblem(t.id);
  const scope={groupId:group.id,setId:current.set.id};
  if(p)bindProblemLink(anchor,p,problem=>ctx.openProblem(problem,scope));
  anchor.href=problemPracticePath(t.id,scope);
 }
 function renderTasks(){
  const {tasks,members}=current;
  const me=members.find(m=>m.id===group.actor),taskList=node('ol',undefined,'practice-assignment-list');
  const header=node('div',undefined,'practice-assignment-head');header.setAttribute('aria-hidden','true');
  header.append(node('span','#'),node('span',tr('Бодлого','Problem')),node('span','Rating'),node('span',tr('Оноо','Score')));
  panel.append(header);
  for(const [i,t] of tasks.entries()){
   const row=node('li',undefined,'practice-assignment-row'),tag=taskLetter(i),p=catalogProblem(t.id);
   const name=node(t.archived?'span':'a',t.title||t.id,'practice-assignment-title');
   if(!t.archived)practiceProblemLink(name,t);
   const info=node('div',undefined,'practice-assignment-info'),points=me?.scores?.[t.id];
   const full=points!=null&&Number(points)>=taskMax(t);
   const meta=node('div',undefined,'practice-assignment-meta');
   const source=problemMeta({...p,number:t.number??p?.number});
   info.append(name,meta);
   if(source)meta.append(node('small',source,'muted'));
   if(full||t.my_catalog_solved){
    const solved=node('span','✓ '+tr('Бодсон','Solved'),'practice-task-solved');
    meta.append(solved);
   }
   row.append(node('span',tag,'practice-assignment-letter'),info,node('span',ratingText(p),'practice-rating'));
   if(me){
    const score=button((points==null?'—':scoreText(points))+' / '+taskMax(t),()=>openScore(t,me));
    score.setAttribute('aria-label',tr('Миний оноо: ','My score: ')+(t.title||t.id)+' · '+score.textContent);
    row.append(score);
   }else row.append(node('span',scoreText(taskMax(t)),'muted'));
   taskList.append(row);
  }
  panel.append(taskList);
 }
 function dialogHead(dialog,id,title){
  const h=node('div',undefined,'dialog-head'), name=node('h3',title);name.id=id;
  const x=iconButton(tr('Хаах','Close'),'x',()=>dialog.close());h.append(name,x);return h;
 }
 function editSet(doc=null){
  if(!group?.manage||setDialog.open)return;
  const data={token:gen,doc,tasks:(doc?.tasks||[]).map(t=>({...t})),mode:'default',baseline:null,saving:false};editor=data;
  const maySort=canSortSavedSet(group.id,doc,group.scoreAdmin);
  const name=node('input'),date=node('input'),form=node('form'),body=node('div',undefined,'practice-edit-body'),
   taskBox=node('ol',undefined,'practice-edit-tasks'),info=node('p',undefined,'muted'),warnings=node('p',undefined,'practice-edit-warning');
  warnings.setAttribute('role','status');warnings.setAttribute('aria-live','polite');
  name.required=date.required=true;name.maxLength=120;name.value=doc?.set.title||'';date.type='date';date.value=doc?.set.practice_date||todayInMongolia();date.min='2000-01-01';date.max='2100-12-31';
  const pick=button(tr('Бодлогууд сонгох','Choose problems'),()=>{
   if(data.saving)return;
   if(!ctx.problems().length){warnings.textContent=tr('Бодлогын сан хараахан ачаалагдаагүй байна.','The problem catalog is still loading.');return;}
   picker=openProblemSelection({
    problems:()=>ctx.problems(),progress:ctx.pickerProgress||ctx.progress,personalStatus:ctx.personalStatus,selected:data.tasks.map(t=>t.id),allowShuffle:true,maxSelected:MAX_TASKS,
    valid:()=>live(data.token)&&editor===data&&setDialog.open&&!data.saving,
    onSelect(rows,keys){
     // Preserve draft rows/caps by ID, append new rows in picker order.
     const selected=new Map(rows.map(p=>[problemReferenceKey(p),p]));
     const keep=new Set(rows.map(p=>p.id));
     const preserved=data.tasks.filter(t=>t.archived||keep.has(t.id));
     const known=new Set(preserved.map(t=>t.id));
     for(const k of keys){const p=selected.get(k);if(p&&!known.has(p.id)){known.add(p.id);preserved.push({id:p.id,title:p.title,number:p.number,source:p.source,ref:p.ref});}}
     if(preserved.length>MAX_TASKS){warnings.textContent=errorMessage({message:'GROUP_PRACTICE_SIZE'});return;}
     data.tasks=preserved;
     if(data.mode!=='default')applyOrder(data.mode);
     paintTasks();
    },
   });
  });
  const save=node('button',tr('Хадгалах','Save'),'primary');save.type='submit';
  const cancel=button(tr('Болих','Cancel'),()=>setDialog.close()),sort=node('select');
  const total=node('p',undefined,'muted practice-edit-total'), empty=node('p',tr('Бодлого сонгоогүй байна.','No problems selected.'),'muted practice-edit-empty');
  const choices=[
   ['default',tr('Өмнөх дараалал','Original order')],
   ['asc',tr('Rating өсөх','Rating ascending')],
   ['desc',tr('Rating буурах','Rating descending')],
  ];
  sort.setAttribute('aria-label',tr('Бодлогын дараалал','Problem order'));
  for(const [value,labelText] of choices){const option=node('option',labelText);option.value=value;sort.append(option);}
  function applyOrder(mode){
   if(!maySort||data.saving)return;
   data.baseline??=data.tasks.map(t=>t.id);
   data.tasks=mode==='default'?restorePracticeOrder(data.tasks,data.baseline):
    sortPracticeTasks(data.tasks,mode,t=>practiceRating(catalogProblem(t.id)));
   data.mode=mode;sort.value=mode;
  }
  sort.onchange=()=>{applyOrder(sort.value);paintTasks();};
  function paintTasks(){
   const catalog=new Map(ctx.problems().map(p=>[p.id,p]));
   info.textContent=data.tasks.length+' / '+MAX_TASKS;
   const max=data.tasks.reduce((sum,t)=>sum+Math.round(taskMax(t)*100),0)/100;
   total.textContent=tr('Дээд оноо: ','Maximum score: ')+scoreText(max);
   empty.hidden=data.tasks.length>0;taskBox.replaceChildren();
   for(const [i,t] of data.tasks.entries()){
    const row=node('li'),title=node('div',undefined,'practice-edit-task-title'),p=catalog.get(t.id);
    row.dataset.problemId=t.id;
    title.append(node('strong',t.title||p?.title||t.id));
    const source=problemMeta({...p,number:t.number??p?.number,source:t.source||p?.source,ref:t.ref||p?.ref});
    if(source)title.append(node('small',source,'muted'));
    const rowActions=node('div',undefined,'practice-edit-row-actions');
    const reorder=delta=>{
     if(data.saving||(doc&&!maySort))return;
     [data.tasks[i],data.tasks[i+delta]]=[data.tasks[i+delta],data.tasks[i]];
     // Manual movement uses the visible order and ends the current sort cycle.
     data.baseline=data.tasks.map(task=>task.id);data.mode='default';sort.value='default';
     paintTasks();
     const actions=taskBox.children[i+delta]?.querySelectorAll('button');
     (actions?.[delta<0?0:1]?.disabled?actions?.[delta<0?1:0]:actions?.[delta<0?0:1])?.focus();
    };
    const up=iconButton(tr('Дээш зөөх','Move up'),'arrow-up',()=>reorder(-1));
    const down=iconButton(tr('Доош зөөх','Move down'),'arrow-down',()=>reorder(1));
    const remove=iconButton(tr('Жагсаалтаас хасах','Remove from set'),'x',()=>{
     if(data.saving)return;
     data.tasks.splice(i,1);paintTasks();
     (taskBox.children[Math.min(i,data.tasks.length-1)]?.querySelector('button:last-child')||pick).focus();
    });
    up.disabled=i===0||data.saving||!!doc&&!maySort;down.disabled=i===data.tasks.length-1||data.saving||!!doc&&!maySort;remove.disabled=data.saving;
    const maximum=node('span',scoreText(taskMax(t)),'practice-edit-task-max');maximum.setAttribute('aria-label',tr('Дээд оноо: ','Maximum score: ')+taskMax(t));
    rowActions.append(up,down,remove);
    row.append(node('span',taskLetter(i),'practice-edit-task-letter'),title,node('span',ratingText(p),'practice-rating'),maximum,rowActions);taskBox.append(row);
   }
   save.disabled=data.saving||data.tasks.length<1||data.tasks.length>MAX_TASKS;
  }
  form.noValidate=true;
  form.onsubmit=async e=>{
   e.preventDefault();if(!live(data.token)||editor!==data||save.disabled)return;
   const tasks=data.tasks.map(t=>({id:t.id,max_score:taskMax(t)}));
   if(!name.value.trim()){warnings.textContent=errorMessage({message:'GROUP_PRACTICE_INVALID'});name.focus();return;}
   if(!date.validity.valid){
    warnings.textContent=errorMessage({message:'GROUP_PRACTICE_INVALID'});
    (dateField.querySelector('.group-calendar-trigger')||date).focus();return;
   }
   const values=[name.value.trim(),date.value];
   data.saving=true;name.readOnly=true;date.disabled=pick.disabled=sort.disabled=cancel.disabled=true;calendar.sync();paintTasks();
   warnings.textContent=tr('Хадгалж байна…','Saving…');
   try{
    const id=await rpc(ctx.client(),'study_practice_save',{p_group_id:group.id,p_set_id:doc?.set.id??null,p_title:values[0],p_date:values[1],p_tasks:tasks,p_revision:doc?.set.revision??null});
    if(live(data.token)&&editor===data){setDialog.close();if(!doc)page=0;returnId=id;setRoute('tasks',id,!!doc);void loadSet(id,'tasks',true);}
   }catch(err){if(live(data.token)&&editor===data)warnings.textContent=errorMessage(err);}
   finally{data.saving=false;name.readOnly=false;date.disabled=pick.disabled=sort.disabled=cancel.disabled=false;calendar.sync();paintTasks();}
  };
  const metadata=node('div',undefined,'practice-edit-metadata'),selection=node('div',undefined,'practice-edit-selection'),tools=node('div',undefined,'practice-edit-tools');
  const dateLabel=node('label',tr('Огноо','Date'));date.id='practice-set-date';dateLabel.htmlFor=date.id;
  const dateField=node('div',undefined,'practice-edit-date-field');dateField.append(dateLabel,date);
  metadata.append(label(tr('Сангийн нэр','Set name'),name),dateField);
  info.setAttribute('aria-live','polite');info.title=tr('Сонгосон бодлого / дээд хязгаар','Selected problems / maximum');
  if(maySort)tools.append(sort);
  tools.append(pick);selection.append(node('strong',tr('Бодлогууд','Problems')),info,tools);
  pick.prepend(uiIcon('list-checks',17));save.prepend(uiIcon('check',17));
  const footer=node('div',undefined,'practice-edit-footer'),buttons=node('div',undefined,'practice-edit-footer-actions');
  buttons.append(cancel,save);footer.append(warnings,total,buttons);
  const taskHead=node('div',undefined,'practice-edit-table-head');taskHead.setAttribute('aria-hidden','true');
  taskHead.append(...['#',tr('Бодлого','Problem'),'Rating',tr('Дээд','Max'),tr('Үйлдэл','Actions')].map(text=>node('span',text)));
  body.append(metadata,selection,taskHead,taskBox,empty);
  save.classList.add('practice-edit-save');form.append(body,footer);
  const head=dialogHead(setDialog,'practice-edit-title',doc?tr('Санг засах','Edit set'):tr('Шинэ бодлогын сан','New practice set'));
  head.querySelector('button').onclick=()=>{if(!data.saving)setDialog.close();};
  setDialog.oncancel=event=>{if(data.saving)event.preventDefault();};
  setDialog.classList.add('practice-set-editor');
  setDialog.replaceChildren(head,form);const calendar=attachGroupCalendar(date);data.calendar=calendar;calendar.sync();
  paintTasks();setDialog.showModal();name.focus();
 }

 function openScore(task,member){
  if(scoreDialog.open||!current||!group||group.actor!==ctx.user()?.id||member.id!==group.actor&&!group.scoreAdmin)return;
  const data={token:gen,id:current.set.id};scoreEditor=data;
  const old=member.scores?.[task.id],max=taskMax(task);
  const value=numberInput(old,max),form=node('form'),status=node('p',undefined,'muted'),controls=node('div',undefined,'practice-toolbar');
  status.setAttribute('role','status');value.required=true;
  const save=node('button',tr('Оноо хадгалах','Save score'),'primary');save.type='submit';
  async function record(points){
   if(!live(data.token)||scoreEditor!==data||save.disabled||!scoreDialog.open)return;
   for(const b of controls.children)b.disabled=true;
   try{
    await rpc(ctx.client(),'study_practice_record',{p_group_id:group.id,p_set_id:data.id,p_problem_id:task.id,p_user_id:member.id,p_score:points});
    if(live(data.token)){
     void ctx.onPracticeScore?.(task.id,member.id);
     if(scoreEditor===data){scoreDialog.close();if(currentId===data.id)await loadSet(data.id);}
    }
   }catch(e){if(live(data.token)&&scoreEditor===data)status.textContent=errorMessage(e);}
   finally{for(const b of controls.children)b.disabled=false;}
  }
  form.onsubmit=e=>{e.preventDefault();const n=parseScore(value.value,max);if(n===null){status.textContent=errorMessage({message:'GROUP_PRACTICE_SCORE'});return;}void record(n);};
  controls.append(save,button(tr('Бодсон · '+scoreText(max),'Solved · '+scoreText(max)),()=>void record(max)));
  if(old!=null)controls.append(button(tr('Оноо арилгах','Clear score'),()=>void record(null)));
  form.append(label(tr('Оноо','Score')+' / '+scoreText(max),value),controls,status);
  scoreDialog.replaceChildren(dialogHead(scoreDialog,'practice-score-title',task.title||task.id),node('p',member.name||member.username||tr('Гишүүн','Member'),'muted'),form);
  scoreDialog.showModal();value.focus();
 }
 function renderBoard(){
  const {tasks,members}=current, ranks=standings(members,tasks);
  const boardHead=node('div',undefined,'practice-ranking-heading');
  boardHead.append(node('h4',tr('Группийн чансаа','Group standings')),node('span',ranks.length+' '+tr('гишүүн','members'),'muted'));
  panel.append(boardHead);
  const scroller=node('div',undefined,'practice-score-scroll'), table=node('table',undefined,'practice-standing');
  scroller.tabIndex=0;scroller.setAttribute('role','region');scroller.setAttribute('aria-label',tr('Бодлого тус бүрийн оноо','Scores by problem'));
  const thead=node('thead'), hr=node('tr'), tbody=node('tbody');
  const head=(text,cls)=>{const th=node('th',text,cls);th.scope='col';hr.append(th);return th;};
  head('#','practice-rank');head(tr('Оролцогч','Participant'),'practice-person');head(tr('Нийт','Total'),'practice-total');
  for(const [i,t] of tasks.entries()){
   const th=head(undefined,'practice-task'),tag=i<26?String.fromCharCode(65+i):String(i+1), name=t.title||t.id;
   const title=node(t.archived?'span':'a',undefined,'practice-task-heading');
   title.title=name;
   title.setAttribute('aria-label',tag+' · '+name);
   title.append(node('span',tag,'practice-task-letter'),node('span',name,'practice-task-name'));
   if(t.archived)title.tabIndex=0;
   else practiceProblemLink(title,t);
   const tip=node('span',name,'practice-task-tip');
   tip.setAttribute('aria-hidden','true'); // Title is already present in the accessible link name.
   th.append(title,node('small',scoreText(taskMax(t)),'muted'),tip);
  }
  thead.append(hr);
  for(const member of ranks){
   const r=node('tr'), name=member.name||member.username||tr('Гишүүн','Member');
   if(member.id===group.actor)r.className='practice-own';
   const who=node('th',undefined,'practice-person');who.scope='row';
   who.append(groupProfileLink(member.id,name,member.username));r.append(node('td',String(member.rank),'practice-rank'),who,node('td',scoreText(member.total),'practice-total'));
   for(const task of tasks){
    const points=member.scores?.[task.id],visible=points==null?'—':scoreText(points);
    const state=points==null?'none':Number(points)===0?'zero':Number(points)>=taskMax(task)?'full':'partial';
    const cell=node('td',undefined,'practice-task');cell.dataset.scoreState=state;
    const canEdit=member.id===group.actor||group.scoreAdmin;
    if(canEdit){
     const editScore=button(visible,()=>openScore(task,member),'practice-cell-button');
     editScore.setAttribute('aria-label',name+' · '+(task.title||task.id)+' · '+visible+' / '+scoreText(taskMax(task))+' · '+tr('Оноо засах','Edit score'));cell.append(editScore);
    }else cell.textContent=visible;
    r.append(cell);
   }
   tbody.append(r);
  }
  table.append(thead,tbody);scroller.append(table);panel.append(scroller);
  const visibleRows=30;
  if(tbody.rows.length>visibleRows){
   const initialRows=Array.from(tbody.rows).slice(0,visibleRows),last=initialRows.at(-1);
   const fit=()=>{
    if(!scroller.isConnected||!table.offsetHeight)return;
    // Measure actual rows (including wrapping and font changes), not viewport height.
    const chrome=scroller.offsetHeight-scroller.clientHeight;
    const size=Math.ceil(last.getBoundingClientRect().bottom-table.getBoundingClientRect().top+chrome)+'px';
    if(scroller.style.maxBlockSize!==size)scroller.style.maxBlockSize=size;
   };
   fit();
   if(typeof ResizeObserver==='function'){
    boardResize=new ResizeObserver(fit);
    for(const element of [thead,...initialRows])boardResize.observe(element);
   }
  }
  if(ranks.length){
   const legend=node('ul',undefined,'practice-score-legend');
   for(const [state,name] of [['none',tr('Оноо оруулаагүй','No score')],['zero',tr('Тэг оноо','Zero')],['partial',tr('Дутуу оноо','Partial score')],['full',tr('Бүтэн оноо','Full score')]]){
    const item=node('li',name);item.dataset.scoreState=state;legend.append(item);
   }
   panel.append(legend);
  }
  if(!ranks.length)panel.append(node('p',tr('Группт гишүүн алга.','This group has no members.'),'muted'));
 }
 onSiteLanguage(()=>{text();if(group){if(view==='sets')paintList();else if(current)renderView(view);}});reset();
 function refresh(){return view==='sets'?loadList():loadSet(currentId,view);}
 return {show,reset,refresh};
}
