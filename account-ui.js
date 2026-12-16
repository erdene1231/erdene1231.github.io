const paths={
 close:'m6 6 12 12M6 18 18 6',
 left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
 eye:'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
 eyeOff:'m3 3 18 18M9.9 6.3A10 10 0 0 1 12 6c6.4 0 10 6 10 6a19 19 0 0 1-3 3.2M6 7.7A19 19 0 0 0 2 12s3.6 6 10 6c1.8 0 3.4-.5 4.8-1.1',
 edit:'m14 5 5 5M4 20l4.1-1 12.3-12.3a2.9 2.9 0 0 0-4.1-4.1L4 15l-1 5z',
 settings:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-2-12h4l.6 2.1 2 .9 2-.9 2 3.5-1.4 1.7v2.4l1.4 1.7-2 3.5-2-.9-2 .9L14 22h-4l-.6-2.1-2-.9-2 .9-2-3.5 1.4-1.7v-2.4L3.4 8.6l2-3.5 2 .9 2-.9Z',
};
export function accountIcon(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,value);
 p.setAttribute('d',paths[name]);svg.append(p);return svg;
}
export function setupAccountUI({siteText:t,onSiteLanguage,user,online,discardProfile}){
 const $=id=>document.getElementById(id),node=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls||''});
 const text=(n,mn,en)=>{n.dataset.siteNoTranslate='';n.textContent=t(mn,en);};
 const createButton=(cls='')=>Object.assign(node('button',cls),{type:'button'});
 const auth=$('auth'),recovery=$('recovery'),form=$('auth-form'),profile=$('profile-form'),password=$('password');
 const actions=form.querySelector('.auth-actions'),submit=actions.querySelector('[type=submit]'),signup=$('signup'),forgot=$('forgot-password');
 const chooseLang=[];
 const local=(n,mn,en)=>{chooseLang.push(()=>text(n,mn,en));return n;};
 let registering=false,busy=false,section='profile',lastOwner=undefined;
 const guest=node('div','account-help'),instruction=$('auth-info');
 guest.append(instruction);
 const guestActions=node('div','account-help-actions');
 const exportButton=local(createButton('account-link'),'Ахиц татах','Export progress'),importButton=local(createButton('account-link'),'Ахиц сэргээх','Restore progress');
 exportButton.onclick=()=>$('export').click();importButton.onclick=()=>$('import').click();
 guestActions.append(exportButton,importButton);guest.append(guestActions);
 const passwordLabel=password.parentElement,passwordText=local(node('span'),'Нууц үг','Password');
 passwordLabel.replaceChildren(passwordText,password);
 function reveal(input){
  const wrap=node('span','account-password'),button=createButton('account-icon account-password-toggle');
  input.before(wrap);wrap.append(input,button);
  const paint=()=>{const shown=input.type==='text';const label=t(shown?'Нууц үг нуух':'Нууц үг харах',shown?'Hide password':'Show password');button.setAttribute('aria-label',label);button.title=label;button.replaceChildren(accountIcon(shown?'eyeOff':'eye'));};
  button.onclick=()=>{input.type=input.type==='password'?'text':'password';paint();};chooseLang.push(paint);
  return ()=>{input.type='password';paint();};
 }
 const hidePassword=reveal(password);
 const confirmWrap=node('label','account-confirm'),confirmText=local(node('span'),'Нууц үг давтах','Confirm password'),confirm=node('input');confirm.id='account-confirm-password';confirm.type='password';confirm.autocomplete='new-password';confirm.minLength=8;confirmWrap.append(confirmText,confirm);passwordLabel.after(confirmWrap);
 const hideConfirm=reveal(confirm);
 const mismatch=node('small','account-field-error');mismatch.id='account-confirm-error';mismatch.hidden=true;mismatch.setAttribute('aria-live','polite');confirm.setAttribute('aria-describedby',mismatch.id);confirmWrap.append(mismatch);
 function validateConfirm(show=false){const wrong=registering&&confirm.value!==password.value;const error=wrong?t('Хоёр нууц үг ижил биш байна.','The passwords do not match.'):'';confirm.setCustomValidity(show?error:'');mismatch.hidden=!wrong||!show;mismatch.textContent=show?error:'';if(!mismatch.hidden)confirm.setAttribute('aria-invalid','true');else confirm.removeAttribute('aria-invalid');return !wrong;}
 const hideRecovery=['recovery-password','recovery-confirm'].map(id=>reveal($(id)));
 const recoveryBack=local(createButton('account-link'),'Нэвтрэх рүү буцах','Back to sign in');recovery.append(recoveryBack);
 recoveryBack.onclick=()=>{returning=true;recovery.close();open(user()?'settings':'profile',true);};
 recovery.addEventListener('close',()=>{hideRecovery.forEach(fn=>fn());if(!returning&&opener?.isConnected)opener.focus();returning=false;});
 signup.classList.add('account-link');forgot.classList.add('account-link');
 const signinFooter=node('p','account-auth-switch'),switchText=node('span');signinFooter.append(switchText,signup);
 actions.replaceChildren(submit);form.append(signinFooter);
 const authBody=node('div','account-body'),settings=node('div','account-settings'),tabs=node('div','account-tabs');
 tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',t('Миний бүртгэл','My account'));
 const tabProfile=local(createButton(),'Профайл','Profile'),tabSettings=local(createButton(),'Тохиргоо','Settings');
 const panels={profile,settings}; const tabButtons={profile:tabProfile,settings:tabSettings};
 for(const [key,tab] of Object.entries(tabButtons)){
   tab.id='account-tab-'+key;tab.setAttribute('role','tab');tab.setAttribute('aria-controls',key==='profile'?'profile-form':'account-settings');
   tab.onclick=()=>setTab(key);
   tab.onkeydown=e=>{if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?'profile':e.key==='End'?'settings':key==='profile'?'settings':'profile';setTab(next);tabButtons[next].focus();};
 }
 profile.setAttribute('role','tabpanel');profile.setAttribute('aria-labelledby',tabProfile.id);
 settings.id='account-settings';settings.setAttribute('role','tabpanel');settings.setAttribute('aria-labelledby',tabSettings.id);
 tabs.append(tabProfile,tabSettings);
 const settingsEmail=node('div','account-settings-row'),emailLabel=local(node('span'),'Имэйл','Email'),emailValue=node('b');emailValue.dataset.siteNoTranslate='';settingsEmail.append(emailLabel,emailValue);
 const shortcuts=auth.querySelector('.account-shortcuts');shortcuts.prepend(settingsEmail);
 const signout=$('signout');signout.classList.add('account-signout');
 settings.append(shortcuts,$('external-judge-progress'),signout,$('retry-sync'));
 const [last,first,school,username]=['last-name','first-name','school','username'].map(id=>$(id).closest('label'));
 const nameRow=node('div','account-name-row');last.before(nameRow);nameRow.append(last,first);
 const avatarImage=profile.querySelector('.own-avatar-preview'),avatarInput=$('avatar-file'),avatarLabel=avatarInput.closest('label'),removeLabel=$('remove-avatar').closest('label');
 const avatarRow=node('div','account-avatar-row'),avatarPanel=node('div'),avatarHeading=local(node('strong'),'Профайл зураг','Profile picture'),avatarButtons=node('div','account-avatar-actions');
 const avatarHint=avatarLabel.nextElementSibling;
 const selectFile=local(createButton('account-link'),'Зураг солих','Change photo');
 selectFile.id='account-file-open';selectFile.onclick=()=>avatarInput.click();avatarLabel.replaceChildren(avatarInput);avatarLabel.hidden=true;
 avatarPanel.append(avatarHeading,avatarHint,avatarButtons);avatarButtons.append(selectFile,removeLabel);profile.prepend(avatarRow);avatarRow.append(avatarImage,avatarPanel,avatarLabel);
 const profileH3=profile.querySelector('h3');profileH3.remove();
 const helpText=[...profile.querySelectorAll('p.muted')].at(-1);
 if(helpText){const help=node('details','account-help'),summary=local(node('summary'),'Нийтэд харагдах мэдээлэл','Public information');helpText.before(help);help.append(summary,helpText,local(node('p'),'Богино танилцуулга нийтэд харагдана.','Your bio is visible on your public profile.'));}
 const bioLabel=node('label');const bio=Object.assign(node('textarea'),{rows:2,maxLength:300,id:'account-bio'});bioLabel.append(local(node('span'),'Богино танилцуулга','Bio'),bio);
 username.after(bioLabel);
 const save=$('save-username'),profileFooter=node('div','account-profile-footer'),cancel=local(createButton(),'Цуцлах','Cancel');
 cancel.onclick=()=>{if(save.disabled&&save.dataset.saving==='true')return;discardProfile();auth.close();};
 save.before(profileFooter);profileFooter.append(cancel,save);
 const authHead=auth.querySelector('.dialog-head'),recoveryHead=recovery.querySelector('.dialog-head'),title=auth.querySelector('h2'),rt=recovery.querySelector('h2');
 function header(dlg,head,h,id){h.id=id;head.firstElementChild.remove();head.prepend(h);dlg.setAttribute('aria-labelledby',id);const close=head.querySelector('button');close.replaceChildren(accountIcon('close'));close.classList.add('account-icon');chooseLang.push(()=>{const n=t('Хаах','Close');close.setAttribute('aria-label',n);close.title=n;});}
 header(auth,authHead,title,'account-dialog-title');header(recovery,recoveryHead,rt,'recovery-dialog-title');local(rt,'Нууц үг сэргээх','Reset password');
 authBody.append(form,guest,tabs,$('reload-profile'),profile,settings,$('auth-feedback'));auth.append(authBody);
 const recoveryBody=node('div','account-body');for(const child of [...recovery.children].slice(1))recoveryBody.append(child);recovery.append(recoveryBody);
 auth.dataset.accountRefined='';recovery.dataset.accountRefined='';
 let opener=null,returning=false;
 function setTab(next){section=next;for(const [key,tab] of Object.entries(tabButtons)){tab.setAttribute('aria-selected',String(key===next));tab.tabIndex=key===next?0:-1;panels[key].hidden=!user()||key!==next;}auth.dataset.accountTab=next;authBody.scrollTop=0;}
 function locales(){
  for(const paint of chooseLang)paint();
  text(save,'Хадгалах','Save');text(forgot,user()?'Нууц үг сэргээх':'Нууц үгээ мартсан уу?',user()?'Reset password':'Forgot password?');
  text(submit,registering?'Бүртгүүлэх':'Нэвтрэх',registering?'Register':'Sign in');
  text(signup,registering?'Нэвтрэх':'Бүртгүүлэх',registering?'Sign in':'Register');
  text(switchText,registering?'Бүртгэлтэй юу? ':'Бүртгэлгүй юу? ',registering?'Already registered? ':'Need an account? ');
  text(title,user()?'Миний бүртгэл':registering?'Бүртгүүлэх':'Нэвтрэх',user()?'My account':registering?'Register':'Sign in');
  text($('sign-in-identifier-label'),registering?'Имэйл':'Имэйл эсвэл хэрэглэгчийн нэр',registering?'Email':'Email or username');
  text($('my-profile'),'Миний профайл','My profile');text(signout,'Бүртгэлээс гарах','Sign out');
 }
 function setRegistration(next){
  registering=next;confirmWrap.hidden=!next;confirm.required=next;confirm.value='';validateConfirm();
  $('email').type=next?'email':'text';$('email').autocomplete=next?'email':'username';password.autocomplete=next?'new-password':'current-password';
  forgot.hidden=next||!online();hidePassword();hideConfirm();locales();
 }
 signup.onclick=()=>{if(!busy){setRegistration(!registering);$('auth-feedback').textContent='';$('email').focus();}};
 confirm.oninput=()=>validateConfirm();
 password.addEventListener('input',()=>validateConfirm());
 function render(){
  const owner=user()?.id||null;
  if(lastOwner!==owner){lastOwner=owner;setRegistration(false);setTab('profile');}
  tabs.hidden=!owner;form.hidden=!online()||!!owner;guest.hidden=!!owner;
  emailValue.textContent=user()?.email||'';
  if(owner)shortcuts.append(forgot);else actions.before(forgot);
  forgot.hidden=!online()||(!owner&&registering);
  for(const [key,panel] of Object.entries(panels))panel.hidden=!owner||key!==section;
  locales();
 }
 function open(next='profile',keepOpener=false){
  if(!auth.open&&!keepOpener)opener=document.activeElement;
  if(!user())setRegistration(false);render();setTab(user()&&next==='settings'?'settings':'profile');
  if(!auth.open)auth.showModal();
  (user()?tabButtons[section]:online()?$('email'):authHead.querySelector('button')).focus();
 }
 auth.addEventListener('close',()=>{if(!auth.open){hidePassword();hideConfirm();password.value='';confirm.value='';discardProfile();if(!recovery.open&&opener?.isConnected)opener.focus();}});
 onSiteLanguage(locales);
 render();
 return {open,render,isRegistration:()=>registering,validate(){
  if(!registering||validateConfirm(true))return true;confirm.focus();return false;
 },busy(value){busy=value;signup.disabled=submit.disabled=value;form.setAttribute('aria-busy',String(value));},clearSecrets(){password.value='';confirm.value='';validateConfirm();hidePassword();hideConfirm();}};
}
