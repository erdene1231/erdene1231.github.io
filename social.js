import {uiIcon} from './ui-icons.js?v=1';
import {siteText,onSiteLanguage} from './site-i18n.js?v=165';
import {bindProblemLink} from './problem-links.js?v=1';
import {avatarUrl,rpc,accountError,requestRecovery,setRecoveredPassword} from './accounts.js?v=52';
export function setupSocial(ctx) {
 const $=id=>document.getElementById(id),node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const communityTitle=$('community').querySelector('.section-head h2');
 const labelPersonActions=button=>{
  const label=siteText('Найз болон дагалтыг удирдах','Manage friendship and following'),name=button.dataset.personName;
  button.title=label;button.setAttribute('aria-label',name?label+' · '+name:label);
 };
 const labelCommunity=()=>{
  for(const button of $('leaderboard-list').querySelectorAll('.community-person-actions'))labelPersonActions(button);
  for(const [node,mn,en,icon] of [[communityTitle,'Хэрэглэгчид','Community'],
    [$('leaderboard-tab'),'Бүх хэрэглэгч','All users','users'],
    [$('friends-tab'),'Найзууд','Friends','users-2'],
    [$('following-tab'),'Дагаж буй','Following','user-2'],
    [$('people-clear'),'Арилгах','Clear'],[$('rank-help'),'Эрэмбийн тухай','How ranks work'],
    [$('friends-help'),'Тусламж','Help'],[$('following-help'),'Дагах тухай','About following'],
    [$('people-rank-label'),'Байр','Rank'],[$('people-user-label'),'Хэрэглэгч','User'],
    [$('people-school-label'),'Сургууль','School'],[$('people-score-label'),'Бодсон','Solved'],
    [$('public-profile-title'),'Нийтийн профайл','Public profile']]){
   node.dataset.siteNoTranslate='';node.textContent=siteText(mn,en);
   if(icon)node.prepend(uiIcon(icon));
  }
 };
 labelCommunity();onSiteLanguage(labelCommunity);
 let tab='leaderboard',page=0,friendPage=0,followPage=0,leaderToken=0,friendToken=0,followToken=0,profileToken=0,viewedId=null,relation='guest',accountId=null,searchTimer;
 let ownTotal=null;const ownTotalNodes=new WeakMap();
 function paintOwnTotal(label){
  const row=ownTotalNodes.get(label);if(!row)return;
  const personal=row.userId===ctx.user()?.id&&Number.isFinite(ownTotal);
  const n=personal?ownTotal:row.publicCount;
  const text=personal?siteText(n+' бодлого',n+(n===1?' problem':' problems')):siteText(n+' бодсон',n+' solved');
  if(label.textContent!==text)label.textContent=text;
  label.title=personal&&ownTotal!==row.publicCount?siteText('Таны бодсон нийт. Нийтийн байрлалд '+row.publicCount+' бодлого тооцсон.','Your total. Public rank uses '+row.publicCount+' solves.'):'';
 }
 function refreshOwnTotal(total=ownTotal){
  ownTotal=total;
  let mismatch=false;
  for(const label of $('leaderboard-list').querySelectorAll('.person-score')){
   paintOwnTotal(label);
   const row=ownTotalNodes.get(label);
   mismatch ||= row?.userId===ctx.user()?.id&&Number.isFinite(total)&&total>row.publicCount;
  }
  $('leaderboard-import-note').hidden=!mismatch;
  $('leaderboard-import-note-text').textContent=siteText('Зарим хувийн бодолт нийтийн эрэмбэд хараахан ороогүй байна. Баталгаажсан Codeforces бодолт автоматаар нэмэгдэнэ.','Some private solves are not in the public ranking yet. Verified Codeforces solves are included automatically.');
  $('leaderboard-import-action').textContent=siteText('Account холбох','Connect accounts');
 }
 $('leaderboard-import-action').onclick=()=>{
  ctx.openAccount?.('settings');
  const section=$('external-judge-progress');
  requestAnimationFrame(()=>{section?.scrollIntoView({block:'start'});section?.querySelector('input')?.focus({preventScroll:true});});
 };
 let recoveryEmail='',verifiedId=null,recoveryBusy=false,recoveryTurn=0,recoveryTimer;
 const recoveryDeadlines=new Map();
 function avatar(profile){const n=node('span','avatar',((profile.full_name||profile.username||'?').trim()[0]||'?').toUpperCase()),url=avatarUrl(ctx.client(),profile);if(url){const img=node('img');img.src=url;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();n.append(img);}return n;}
 function person(profile,rank){
  const b=node('button','person');b.type='button';
  if(rank!=null)b.append(node('span','community-rank','#'+rank));
  const identity=node('span','person-identity'),info=node('span','person-info');
  info.append(node('strong','',profile.full_name||profile.username||'Нэрээ тохируулаагүй'),
   node('small','',profile.username?'@'+profile.username:'Username тохируулаагүй'));
  identity.append(avatar(profile),info);
  b.append(identity,node('small','person-school',profile.school||'Сургууль оруулаагүй'));
  const scores=node('span','person-score',profile.solved_count+' бодсон');
  if(rank!=null){
   scores.dataset.siteNoTranslate='';ownTotalNodes.set(scores,{userId:profile.user_id,publicCount:Number(profile.solved_count)});paintOwnTotal(scores);
  }
  b.append(scores);b.onclick=()=>ctx.viewProfile?ctx.viewProfile(profile.user_id):void openProfile(profile.user_id);
  return b;
 }
 function online(){if(ctx.client())return true;$('community-message').textContent='Онлайн account холболт шаардлагатай.';return false;}
 async function loadLeaderboard(){
  if(tab!=='leaderboard'||!online())return;delete $('community-message').dataset.communityEmpty;const token=++leaderToken;$('community-message').textContent='Хэрэглэгчдийг ачаалж байна…';$('leaderboard-list').replaceChildren();$('leaderboard-import-note').hidden=true;$('leader-next').disabled=true;$('leader-prev').disabled=true;
  try{const rows=await rpc(ctx.client(),'get_leaderboard',{p_offset:page*50,p_limit:50,p_search:$('people-search').value.trim()});if(token!==leaderToken)return;
   for(const p of rows||[]){
    const li=node('li');li.append(person(p,p.rank));
    if(ctx.user()&&ctx.user().id!==p.user_id){
     const manage=node('button','community-person-actions');
     manage.type='button';manage.dataset.personName=p.full_name||p.username||'';manage.dataset.siteNoTranslate='';
     labelPersonActions(manage);manage.setAttribute('aria-haspopup','dialog');
     manage.append(uiIcon('ellipsis',18));manage.onclick=()=>void openProfile(p.user_id);
     li.append(manage);
    }
    $('leaderboard-list').append(li);
   }
   refreshOwnTotal();
   const total=Number(rows?.[0]?.total_count||0);$('people-count').textContent=total+' хэрэглэгч';$('leader-page').textContent=(page+1)+'-р хуудас';$('leader-prev').disabled=page===0;$('leader-next').disabled=(page+1)*50>=total;
   $('community-message').toggleAttribute('data-community-empty',!rows?.length);
   $('community-message').textContent=rows?.length?'':$('people-search').value.trim()?siteText('Тохирох хэрэглэгч олдсонгүй. Өөр нэр эсвэл сургууль хайгаарай.','No matching users. Try another name or school.'):siteText('Одоогоор хэрэглэгч алга. Дараа дахин ачаална уу.','No users to display yet. Try refreshing later.');
   if(!rows?.length)$('community-message').prepend(uiIcon('search-x',22));
  }catch(e){if(token===leaderToken)$('community-message').textContent=accountError(e);}
 }
 async function loadFriends(){
  if(tab!=='friends')return;const token=++friendToken,uid=ctx.user()?.id;$('friends-list').replaceChildren();$('friend-next').disabled=true;$('friend-prev').disabled=true;
  if(!uid){$('community-message').textContent='Friends хэсгийг ашиглахын тулд нэвтэрнэ үү.';$('friends-count').textContent='';return;}if(!online())return;
  $('community-message').textContent='Friends жагсаалтыг ачаалж байна…';
  try{const rows=await rpc(ctx.client(),'get_friends',{p_kind:$('friend-kind').value,p_offset:friendPage*50,p_limit:50});if(token!==friendToken||uid!==ctx.user()?.id)return;
   if(!rows?.length&&friendPage>0){friendPage--;return loadFriends();}
   for(const p of rows||[]){const li=node('li');li.append(person(p));const actions=node('div','friend-actions');addActions(actions,p.relationship,p.user_id);li.append(actions);$('friends-list').append(li);}
   const total=Number(rows?.[0]?.total_count||0);$('friends-count').textContent=total+' хэрэглэгч';$('friend-page').textContent=(friendPage+1)+'-р хуудас';$('friend-prev').disabled=friendPage===0;$('friend-next').disabled=(friendPage+1)*50>=total;$('community-message').textContent=rows?.length?'':'Энэ жагсаалт одоогоор хоосон байна.';
  }catch(e){if(token===friendToken&&uid===ctx.user()?.id)$('community-message').textContent=accountError(e);}
 }
 async function loadFollowing(){
  if(tab!=='following')return;const token=++followToken,uid=ctx.user()?.id;$('following-list').replaceChildren();$('follow-prev').disabled=true;$('follow-next').disabled=true;
  if(!uid){$('community-message').textContent='Following хэсгийг ашиглахын тулд нэвтэрнэ үү.';$('following-count').textContent='';return;}if(!online())return;$('community-message').textContent='Following ачаалж байна…';
  try{const rows=await rpc(ctx.client(),'get_following',{p_offset:followPage*50,p_limit:50});if(token!==followToken||uid!==ctx.user()?.id)return;
   if(!rows?.length&&followPage>0){followPage--;return loadFollowing();}
   for(const p of rows||[]){const li=node('li');li.append(person(p));const actions=node('div','friend-actions');addFollow(actions,p.user_id,true);li.append(actions);$('following-list').append(li);}
   const total=Number(rows?.[0]?.total_count||0);$('following-count').textContent=total+' хэрэглэгч';$('follow-page').textContent=(followPage+1)+'-р хуудас';$('follow-prev').disabled=followPage===0;$('follow-next').disabled=(followPage+1)*50>=total;$('community-message').textContent=rows?.length?'':'Following жагсаалт одоогоор хоосон байна.';
  }catch(e){if(token===followToken&&uid===ctx.user()?.id)$('community-message').textContent=accountError(e);}
 }
 function addFollow(container,id,following){if(!ctx.user()||ctx.user().id===id)return;const b=node('button','',following?'Follow болих':'Follow хийх');b.type='button';b.onclick=async()=>{const uid=ctx.user()?.id;b.disabled=true;const msg=$('public-profile').open&&viewedId===id?$('public-profile-message'):$('community-message');
  try{await rpc(ctx.client(),'follow_action',{p_user_id:id,p_follow:!following});if(uid!==ctx.user()?.id)return;if(viewedId===id&&$('public-profile').open)await openProfile(id);if(tab==='following')await loadFollowing();msg.textContent=following?'Follow больсон.':'Following-д нэмэгдлээ.';}
  catch(e){if(uid===ctx.user()?.id)msg.textContent=accountError(e);}finally{b.disabled=false;}};container.append(b);}
 function addActions(container,status,id){
  const actions=status==='incoming'?[['accept','Зөвшөөрөх'],['decline','Татгалзах']]:status==='outgoing'?[['cancel','Хүсэлт цуцлах']]:status==='friend'?[['remove','Найзаас хасах']]:status==='none'?[['request','Найзын хүсэлт илгээх']]:[];
  for(const [action,label] of actions){const b=node('button',action==='accept'||action==='request'?'primary':'',label);b.type='button';b.onclick=()=>void act(id,action,b);container.append(b);}
 }
 async function act(id,action,button){const uid=ctx.user()?.id;if(!uid)return;button.disabled=true;const msg=viewedId===id&&$('public-profile').open?$('public-profile-message'):$('community-message');msg.textContent='Хадгалж байна…';
  try{await rpc(ctx.client(),'friend_action',{p_user_id:id,p_action:action});if(uid!==ctx.user()?.id)return;msg.textContent='Хадгалагдлаа.';if(viewedId===id&&$('public-profile').open)await openProfile(id);if(tab==='friends')await loadFriends();else if(tab==='following')await loadFollowing();}
  catch(e){if(uid===ctx.user()?.id)msg.textContent=accountError(e);}finally{button.disabled=false;}
 }
 async function openProfile(id){
  const token=++profileToken,uid=ctx.user()?.id;viewedId=id;$('auth').close();$('public-profile-body').replaceChildren();$('public-profile-actions').replaceChildren();$('public-solved').replaceChildren();$('public-trying').replaceChildren();$('public-profile-message').textContent='Profile ачаалж байна…';if(!$('public-profile').open)$('public-profile').showModal();
  try{const [rows,progress,status,following]=await Promise.all([rpc(ctx.client(),'get_public_profile',{p_user_id:id}),rpc(ctx.client(),'get_public_progress',{p_user_id:id}),uid?rpc(ctx.client(),'get_friend_status',{p_user_id:id}):Promise.resolve('guest'),uid&&uid!==id?rpc(ctx.client(),'is_following',{p_user_id:id}):Promise.resolve(false)]);
   if(token!==profileToken||uid!==ctx.user()?.id||!$('public-profile').open)return;const p=rows?.[0];if(!p)throw new Error('Profile олдсонгүй.');relation=status;
   const head=node('div','profile-heading');head.append(avatar(p));const info=node('div'),name=node('h3','',p.full_name||p.username||'Нэрээ тохируулаагүй');
   name.id='public-profile-name';info.append(name,node('p','profile-username',p.username?'@'+p.username:'Username тохируулаагүй'),node('p','muted',p.school||'Сургууль оруулаагүй'));head.append(info);$('public-profile-body').append(head);
   const known=new Map(ctx.problems().map(p=>[p.id,p])),solved=(progress||[]).filter(x=>x.status==='solved'&&known.has(x.problem_id)),trying=(progress||[]).filter(x=>x.status==='trying'&&known.has(x.problem_id)),percent=ctx.problems().length?Math.round(solved.length/ctx.problems().length*100):0;
   const stats=node('dl','profile-stats');
   for(const [value,mn,en] of [[solved.length,'Бодсон','Solved'],[trying.length,'Бодож байгаа','In progress'],[percent+'%','Ахиц','Progress'],[p.rank!=null?'#'+p.rank:'—','Байр','Rank']]){
    const stat=node('div'),label=node('dt','',siteText(mn,en));label.dataset.siteNoTranslate='';stat.append(label,node('dd','',value));stats.append(stat);
   }
   $('public-profile-body').append(stats);const bar=node('progress');bar.max=100;bar.value=percent;bar.setAttribute('aria-label',siteText('Бодсон хувь','Solved percentage'));$('public-profile-body').append(bar);
   for(const [items,target] of [[solved,'public-solved'],[trying,'public-trying']]){for(const x of items){const task=known.get(x.problem_id),li=node('li'),b=bindProblemLink(node('a','profile-problem-link','#'+task.number+' · '+task.title+' · '+task.ref),task,()=>{$('public-profile').close();ctx.openProblem(task);});li.append(b);$(target).append(li);}if(!items.length)$(target).append(node('li','muted','Одоогоор байхгүй.'));}
   addActions($('public-profile-actions'),relation,id);addFollow($('public-profile-actions'),id,following);
   if(relation==='self'){const b=node('button','','Profile засах');b.onclick=()=>{$('public-profile').close();ctx.openAccount();};$('public-profile-actions').append(b);}
   if(relation==='guest')$('public-profile-actions').append(node('p','muted','Найзын хүсэлт илгээхийн тулд нэвтэрнэ үү.'));
   $('public-profile-message').textContent='Онлайнаар хадгалсан ахиц болон баталгаажсан Codeforces бодолтууд.';
  }catch(e){if(token===profileToken&&uid===ctx.user()?.id)$('public-profile-message').textContent=accountError(e);}
 }
 async function byUsername(name){if(!online())return;const token=++profileToken;try{const id=await rpc(ctx.client(),'get_profile_id',{p_username:name});if(token!==profileToken)return;if(id){$('auth').close();if(ctx.viewProfile)ctx.viewProfile(id);else await openProfile(id);}else ctx.notice('Profile олдсонгүй.');}catch(e){ctx.notice(accountError(e));}}
 function chooseTab(next){leaderToken++;friendToken++;followToken++;tab=next;const message=$('community-message'),panel=$(tab+'-panel');delete message.dataset.communityEmpty;panel.querySelector('.people-toolbar').after(message);$('leaderboard-panel').hidden=tab!=='leaderboard';$('friends-panel').hidden=tab!=='friends';$('following-panel').hidden=tab!=='following';$('leaderboard-tab').setAttribute('aria-selected',String(tab==='leaderboard'));$('friends-tab').setAttribute('aria-selected',String(tab==='friends'));$('following-tab').setAttribute('aria-selected',String(tab==='following'));if(tab==='leaderboard')void loadLeaderboard();else if(tab==='friends')void loadFriends();else void loadFollowing();}
 const communityRoute=()=>{const h=location.hash;if(['#community','#friends','#following'].includes(h))chooseTab(h==='#friends'?'friends':h==='#following'?'following':'leaderboard');};
 window.addEventListener('hashchange',communityRoute);communityRoute();
 $('following-tab').onclick=()=>{location.hash='#following';};$('leaderboard-tab').onclick=()=>{location.hash='#community';};$('friends-tab').onclick=()=>{location.hash='#friends';};$('refresh-community').onclick=()=>{if(tab==='leaderboard')void loadLeaderboard();else if(tab==='friends')void loadFriends();else void loadFollowing();};
 $('people-search').addEventListener('input',()=>{$('people-clear').hidden=!$('people-search').value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{page=0;void loadLeaderboard();},300);});
 $('people-clear').onclick=()=>{clearTimeout(searchTimer);$('people-search').value='';$('people-search').focus();$('people-clear').hidden=true;page=0;void loadLeaderboard();};
 $('leader-prev').onclick=()=>{if(page>0){page--;void loadLeaderboard();}};$('leader-next').onclick=()=>{page++;void loadLeaderboard();};
 $('friend-kind').onchange=()=>{friendPage=0;void loadFriends();};$('friend-prev').onclick=()=>{if(friendPage>0){friendPage--;void loadFriends();}};$('friend-next').onclick=()=>{friendPage++;void loadFriends();};
 $('follow-prev').onclick=()=>{if(followPage>0){followPage--;void loadFollowing();}};$('follow-next').onclick=()=>{followPage++;void loadFollowing();};
 $('my-profile').onclick=()=>{if(ctx.user()){$('auth').close();if(ctx.viewProfile)ctx.viewProfile(ctx.user().id);else void openProfile(ctx.user().id);}};$('refresh-public-profile').onclick=()=>{if(viewedId)void openProfile(viewedId);};$('public-profile').addEventListener('close',()=>{profileToken++;});
 // The email link authenticates recovery; only PASSWORD_RECOVERY opens the new-password form.
 const recoveryKey=email=>email.toLowerCase();
 const recoveryWait=email=>Math.max(0,Math.ceil(((recoveryDeadlines.get(recoveryKey(email))||0)-Date.now())/1000));
 function updateRecoveryCooldown(){
  const label=$('recovery-cooldown'),panel=$('recovery-link-panel');
  const seconds=panel.hidden?0:recoveryWait(recoveryEmail);
  label.hidden=!seconds;label.dataset.siteNoTranslate='';
  if(seconds)label.textContent=siteText('Дахин авах хүртэл '+seconds+' секунд','Resend available in '+seconds+' s');
  $('resend-recovery-link').disabled=recoveryBusy||!!seconds;
  clearTimeout(recoveryTimer);
  if(seconds)recoveryTimer=setTimeout(updateRecoveryCooldown,1000);
 }
 function recoveryStage(stage){
  for(const id of ['recovery-email-form','recovery-link-panel','recovery-password-form'])$(id).hidden=id!==stage;
  const message=$('recovery-message'),panel=$('recovery-link-panel');
  if(stage==='recovery-link-panel')panel.firstElementChild.after(message);
  else $('recovery-email-form').before(message);
  updateRecoveryCooldown();
 }
 function resetRecovery(){recoveryTurn++;verifiedId=null;recoveryEmail='';$('recovery-password').value='';$('recovery-confirm').value='';recoveryStage('recovery-email-form');}
 function startRecovery(){resetRecovery();$('recovery-email').value=$('email')?.value.trim()||ctx.user()?.email||'';$('recovery-message').textContent=$('recovery').hasAttribute('data-account-refined')?'':'Email дээрх баталгаажуулах холбоосоор нууц үгээ шинэчилнэ.';$('auth').close();if(!$('recovery').open)$('recovery').showModal();}
 async function sendLink(event,resend=false){event?.preventDefault();if(recoveryBusy||!ctx.client())return;if(!resend&&!$('recovery-email-form').reportValidity())return;
  const email=resend?recoveryEmail:$('recovery-email').value.trim();if(recoveryWait(email)){$('recovery-message').textContent='Дахин холбоос авахын өмнө нэг минут хүлээнэ үү.';return;}
  const turn=recoveryTurn;recoveryBusy=true;$('send-recovery-link').disabled=true;$('resend-recovery-link').disabled=true;$('recovery-message').textContent='Холбоос илгээж байна…';
  try{await requestRecovery(ctx.client(),email,location.origin+'/');recoveryDeadlines.set(recoveryKey(email),Date.now()+60000);if(turn!==recoveryTurn)return;recoveryEmail=email;verifiedId=null;recoveryStage('recovery-link-panel');$('recovery-destination').textContent=email;$('recovery-message').textContent=siteText('Энэ email-д бүртгэл байгаа бол баталгаажуулах холбоос илгээгдэнэ. Inbox болон spam хавтсаа шалгаарай.','If an account exists for this address, a verification link will be sent. Check your inbox and spam folder.');if(!resend)$('change-recovery-email').focus();}
  catch(e){if(turn===recoveryTurn)$('recovery-message').textContent=accountError(e);}finally{recoveryBusy=false;$('send-recovery-link').disabled=false;updateRecoveryCooldown();}
 }
 $('forgot-password').onclick=startRecovery;$('recovery-email-form').onsubmit=e=>void sendLink(e);$('resend-recovery-link').onclick=()=>void sendLink(null,true);$('change-recovery-email').onclick=()=>{if(recoveryBusy)return;resetRecovery();$('recovery-message').textContent='Email хаягаа оруулна уу.';$('recovery-email').focus();};
 // Never display provider error descriptions or tokens from callback URLs.
 const callbackURL=new URL(location.href),callbackHash=new URLSearchParams(callbackURL.hash.slice(1));
 if(callbackURL.searchParams.has('error')||callbackURL.searchParams.has('error_code')||callbackHash.has('error')||callbackHash.has('error_code')){
  $('auth-feedback').textContent='Баталгаажуулах холбоос хүчингүй эсвэл хугацаа нь дууссан байна. Шинэ холбоос аваад дахин оролдоно уу.';
  for(const key of ['error','error_code','error_description']){callbackURL.searchParams.delete(key);callbackHash.delete(key);}
  callbackURL.hash=callbackHash.toString();history.replaceState(null,'',callbackURL.pathname+callbackURL.search+callbackURL.hash);
  if(!$('auth').open)$('auth').showModal();
 }
 $('recovery-password-form').onsubmit=async e=>{e.preventDefault();if(recoveryBusy||!$('recovery-password-form').reportValidity())return;recoveryBusy=true;$('save-recovery-password').disabled=true;
  try{await setRecoveredPassword(ctx.client(),verifiedId,$('recovery-password').value,$('recovery-confirm').value);resetRecovery();recoveryStage('done');$('recovery-message').textContent='Нууц үг шинэчлэгдлээ. Account руугаа нэвтэрсэн байна.';}
  catch(error){$('recovery-message').textContent=accountError(error);}finally{recoveryBusy=false;$('save-recovery-password').disabled=false;}
 };
 $('recovery').addEventListener('close',()=>{if(!$('recovery').open)resetRecovery();});
 return {
  connected(){return tab==='leaderboard'?loadLeaderboard():tab==='friends'?loadFriends():loadFollowing();},
  accountChanged(){const id=ctx.user()?.id||null;$('my-profile').hidden=!id;$('forgot-password').hidden=!ctx.client();if(id===accountId)return;accountId=id;friendToken++;followToken++;profileToken++;$('friends-list').replaceChildren();$('following-list').replaceChildren();if($('public-profile').open)void openProfile(viewedId);if(tab==='friends')void loadFriends();else if(tab==='following')void loadFollowing();else if($('leaderboard-list').childElementCount)void loadLeaderboard();},
  authEvent(event,session){if(event==='PASSWORD_RECOVERY'&&session?.user){recoveryTurn++;verifiedId=session.user.id;$('recovery-password').value='';$('recovery-confirm').value='';recoveryStage('recovery-password-form');$('recovery-message').textContent='Email баталгаажлаа. Шинэ нууц үгээ оруулна уу.';$('auth').close();if(!$('recovery').open)$('recovery').showModal();}},
  byUsername,openProfile,refreshOwnTotal,
 };
}
