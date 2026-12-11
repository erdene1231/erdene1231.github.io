import {siteText} from './site-i18n.js?v=165';

const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const key='[a-z0-9]+(?:-[a-z0-9]+)*';
const routePattern=new RegExp('^#groups/('+key+')(?:(/sets)|/(?:problemset|sets)/('+key+')(/ranking)?)?$','i');
export const isGroupRouteUuid=value=>new RegExp('^'+uuid+'$','i').test(value||'');

export function readGroupRoute(hash){
 const match=routePattern.exec(hash);
 return match&&match[1].length<=80&&(!match[3]||match[3].length<=80)?{groupId:match[1].toLowerCase(),sets:Boolean(match[2]||match[3]),
  setId:match[3]?.toLowerCase()||null,view:match[4]?'ranking':'tasks'}:null;
}

export function groupHash(groupId,section='group',setId=null){
 const root='#groups/'+groupId;
 if(section==='group')return root;
 return setId?root+'/problemset/'+setId+(section==='ranking'?'/ranking':''):root+'/sets';
}
export const groupShareUrl=(groupId,setId=null)=>location.origin+'/'+groupHash(groupId,setId?'tasks':'group',setId);

export async function copyGroupLink(url,status){
 try{
  await navigator.clipboard.writeText(url);
  if(status.isConnected)status.textContent=siteText('Линк хууллаа.','Link copied.');
 }catch{
  window.prompt(siteText('Энэ линкийг хуулна уу.','Copy this link.'),url);
 }
}
