const prefix=actor=>'erdene:problem-studio-draft:v1:'+encodeURIComponent(actor)+':';
const key=(actor,id)=>prefix(actor)+encodeURIComponent(id);

export function problemDraftTarget(row,id){
 return row?{id:'problem:'+row.id,revision:row.revision}:{id:'new:'+id,revision:null};
}

export function problemDraftSnapshot(state){
 const docs=Object.fromEntries(Object.entries(state.docs).filter(([,doc])=>doc.touched&&!doc.loading&&!doc.failed)
  .map(([kind,{doc,open,provenance}])=>[kind,{doc,open,provenance,touched:true,revision:state.bases.documents[kind]?.revision??null}]));
 if(!state.metadataDirty&&!Object.keys(docs).length)return null;
 return {metadataDirty:state.metadataDirty,fields:state.fields,draftExtras:state.draftExtras,docs};
}

export function problemDraftMatches(draft,row){
 const revision=row?.revision??null;
 return draft.revision===revision&&Object.values(draft.edits.docs).every(doc=>doc.revision===revision);
}

export function readProblemDraft(actor,id,storage){
 if(!actor)return;
 try{
  const raw=(storage??localStorage).getItem(key(actor,id));
  if(raw===null)return {raw};
  const value=JSON.parse(raw);
  return value?.actor===actor&&value.id===id&&value.edits?.fields&&value.edits?.docs?{raw,...value}:{raw};
 }catch{}
}

export function newProblemDrafts(actor,storage){
 if(!actor)return [];
 try{
  const store=storage??localStorage,start=prefix(actor)+encodeURIComponent('new:');
  return Array.from({length:store.length},(_,i)=>store.key(i)).filter(k=>k?.startsWith(start))
   .map(k=>readProblemDraft(actor,decodeURIComponent(k.slice(prefix(actor).length)),store)).filter(value=>value?.edits);
 }catch{return [];}
}

export function writeProblemDraft(actor,target,expected,edits,storage){
 if(!actor||expected===undefined)return;
 try{
  const store=storage??localStorage,k=key(actor,target.id);
  if(store.getItem(k)!==expected)return;
  if(!edits){store.removeItem(k);return {raw:null};}
  const value={actor,...target,edits},raw=JSON.stringify(value);
  if(raw!==expected)store.setItem(k,raw);
  return {raw,...value};
 }catch{}
}
