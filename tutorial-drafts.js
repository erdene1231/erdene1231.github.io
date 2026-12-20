import {writeGraphPayload} from './graph-write-protocol.js?v=217';
// Private draft transport. A revision conflict never overwrites the remote draft.
export function createDraftSession(ctx){
 let current=null,version=0,saved=0,generation=0,pending=null,timer,paused=false,lastSaved=null,conflicted=false,saveAttempted=false,manualSave=false;
 const storage=ctx.storage||globalThis.localStorage;
 const key=(actor,id)=>`erdene:tutorial-draft:v3:${actor}:${id}`;
 const report=text=>ctx.message?.(text);
 // Separate each tab's unconfirmed changes. Shared clean snapshots are only
 // a fallback; never overwrite an older client's recoverable dirty snapshot.
 const instance=globalThis.crypto.randomUUID(),slot=(actor,id)=>key(actor,id)+':unsynced:'+instance;
 const read=k=>{try{return JSON.parse(storage.getItem(k)||'null');}catch{return null;}};
 const keys=()=>{try{return Array.from({length:storage.length||0},(_,i)=>storage.key(i)).filter(Boolean);}catch{return [];}};
 const sameOwner=(value,actor,id)=>value?.actor===actor&&value?.id===id;
 function recoveries(actor,id){
  const legacy=key(actor,id),prefix=legacy+':unsynced:';
  const result=[];
  for(const k of new Set([legacy,slot(actor,id),...keys().filter(k=>k.startsWith(prefix)&&!k.endsWith(':resolved'))])){
   const value=read(k);
   if(!value?.unsynced||!sameOwner(value,actor,id))continue;
   try{if(value.recoveryToken&&storage.getItem(k+':resolved')===value.recoveryToken)continue;}catch{/* still offer recovery */}
   result.push({...value,recoveryKey:k});
  }
  return result;
 }
 const local=(actor,id)=>recoveries(actor,id)[0]||read(key(actor,id));
 // The explicit comparison has already backed up all reviewed branches. A
 // marker, rather than deletion, acknowledges a foreign tab's exact saved
 // version; any later edit in that tab has a different recovery token.
 function resolveRecoveries(reviewed){
  let complete=true;
  for(const record of reviewed){
   const k=record.recoveryKey;if(!k)continue;
   try{
    if(record.recoveryToken)storage.setItem(k+':resolved',record.recoveryToken);
    else if(JSON.stringify(read(k))===JSON.stringify(Object.fromEntries(Object.entries(record).filter(([name])=>name!=='recoveryKey'))))storage.removeItem?.(k);
   }catch{complete=false;}
  }
  return complete;
 }
 function persist(force=false){
  if(!current)return;
  const dirty=version!==saved,legacy=key(current.actor,current.id),own=slot(current.actor,current.id);
  if(dirty&&!force&&!saveAttempted&&ctx.persistUnsaved?.()===false)return;
  try{
   if(dirty){
    const previous=read(own);
    const recoveryToken=previous&&JSON.stringify(previous.body)===JSON.stringify(current.body)&&previous.baseRevision===current.baseRevision&&previous.draftRevision===current.draftRevision?previous.recoveryToken:globalThis.crypto.randomUUID();
    storage.setItem(own,JSON.stringify({...current,unsynced:true,recoveryToken}));
   }else{
    storage.removeItem?.(own);storage.removeItem?.(own+':resolved');
    if(!read(legacy)?.unsynced)storage.setItem(legacy,JSON.stringify({...current,unsynced:false}));
   }
  }catch{report('Төхөөрөмжид хадгалж чадсангүй. JSON backup татна уу.');}
 }
 const canAutoSave=()=>ctx.autoSave?.()!==false;
 function scheduleAutosave(delay=ctx.delay??1800){
  clearTimeout(timer);
  if(current&&saved!==version&&!paused&&!conflicted&&canAutoSave())timer=setTimeout(autoFlush,delay);
 }
 function autoFlush(){if(!conflicted&&canAutoSave())return flush(true);}
 async function flush(automatic=false){
  clearTimeout(timer);if(paused||!current||saved===version||ctx.user()?.id!==current.actor)return;
  if(!automatic){manualSave=true;saveAttempted=true;}
  if(pending)return pending;
  const turn=generation;
  let autosaveCancelled=false;
  const run=(async()=>{await Promise.resolve();try{
   // One promise drains all edits, so callers can safely navigate/publish after await.
   while(turn===generation&&!paused&&current&&saved!==version&&ctx.user()?.id===current.actor&&(manualSave||canAutoSave())){
    const batch=structuredClone(current),sent=version;
    const {data,error}=await writeGraphPayload(ctx.client(),'admin_save_tutorial_draft',{p_id:batch.id,p_body:batch.body,p_base_revision:batch.baseRevision,p_draft_revision:batch.draftRevision,p_actor:batch.actor},{graphWriterProtocol:ctx.graphWriterProtocol,current:()=>{
     autosaveCancelled=!manualSave&&!canAutoSave();
     return !autosaveCancelled&&turn===generation&&ctx.user()?.id===batch.actor;
    }});
    if(error)throw error;if(turn!==generation||ctx.user()?.id!==batch.actor)return;
    if(!Number.isInteger(data?.revision)||data.revision<=batch.draftRevision)throw Error('Invalid draft save response.');
    current.draftRevision=data.revision;saved=sent;lastSaved=structuredClone(batch.body);conflicted=false;if(saved===version)saveAttempted=false;persist();report(saved===version?'Ноорог хадгалагдлаа.':'Шинэ засварыг хадгалж байна…');
   }
  }catch(e){if(turn===generation&&!autosaveCancelled){conflicted=/REVISION_CONFLICT/.test(e.message);persist(true);report(e.code==='GRAPH_WRITER_COMPATIBILITY'?e.message:conflicted?'Ноорог өөр tab-д шинэчлэгдсэн. JSON backup татаад хувилбаруудаа харьцуулна уу.':/TUTORIAL_DELETED_REFERENCE/.test(e.message)?'Үүрд устгасан хичээл рүү холбоос байна. Холбоосоо засаад хадгална уу.':/TUTORIAL_DELETED/.test(e.message)?'Энэ хичээл үүрд устгагдсан. Засвараа JSON backup татаад шинэ ID-тай хичээл үүсгэнэ үү.':'Онлайн хадгалалт амжилтгүй. Local ноорог хадгалагдсан; дахин оролдоно уу.');ctx.error?.(e);if(e.code==='GRAPH_WRITER_COMPATIBILITY')return e;}}
  finally{if(turn===generation){pending=null;manualSave=false;ctx.stateChanged?.();}}})();
  pending=run;ctx.stateChanged?.();return run;
 }
 return {local,recoveries,resolveRecoveries,checkpoint:()=>persist(),conflicted:()=>conflicted,async pause(){paused=true;clearTimeout(timer);await pending;},resume(){paused=false;scheduleAutosave(0);},autoFlush,scheduleAutosave,preserve(value){storage.setItem(key(value.actor,value.id)+':before-rebase',JSON.stringify(value));},preserveRecoveries(values){
  // Keep the classic backup for the first version and separate immutable
  // archives for the other candidates. A backup failure must stop the rebase.
  for(const [i,value] of values.entries()){
   if(i===0)this.preserve(value);
   else storage.setItem(key(value.actor,value.id)+':before-rebase:'+globalThis.crypto.randomUUID(),JSON.stringify(value));
  }
 },open(value){this.invalidate();current=structuredClone(value);lastSaved=structuredClone(value.body);version=value.unsynced?1:0;saved=0;},changed(body){if(!current)return;current.body=structuredClone(body);version++;persist();scheduleAutosave();report('Хадгалаагүй засвар байна…');},flush,savedBody:()=>lastSaved&&structuredClone(lastSaved),saving:()=>!!pending,dirty:()=>version!==saved,snapshot:()=>current&&structuredClone(current),invalidate({saveLocal=true}={}){if(saveLocal&&version!==saved)persist();clearTimeout(timer);generation++;current=null;lastSaved=null;pending=null;paused=conflicted=saveAttempted=manualSave=false;version=saved=0;}};
}
