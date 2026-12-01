// Docking is a workspace preference; it never changes the graph or its history.
import {siteText} from './site-i18n.js?v=161';

const storageKey='erdene.graph-studio.layer-dock';
const modes=['left','top','right'];
const captions={
 left:['Тохиргооны зүүн талд','Left of Properties'],
 top:['Тохиргооны дээр','Above Properties'],
 right:['Тохиргооны баруун талд','Right of Properties']
};

export function installLayerDock(grid,dock,layers,handle,splitter){
 let preferred='top',wide=false,drag=null,ignoreClick=false;
 try{const saved=localStorage.getItem(storageKey);if(modes.includes(saved))preferred=saved;}catch{}
 const targets=document.createElement('div');targets.className='gs-dock-targets';targets.hidden=true;
 targets.setAttribute('aria-hidden','true');targets.dataset.siteNoTranslate='';
 for(const mode of modes){
  const target=document.createElement('span');target.dataset.dockTarget=mode;targets.append(target);
 }
 dock.append(targets);
 function localize(){
  handle.setAttribute('aria-label',siteText('Давхаргын самбарыг байрлуулах','Dock Layers'));
  handle.title=siteText('Давхаргыг байрлуулахын тулд чирэх, товших эсвэл ← → ↑ дарна уу.','Drag, click, or use ← → ↑ to dock Layers.');
 }
 localize();
 window.addEventListener('erdene:site-language',localize);
 handle.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp');
 handle.setAttribute('aria-controls',layers.id);

 function update(){
  const active=wide?preferred:'top';
  if(dock.dataset.layerDock===active)return;
  // CSS changes placement, not DOM ownership, so scroll/focus remain local.
  dock.dataset.layerDock=active;
  splitter.hidden=active!=='top';
 }
 function place(mode){
  if(!wide)return;
  preferred=mode;update();
  try{localStorage.setItem(storageKey,preferred);}catch{}
  handle.focus({preventScroll:true});
 }
 function destination(e){
  const rect=targets.getBoundingClientRect();
  if(e.clientY<rect.top||e.clientY>rect.bottom||e.clientX<rect.left||e.clientX>rect.right)return null;
  const at=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-dock-target]');
  return targets.contains(at)?at.dataset.dockTarget:null;
 }
 handle.onpointerdown=e=>{
  if(!wide||e.button!==0||!e.isPrimary||drag)return;
  ignoreClick=false;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,started:false};
  handle.setPointerCapture(e.pointerId);handle.focus({preventScroll:true});e.preventDefault();
 };
 handle.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  if(!drag.started&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
  if(!drag.started){
   for(const target of targets.children)target.textContent=siteText(...captions[target.dataset.dockTarget]);
   targets.hidden=false;drag.started=true;ignoreClick=true;
  }
  const mode=destination(e);targets.dataset.preview=mode??'';
 };
 const end=(e,mode=null)=>{
  if(drag?.id!==e.pointerId)return;
  drag=null;targets.hidden=true;delete targets.dataset.preview;
  if(handle.hasPointerCapture(e.pointerId))handle.releasePointerCapture(e.pointerId);
  if(mode)place(mode);
 };
 handle.onpointerup=e=>end(e,drag?.started?destination(e):null);
 handle.onpointercancel=handle.onlostpointercapture=e=>end(e);
 handle.onkeydown=e=>{
  if(e.key==='Escape'&&drag){e.preventDefault();e.stopPropagation();end({pointerId:drag.id});return;}
  const mode={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'top'}[e.key];
  if(mode&&wide){e.preventDefault();e.stopPropagation();place(mode);}
 };
 handle.onclick=e=>{
  if(ignoreClick&&e.detail){ignoreClick=false;return;}
  place(modes[(modes.indexOf(preferred)+1)%modes.length]);
 };
 function measure(){
  wide=grid.clientWidth>=900;
  handle.hidden=!wide;
  if(!wide&&drag)end({pointerId:drag.id});
  update();
 }
 const observer=new ResizeObserver(measure);observer.observe(grid);
 measure();
 return ()=>{observer.disconnect();window.removeEventListener('erdene:site-language',localize);};
}
