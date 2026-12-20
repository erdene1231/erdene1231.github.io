import {siteText} from './site-i18n.js?v=165';
import {normalizeUsername}from'./community.js?v=52';
import {AVATAR_BUCKET,resizeAvatar,validateAvatar,avatarUrl,rpc}from'./accounts.js?v=52';
const reserved=new Set(['admin','administrator','root','system','support','moderator','erdeneclub','api','auth','null','undefined','constructor','prototype']);
export function validateAdminProfileChanges(values,existing){
 if(!values||typeof values!=='object'||Object.keys(values).some(k=>!['first_name','last_name','username'].includes(k)))throw Error('Зөвхөн овог, нэр, username засна.');
 const first_name=String(values.first_name??'').trim(),last_name=String(values.last_name??'').trim(),username=normalizeUsername(values.username??'');
 if(first_name.length>100||last_name.length>100||[last_name,first_name].filter(Boolean).join(' ').length>100||/[\u0000-\u001f\u007f]/.test(first_name+last_name))throw Error('Овог нэр нийлээд 100 тэмдэгт хүртэл байна.');
 if(reserved.has(username)&&username!==existing?.username)throw Error('Энэ username нөөцлөгдсөн байна.');
 return{first_name,last_name,username};
}
export async function saveAdminProfile(client,profile,values,file,current=()=>true){
 if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(profile?.user_id||'')||!/^[0-9a-f]{32}$/.test(profile?.snapshot||''))throw Error('Хэрэглэгчийн мэдээллийг дахин ачаална уу.');
 const changes=validateAdminProfileChanges(values,profile);let uploaded=null,committed=false;
 const requireCurrent=()=>{if(!current())throw Error('ACCOUNT_CHANGED');};requireCurrent();
 try{
  if(file){const blob=await resizeAvatar(file);requireCurrent();if(blob.type!=='image/webp'||!blob.size||blob.size>2097152)throw Error('Зургийг WebP болгон бэлтгэж чадсангүй.');
   const path=await rpc(client,'admin_prepare_profile_avatar',{p_target:profile.user_id,p_expected:profile.snapshot});requireCurrent();
   if(typeof path!=='string'||!path.startsWith(profile.user_id+'/admin_')||!/^[-a-zA-Z0-9_/]+\.webp$/.test(path))throw Error('Зургийн target зам буруу байна.');
   const result=await client.storage.from(AVATAR_BUCKET).upload(path,blob,{contentType:'image/webp',upsert:false});if(result.error)throw result.error;uploaded=path;requireCurrent();changes.avatar_path=path;
  }
  requireCurrent();const result=await rpc(client,'admin_save_profile',{p_target:profile.user_id,p_expected:profile.snapshot,p_changes:changes});committed=true;return result;
 }catch(error){if(uploaded&&!committed)await client.storage.from(AVATAR_BUCKET).remove([uploaded]).catch(()=>{});throw error;}
}
export function setupAdminProfiles(root,ctx){
 let allowed=false,accountId=null,authTurn=0,listTurn=0,docTurn=0,searchTimer,offset=0,total=0;
 let entry=null,profile=null,dirty=false,busy=false,rows=[];
 const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const t=(mn,en)=>siteText(mn,en),btn=(mn,en,fn)=>{const b=node('button',t(mn,en));b.type='button';b.onclick=fn;return b;};
 const langLabels=[];
 function localized(n,mn,en){langLabels.push([n,mn,en]);return n;}
 const heading=localized(node('h1'),'Хэрэглэгчийн мэдээлэл','User management'),access=node('p');
 const panel=node('section'), search=node('input'), list=node('ul'), paging=node('div'), range=node('span');
 const header=node('div'),count=node('span'),columns=node('div');
 header.className='owner-directory-heading';count.className='owner-directory-count';header.append(heading,count);
 columns.className='owner-directory-columns';columns.setAttribute('aria-hidden','true');
 for(const [mn,en] of [['Нэр','Name'],['Username','Username'],['Эрх','Role'],['Үйлдэл','Action']])columns.append(localized(node('span'),mn,en));
 const listStatus=node('p');listStatus.role='status';listStatus.setAttribute('aria-live','polite');
 panel.className='owner-directory';list.className='owner-users-list';paging.className='auth-actions';
 search.type='search';search.maxLength=80;search.autocomplete='off';
 const previous=localized(btn('Өмнөх','Previous',()=>{offset=Math.max(0,offset-50);void loadList();}),'Өмнөх','Previous');
 const next=localized(btn('Дараах','Next',()=>{offset+=50;void loadList();}),'Дараах','Next');
 paging.append(previous,range,next);panel.append(search,listStatus,columns,list,paging);
 const editor=node('dialog'), head=node('div'), title=node('h2'), status=node('p'), photo=node('img'), form=node('form'), controls=node('div');
 editor.classList.add('wide-dialog','owner-user-dialog');editor.setAttribute('aria-labelledby','owner-user-title');
 title.id='owner-user-title';head.className='dialog-head';
 const close=btn('Хаах','Close',()=>requestClose());close.setAttribute('data-owner-close','');head.append(title,close);
 status.role='status';status.setAttribute('aria-live','polite');controls.className='auth-actions';
 const fields={};
 for(const [key,mn,en] of [['last_name','Овог','Family name'],['first_name','Нэр','Given name'],['username','Username','Username']]){
  const label=node('label'),word=localized(node('span'),mn,en),input=node('input');
  input.name=key;input.maxLength=key==='username'?24:100;input.required=key==='username';input.autocomplete='off';
  input.oninput=()=>{dirty=true;};label.append(word,input);form.append(label);fields[key]=input;
 }
 const picture=node('label'),file=node('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';
 picture.append(localized(node('span'),'Шинэ профайл зураг','New profile picture'),file);file.onchange=()=>{dirty=true;};
 photo.width=photo.height=96;photo.hidden=true;
 const save=localized(node('button'),'Өөрчлөлт хадгалах','Save changes');save.type='submit';save.className='primary';
 const reload=localized(btn('Дахин ачаалах','Reload',()=>{if(!dirty||window.confirm(t('Хадгалаагүй өөрчлөлтийг орхих уу?','Discard unsaved changes?')))void edit(entry);}),
  'Дахин ачаалах','Reload');
 const role=btn('Админ болгох','Grant admin access',()=>void changeRole());role.dataset.ownerRole='';
 controls.append(save,reload,role);form.prepend(photo);form.append(picture,controls);
 editor.append(head,status,form);
 root.classList.add('admin-profile-editor');root.replaceChildren(header,access,panel,editor);
 const permitted=()=>allowed&&!!ctx.user()?.id;
 const route=()=>location.hash==='#admin-users';
 function labels(){
  for(const [n,mn,en] of langLabels)n.textContent=t(mn,en);
  const name=t('Хэрэглэгч хайх','Search users');search.placeholder=name;search.setAttribute('aria-label',name);
  close.textContent=t('Хаах','Close');photo.alt=t('Одоогийн профайл зураг','Current profile picture');
 }
 function lock(){
  panel.hidden=!permitted();
  count.hidden=!permitted();
  count.textContent=t(total+' хэрэглэгч',total+(total===1?' user':' users'));
  access.hidden=permitted();access.textContent=t('Зөвхөн платформын эзэмшигч нээнэ.','Only the platform owner can open this page.');
  previous.disabled=offset===0;next.disabled=offset+50>=total;
  form.hidden=!profile;
  for(const c of form.elements)c.disabled=busy||!permitted()||!profile;
  close.disabled=busy;
  role.hidden=!entry||entry.is_owner;
  role.textContent=entry?.is_admin?t('Админ эрх цуцлах','Revoke admin access'):t('Админ болгох','Grant admin access');
  role.classList.toggle('danger',!!entry?.is_admin);
 }
 function clearEditor(){
  docTurn++;busy=false;dirty=false;profile=null;entry=null;form.reset();photo.removeAttribute('src');photo.hidden=true;status.textContent='';
  if(editor.open)editor.close();lock();
 }
 function requestClose(){
  if(busy||dirty&&!window.confirm(t('Хадгалаагүй өөрчлөлтийг орхих уу?','Discard unsaved changes?')))return;
  clearEditor();
 }
 editor.addEventListener('cancel',e=>{e.preventDefault();requestClose();});
 function paint(){
  list.replaceChildren();
  for(const item of rows){
   const li=node('li'),b=btn('Засах','Edit',()=>void edit(item));
   b.className='owner-user-row';b.dataset.ownerUser=item.username;
   const badge=node('small',item.is_owner?'Owner':item.is_admin?'Admin':t('Гишүүн','Member'));
   const editLabel=node('span',t('Засах','Edit'));editLabel.className='owner-user-edit';
   b.replaceChildren(node('strong',item.full_name||'—'),node('span','@'+item.username),badge,editLabel);
   li.append(b);list.append(li);
  }
  range.textContent=total?(offset+1)+'–'+Math.min(total,offset+50)+' / '+total:'0';
  lock();
 }
 async function loadList(){
  if(!permitted()||!route())return;
  const turn=++listTurn,uid=ctx.user()?.id;listStatus.textContent=t('Ачаалж байна…','Loading…');
  try{
   const result=await rpc(ctx.client(),'owner_list_users',{p_query:search.value,p_offset:offset});
   if(turn!==listTurn||!permitted()||uid!==ctx.user()?.id||!route())return;
   if(!result||!Array.isArray(result.users)||!Number.isFinite(result.total))throw Error('Invalid directory');
   rows=result.users;total=result.total;offset=result.offset;
   listStatus.textContent=rows.length?'':t('Хэрэглэгч олдсонгүй.','No matching users.');
   paint();
  }catch(e){if(turn===listTurn){if(e?.code==='42501'){allowed=false;ctx.navigation?.(false);clearEditor();rows=[];paint();}
   listStatus.textContent=t('Жагсаалтыг ачаалж чадсангүй.','Could not load users.');}}
 }
 search.oninput=()=>{offset=0;listTurn++;clearTimeout(searchTimer);searchTimer=setTimeout(()=>void loadList(),200);};
 function fill(value){
  profile=value;dirty=false;file.value='';
  for(const [key,input] of Object.entries(fields))input.value=profile[key]??'';
  title.textContent='@'+profile.username;
  const src=avatarUrl(ctx.client(),profile);photo.hidden=!src;if(src)photo.src=src;else photo.removeAttribute('src');
 }
 function failure(e){
  return e?.code==='40001'?t('Мэдээлэл өөрчлөгдсөн байна. Дахин ачаална уу.','This profile changed. Reload before editing.'):
   e?.code==='23505'?t('Энэ username ашиглагдаж байна.','That username is taken.'):
   e?.code==='42501'?t('Эзэмшигчийн эрх шаардлагатай.','Platform owner access required.'):
   t('Үйлдлийг хийж чадсангүй. Дахин оролдоно уу.','The action failed. Try again.');
 }
 async function edit(item){
  if(!permitted()||busy||!item)return;
  const turn=++docTurn,uid=ctx.user()?.id;entry=item;profile=null;dirty=false;busy=true;
  title.textContent='@'+item.username;status.textContent=t('Ачаалж байна…','Loading…');lock();
  if(!editor.open)editor.showModal();
  try{
   const result=await rpc(ctx.client(),'admin_profile_for_edit',{p_target:item.user_id});
   if(turn!==docTurn||!permitted()||uid!==ctx.user()?.id)return;
   fill(result);status.textContent='';
  }catch(e){if(turn===docTurn)status.textContent=failure(e);}
  finally{if(turn===docTurn){busy=false;lock();}}
 }
 async function changeRole(){
  if(!permitted()||!profile||!entry||entry.is_owner||busy)return;
  const target=entry,turn=++docTurn,uid=ctx.user()?.id,grant=!target.is_admin;
  const name='@'+target.username;
  if(!window.confirm(grant?t(name+' хэрэглэгчид админ эрх өгөх үү?','Grant admin access to '+name+'?'):
    t(name+' хэрэглэгчийн админ эрхийг цуцлах уу?','Revoke admin access for '+name+'?')))return;
  busy=true;lock();
  try{
   await rpc(ctx.client(),grant?'admin_grant':'admin_revoke',{p_user_id:target.user_id});
   if(turn!==docTurn||uid!==ctx.user()?.id||!permitted())return;
   entry={...target,is_admin:grant};offset=0;void loadList();
   status.textContent=grant?t('Админ эрх олголоо.','Admin access granted.'):t('Админ эрх цуцаллаа.','Admin access revoked.');
  }catch(e){if(turn===docTurn)status.textContent=failure(e);}
  finally{if(turn===docTurn){busy=false;lock();}}
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(!permitted()||busy||!profile||!form.reportValidity())return;
  const values=Object.fromEntries(Object.entries(fields).map(([k,input])=>[k,input.value]));
  try{validateAdminProfileChanges(values,profile);if(file.files[0])validateAvatar(file.files[0]);}
  catch(error){status.textContent=error.message;return;}
  const turn=++docTurn,uid=ctx.user()?.id,target=profile.user_id;busy=true;lock();status.textContent=t('Хадгалж байна…','Saving…');
  try{
   const saved=await saveAdminProfile(ctx.client(),profile,values,file.files[0],()=>turn===docTurn&&permitted()&&uid===ctx.user()?.id&&profile?.user_id===target);
   if(turn!==docTurn||uid!==ctx.user()?.id)return;
   fill(saved);entry={...entry,username:saved.username};void loadList();ctx.saved?.(saved);
   status.textContent=t('Хадгалагдлаа.','Saved.');
  }catch(error){if(turn===docTurn)status.textContent=failure(error);}
  finally{if(turn===docTurn){busy=false;lock();}}
 };
 function invalidate(){
  listTurn++;authTurn++;allowed=false;rows=[];total=offset=0;search.value='';listStatus.textContent='';
  clearTimeout(searchTimer);clearEditor();paint();ctx.navigation?.(false);
 }
 async function recheck(){
  const uid=ctx.user()?.id;if(!uid||!ctx.client())return;
  const turn=++authTurn;
  try{
   const isOwner=await rpc(ctx.client(),'is_platform_owner');
   if(turn!==authTurn||uid!==ctx.user()?.id)return;
   allowed=isOwner===true;ctx.navigation?.(allowed);lock();
   if(allowed&&route())void loadList();
  }catch{/* Fail closed when the latest owner RPC is unavailable. */}
 }
 window.addEventListener('erdene-admin',e=>{if(e.detail!==true)invalidate();else void recheck();});
 window.addEventListener('hashchange',()=>{if(route()&&permitted())void loadList();else if(editor.open)clearEditor();});
 window.addEventListener('erdene:site-language',()=>{labels();paint();});
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
 labels();invalidate();
 return {refresh:loadList,accountChanged(){const id=ctx.user()?.id||null;if(id!==accountId){accountId=id;invalidate();void recheck();}}};
}
