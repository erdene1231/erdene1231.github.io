import {siteText} from './site-i18n.js?v=165';

const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const routePattern=new RegExp('^#groups/('+uuid+')(?:/sets(?:/('+uuid+')(/ranking)?)?)?$','i');

export function readGroupRoute(hash){
 const match=routePattern.exec(hash);
 return match?{groupId:match[1].toLowerCase(),sets:/\/sets(?:\/|$)/i.test(hash),
  setId:match[2]?.toLowerCase()||null,view:match[3]?'ranking':'tasks'}:null;
}

export function groupHash(groupId,section='group',setId=null){
 return '#groups/'+groupId+(section==='group'?'':'/sets'+(setId?'/'+setId+(section==='ranking'?'/ranking':''):''));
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
