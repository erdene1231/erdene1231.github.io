import {getSolvers} from './community.js?v=52';
import {siteText,onSiteLanguage} from './site-i18n.js?v=165';
import {uiIcon} from './ui-icons.js?v=1';

const create=(tag,cls,text)=>{
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text!==undefined)el.textContent=text;
 return el;
};
const control=(cls,click)=>{
 const el=create('button',cls);el.type='button';el.addEventListener('click',click);return el;
};

export function setupProblemSolvers({slot,shortcut,context,client,ownUsername,profileHref,openProfile}){
 if(!slot)return null;
 const modal=create('dialog','problem-solvers-dialog');
 modal.id='problem-solvers-dialog';modal.hidden=true;modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
 modal.setAttribute('aria-labelledby','problem-solvers-title');modal.setAttribute('aria-describedby','problem-solvers-explainer');
 modal.dataset.siteNoTranslate='';
 const closeIcon=control('problem-solvers-close-icon',()=>close()),closeButton=control('problem-solvers-close',()=>close());
 const heading=create('h2'),title=create('span'),headerCount=create('span','problem-solvers-count'),header=create('div','problem-solvers-head');
 heading.id='problem-solvers-title';heading.append(title,headerCount);header.append(heading,closeIcon);
 const scroll=create('div','problem-solvers-scroll'), explainer=create('p','muted problem-solvers-explainer');
 explainer.id='problem-solvers-explainer';
 const status=create('div','problem-solvers-state'), stateIcon=create('span','problem-solvers-state-icon'),stateTitle=create('p','problem-solvers-state-title'),message=create('p','muted problem-solvers-message');
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 status.append(stateIcon,stateTitle,message);
 const list=create('ul','problem-solvers-list'), tools=create('div','problem-solvers-tools');
 const retry=control('problem-solvers-retry',()=>void load(retryAppend));
 const more=control('problem-solvers-more',()=>void load(true));
 tools.append(retry,more);scroll.append(explainer,status,list,tools);
 const footer=create('div','problem-solvers-footer');footer.append(closeButton);
 modal.append(header,scroll,footer);document.body.append(modal);
 const row=control('problem-solvers-row',event=>open(event.currentTarget));
 row.id='problem-solvers-row';row.dataset.siteNoTranslate='';
 const rowText=create('span','problem-solvers-row-label'),rowCount=create('span','problem-solvers-count');
 row.append(uiIcon('users',18),rowText,rowCount,uiIcon('chevron-right',16));
 slot.replaceChildren(row);
 const triggers=[row,shortcut].filter(Boolean);
 for(const button of triggers){
  button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls',modal.id);
  button.setAttribute('aria-expanded','false');
 }

 let key=null,total=null,names=[],offset=0,turn=0,state='idle',retryAppend=false,returnTo=null,moreAvailable=false;
 function sync(){
  const value=context();
  const next=value?.key??null;
  if(next!==key)reset(next);
  return value;
 }
 function reset(next=null){
  key=next;turn++;total=null;names=[];offset=0;moreAvailable=false;retryAppend=false;state='idle';
  if(modal.open)close(false);
  list.replaceChildren();scroll.scrollTop=0;paint();
 }
 function open(anchor){
  if(!sync()||modal.open)return;
  returnTo=anchor;
  // An open mobile drawer closes when focus leaves its DOM subtree. Keeping
  // the native dialog inside the invoking slot preserves the drawer until
  // this dialog closes. A header shortcut instead opens from the body.
  (anchor===row?slot:document.body).append(modal);
  modal.hidden=false;
  modal.showModal();
  paint();
  document.documentElement.classList.add('has-problem-solvers-modal');
  for(const b of triggers)b.setAttribute('aria-expanded','true');
  scroll.scrollTop=0;
  closeIcon.focus({preventScroll:true});
  if(state==='idle')void load();
 }
 function close(refocus=true){
  if(!modal.open)return;
  if(!refocus)returnTo=null;
  modal.close();
  finishClose();
 }
 function finishClose(){
  if(modal.open)return;
  modal.hidden=true;
  document.documentElement.classList.remove('has-problem-solvers-modal');
  for(const b of triggers)b.setAttribute('aria-expanded','false');
  const button=returnTo;returnTo=null;
  if(button?.isConnected&&button.getClientRects().length)button.focus({preventScroll:true});
  if(modal.parentElement!==document.body)document.body.append(modal);
 }
 modal.addEventListener('close',finishClose);
 modal.addEventListener('cancel',event=>{event.preventDefault();close();});
 const outside=event=>{
  const r=modal.getBoundingClientRect();
  return event.target===modal&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom);
 };
 let backdropStart=false;
 modal.addEventListener('pointerdown',e=>{backdropStart=outside(e);});
 modal.addEventListener('pointercancel',()=>{backdropStart=false;});
 modal.addEventListener('click',e=>{if(backdropStart&&outside(e))close();backdropStart=false;});
 shortcut?.addEventListener('click',event=>open(event.currentTarget));
 modal.addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const controls=[...modal.querySelectorAll('button:not(:disabled),a[href]')].filter(el=>el.getClientRects().length);
  const edge=event.shiftKey?controls[0]:controls.at(-1),next=event.shiftKey?controls.at(-1):controls[0];
  if(next&&(document.activeElement===edge||!modal.contains(document.activeElement))){event.preventDefault();next.focus();}
 });

 function knownText(){return total===null?'—':new Intl.NumberFormat(siteText('mn-MN','en-US')).format(total);}
 function paint(){
  const name=siteText('Хэн бодсон бэ?','Who solved it?'), isLoading=state==='loading',failed=state==='error'||state==='offline',count=knownText();
  rowText.textContent=title.textContent=name;
  rowCount.textContent=headerCount.textContent=count;
  row.setAttribute('aria-label',name+(total===null?'':' '+count));
  explainer.textContent=siteText('“Бодсон” гэж тэмдэглэсэн, хэрэглэгчийн нэртэй хүмүүс.','Users with a username who marked this problem as solved.');
  list.setAttribute('aria-label',siteText('Бодсон хэрэглэгчид','Solvers'));
  list.setAttribute('aria-busy',String(isLoading));
  const closeName=siteText('Хаах','Close');closeIcon.title=closeName;closeIcon.setAttribute('aria-label',closeName);
  closeIcon.replaceChildren(uiIcon('x',19));closeButton.textContent=closeName;
  retry.replaceChildren(uiIcon('rotate-cw',16),siteText('Дахин оролдох','Try again'));
  more.textContent=siteText('Дараагийн 50','Next 50');
  more.hidden=!moreAvailable||failed;more.disabled=isLoading;
  retry.hidden=!failed;tools.hidden=retry.hidden&&more.hidden;
  status.hidden=state==='ready'&&names.length>0;
  status.dataset.state=state;
  if(failed){
   stateIcon.replaceChildren(uiIcon('info',22));stateTitle.textContent=siteText('Жагсаалт бэлэн биш байна','List unavailable');
   message.textContent=state==='offline'?siteText('Бодсон хүмүүсийг харахад онлайн холболт шаардлагатай.','An online connection is required to see solvers.'):
    siteText('Жагсаалтыг ачаалж чадсангүй. Дахин оролдоно уу.','Could not load the list. Try again.');
  }else if(state==='ready'){
   stateIcon.replaceChildren(uiIcon('users',23));stateTitle.textContent=siteText('Жагсаалт хоосон','No solvers yet');
   message.textContent=siteText('Хэрэглэгчийн нэртэй хүн одоогоор “Бодсон” гэж тэмдэглээгүй байна.','No user with a username has marked it as solved yet.');
  }else{
   stateIcon.replaceChildren(uiIcon('users',23));stateTitle.textContent=siteText('Бодсон хүмүүсийг ачаалж байна…','Loading solvers…');message.textContent='';
  }
  if(!modal.open)return;
  paintList();
 }
 function paintList(){
  const old=document.activeElement?.dataset?.solverName;
  list.replaceChildren(...names.map(name=>{
   const item=create('li'),href=profileHref(name),link=create(href?'a':'button','problem-solver-profile');
   if(href)link.href=href;else link.type='button';
   const handle=create('span','problem-solver-handle','@'+name);link.title='@'+name;link.dataset.solverName=name;
   const mark=create('span','problem-solver-avatar');mark.setAttribute('aria-hidden','true');mark.append(uiIcon('users',18));
   link.append(mark,handle);
   if(name===ownUsername())link.append(create('span','muted problem-solver-you',siteText('Та','You')));
   link.append(uiIcon('chevron-right',16));item.append(link);
   link.addEventListener('click',event=>{
    if(event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    event.preventDefault();close(false);openProfile(name);
   });
   return item;
  }));
  if(old)[...list.querySelectorAll('[data-solver-name]')].find(e=>e.dataset.solverName===old)?.focus({preventScroll:true});
 }
 async function load(append=false){
  const active=sync();
  if(!active||append&&!moreAvailable)return;
  const request=++turn, start=append?offset:0;
  const focusMore=append&&document.activeElement===more, focusRetry=document.activeElement===retry;
  if(!append){names=[];total=null;offset=0;moreAvailable=false;}
  const db=client();
  if(!db){state='offline';retryAppend=append;paint();return;}
  state='loading';paint();
  try{
   const result=await getSolvers(db,active.id,start);
   if(request!==turn||context()?.key!==active.key)return;
   if(!Number.isSafeInteger(result.total)||result.total<0)throw new Error('Invalid solver count');
   const firstNew=names.length;
   names=[...new Set([...names,...result.names.filter(name=>typeof name==='string'&&name.trim())])];
   total=!append||result.names.length?result.total:total;
   offset=start+result.names.length;
   moreAvailable=!!result.names.length&&offset<total;
   state='ready';paint();
   if(modal.open&&(focusMore||focusRetry)){
    const next=list.querySelectorAll('li a,li button')[firstNew]||(moreAvailable?more:closeButton);next.focus();
   }
  }catch{
   if(request!==turn||context()?.key!==active.key)return;
   state='error';retryAppend=append;paint();
   if(modal.open&&(focusMore||focusRetry))retry.focus({preventScroll:true});
  }
 }
 // Route updates can keep the canonical problem ID while changing its group
 // context. Wait for the page router before synchronizing the open dialog.
 const resyncRoute=()=>setTimeout(()=>{if(sync()&&state==='idle')void load();},0);
 window.addEventListener('hashchange',resyncRoute);
 window.addEventListener('popstate',resyncRoute);
 onSiteLanguage(paint);
 paint();
 return {load,sync,reset};
}
