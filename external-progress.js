import {fetchAccepted,judges,judgeOverlay,matchJudgeSolves,validJudgeHandle} from './external-judges.js?v=1';

const table='external_judge_progress';
export function setupExternalProgress({root,client,user,problems,catalogReady,siteText:t,changed}){
 let owner=null,generation=0,rows={},overlay=new Map(),lastCatalog=null,ready=false,loadFailed=false;
 const active=new Map(), forms={};
 const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
 const title=el('h3'),note=el('p'),availability=el('p'),retry=el('button');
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
 function selfProfile(){
   const hash=location.hash.replace(/\/$/,'');
   return hash==='#profile'||(owner&&hash==='#profile/'+owner);
 }
 function render(){
   root.hidden=!selfProfile();
   title.textContent=t('Шүүгчийн ахиц холбох','Import judge progress');
   note.textContent=t('Татсан бодлого нийт бодсон тоонд нэмэгдэнэ. Өдрийн ахиц болон группийн оноо өөрчлөгдөхгүй.','Imported solves count toward your total, but not daily activity or group standings.');
   availability.textContent=!owner?t('Импортлохын тулд Erdene Club-д нэвтэрнэ үү.','Sign in to Erdene Club to import your solves.'):loadFailed?t('Хадгалсан холбоос ачаалагдсангүй.','Saved judge links could not be loaded.'):!ready?t('Хадгалсан холбоосыг ачаалж байна…','Loading saved judge links…'):'';
   retry.textContent=t('Дахин ачаалах','Retry');retry.hidden=!loadFailed;
   for(const [provider,f] of Object.entries(forms)){
     const busy=active.has(provider);
     f.form.hidden=!owner;
     f.input.disabled=f.go.disabled=!ready||busy||!catalogReady();
     f.clear.disabled=!ready||busy;f.clear.hidden=!rows[provider];
     f.go.textContent=busy?t('Уншиж байна…','Fetching…'):t('Шинэчлэх','Sync');
     f.clear.textContent=t('Салгах','Disconnect');
     f.input.placeholder=t('Хэрэглэгчийн нэр','Username');
     const count=Object.keys(rows[provider]?.solves||{}).length;
     f.saved.textContent=rows[provider]?t(`${count} бодлого холбогдсон.`,`${count} matched solves.`):'';
   }
 }
 function setInputs(){
   for(const [provider,f] of Object.entries(forms)){f.input.value=rows[provider]?.handle||'';f.msg.textContent='';}
 }
 async function accountChanged(force=false){
   const next=user()?.id||null;
   if(!force&&next===owner)return;
   for(const op of active.values())op.abort();
   active.clear();
   owner=next;const turn=++generation;
   rows={};ready=false;loadFailed=false;setInputs();publish();
   if(!next||!client())return;
   try{
     const {data,error}=await client().from(table).select('provider,handle,solves').eq('user_id',next);
     if(turn!==generation)return;
     if(error||!Array.isArray(data))throw new Error('load');
     for(const row of data)if(Object.hasOwn(judges,row.provider)&&validJudgeHandle(row.handle)&&row.solves&&typeof row.solves==='object'&&!Array.isArray(row.solves))rows[row.provider]=row;
     ready=true;setInputs();publish();
   } catch {if(turn===generation){loadFailed=true;render();}}
 }
 function reason(e){
   switch(e?.message){
     case 'invalid-handle':return t('Username-аа шалгана уу.','Check the username.');
     case 'no-history':return t('Нийтийн илгээлт олдсонгүй. Username-аа шалгана уу.','No public submissions found. Check the username.');
     case 'incomplete':return t('Бүх түүхийг уншиж чадсангүй. Өмнөх мэдээлэл хэвээр.','Could not read the full history. Previous data was kept.');
     case 'rate-limit':return t('Хүсэлтийн хязгаарт хүрлээ. Түр азнаад дахин оролдоно уу.','Rate limit reached. Wait a moment and try again.');
     case 'save':return t('Хадгалж чадсангүй. Өмнөх мэдээлэл хэвээр.','Could not save. Previous data was kept.');
     default:return t('Шүүгчтэй одоогоор холбогдож чадсангүй.','The judge is temporarily unavailable.');
   }
 }
 async function operate(provider,remove=false){
   if(!ready||!owner||active.has(provider)||(!remove&&!catalogReady()))return;
   const f=forms[provider], id=owner, turn=generation, db=client();
   const op=new AbortController();active.set(provider,op);f.msg.textContent='';render();
   const current=()=>turn===generation&&!op.signal.aborted&&user()?.id===id;
   try{
     if(remove){
       const {error}=await db.from(table).delete().eq('user_id',id).eq('provider',provider);
       if(!current())return;
       if(error)throw new Error('save');
       delete rows[provider];f.input.value='';publish();return;
     }
     const handle=f.input.value.trim();
     const accepted=await fetchAccepted(provider,handle,{signal:op.signal,onPage:n=>{
       if(current())f.msg.textContent=t(`${n} илгээлт шалгасан…`,`Checked ${n} submissions…`);
     }});
     if(!current())return;
     const solves=matchJudgeSolves(provider,accepted,problems());
     const row={provider,handle,solves};
     const {error}=await db.from(table).upsert({...row,user_id:id,updated_at:new Date().toISOString()},{onConflict:'user_id,provider'});
     if(!current())return;
     if(error)throw new Error('save');
     rows[provider]=row;f.input.value=handle;f.msg.textContent=t('Хадгаллаа.','Synced.');publish();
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
   form.append(label,actions,saved,msg);root.append(form);forms[provider]={form,input,go,clear,saved,msg};
 }
 render();
 return {accountChanged,imported,render};
}
