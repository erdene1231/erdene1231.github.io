import {coreLocale,corePatterns} from './site-locale-core.js?v=149';

const key='erdene:site-language';
let locale='mn';
try{if(globalThis.localStorage?.getItem(key)==='en')locale='en';}catch{}
export const siteLanguage=()=>locale;
export const siteText=(mn,en)=>locale==='en'?en:mn;
export const onSiteLanguage=fn=>window.addEventListener('erdene:site-language',e=>fn(e.detail));
// A local reading-language choice must not reopen an English-mode site in Mongolian.
export function defaultReadingLanguage(key){
 if(locale==='en')return 'en';
 try{return localStorage.getItem(key)==='en'?'en':'mn';}catch{return 'mn';}
}
export function rememberReadingLanguage(key,value){
 try{localStorage.setItem(key,value);}catch{}
}

const localeGroups=[
 {scope:'.gs-page,.gs-dialog,.graph-library-picker,.gs-workbench',load:()=>import('./site-locale-graph.js?v=176'),names:['graphLocale','graphPatterns']},
 {scope:'#tutorials,#tutorial-admin,#admin-tutorials,#tutorial-preview,#detail-learning-links,#problem-statement,#problem-editorial,#admin,#admin-hub,#admin-section,#admin-users',load:()=>import('./site-locale-tutorial.js?v=152'),names:['tutorialLocale','tutorialPatterns']},
 {scope:'#plan,#profile,#groups,#learning-admin,#admin-users,.learning-save,#detail-learning-links,#tutorial-learning-extras,#public-profile,#community',load:()=>import('./site-locale-learning.js?v=170'),names:['learningLocale','learningPatterns']}
];
let loadGroups;
function ensureGroups(){
 return loadGroups??=Promise.all(localeGroups.map(async group=>{
  try{const mod=await group.load();[group.locale,group.patterns]=group.names.map(name=>mod[name]);}catch{}
 }));
}
const groupsFor=el=>localeGroups.filter(group=>group.locale&&(el===description?document.body:el)?.closest(group.scope));
// Exported for browser-native dialogs which have no DOM message node.
export function translateUI(text,el){
 if(locale!=='en'||typeof text!=='string'||!text)return text;
 const input=text.trim();if(!input)return text;
 for(const group of [...(el?groupsFor(el):localeGroups),{locale:coreLocale,patterns:corePatterns}]){
  if(group.locale&&Object.hasOwn(group.locale,input)){
   const translated=group.locale[input];return text.replace(input,()=>translated);
  }
  for(const [pattern,replacement] of group.patterns??[]){
   if(pattern.test(input)){const output=input.replace(pattern,replacement);if(output!==input)return text.replace(input,()=>output);}
  }
 }
 return text;
}
// Authored content, code, graph drawings, learner input, and literal names are
// intentionally outside the chrome translator. Existing bilingual documents
// select their own authored version instead of translating arbitrary text.
const untouched=[
 'script','style','pre','code','[data-site-no-translate]',
 '.tutorial-content','#tutorial-title','#tutorial-summary','#tutorial-prerequisites',
 '.tutorial-card h3','.tutorial-card .tutorial-card-title','.tutorial-card-summary','#tutorial-toc a','.tutorial-related a',
 '.problem h3','#problem-title','.tag-chip','#lesson',
 '#hint-list','.advanced-roadmap','.plan-day h3','.plan-detail h3','.plan-detail .tutorial-lead',
 '#public-profile-name','.profile-page-head h2','.group-card h3','.group-report-card h4','.group-text',
 '#group-title','#group-description','#group-report-person','#group-teacher-person',
 '.group-member-list strong','.group-export-student strong','.catalog-facet .facet-option:not(.facet-mode) span',
 '.catalog-facet .facet-chip','#gs-saved-graphs option','[data-saved-graph-name]',
 '[data-site-language-control]'
].join(',');
const attrs=['aria-label','aria-description','title','placeholder','alt'];
const textSources=new WeakMap(),attributeSources=new WeakMap();
let observer;
const queue=new Set();
let frame=0,picker,refreshTitle,description,hasEnglish=false;
function canTranslate(el){return el&&!el.closest(untouched);}
function canTranslateAttribute(el,attr){return canTranslate(el)||attr==='title'&&el.matches('.priority-star');}
function translated(current,snapshot,el){
 const source=snapshot&&current===snapshot.en?snapshot.mn:current;
 const english=translateUI(source,el);
 const output=locale==='en'?english:source;
 return {output,next:locale==='en'&&english!==source?{mn:source,en:english}:null};
}
function textNode(n){
 const el=n.parentElement;
 if(!canTranslate(el)||el.closest('svg,textarea,[contenteditable]'))return;
 const {output,next}=translated(n.nodeValue,textSources.get(n),el);
 if(next)textSources.set(n,next);else textSources.delete(n);
 if(n.nodeValue!==output)n.nodeValue=output;
}
function attributes(el){
 if(el.closest('svg')&&el.localName!=='svg')return;
 let previous=attributeSources.get(el);
 for(const attr of el===description?[...attrs,'content']:attrs){
  if(!canTranslateAttribute(el,attr))continue;
  const v=el.getAttribute(attr);if(v===null){previous?.delete(attr);continue;}
  const {output,next}=translated(v,previous?.get(attr),el);
  if(next){if(!previous){previous=new Map();attributeSources.set(el,previous);}previous.set(attr,next);}
  else previous?.delete(attr);
  if(v!==output)el.setAttribute(attr,output);
 }
}
const anyAttr=attrs.map(attr=>'['+attr+']').join(',');
function localize(root){
 if(root?.nodeType===3){textNode(root);return;}
 if(!root||root.nodeType!==1||!canTranslate(root))return;
 attributes(root);
 for(const el of root.querySelectorAll(anyAttr))attributes(el);
 const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 while(walk.nextNode())textNode(walk.currentNode);
}
function queueMutation(node){
 if(!node?.isConnected)return;
 // Keep the top-most newly rendered subtree for each batched update.
 for(let p=node;p;p=p.parentNode)if(queue.has(p))return;
 queue.add(node);
 if(!frame)frame=requestAnimationFrame(()=>{
  frame=0;
  const pending=[...queue];queue.clear();
  for(const item of pending)if(item.isConnected&&!pending.some(other=>other!==item&&other.contains(item)))localize(item);
 });
}
function refresh(){
 observer?.disconnect();observer=null;
 if(frame){cancelAnimationFrame(frame);frame=0;}queue.clear();
 if(picker){picker.value=locale;picker.setAttribute('aria-label',siteText('Сайтын хэл','Site language'));}
 if(!document.body)return;
 document.documentElement.lang=locale;
 if(locale==='en'||hasEnglish){localize(document.body);if(refreshTitle)localize(refreshTitle);if(description)attributes(description);}
 hasEnglish=locale==='en';
 if(locale==='en'){
  observer=new MutationObserver(records=>{
   for(const rec of records){
    if(rec.type==='attributes')attributes(rec.target);
    else if(rec.type==='characterData')queueMutation(rec.target);
    else for(const node of rec.addedNodes)queueMutation(node);
   }
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
  if(refreshTitle)observer.observe(refreshTitle,{subtree:true,childList:true,characterData:true});
 }
}
export function setSiteLanguage(value,{persist=true}={}){
 if(!['mn','en'].includes(value)||value===locale)return;
 window.dispatchEvent(new Event('erdene:before-language'));
 locale=value;
 if(persist)try{localStorage.setItem(key,value);}catch{}
 refresh();
 if(value==='en')void ensureGroups().then(()=>{if(locale==='en')refresh();});
 window.dispatchEvent(new CustomEvent('erdene:site-language',{detail:locale}));
}
function initialize(){
 description=document.querySelector('meta[name=description]');
 document.documentElement.lang=locale;
 refreshTitle=document.querySelector('title');
 const host=document.querySelector('.top-actions,.gs-heading .gs-io');
 if(host&&!host.querySelector('[data-site-language-control]')){
  const label=document.createElement('label');label.className='site-language';label.dataset.siteLanguageControl='';
  picker=document.createElement('select');picker.id='site-language';picker.setAttribute('aria-label',siteText('Сайтын хэл','Site language'));
  picker.add(new Option('Монгол','mn'));picker.add(new Option('English','en'));
  picker.options[0].lang='mn';picker.options[1].lang='en';
  picker.onchange=()=>setSiteLanguage(picker.value);label.append(picker);host.prepend(label);
 }
 refresh();
 if(locale==='en')void ensureGroups().then(()=>{if(locale==='en')refresh();});
 window.addEventListener('storage',e=>{if(e.key===key)setSiteLanguage(e.newValue==='en'?'en':'mn',{persist:false});});
}
if(typeof document!=='undefined'){
 document.documentElement.lang=locale;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();
}
