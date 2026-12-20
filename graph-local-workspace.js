// Individual browser drafts are separate from the standard Graph Studio
// draft and from account graphs. v152's format is additive: old tabs retain
// their original v1 namespace, and neither writer can overwrite the other.
export const LEGACY_GRAPH_DRAFT='erdene.graph-studio.v1';
export const DEFAULT_GRAPH_DRAFT='erdene.graph-studio.v2';
const workspaceId=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const keyFor=(prefix,id)=>workspaceId.test(id)?prefix+'.workspace.'+id:null;
export const workspaceStorageKey=id=>keyFor(DEFAULT_GRAPH_DRAFT,id);
export const legacyWorkspaceStorageKey=id=>keyFor(LEGACY_GRAPH_DRAFT,id);
const validScope=scope=>{
 if(!scope?.separate)return scope?.key===DEFAULT_GRAPH_DRAFT&&scope?.legacyKey===LEGACY_GRAPH_DRAFT;
 if(typeof scope.key!=='string')return false;
 const id=scope.key.slice((DEFAULT_GRAPH_DRAFT+'.workspace.').length);
 return !!id&&workspaceStorageKey(id)===scope.key&&legacyWorkspaceStorageKey(id)===scope.legacyKey;
};

export function graphWorkspaceScope(href){
 const params=new URL(href).searchParams.getAll('workspace');
 if(!params.length)return {separate:false,key:DEFAULT_GRAPH_DRAFT,legacyKey:LEGACY_GRAPH_DRAFT};
 const id=params.length===1?params[0]:'';
 return {separate:true,key:workspaceStorageKey(id),legacyKey:legacyWorkspaceStorageKey(id)};
}

// Each returned expected token is the exact raw source at the new key,
// including null for an absent key. Undefined forbids autosave: an unreadable
// new document or inaccessible storage must never be silently overwritten.
export function readGraphDraft(scope,validate,{storage,copyLegacy=true}={}){
 const checked=raw=>{
  const doc=JSON.parse(raw);
  if(validate(doc)===false)throw Error('Invalid graph draft');
  return doc;
 };
 const current=raw=>{
  try{return {kind:'current',document:checked(raw),expected:raw};}
  catch{return {kind:'current-invalid'};}
 };
 try{
  if(!validScope(scope))return {kind:'invalid-scope'};
  const store=storage??globalThis.localStorage;
  const next=store.getItem(scope.key);
  if(next!==null)return current(next);
  const previous=store.getItem(scope.legacyKey);
  if(previous===null)return {kind:'empty',expected:null};
  let document;
  try{document=checked(previous);}
  catch{return {kind:'legacy-invalid'};}
  // Recheck the destination before copying. A newer-format draft always
  // wins; never write the old key, even when migration storage fails.
  const latest=store.getItem(scope.key);
  if(latest!==null)return current(latest);
  if(!copyLegacy)return {kind:'legacy',document,expected:null};
  try{
   store.setItem(scope.key,previous);
   return {kind:'copied',document,expected:previous};
  }catch{return {kind:'copy-pending',document};}
 }catch{return {kind:'storage-error'};}
}

// Guard observed stale v2 drafts as well. This compare-before-set is not a
// cross-process transaction; simultaneous v2 writers can still interleave.
// The v1/v2 guarantee instead follows from entirely separate keys.
export function writeGraphDraft(scope,expected,raw,{storage}={}){
 if(!validScope(scope)||expected===undefined)return {kind:'blocked'};
 try{
  const store=storage??globalThis.localStorage;
  if(store.getItem(scope.key)!==expected)return {kind:'conflict'};
  store.setItem(scope.key,raw);
  return {kind:'saved',expected:raw};
 }catch{return {kind:'storage-error'};}
}

export function draftRecovery(scope,{storage}={}){
 try{
  if(!validScope(scope))return {};
  const store=storage??globalThis.localStorage;
  return {current:store.getItem(scope.key),legacy:store.getItem(scope.legacyKey)};
 }catch{return {};}
}

export function saveGraphWorkspace(json,{storage,createId,base=import.meta.url}={}){
 try{
  const store=storage??globalThis.localStorage;
  const id=createId?createId():globalThis.crypto.randomUUID();
  const key=workspaceStorageKey(id);
  if(!key||store.getItem(key)!==null||store.getItem(legacyWorkspaceStorageKey(id))!==null)throw Error();
  const href=new URL('./graph-studio.html',base);
  href.searchParams.set('workspace',id);
  store.setItem(key,json);
  return href.href;
 }catch{throw Error('Шинэ самбарын нооргийг энэ хөтөч дээр хадгалж чадсангүй.');}
}

export function tryOpenGraphWorkspace(href,open=()=>window.open('about:blank','_blank')){
 let tab=null;
 try{
  // noopener as a window.open feature also returns null for successful
  // openings. Start from an empty same-origin tab instead, then detach it
  // before navigating, so a genuinely blocked popup gets a real link below.
  tab=open();
  if(!tab||tab.closed)return false;
  tab.opener=null;
  tab.location.replace(href);
  return true;
 }catch{
  try{tab?.close();}catch{}
  return false;
 }
}

let destinationCount=0;
export function createGraphDestination(initial){
 const element=document.createElement('fieldset');
 element.className='gs-cp-destination';
 element.setAttribute('data-cp-destination','');
 const legend=document.createElement('legend');legend.textContent='Графыг хаана үүсгэх вэ?';element.append(legend);
 const name='gs-cp-destination-'+(++destinationCount),choices={};
 for(const [value,text] of [['new','Шинэ самбар (тусдаа таб)'],['layer','Одоогийн самбарт шинэ давхарга']]){
  const label=document.createElement('label'),radio=document.createElement('input');
  radio.type='radio';radio.name=name;radio.value=value;radio.checked=value===initial;choices[value]=radio;
  label.append(radio,document.createTextNode(text));element.append(label);
 }
 return {element,reset(){choices[initial].checked=true;},get value(){return choices.new.checked?'new':'layer';}};
}

export function graphPopupFallback(linkText='Шинэ самбарыг тусдаа табд нээх'){
 const element=document.createElement('p');element.className='gs-cp-popup-fallback';element.hidden=true;
 const link=document.createElement('a');link.target='_blank';link.rel='noopener noreferrer';
 link.textContent=linkText;element.append(link);
 let pending=null;
 const clear=()=>{element.hidden=true;link.removeAttribute('href');pending=null;};
 return {
  element,clear,
  launch(doc){
   const json=JSON.stringify(doc),href=pending?.json===json?pending.href:saveGraphWorkspace(json);
   if(tryOpenGraphWorkspace(href)){clear();return true;}
   pending={json,href};link.href=href;element.hidden=false;link.focus({preventScroll:true});return false;
  }
 };
}
