// Individual browser drafts are separate from the standard Graph Studio
// draft and from account graphs. The URL carries only a random local key.
export const DEFAULT_GRAPH_DRAFT='erdene.graph-studio.v1';
const workspacePrefix=DEFAULT_GRAPH_DRAFT+'.workspace.';
const workspaceId=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export const workspaceStorageKey=id=>workspaceId.test(id)?workspacePrefix+id:null;

export function graphWorkspaceScope(href){
 const params=new URL(href).searchParams.getAll('workspace');
 if(!params.length)return {separate:false,key:DEFAULT_GRAPH_DRAFT};
 return {separate:true,key:params.length===1?workspaceStorageKey(params[0]):null};
}

export function saveGraphWorkspace(json,{storage,createId,base=import.meta.url}={}){
 try{
  const store=storage??globalThis.localStorage;
  const id=createId?createId():globalThis.crypto.randomUUID();
  const key=workspaceStorageKey(id);
  if(!key||store.getItem(key)!==null)throw Error();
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
