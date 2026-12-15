import {problemIdInPath,problemPracticeScope,siteRouteHash} from './problem-links.js?v=5';
const byId=id=>document.getElementById(id);
let admin=false;
const problemWindow=new URLSearchParams(location.search).get('studio')==='problem';
if(problemWindow)document.body.classList.add('ps-window');

export function setAdminRoute(allowed){admin=allowed===true;byId('admin-nav').hidden=!admin;byId('admin-tutorial-nav').hidden=!admin;byId('learning-admin-nav').hidden=!admin;window.dispatchEvent(new CustomEvent('erdene-admin',{detail:admin}));route({preserveScroll:true});}
export function route({preserveScroll=false}={}){
 // Hashes on a problem URL come from in-app navigation, not a second canonical page.
 if(location.hash&&problemIdInPath(location.pathname)&&!location.hash.startsWith('#problem/')){
  history.replaceState(history.state,'','/'+location.search+location.hash);
 }
 if(location.hash&&problemPracticeScope('',location.search,location.pathname)){
  const url=new URL(location.href);for(const key of ['problem','practiceGroup','practiceSet'])url.searchParams.delete(key);
  history.replaceState(history.state,'',url.pathname+url.search+url.hash);
 }
 const hash=siteRouteHash(location.hash,location.pathname,location.search), tutorial=/^#tutorial(?:s|\/)/.test(hash);
 const community=['#community','#friends','#following'].includes(hash);
 const selected=/^#problem\//.test(hash)?'detail':/^#profile(?:\/|$)/.test(hash)?'profile':/^#plan(?:\/|$)/.test(hash)?'plan':hash==='#admin-users'?'admin-users':hash==='#admin'?'admin':hash==='#learning-admin'?'learning-admin':tutorial?'tutorials':community?'community':/^#groups(?:\/|$)/.test(hash)?'groups':(hash==='#admin-section'||problemWindow&&!hash)?'admin-section':hash==='#admin-tutorials'?'admin-tutorials':/^#olympiads(?:\/|$)/.test(hash)?'olympiads':hash==='#cses'?'cses':hash==='#library'?'library':'home';
 document.querySelectorAll('main > section').forEach(el=>{const home=el.classList.contains('hero')||el.classList.contains('method');const stats=el.classList.contains('stats');el.hidden=home?selected!=='home':stats?!['home','library'].includes(selected):el.id!==selected||(['admin','admin-section','admin-tutorials','learning-admin','admin-users'].includes(el.id)&&!admin);});
 document.body.dataset.sitePage=selected;
 byId('route-message').hidden=!(['admin','admin-section','admin-tutorials','learning-admin','admin-users'].includes(selected)&&!admin);
 document.querySelectorAll('.site-nav [data-route]').forEach(a=>{const active=a.dataset.route===(selected==='detail'?'library':['admin-section','admin-tutorials','learning-admin','admin-users'].includes(selected)?'admin':selected);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 if(!tutorial&&selected!=='detail')document.title=problemWindow&&selected==='admin-section'?'Problem Studio · Erdene Club':'Erdene Club — Бодлого ба DSA tutorials';
 if(!preserveScroll)window.scrollTo({top:0,behavior:'instant'});
}
// <base href="/"> keeps assets working at every problem URL. Preserve same-document
// history for plain local-link clicks while leaving browser modifier clicks alone.
document.addEventListener('click',event=>{
 if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!problemIdInPath(location.pathname))return;
 const anchor=event.target.closest?.('a[href^="#"]');
 if(!anchor||anchor.target||anchor.hasAttribute('download'))return;
 const hash=anchor.getAttribute('href');if(hash==='#')return;
 event.preventDefault();location.hash=hash;
});
window.addEventListener('popstate',route);
window.addEventListener('hashchange',route);
route();
