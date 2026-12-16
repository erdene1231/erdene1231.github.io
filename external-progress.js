import {accountIcon} from './account-ui.js?v=2';
import {fetchAccepted,judges,judgeOverlay,matchJudgeSolves,validJudgeHandle} from './external-judges.js?v=1';

const preferenceRpc='external_judge_leaderboard_preferences';
const table='external_judge_progress';
export function setupExternalProgress({root,client,user,problems,catalogReady,siteText:t,changed,leaderboardChanged=()=>{}}){
 let owner=null,generation=0,rows={},overlay=new Map(),lastCatalog=null,ready=false,loadFailed=false;
 let preferences=new Map(),preferencesReady=false,savingPreference=false;
 const active=new Map(), pending=new Map(), importing=new Set(), forms={};
 const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
 const title=el('h3'),note=el('p'),availability=el('p'),retry=el('button');
 title.id='external-account-title';
 note.className='muted external-judge-note';availability.className='muted';
 retry.type='button';retry.onclick=()=>void accountChanged(true);
 root.append(title,availability,retry);
 function resetOverlay(){lastCatalog=null;}
 function imported(){
   const catalog=problems();
   if(lastCatalog!==catalog){overlay=judgeOverlay(catalog,rows);lastCatalog=catalog;}
   return overlay;
 }
 function publish(){resetOverlay();render();changed();}
 function render(){
   root.hidden=!owner;
   title.textContent=t('Холбогдсон бүртгэлүүд','Connected accounts');
   note.textContent=t('Татсан бодлого нийт бодсон тоонд нэмэгдэнэ. Өдрийн ахиц болон группийн оноо өөрчлөгдөхгүй.','Imported solves count toward your total, but not daily activity or group standings.');
   availability.textContent=loadFailed?t('Хадгалсан холбоос ачаалагдсангүй.','Saved judge links could not be loaded.'):!ready?t('Хадгалсан холбоосыг ачаалж байна…','Loading saved judge links…'):'';
   retry.textContent=t('Дахин ачаалах','Retry');retry.hidden=!loadFailed;
   for(const [provider,f] of Object.entries(forms)){
     const busy=active.has(provider), row=rows[provider], phase=importing.has(provider), challenge=pending.get(provider);
     const canSubmit=ready&&!busy&&!savingPreference&&catalogReady();
     f.form.dataset.judgeState=!ready?'loading':phase?'importing':busy?'working':challenge?'challenge':row?'linked':'unlinked';
     f.name.textContent=judges[provider];
     f.unlinkClose.title=t('Хаах','Close');
     f.unlinkClose.setAttribute('aria-label',f.unlinkClose.title);
     f.state.textContent=!ready?t('Ачаалж байна…','Loading…'):phase?t('Импорт хийж байна…','Importing…'):busy?t('Шалгаж байна…','Checking…'):challenge?t('Баталгаажуулалт хүлээж байна','Verification pending'):row?t('Холбогдсон','Connected'):t('Холбогдоогүй','Not connected');
     f.label.hidden=!!row&&!challenge;
     f.handle.hidden=!row;
     if(row&&validJudgeHandle(row.handle)){f.handle.replaceChildren('@'+row.handle,accountIcon('external'));f.handle.href='https://codeforces.com/profile/'+encodeURIComponent(row.handle);}
     f.go.hidden=!!challenge;f.go.classList.toggle('primary',!row);
     f.form.hidden=!owner;
     f.input.disabled=!canSubmit||!!challenge||!!row;f.go.disabled=!canSubmit||(!row&&!f.input.value.trim());
     f.clear.disabled=!ready||busy||savingPreference;f.clear.hidden=!row;
     const actionLabel=busy?t('Уншиж байна…','Fetching…'):row?t('Шинэчлэх','Sync'):t('Холбох','Link');
     f.go.title=actionLabel;f.go.setAttribute('aria-label',actionLabel);
     if(row)f.go.replaceChildren(accountIcon('refresh'));else f.go.textContent=actionLabel;
     f.clear.textContent=t('Салгах','Disconnect');
     f.challenge.hidden=!challenge;
     f.open.textContent=t('Шалгах бодлого нээх','Open verification problem');
     f.change.textContent=t('Өөр нэр оруулах','Use another username');f.change.disabled=busy;
     f.check.textContent=t('Шалгах','Check');f.check.disabled=busy||!ready||savingPreference||!catalogReady();
     const deadline=challenge?new Date(challenge.expires).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'';
     f.instructions.textContent=challenge?t(
       challenge.handle+' бүртгэлээс энэ бодлогод Compilation Error илгээгээд '+deadline+'-аас өмнө «Шалгах» дарна уу. Сүүлийн 50 илгээлтийг шалгана.',
       'Submit a Compilation Error on this problem as '+challenge.handle+' and click Check before '+deadline+'. Only the last 50 submissions are checked.'
     ):'';
     if(challenge)f.open.href=challenge.url;
     else f.open.removeAttribute('href');
     f.input.placeholder=t('Хэрэглэгчийн нэр','Username');
     f.preferenceLabel.hidden=!preferencesReady||!rows[provider]||!preferences.has(provider);
     f.preference.checked=preferences.get(provider)===true;
     f.preference.disabled=savingPreference||active.size>0;
     f.preferenceText.textContent=t('Нийтийн хэрэглэгчдийн жагсаалтад бодсон тоогоо оруулах','Include my solved count in the public Users leaderboard');
     const count=Object.keys(rows[provider]?.solves||{}).length;
     f.saved.textContent=rows[provider]?t(`${count} бодлого холбогдсон.`,`${count} matched solves.`):'';
   }
 }
 function setPreferences(data){
   if(!Array.isArray(data))throw new Error('preferences');
   preferences=new Map(data.filter(r=>Object.hasOwn(judges,r.provider)).map(r=>[r.provider,r.enabled===true]));
   preferencesReady=true;
 }
 async function refreshLeaderboardPreferences(id,turn){
   try{
     const {data,error}=await client().rpc(preferenceRpc);
     if(turn!==generation||owner!==id||user()?.id!==id)return;
     if(error)throw error;
     setPreferences(data);
   }catch{if(turn===generation)preferencesReady=false;}
   finally{if(turn===generation)render();}
 }
 async function setLeaderboardPreference(provider,enabled){
   if(savingPreference||!preferencesReady||!preferences.has(provider)||!rows[provider]||!owner||active.size){render();return;}
   const id=owner,turn=generation,f=forms[provider];
   const current=()=>turn===generation&&owner===id&&user()?.id===id;
   savingPreference=true;f.msg.textContent='';render();
   try{
     const {data,error}=await client().rpc(preferenceRpc,{p_provider:provider,p_enabled:enabled});
     if(!current())return;
     if(error)throw error;
     setPreferences(data);leaderboardChanged();
   }catch{if(current())f.msg.textContent=t('Жагсаалтын тохиргоог хадгалж чадсангүй.','Could not save the leaderboard preference.');}
   finally{if(current()){savingPreference=false;render();}}
 }
 function setInputs(){
   for(const [provider,f] of Object.entries(forms)){f.input.value=rows[provider]?.handle||'';f.msg.textContent='';}
 }
 async function accountChanged(force=false){
   const next=user()?.id||null;
   if(!force&&next===owner)return;
   for(const op of active.values())op.abort();
   active.clear();pending.clear();importing.clear();
   for(const f of Object.values(forms))if(f.unlink.open)f.unlink.close();
   owner=next;const turn=++generation;
   rows={};preferences=new Map();preferencesReady=savingPreference=false;ready=false;loadFailed=false;setInputs();publish();
   if(!next||!client())return;
   try{
     const {data,error}=await client().from(table).select('provider,handle,solves').eq('user_id',next);
     if(turn!==generation)return;
     if(error||!Array.isArray(data))throw new Error('load');
     for(const row of data)if(Object.hasOwn(judges,row.provider)&&validJudgeHandle(row.handle)&&row.solves&&typeof row.solves==='object'&&!Array.isArray(row.solves))rows[row.provider]=row;
     setInputs();publish();
     await Promise.all(Object.keys(forms).map(async provider=>{
       try{
         const {data,error}=await client().functions.invoke('verify-judge-account',{body:{provider,action:'status'}});
         if(turn!==generation||user()?.id!==next)return;
         if(!error&&data?.status==='challenge')acceptChallenge(provider,data);
       }catch { /* Start is still available and reuses any server-side challenge. */ }
     }));
     if(turn!==generation||user()?.id!==next)return;
     ready=true;render();void refreshLeaderboardPreferences(next,turn);
   } catch {if(turn===generation){loadFailed=true;render();}}
 }
 function reason(e){
   switch(e?.message){
     case 'missing':return t('Сүүлийн 50 илгээлтээс тохирох Compilation Error олдсонгүй. Илгээлт шүүгдсэн эсэхийг шалгаад дахин оролдоно уу.','No matching Compilation Error in the last 50 submissions. Check that judging completed and try again.');
     case 'expired':return t('Шалгах хугацаа дууслаа. Холболтоо дахин эхлүүлнэ үү.','Verification expired. Start the connection again.');
     case 'wait':return t('Түр азнаад дахин оролдоно уу.','Wait a few seconds and try again.');
     case 'conflict':return t('Энэ username-ийг холбох боломжгүй байна.','This username cannot be linked.');
     case 'invalid-handle':return t('Username-аа шалгана уу.','Check the username.');
     case 'no-history':return t('Нийтийн илгээлт олдсонгүй. Username-аа шалгана уу.','No public submissions found. Check the username.');
     case 'incomplete':return t('Бүх түүхийг уншиж чадсангүй. Өмнөх мэдээлэл хэвээр.','Could not read the full history. Previous data was kept.');
     case 'rate-limit':return t('Хүсэлтийн хязгаарт хүрлээ. Түр азнаад дахин оролдоно уу.','Rate limit reached. Wait a moment and try again.');
     case 'save':return t('Хадгалж чадсангүй. Өмнөх мэдээлэл хэвээр.','Could not save. Previous data was kept.');
     default:return t('Шүүгчтэй одоогоор холбогдож чадсангүй.','The judge is temporarily unavailable.');
   }
 }
 function acceptChallenge(provider,data){
   const u=new URL(data.url);
   if(u.protocol!=='https:'||u.hostname!=='codeforces.com'
      ||!validJudgeHandle(data.handle)||typeof data.challenge!=='string'||!Number.isFinite(data.expires))throw new Error('unavailable');
   pending.set(provider,{url:u.href,challenge:data.challenge,handle:data.handle,expires:data.expires});
   forms[provider].input.value=data.handle;
 }
 async function operate(provider,remove=false,check=false){
   if(!ready||!owner||savingPreference||active.has(provider)||(!remove&&!catalogReady()))return;
   const f=forms[provider], id=owner, turn=generation, db=client();
   const op=new AbortController();active.set(provider,op);f.msg.textContent='';render();
   const current=()=>turn===generation&&!op.signal.aborted&&user()?.id===id;
   try{
     if(remove){
       const {data,error}=await db.functions.invoke('verify-judge-account',{body:{provider,action:'unlink'}});
       if(!current())return;
       if(error||data?.status!=='unlinked')throw new Error('save');
       delete rows[provider];pending.delete(provider);preferences.delete(provider);f.input.value='';publish();leaderboardChanged();return;
     }
     const challenge=pending.get(provider);
     const handle=check?challenge?.handle:(rows[provider]?.handle||f.input.value.trim());
     if(!validJudgeHandle(handle))throw new Error('invalid-handle');
     const {data:verification,error:verificationError}=await db.functions.invoke('verify-judge-account',{
       body:check?{provider,action:'check',challenge:challenge.challenge}:{provider,action:'start',handle}
     });
     if(!current())return;
     if(verificationError||!verification)throw new Error('unavailable');
     if(verification.status==='challenge'&&!check){
       acceptChallenge(provider,verification);
       render();return;
     }
     if(verification.status==='expired')pending.delete(provider);
     if(verification.status!=='verified')throw new Error(verification.status);
     pending.delete(provider);importing.add(provider);render();
     const accepted=await fetchAccepted(provider,handle,{signal:op.signal,onPage:n=>{
       if(current())f.msg.textContent=t(`${n} илгээлт шалгасан…`,`Checked ${n} submissions…`);
     }});
     if(!current())return;
     const solves=matchJudgeSolves(provider,accepted,problems());
     const row={provider,handle,solves};
     const {error}=await db.from(table).upsert({...row,user_id:id,updated_at:new Date().toISOString()},{onConflict:'user_id,provider'});
     if(!current())return;
     if(error)throw new Error('save');
     rows[provider]=row;f.input.value=handle;f.msg.textContent=t('Хадгаллаа.','Synced.');publish();await refreshLeaderboardPreferences(id,turn);if(current())leaderboardChanged();
   }catch(e){if(current())f.msg.textContent=reason(e);}
   finally{if(turn===generation){active.delete(provider);importing.delete(provider);render();}}
 }
 // Keep saved AtCoder solves readable, but only offer Codeforces linking.
 for(const provider of ['codeforces']){
   const name=judges[provider];
   const form=el('form'),label=el('label'),input=el('input'),go=el('button'),clear=el('button'),saved=el('small'),msg=el('small');
   const head=el('div'),platform=el('strong',name),state=el('span'),handle=el('a'),brand=el('span'),brandMark=el('span');
   brand.className='external-judge-brand';brandMark.className='external-judge-mark';brandMark.setAttribute('aria-hidden','true');brandMark.append(el('i'),el('i'),el('i'));brand.append(brandMark,platform);
   head.className='external-judge-heading';state.className='external-judge-state';state.setAttribute('role','status');
   handle.className='external-judge-handle';handle.target='_blank';handle.rel='noopener noreferrer';
   head.append(brand,state);
   form.className='external-judge-form';input.type='text';input.required=true;input.maxLength=40;
   input.autocomplete='off';input.spellcheck=false;input.setAttribute('autocapitalize','none');
   input.setAttribute('aria-label',name+' username');label.append(input);go.type='submit';clear.type='button';
   const actions=el('div');actions.className='external-judge-actions';actions.append(go,clear);msg.setAttribute('role','status');
   input.oninput=render;
   form.onsubmit=e=>{e.preventDefault();if(!go.disabled&&!go.hidden)void operate(provider);};
   const unlink=el('dialog'),unlinkHead=el('div'),unlinkTitle=el('h2'),unlinkCopy=el('p'),unlinkActions=el('div'),abort=el('button'),accept=el('button'),unlinkClose=el('button');
   unlink.className='account-unlink';unlinkTitle.id='account-unlink-title';unlinkCopy.id='account-unlink-message';
   unlink.setAttribute('aria-labelledby',unlinkTitle.id);unlink.setAttribute('aria-describedby',unlinkCopy.id);
   unlinkHead.className='account-unlink-head';unlinkClose.className='account-icon account-unlink-close';unlinkClose.type='button';unlinkClose.append(accountIcon('close'));
   unlinkHead.append(unlinkTitle,unlinkClose);
   unlinkActions.className='account-unlink-actions';abort.type=accept.type='button';accept.className='primary';
   unlinkActions.append(abort,accept);unlink.append(unlinkHead,unlinkCopy,unlinkActions);root.append(unlink);
   let target=null;
   clear.onclick=()=>{
     if(!rows[provider]||clear.disabled)return;
     target={generation,handle:rows[provider].handle};
     unlinkTitle.textContent=t('Codeforces бүртгэл салгах','Disconnect Codeforces');
     unlinkCopy.textContent=t('@'+target.handle+' бүртгэлийг салгах уу?','Disconnect @'+target.handle+'?');
     abort.textContent=t('Болих','Cancel');accept.textContent=t('Салгах','Disconnect');unlink.showModal();abort.focus();
   };
   unlinkClose.onclick=abort.onclick=()=>unlink.close();
   accept.onclick=()=>{const expected=target;unlink.close();if(expected?.generation===generation&&expected.handle===rows[provider]?.handle)void operate(provider,true);};
   unlink.addEventListener('close',()=>{target=null;if(clear.isConnected&&!clear.hidden)clear.focus();});
   const challenge=el('div'),instructions=el('p'),open=el('a'),check=el('button'),change=el('button');
   challenge.className='judge-challenge';instructions.className='muted';
   open.target='_blank';open.rel='noopener noreferrer';check.type='button';
   check.onclick=()=>void operate(provider,false,true);
   change.type='button';change.onclick=()=>{if(active.has(provider))return;pending.delete(provider);msg.textContent='';render();input.focus();};
   challenge.append(instructions,open,check,change);
   const preferenceLabel=el('label'),preference=el('input'),preferenceText=el('span');
   preferenceLabel.className='judge-leaderboard-opt-in';
   preference.type='checkbox';preference.onchange=()=>void setLeaderboardPreference(provider,preference.checked);
   preferenceLabel.append(preference,preferenceText);
   form.append(head,label,handle,actions,challenge,saved,msg,preferenceLabel);root.append(form);forms[provider]={form,label,name:platform,state,handle,input,go,clear,saved,msg,challenge,instructions,open,check,change,preferenceLabel,preference,preferenceText,unlink,unlinkClose};
 }
 for(const f of Object.values(forms))f.form.append(note);render();
 return {accountChanged,imported,render};
}
