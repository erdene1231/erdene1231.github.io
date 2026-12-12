import {previewIds} from './problem-preview-ids.js?v=1';

export function problemHash(id){return '#problem/'+encodeURIComponent(id);}
export function problemIdInPath(pathname){
 const match=/^\/problem\/([a-z0-9][a-z0-9_-]{0,99})\/?$/i.exec(pathname);
 return match?.[1]||null;
}
const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const practiceProblemRoute=new RegExp('^(#problem/([^/]+))/practice/('+uuid+')/('+uuid+')$','i');
export function problemPracticeScope(hash){
 const m=practiceProblemRoute.exec(hash);
 if(!m)return null;
 try{return {problemId:decodeURIComponent(m[2]),groupId:m[3].toLowerCase(),setId:m[4].toLowerCase()};}catch{return null;}
}
export function problemPracticePath(id,scope){
 if(!scope)return problemSharePath(id);
 const hash=problemHash(id)+'/practice/'+scope.groupId+'/'+scope.setId;
 // The canonical preview page is a static redirect and drops fragments.
 return '/'+hash;
}
export function siteRouteHash(hash,pathname){
 if(hash)return practiceProblemRoute.exec(hash)?.[1]||hash;
 const id=problemIdInPath(pathname);
 return id?problemHash(id):'';
}
export function problemSharePath(id){
 return previewIds.has(id)?'/problem/'+encodeURIComponent(id)+'/':'/'+problemHash(id);
}
export function bindProblemLink(anchor,problem,openHere,disabled=false){
 anchor.classList.add('site-problem-link');
 if(disabled){
  anchor.setAttribute('aria-disabled','true');
  return anchor;
 }
 anchor.href=problemSharePath(problem.id);
 anchor.onclick=event=>{
  if(event.defaultPrevented||event.button!==0)return;
  // Unlike Alt, the browser already knows how to handle Ctrl/Cmd/Shift and middle click.
  if(event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey){
   event.preventDefault();
   window.open(anchor.href,'_blank','noopener');
  }else if(!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey){
   event.preventDefault();
   openHere(problem);
  }
 };
 return anchor;
}
