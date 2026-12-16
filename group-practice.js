import {groupHash,groupShareUrl,copyGroupLink} from './group-links.js?v=3';
import {groupProfileLink} from './group-profile-link.js?v=1';
import {rpc} from './accounts.js?v=52';
import {todayInMongolia} from './group-export.js?v=52';
import {siteText,onSiteLanguage} from './site-i18n.js?v=165';
import {bindProblemLink,problemPracticePath} from './problem-links.js?v=5';
import {problemReferenceKey} from './learning-model.js?v=146';
import {openProblemSelection} from './problem-selection-dialog.js?v=175';
import {MAX_TASKS,MAX_SCORE,parseScore,standings} from './group-practice-model.js?v=1';

const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,run,cls)=>{const b=node('button',text,cls);b.type='button';b.onclick=run;return b;};
const label=(title,input,cls)=>{const l=node('label',title,cls);l.append(input);return l;};
import {problemMaxScore} from './problem-score-limits.js?v=1';
const tr=siteText, taskMax=t=>t.max_score??problemMaxScore(t.id);
const toolbarPaths={
 back:'M20 12H4m6-6-6 6 6 6',
 ranking:'M3 20h18M5 17v-4h3v4m2 0V5h4v12m2 0V9h3v8',
 tasks:'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
 share:'M10 13.5l4-4m-6 .5-2 2a3.5 3.5 0 0 0 5 5l2-2m-2-7 2-2a3.5 3.5 0 0 1 5 5l-2 2',
 refresh:'M20 5v5h-5M4 19v-5h5M5 9a7.5 7.5 0 0 1 13-3l2 4M4 14l2 4a7.5 7.5 0 0 0 13-3',
 edit:'m4 16-.5 4 4-.5L19 8l-4-4L4 16Zm9-10 4 4m-5 10h8',
};
function labelToolbarIcon(control,label,key){
 control.title=label;control.setAttribute('aria-label',label);control.classList.add('practice-action-icon');
 if(control.dataset.icon===key)return;control.dataset.icon=key;
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 for(const [attribute,value] of Object.entries({viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round'}))svg.setAttribute(attribute,value);
 path.setAttribute('d',toolbarPaths[key]);svg.append(path);control.replaceChildren(svg);
}

const fmt=new Intl.NumberFormat('en',{maximumFractionDigits:2,useGrouping:false});
const scoreText=value=>fmt.format(value);
const numberInput=(value,max=MAX_SCORE,min=0)=>{const i=node('input');i.type='number';i.step='0.01';i.min=min;i.max=max;i.value=value??'';return i;};

function errorMessage(e){
 const errors={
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
 let view='sets',returnId=null,editor=null,scoreEditor=null,picker=null;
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
 const titleRow=node('div',undefined,'practice-title-row');
 titleRow.append(heading,create);
 actions.append(back,changeView,share,previous,next,reload,edit);root.append(titleRow,lead,actions,message,list,panel,setDialog,scoreDialog);
 function text(){
  heading.textContent=view==='ranking'?tr('Группийн эрэмбэ','Ranking'):view==='tasks'?tr('Сангийн бодлогууд','Assigned problems'):tr('Бодлогын сангууд','Practice sets');
  lead.textContent=tr('Энэ сангийн бодлогын оноо үндсэн сантай ижил. Ranking дээр эдгээр бодлогын оноог группийн гишүүд харна.','Scores are shared with the main catalog. Group members can see the scores for these problems in Ranking.');
  previous.textContent=tr('Шинэ өдрүүд','Newer');next.textContent=tr('Хуучин өдрүүд','Older');
  create.textContent=tr('+ Шинэ сан','+ New set');
  labelToolbarIcon(reload,tr('Шинэчлэх','Refresh'),'refresh');
  labelToolbarIcon(edit,tr('Санг засах','Edit set'),'edit');
  labelToolbarIcon(back,tr('← Бүх сан','← All sets'),'back');
  labelToolbarIcon(share,tr('Сангийн линк хуулах','Copy set link'),'share');
  labelToolbarIcon(changeView,view==='ranking'?tr('Бодлогууд','Problems'):'Ranking',view==='ranking'?'tasks':'ranking');
 }
 function controls(){
  const browsing=view==='sets';
  root.dataset.practiceView=view;
  list.hidden=!browsing;panel.hidden=browsing;
  lead.hidden=view==='ranking';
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
   const date=node('time',item.practice_date,'muted');date.dateTime=item.practice_date;
   const rankLabel=tr('Чансаа','Ranking'),rank=button(rankLabel,()=>openSet(item.id,'ranking',item.link_slug));
   labelToolbarIcon(rank,rankLabel+' · '+item.title,'ranking');
   rank.classList.add('practice-ranking-link');rank.append(node('span',rankLabel));
   const info=node('div',undefined,'practice-set-summary');info.append(open);
   const total=Number(item.task_count),solved=Number(item.my_solved_count);
   if(Number.isInteger(total)&&total>0&&Number.isInteger(solved)&&solved>=0&&solved<=total){
    const summary=tr(`${total} бодлогоос ${solved} бодсон`,`${solved} of ${total} problems solved`);
    const stats=node('div',undefined,'practice-set-progress'),bar=node('progress');
    bar.max=total;bar.value=solved;bar.setAttribute('aria-label',summary);
    const count=node('span',solved+'/'+total,'practice-set-progress-count');count.title=summary;count.setAttribute('aria-hidden','true');
    if(solved===total)row.dataset.complete='true';
    stats.append(bar,count);info.append(stats);
   }
   row.append(info,date,rank);list.append(row);
  }
 }
 function live(token){return token===gen&&group&&ctx.user()?.id===group.actor;}
 function reset(){
  gen++;setGen++;group=null;page=0;sets=[];current=null;currentId=returnId=null;view='sets';listBusy=readBusy=false;editor=scoreEditor=null;
  picker?.close();picker=null;setDialog.close();scoreDialog.close();
  setDialog.replaceChildren();scoreDialog.replaceChildren();panel.replaceChildren();list.replaceChildren();message.textContent='';root.hidden=true;text();controls();
 }
 function show(id,detail,target){
  reset();if(!ctx.user()||!detail||(!detail.is_member&&!detail.can_manage))return;
  const actor=ctx.user().id;
  group={id,key:detail.group.link_slug||id,actor,manage:detail.can_manage,isMember:detail.is_member,scoreAdmin:detail.members.some(m=>m.user_id===actor&&m.role==='admin')};root.hidden=false;if(target?.setId){returnId=target.setId;void loadSet(target.setId,target.view,true);}else void loadList();
 }
 function setRoute(target,key=null,replace=false){
  const hash=groupHash(group.key,target,key);
  if(location.hash!==hash){if(replace)history.replaceState(history.state,'',hash);else history.pushState(null,'',hash);}
 }
 function openSet(id,target,key){returnId=id;setRoute(target,key||id);void loadSet(id,target,true);}
 function backToSets(){setRoute('sets');void loadList(returnId,true);}
 async function loadList(focusId=null,focus=false){
  if(!group)return;const token=gen,request=++setGen;
  view='sets';listBusy=true;current=null;currentId=null;readBusy=false;panel.replaceChildren();list.replaceChildren();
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
  view=target;current=null;currentId=id;listBusy=false;readBusy=true;panel.replaceChildren();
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
  view=target;text();controls();panel.replaceChildren();
  if(current){
   const {set,tasks}=current;
   const max=tasks.reduce((sum,t)=>sum+Math.round(taskMax(t)*100),0)/100;
   panel.append(node('h4',set.title),node('p',set.practice_date+' · '+tasks.length+' '+tr('бодлого','problems')+' · '+tr('Нийт дээд оноо','Total available')+' '+scoreText(max),'muted'));
   if(view==='ranking')renderBoard();else if(view==='tasks')renderTasks();
  }
  if(focus)heading.focus();
 }
 function practiceProblemLink(anchor,t){
  const p=ctx.problems().find(x=>x.id===t.id);
  const scope={groupId:group.id,setId:current.set.id};
  if(p)bindProblemLink(anchor,p,problem=>ctx.openProblem(problem,scope));
  anchor.href=problemPracticePath(t.id,scope);
 }
 function renderTasks(){
  const {tasks,members}=current;
  const me=members.find(m=>m.id===group.actor),taskList=node('ol',undefined,'practice-assignment-list');
  for(const [i,t] of tasks.entries()){
   const row=node('li',undefined,'practice-assignment-row'),tag=i<26?String.fromCharCode(65+i):String(i+1);
   const name=node(t.archived?'span':'a',t.title||t.id,'practice-assignment-title');
   if(!t.archived)practiceProblemLink(name,t);
   const info=node('div',undefined,'practice-assignment-info'),points=me?.scores?.[t.id];
   const full=points!=null&&Number(points)>=taskMax(t);
   info.append(name);
   if(full||t.my_catalog_solved){
    const solved=node('span','✓ '+tr('Бодсон','Solved'),'practice-task-solved');
    info.append(solved);
   }
   row.append(node('span',tag,'practice-assignment-letter'),info);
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
  const x=button('✕',()=>dialog.close());x.setAttribute('aria-label',tr('Хаах','Close'));h.append(name,x);return h;
 }
 function editSet(doc=null){
  if(!group?.manage||setDialog.open)return;
  const data={token:gen,doc,tasks:(doc?.tasks||[]).map(t=>({...t}))};editor=data;
  const name=node('input'),date=node('input'), form=node('form'), taskBox=node('ol',undefined,'practice-edit-tasks'), info=node('p',undefined,'muted');
  const warnings=node('p',undefined,'muted');warnings.setAttribute('role','status');
  name.required=date.required=true;name.maxLength=120;name.value=doc?.set.title||'';date.type='date';date.value=doc?.set.practice_date||todayInMongolia();date.min='2000-01-01';date.max='2100-12-31';
  const pick=button(tr('Бодлогууд сонгох','Choose problems'),()=>{
   if(!ctx.problems().length){warnings.textContent=tr('Бодлогын сан хараахан ачаалагдаагүй байна.','The problem catalog is still loading.');return;}
   const previous=new Map(data.tasks.map(t=>[t.id,t]));
   picker=openProblemSelection({
    problems:()=>ctx.problems(),progress:ctx.progress,selected:data.tasks.map(t=>t.id),allowShuffle:true,maxSelected:MAX_TASKS,
    valid:()=>live(data.token)&&editor===data&&setDialog.open,
    onSelect(rows,keys){
     // Keep the worksheet order and maxima; append new tasks in selection order.
     const key=problemReferenceKey;
     const selected=new Map(rows.map(p=>[key(p),p]));
     const keep=new Set(rows.map(p=>p.id));
     const preserved=data.tasks.filter(t=>t.archived||keep.has(t.id));
     const known=new Set(preserved.map(t=>t.id));
     for(const k of keys){const p=selected.get(k);if(p&&!known.has(p.id)){known.add(p.id);preserved.push({id:p.id,title:p.title,number:p.number,source:p.source,ref:p.ref});}}
     data.tasks=preserved;paintTasks();
    },
   });
  });
  const save=node('button',tr('Хадгалах','Save'),'primary');save.type='submit';
  function paintTasks(){
   const catalog=new Map(ctx.problems().map(p=>[p.id,p]));
   info.textContent=data.tasks.length+' / '+MAX_TASKS+' '+tr('бодлого','problems');taskBox.replaceChildren();
   for(const [i,t] of data.tasks.entries()){
    const row=node('li'),title=node('div'),current=catalog.get(t.id);
    title.append(node('div',((t.number??current?.number)?'#'+(t.number??current?.number)+' · ':'')+(t.title||current?.title||t.id)));
    const source=[t.source||current?.source,t.ref||current?.ref].filter(Boolean).join(' · ');
    if(source)title.append(node('small',source,'muted'));
    const reorder=delta=>{[data.tasks[i],data.tasks[i+delta]]=[data.tasks[i+delta],data.tasks[i]];paintTasks();taskBox.children[i+delta]?.querySelector('button:not(:disabled)')?.focus();};
    const up=button('↑',()=>reorder(-1)),down=button('↓',()=>reorder(1)),remove=button('×',()=>{data.tasks.splice(i,1);paintTasks();});
    up.disabled=i===0;down.disabled=i===data.tasks.length-1;
    up.setAttribute('aria-label',tr('Дээш зөөх','Move up'));down.setAttribute('aria-label',tr('Доош зөөх','Move down'));remove.setAttribute('aria-label',tr('Жагсаалтаас хасах','Remove from set'));
    const maximum=node('span',String(taskMax(t)),'muted');maximum.setAttribute('aria-label',tr('Дээд оноо: ','Maximum score: ')+taskMax(t));
    row.append(title,maximum,up,down,remove);taskBox.append(row);
   }
   save.disabled=data.tasks.length<1||data.tasks.length>MAX_TASKS;
  }
  form.onsubmit=async e=>{
   e.preventDefault();if(!live(data.token)||editor!==data||save.disabled||!form.reportValidity())return;
   const tasks=data.tasks.map(t=>({id:t.id,max_score:taskMax(t)}));
   if(!name.value.trim()){warnings.textContent=errorMessage({message:'GROUP_PRACTICE_SCORE'});return;}
   save.disabled=pick.disabled=true;warnings.textContent=tr('Хадгалж байна…','Saving…');
   try{
    const id=await rpc(ctx.client(),'study_practice_save',{p_group_id:group.id,p_set_id:doc?.set.id??null,p_title:name.value.trim(),p_date:date.value,p_tasks:tasks,p_revision:doc?.set.revision??null});
    if(live(data.token)&&editor===data){setDialog.close();if(!doc)page=0;openSet(id,'tasks');}
   }catch(err){if(live(data.token)&&editor===data)warnings.textContent=errorMessage(err);}
   finally{save.disabled=pick.disabled=false;}
  };
  const metadata=node('div',undefined,'practice-edit-metadata'),selection=node('div',undefined,'practice-edit-selection');
  metadata.append(label(tr('Сангийн нэр','Set name'),name),label(tr('Огноо','Date'),date));
  info.setAttribute('aria-live','polite');selection.append(node('strong',tr('Бодлогууд','Problems')),info,pick);
  save.classList.add('practice-edit-save');form.append(metadata,selection,taskBox,warnings,save);
  setDialog.replaceChildren(dialogHead(setDialog,'practice-edit-title',doc?tr('Санг засах','Edit set'):tr('Шинэ бодлогын сан','New practice set')),form);
  paintTasks();setDialog.showModal();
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
  const scroller=node('div',undefined,'practice-score-scroll'), table=node('table',undefined,'practice-standing');
  scroller.tabIndex=0;scroller.setAttribute('role','region');scroller.setAttribute('aria-label',tr('Бодлого тус бүрийн оноо','Scores by problem'));
  const thead=node('thead'), hr=node('tr'), tbody=node('tbody');
  const head=(text,cls)=>{const th=node('th',text,cls);th.scope='col';hr.append(th);return th;};
  head('#','practice-rank');head(tr('Оролцогч','Participant'),'practice-person');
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
  head(tr('Нийт','Total'),'practice-total');thead.append(hr);
  for(const member of ranks){
   const r=node('tr'), name=member.name||member.username||tr('Гишүүн','Member');
   if(member.id===group.actor)r.className='practice-own';
   const who=node('th',undefined,'practice-person');who.scope='row';
   who.append(groupProfileLink(member.id,name,member.username));r.append(node('td',String(member.rank),'practice-rank'),who);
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
   r.append(node('td',scoreText(member.total),'practice-total'));tbody.append(r);
  }
  table.append(thead,tbody);scroller.append(table);panel.append(scroller);
  if(!ranks.length)panel.append(node('p',tr('Группт гишүүн алга.','This group has no members.'),'muted'));
 }
 onSiteLanguage(()=>{text();if(group){if(view==='sets')paintList();else if(current)renderView(view);}});reset();
 function refresh(){return view==='sets'?loadList():loadSet(currentId,view);}
 return {show,reset,refresh};
}
