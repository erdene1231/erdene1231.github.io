import {fetchAccepted,judges,judgeOverlay,matchJudgeSolves,validJudgeHandle} from './external-judges.js?v=1';

const preferenceRpc='external_judge_leaderboard_preferences';
const table='external_judge_progress';
export function setupExternalProgress({root,client,user,problems,catalogReady,siteText:t,changed,leaderboardChanged=()=>{}}){
 let owner=null,generation=0,rows={},overlay=new Map(),lastCatalog=null,ready=false,loadFailed=false;
 let preferences=new Map(),preferencesReady=false,savingPreference=false;
 const active=new Map(), pending=new Map(), forms={};
 const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
 const title=el('h3'),note=el('p'),availability=el('p'),retry=el('button');
 title.id='external-account-title';
 note.className='muted';availability.className='muted';
 retry.type='button';retry.onclick=()=>void accountChanged(true);
 root.append(title,note,availability,retry);
 function resetOverlay(){lastCatalog=null;}
 function imported(){
   const catalog=problems();
   if(lastCatalog!==catalog){overlay=judgeOverlay(catalog,rows);lastCatalog=catalog;}
   return overlay;
 }
 function publish(){resetOverlay();render();changed();}
 function render(){
   root.hidden=!owner;
   title.textContent=t('Account холбох','Connect accounts');
   note.textContent=t('Татсан бодлого нийт бодсон тоонд нэмэгдэнэ. Өдрийн ахиц болон группийн оноо өөрчлөгдөхгүй.','Imported solves count toward your total, but not daily activity or group standings.');
   availability.textContent=loadFailed?t('Хадгалсан холбоос ачаалагдсангүй.','Saved judge links could not be loaded.'):!ready?t('Хадгалсан холбоосыг ачаалж байна…','Loading saved judge links…'):'';
   retry.textContent=t('Дахин ачаалах','Retry');retry.hidden=!loadFailed;
   for(const [provider,f] of Object.entries(forms)){
     const busy=active.has(provider);
     f.form.hidden=!owner;
     f.input.disabled=f.go.disabled=!ready||busy||savingPreference||!catalogReady();
     f.clear.disabled=!ready||busy||savingPreference;f.clear.hidden=false;
     f.go.textContent=busy?t('Уншиж байна…','Fetching…'):rows[provider]?t('Шинэчлэх','Sync'):t('Холбох','Link');
     f.clear.textContent=t('Салгах','Disconnect');
     const challenge=pending.get(provider);
     f.challenge.hidden=!challenge;
     f.open.textContent=t('Шалгах бодлого нээх','Open verification problem');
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
   active.clear();pending.clear();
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
     case 'atcoder_pending':return t('AtCoder Problems-д тохирох Compilation Error хараахан харагдахгүй байна. AtCoder дээр CE болсон бол дахин илгээхгүйгээр түр хүлээгээд «Шалгах» дарна уу.','AtCoder Problems does not show the matching Compilation Error yet. If AtCoder already shows CE, wait and click Check again without resubmitting.');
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
   if(u.protocol!=='https:'||u.hostname!==(provider==='codeforces'?'codeforces.com':'atcoder.jp')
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
     const handle=check?challenge?.handle:f.input.value.trim();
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
     pending.delete(provider);render();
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
   finally{if(turn===generation){active.delete(provider);render();}}
 }
 for(const [provider,name] of Object.entries(judges)){
   const form=el('form'),label=el('label',name),input=el('input'),go=el('button'),clear=el('button'),saved=el('small'),msg=el('small');
   form.className='external-judge-form';input.type='text';input.required=true;input.maxLength=40;
   input.autocomplete='off';input.spellcheck=false;input.setAttribute('autocapitalize','none');
   input.setAttribute('aria-label',name+' username');label.append(input);go.type='submit';clear.type='button';
   const actions=el('div');actions.append(go,clear);msg.setAttribute('role','status');
   form.onsubmit=e=>{e.preventDefault();void operate(provider);};clear.onclick=()=>void operate(provider,true);
   const challenge=el('div'),instructions=el('p'),open=el('a'),check=el('button');
   challenge.className='judge-challenge';instructions.className='muted';
   open.target='_blank';open.rel='noopener noreferrer';check.type='button';
   check.onclick=()=>void operate(provider,false,true);
   challenge.append(instructions,open,check);
   const preferenceLabel=el('label'),preference=el('input'),preferenceText=el('span');
   preferenceLabel.className='judge-leaderboard-opt-in';
   preference.type='checkbox';preference.onchange=()=>void setLeaderboardPreference(provider,preference.checked);
   preferenceLabel.append(preference,preferenceText);
   form.append(label,actions,challenge,saved,msg,preferenceLabel);root.append(form);forms[provider]={form,input,go,clear,saved,msg,challenge,instructions,open,check,preferenceLabel,preference,preferenceText};
 }
 render();
 return {accountChanged,imported,render};
}
