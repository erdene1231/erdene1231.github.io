import {uiIcon} from './ui-icons.js?v=1';
import {editorAutosaveEnabled,onEditorAutosaveChange,setEditorAutosave} from './editor-autosave.js?v=1';

const usernameDraftKey='erdene:signup-username-draft';
const signupUsernamePattern='[A-Za-z0-9_]{3,24}';
const validName=new RegExp('^(?:'+signupUsernamePattern+')(?![\\s\\S])');
export const normalizeSignupUsername=value=>typeof value==='string'&&validName.test(value)?value.toLowerCase():'';
export function rememberSignupUsername(id,value){
 const name=normalizeSignupUsername(value);
 if(!id||!name)return false;
 try{localStorage.setItem(usernameDraftKey,JSON.stringify({id,name,expires:Date.now()+86400000}));return true;}catch{return false;}
}
export function signupUsernameFor(id){
 try{const draft=JSON.parse(localStorage.getItem(usernameDraftKey));if(!draft)return '';
  if(draft.expires<=Date.now()){localStorage.removeItem(usernameDraftKey);return '';}
  return id&&draft.id===id?normalizeSignupUsername(draft.name):'';
 }catch{return '';}
}
export function clearSignupUsername(id){
 if(signupUsernameFor(id))try{localStorage.removeItem(usernameDraftKey);}catch{}
}
// Hand off only to the browser's password manager; its settings and user
// choice decide whether a save prompt appears. Never persist secrets here.
export function offerBrowserPasswordSave(id,password){
 try{
  if(!id||!password||typeof globalThis.PasswordCredential!=='function'||!globalThis.navigator?.credentials?.store)return;
  void Promise.resolve(navigator.credentials.store(new PasswordCredential({id,password}))).catch(()=>{});
 }catch{} // A browser policy or denied save must not affect the session.
}
export function setupAccountUI({siteText:t,onSiteLanguage,user,online,discardProfile,savedUsername=()=>null}){
 const $=id=>document.getElementById(id),node=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls||''});
 const text=(n,mn,en)=>{n.dataset.siteNoTranslate='';n.textContent=t(mn,en);};
 const createButton=(cls='')=>Object.assign(node('button',cls),{type:'button'});
 const auth=$('auth'),recovery=$('recovery'),form=$('auth-form'),profile=$('profile-form'),password=$('password'),feedback=$('auth-feedback');
 const actions=form.querySelector('.auth-actions'),submit=actions.querySelector('[type=submit]'),signup=$('signup'),forgot=$('forgot-password');
 const chooseLang=[];
 const local=(n,mn,en)=>{chooseLang.push(()=>text(n,mn,en));return n;};
 let registering=false,busy=false,awaitingConfirmation=false,section='profile',lastOwner=undefined;
 const guest=node('div','account-help'),instruction=$('auth-info');
 guest.append(uiIcon('info',16),instruction);
 const guestActions=node('div','account-help-actions');
 const exportButton=local(createButton('account-link'),'Ахиц татах','Export progress'),importButton=local(createButton('account-link'),'Ахиц сэргээх','Restore progress');
 exportButton.onclick=()=>$('export').click();importButton.onclick=()=>$('import').click();
 guestActions.append(exportButton,importButton);guest.append(guestActions);
 const passwordLabel=password.parentElement,passwordText=local(node('span'),'Нууц үг','Password');
 passwordLabel.replaceChildren(passwordText,password);
 function reveal(input){
  const wrap=node('span','account-password'),button=createButton('account-icon account-password-toggle');
  input.before(wrap);wrap.append(input,button);
  const paint=()=>{const shown=input.type==='text';const label=t(shown?'Нууц үг нуух':'Нууц үг харах',shown?'Hide password':'Show password');button.setAttribute('aria-label',label);button.title=label;button.replaceChildren(uiIcon(shown?'eye-off':'eye'));};
  button.onclick=()=>{input.type=input.type==='password'?'text':'password';paint();};chooseLang.push(paint);
  return ()=>{input.type='password';paint();};
 }
 const email=$('email'),identifierLabel=$('sign-in-identifier-label'),registerName=Object.assign(node('input'),{id:'account-register-username',type:'text',name:'profile-username',autocomplete:'off',minLength:3,maxLength:24,pattern:signupUsernamePattern,placeholder:'username',spellcheck:false});
 const registerNameLabel=node('label'),registerNameText=local(node('span'),'Хэрэглэгчийн нэр','Username'),registerNameError=node('small','account-field-error');
 registerNameError.id='account-register-username-error';registerNameError.hidden=true;registerNameError.setAttribute('aria-live','polite');registerName.setAttribute('aria-describedby',registerNameError.id);
 registerNameLabel.append(registerNameText,registerName,registerNameError);passwordLabel.before(registerNameLabel);
 function validateUsername(show=false){
  const value=normalizeSignupUsername(registerName.value),invalid=registering&&!value;
  registerNameError.hidden=!invalid||!show;
  if(registerNameError.hidden){registerNameError.textContent='';registerName.removeAttribute('aria-invalid');}
  else{
   text(registerNameError,registerName.value?'3–24 латин үсэг, тоо эсвэл доогуур зураас (_) ашиглана уу.':'Хэрэглэгчийн нэрээ оруулна уу.',
    registerName.value?'Use 3–24 letters (A–Z), numbers, or underscores.':'Enter a username.');
   registerName.setAttribute('aria-invalid','true');
  }
  return value;
 }
 registerName.addEventListener('invalid',()=>validateUsername(true));
 registerName.addEventListener('input',()=>validateUsername());
 function fieldIcon(input,name){
  const wrap=node('span','account-input-with-icon'),icon=uiIcon(name);
  input.before(wrap);wrap.append(input,icon);
  return icon;
 }
 const recoveryEmail=$('recovery-email');
 recoveryEmail.closest('label').replaceChildren(local(node('span'),'Имэйл','Email'),recoveryEmail);
 fieldIcon(email,'mail');fieldIcon(recoveryEmail,'mail');fieldIcon(registerName,'at-sign');
 const hidePassword=reveal(password);
 const confirmWrap=node('label','account-confirm'),confirmText=local(node('span'),'Нууц үг давтах','Confirm password'),confirm=node('input');confirm.id='account-confirm-password';confirm.name='password-confirmation';confirm.type='password';confirm.autocomplete='new-password';confirm.minLength=8;confirmWrap.append(confirmText,confirm);passwordLabel.after(confirmWrap);
 const hideConfirm=reveal(confirm);
 const mismatch=node('small','account-field-error');mismatch.id='account-confirm-error';mismatch.hidden=true;mismatch.setAttribute('aria-live','polite');confirm.setAttribute('aria-describedby',mismatch.id);confirmWrap.append(mismatch);
 function validateConfirm(show=false){const wrong=registering&&confirm.value!==password.value;const error=wrong?t('Хоёр нууц үг ижил биш байна.','The passwords do not match.'):'';confirm.setCustomValidity(show?error:'');mismatch.hidden=!wrong||!show;mismatch.textContent=show?error:'';if(!mismatch.hidden)confirm.setAttribute('aria-invalid','true');else confirm.removeAttribute('aria-invalid');return !wrong;}
 const hideRecovery=['recovery-password','recovery-confirm'].map(id=>reveal($(id)));
 const recoveryHelp=local(node('p','account-recovery-help'),'Сэргээх холбоосыг бүртгэлтэй имэйл хаяг руу илгээнэ.','We’ll send a recovery link to your registered email address.');$('send-recovery-link').before(recoveryHelp);
 $('recovery-email').placeholder='name@example.com';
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
 const settingsEmail=node('div','account-settings-row'),emailLabel=local(node('span'),'Имэйл','Email'),emailValue=node('b');emailValue.dataset.siteNoTranslate='';const emailTitle=node('span','account-setting-title');emailTitle.append(uiIcon('mail'),emailLabel);settingsEmail.append(emailTitle,emailValue);
 const myProfileButton=$('my-profile'),profileShortcut=local(node('span'),'Миний профайл','My profile'),recoveryShortcut=local(node('span'),'Нууц үг сэргээх','Reset password');
 function shortcut(button,name,label,tail){
  const first=node('span','account-setting-title');first.append(uiIcon(name),label);button.replaceChildren(first,uiIcon(tail,16));
 }
 shortcut(myProfileButton,'user',profileShortcut,'external-link');
 const shortcuts=auth.querySelector('.account-shortcuts');shortcuts.prepend(settingsEmail);
 const autosaveRow=node('label','account-settings-row'),autosaveTitle=node('span','account-setting-title');
 const autosave=Object.assign(node('input'),{id:'editor-autosave',type:'checkbox',autocomplete:'off'});
 autosaveTitle.append(uiIcon('save'),local(node('span'),'Засварыг автоматаар хадгалах','Editor autosave'));
 autosaveRow.append(autosaveTitle,autosave);
 autosave.onchange=()=>{
  if(!setEditorAutosave(autosave.checked)){
   autosave.checked=editorAutosaveEnabled();
   $('auth-feedback').textContent=t('Автоматаар хадгалах тохиргоог хадгалж чадсангүй.','Could not store the autosave setting.');
  }
 };
 onEditorAutosaveChange(enabled=>{autosave.checked=enabled;});
 const signout=$('signout'),signoutText=local(node('span'),'Бүртгэлээс гарах','Sign out');signout.classList.add('account-signout');signout.replaceChildren(uiIcon('log-out'),signoutText);
 settings.append(shortcuts,$('external-judge-progress'),signout,$('retry-sync'));
 const [last,first,school,username]=['last-name','first-name','school','username'].map(id=>$(id).closest('label'));
 const nameRow=node('div','account-name-row');last.before(nameRow);nameRow.append(last,first);
 const avatarImage=profile.querySelector('.own-avatar-preview'),avatarInput=$('avatar-file'),avatarLabel=avatarInput.closest('label'),removeLabel=$('remove-avatar').closest('label');
 const avatarRow=node('div','account-avatar-row'),avatarPanel=node('div'),avatarHeading=local(node('strong'),'Профайл зураг','Profile picture'),avatarButtons=node('div','account-avatar-actions');
 const avatarHint=avatarLabel.nextElementSibling,removeInput=$('remove-avatar'),removeButton=createButton('account-remove-avatar');
 function updateRemove(){
  removeButton.hidden=removeLabel.hidden;removeButton.disabled=removeInput.disabled;
  text(removeButton,removeInput.checked?'Устгахыг болих':'Устгах',removeInput.checked?'Undo removal':'Remove');
 }
 removeButton.onclick=()=>{removeInput.click();updateRemove();};
 avatarInput.addEventListener('change',()=>queueMicrotask(updateRemove));
 chooseLang.push(updateRemove);
 const selectFile=local(createButton('account-link'),'Зураг солих','Change photo');
 selectFile.id='account-file-open';selectFile.onclick=()=>avatarInput.click();avatarLabel.replaceChildren(avatarInput);avatarLabel.hidden=true;
 avatarHint.id='account-file-hint';
 selectFile.setAttribute('aria-describedby',avatarHint.id);
 local(avatarHint,'JPG, PNG, WebP · ≤ 2 MB · 1:1 тайралт','JPG, PNG, WebP · ≤ 2 MB · square crop');
 avatarPanel.append(avatarHeading,avatarHint,avatarButtons);avatarButtons.append(selectFile,removeButton,removeLabel);removeLabel.classList.add('account-avatar-checkbox');profile.prepend(avatarRow);avatarRow.append(avatarImage,avatarPanel,avatarLabel);
 const profileH3=profile.querySelector('h3');profileH3.remove();
 const helpText=[...profile.querySelectorAll('p.muted')].at(-1);
 if(helpText){const help=node('details','account-help'),summary=node('summary');summary.append(uiIcon('info',16),local(node('span'),'Нийтэд харагдах мэдээлэл','Public information'));helpText.before(help);help.append(summary,helpText,local(node('p'),'Богино танилцуулга нийтэд харагдана.','Your bio is visible on your public profile.'));}
 const bioLabel=node('label');const bio=Object.assign(node('textarea'),{rows:2,maxLength:300,id:'account-bio'});bioLabel.append(local(node('span'),'Богино танилцуулга','Bio'),bio);
 username.after(bioLabel);const profileUsername=$('username');username.replaceChildren(local(node('span'),'Хэрэглэгчийн нэр','Username'),profileUsername);
 // Only annotate a previously saved name. Typing a valid name says nothing about its availability.
 const savedMark=fieldIcon(profileUsername,'check');
 function updateSavedMark(){
  const saved=savedUsername();
  savedMark.style.display=saved&&profileUsername.value===saved?'':'none';
 }
 profileUsername.addEventListener('input',updateSavedMark);
 const save=$('save-username'),profileFooter=node('div','account-profile-footer'),cancel=local(createButton(),'Цуцлах','Cancel');
 cancel.onclick=()=>{if(save.disabled&&save.dataset.saving==='true')return;discardProfile();auth.close();};
 save.before(profileFooter);profileFooter.append(cancel,save);
 const authHead=auth.querySelector('.dialog-head'),recoveryHead=recovery.querySelector('.dialog-head'),title=auth.querySelector('h2'),rt=recovery.querySelector('h2');
 function header(dlg,head,h,id){h.id=id;head.firstElementChild.remove();head.prepend(h);dlg.setAttribute('aria-labelledby',id);const close=head.querySelector('button');close.replaceChildren(uiIcon('x',20));close.classList.add('account-icon');chooseLang.push(()=>{const n=t('Хаах','Close');close.setAttribute('aria-label',n);close.title=n;});}
 header(auth,authHead,title,'account-dialog-title');header(recovery,recoveryHead,rt,'recovery-dialog-title');local(rt,'Нууц үг сэргээх','Reset password');
 const formAnchor=document.createComment('account form'),confirmationBack=local(createButton('account-link'),'Нэвтрэх рүү буцах','Back to sign in');
 confirmationBack.hidden=true;
 confirmationBack.onclick=()=>{awaitingConfirmation=false;feedback.textContent='';setRegistration(false);render();email.focus();};
 authBody.append(formAnchor,form,guest,tabs,$('reload-profile'),profile,settings,feedback,confirmationBack);auth.append(authBody);
 const recoveryBody=node('div','account-body');for(const child of [...recovery.children].slice(1))recoveryBody.append(child);recovery.append(recoveryBody);
 auth.dataset.accountRefined='';recovery.dataset.accountRefined='';
 let opener=null,returning=false;
 function setTab(next){section=next;for(const [key,tab] of Object.entries(tabButtons)){tab.setAttribute('aria-selected',String(key===next));tab.tabIndex=key===next?0:-1;panels[key].hidden=!user()||key!==next;}auth.dataset.accountTab=next;authBody.scrollTop=0;}
 function locales(){
  for(const paint of chooseLang)paint();
  if(!registerNameError.hidden)validateUsername(true);
  text(save,'Хадгалах','Save');
  if(user()){if(!forgot.contains(recoveryShortcut))shortcut(forgot,'lock',recoveryShortcut,'chevron-right');}
  else text(forgot,'Нууц үгээ мартсан уу?','Forgot password?');
  text($('send-recovery-link'),'Холбоос илгээх','Send link');
  text(submit,registering?'Бүртгүүлэх':'Нэвтрэх',registering?'Register':'Sign in');
  text(signup,registering?'Нэвтрэх':'Бүртгүүлэх',registering?'Sign in':'Register');
  text(switchText,registering?'Бүртгэлтэй юу? ':'Бүртгэлгүй юу? ',registering?'Already registered? ':'Need an account? ');
  text(title,user()?'Миний бүртгэл':registering?'Бүртгүүлэх':'Нэвтрэх',user()?'My account':registering?'Register':'Sign in');
  text(identifierLabel,registering?'Имэйл':'Имэйл эсвэл хэрэглэгчийн нэр',registering?'Email':'Email or username');

 }
 function setRegistration(next){
  registering=next;auth.dataset.accountMode=next?'register':'login';registerNameLabel.hidden=!next;registerName.disabled=!next;registerName.required=next;registerName.value='';validateUsername();email.placeholder=next?'name@example.com':t('Имэйл эсвэл хэрэглэгчийн нэр','Email or username');confirmWrap.hidden=!next;confirm.disabled=!next;confirm.required=next;confirm.value='';validateConfirm();
  email.type=next?'email':'text';password.autocomplete=next?'new-password':'current-password';
  forgot.hidden=next||!online();hidePassword();hideConfirm();locales();
 }
 signup.onclick=()=>{if(!busy){setRegistration(!registering);render();$('auth-feedback').textContent='';$('email').focus();}};
 confirm.oninput=()=>validateConfirm();
 password.addEventListener('input',()=>validateConfirm());
 function render(){
  const owner=user()?.id||null;
  if(lastOwner!==owner){lastOwner=owner;awaitingConfirmation=false;setRegistration(false);setTab('profile');}
  tabs.hidden=!owner;form.hidden=!online();guest.hidden=!!owner||registering;confirmationBack.hidden=!!owner||!awaitingConfirmation;auth.dataset.accountSignedIn=String(!!owner);
  emailValue.textContent=user()?.email||'';updateSavedMark();
  autosave.checked=editorAutosaveEnabled();
  if(owner)settingsEmail.after(autosaveRow);else guest.after(autosaveRow);
  autosaveRow.hidden=!owner&&registering;
  if(owner){shortcuts.append(forgot);settings.append(feedback);form.remove();}
  else if(awaitingConfirmation){confirmationBack.before(forgot,feedback);form.remove();}
  else{if(!form.isConnected)formAnchor.after(form);actions.before(forgot,feedback);}
  forgot.hidden=!online()||(!owner&&registering);
  for(const [key,panel] of Object.entries(panels))panel.hidden=!owner||key!==section;
  locales();
 }
 function open(next='profile',keepOpener=false){
  if(!auth.open&&!keepOpener)opener=document.activeElement;
  if(!user()){if(awaitingConfirmation)feedback.textContent='';awaitingConfirmation=false;setRegistration(false);}render();setTab(user()&&next==='settings'?'settings':'profile');
  if(!auth.open)auth.showModal();
  (user()?tabButtons[section]:online()?email:authHead.querySelector('button')).focus();
 }
 auth.addEventListener('close',()=>{if(!auth.open){hidePassword();hideConfirm();password.value='';confirm.value='';discardProfile();if(!recovery.open&&opener?.isConnected)opener.focus();}});
 onSiteLanguage(locales);
 render();
 return {open,render,finishSignIn(){
  if(form.contains(feedback))formAnchor.after(forgot,feedback);
  form.remove();
 },awaitEmailConfirmation(){
  awaitingConfirmation=true;render();if(auth.open)confirmationBack.focus();
 },signupUsername:()=>normalizeSignupUsername(registerName.value),isRegistration:()=>registering,validate(){
  if(!registering)return true;
  if(!validateUsername(true)){registerName.focus();return false;}
  if(validateConfirm(true))return true;confirm.focus();return false;
 },busy(value){busy=value;signup.disabled=submit.disabled=value;form.setAttribute('aria-busy',String(value));},clearSecrets(){password.value='';confirm.value='';validateConfirm();hidePassword();hideConfirm();}};
}
