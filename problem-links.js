import {previewIds} from './problem-preview-ids.js?v=1';

export function problemHash(id){return '#problem/'+encodeURIComponent(id);}
export function problemIdInPath(pathname){
 const match=/^\/problem\/([a-z0-9][a-z0-9_-]{0,99})\/?$/i.exec(pathname);
 return match?.[1]||null;
}
const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const practiceProblemRoute=new RegExp('^(#problem/([^/]+))/practice/('+uuid+')/('+uuid+')$','i');
const practiceKey=new RegExp('^'+uuid+'$','i');
const practiceProblemId=/^[a-z0-9_-]{1,100}$/i;
export function problemPracticeScope(hash,search='',pathname='/'){
 // Explicit navigation by hash always takes precedence over an old query.
 const legacy=practiceProblemRoute.exec(hash);
 if(legacy){
  try{
   const problemId=decodeURIComponent(legacy[2]);
   return practiceProblemId.test(problemId)?{problemId,groupId:legacy[3].toLowerCase(),setId:legacy[4].toLowerCase()}:null;
  }catch{return null;}
 }
 if(hash||pathname!=='/')return null;
 const params=new URLSearchParams(search);
 const problemId=params.get('problem'),groupId=params.get('practiceGroup'),setId=params.get('practiceSet');
 if(!problemId||!groupId||!setId||!practiceProblemId.test(problemId)||!practiceKey.test(groupId)||!practiceKey.test(setId))return null;
 if(['problem','practiceGroup','practiceSet'].some(key=>params.getAll(key).length!==1))return null;
 return {problemId,groupId:groupId.toLowerCase(),setId:setId.toLowerCase()};
}
export function problemPracticePath(id,scope){
 if(!scope)return problemSharePath(id);
 // Query parameters reach the app shell even on a hard reload. Never use the
 // separate static /problem/<id>/ preview document for a practice-set visit.
 return '/?'+new URLSearchParams({problem:id,practiceGroup:scope.groupId,practiceSet:scope.setId});
}
export function siteRouteHash(hash,pathname,search=''){
 const scope=problemPracticeScope(hash,search,pathname);
 if(scope)return problemHash(scope.problemId);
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
