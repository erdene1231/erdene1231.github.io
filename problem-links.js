import {previewIds} from './problem-preview-ids.js?v=1';

export function problemHash(id){return '#problem/'+encodeURIComponent(id);}
export function problemIdInPath(pathname){
 const match=/^\/problem\/([a-z0-9][a-z0-9_-]{0,99})\/?$/i.exec(pathname);
 return match?.[1]||null;
}
export function siteRouteHash(hash,pathname){
 if(hash)return hash;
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
