// Layout preferences, never edits to the active graph document.
import {siteText} from './site-i18n.js?v=164';

const storageKeys={height:'erdene.graph-studio.layer-split',width:'erdene.graph-studio.layer-width'};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function installPaneSplitter(dock,layers,properties,handle){
 const fraction={height:null,width:null};
 let drag=null;
 for(const [axis,key] of Object.entries(storageKeys))try{
  const saved=Number(localStorage.getItem(key));if(saved>0&&saved<1)fraction[axis]=saved;
 }catch{}
 const side=()=>dock.dataset.layerDock;
 const axis=()=>side()==='left'||side()==='right'?'width':'height';
 const direction=()=>side()==='right'?-1:1;
 handle.setAttribute('role','separator');handle.dataset.siteNoTranslate='';
 handle.tabIndex=0;handle.setAttribute('aria-controls',layers.id+' '+properties.id);
 const layerSize=a=>a==='width'?layers.offsetWidth:layers.offsetHeight;
 function dimensions(a){
  if(a==='width'){
   const size=dock.clientWidth,min=174,other=220;
   return {size,min,max:Math.max(min,size-handle.offsetWidth-other)};
  }
  const size=dock.clientHeight,bar=handle.offsetHeight;
  const min=Math.min(63,Math.round(size*.25));
  return {size,min,max:Math.max(min,size-bar-Math.min(112,Math.round(size*.34)))};
 }
 function render(){
  const a=axis(),horizontal=a==='height';
  handle.setAttribute('aria-orientation',horizontal?'horizontal':'vertical');
  handle.setAttribute('aria-label',horizontal?siteText('Давхарга ба тохиргооны өндрийг өөрчлөх','Resize Layers and Properties height'):
   siteText('Давхарга ба тохиргооны өргөнийг өөрчлөх','Resize Layers and Properties width'));
  handle.title=horizontal?siteText('Самбарын өндрийг чирж өөрчлөх','Drag to resize panel height'):
   siteText('Самбарын өргөнийг чирж өөрчлөх','Drag to resize panel width');
  const {size,min,max}=dimensions(a);if(!size)return;
  if(a==='height')dock.toggleAttribute('data-layer-split',fraction.height!==null);
  if(fraction[a]===null)dock.style.removeProperty('--gs-layer-'+a);
  else dock.style.setProperty('--gs-layer-'+a,Math.round(clamp(fraction[a]*size,min,max))+'px');
  const asPercent=v=>String(Math.round(v/size*100)),current=clamp(layerSize(a),min,max);
  handle.setAttribute('aria-valuemin',asPercent(min));handle.setAttribute('aria-valuemax',asPercent(max));
  handle.setAttribute('aria-valuenow',asPercent(current));handle.setAttribute('aria-valuetext',current+' px');
 }
 function persist(a){
  try{if(fraction[a]===null)localStorage.removeItem(storageKeys[a]);else localStorage.setItem(storageKeys[a],String(fraction[a]));}catch{}
 }
 function resize(px){
  const a=axis(),{size,min,max}=dimensions(a);if(!size)return;
  fraction[a]=clamp(px,min,max)/size;render();
 }
 const coord=(e,a)=>a==='width'?e.clientX:e.clientY;
 handle.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||drag)return;
  const a=axis();
  drag={pointer:e.pointerId,start:coord(e,a),original:layerSize(a),fraction:fraction[a],a,side:side()};
  handle.setPointerCapture(e.pointerId);handle.focus({preventScroll:true});
  dock.setAttribute('data-split-dragging','');e.preventDefault();
 };
 function end(pointer,save){
  if(pointer!==drag?.pointer)return;
  const {a,fraction:original}=drag;drag=null;
  dock.removeAttribute('data-split-dragging');
  if(handle.hasPointerCapture(pointer))handle.releasePointerCapture(pointer);
  if(save)persist(a);else{fraction[a]=original;render();}
 }
 handle.onpointermove=e=>{
  if(e.pointerId!==drag?.pointer)return;
  if(side()!==drag.side){end(e.pointerId,false);return;}
  resize(drag.original+(coord(e,drag.a)-drag.start)*direction());
 };
 handle.onpointerup=e=>end(e.pointerId,side()===drag?.side);
 handle.onpointercancel=e=>end(e.pointerId,false);
 handle.onlostpointercapture=e=>end(e.pointerId,side()===drag?.side);
 handle.onkeydown=e=>{
  const a=axis(),keys=a==='width'?['ArrowLeft','ArrowRight']:['ArrowUp','ArrowDown'];
  if(![...keys,'Home','End','Enter'].includes(e.key))return;
  e.preventDefault();const {min,max}=dimensions(a),step=e.shiftKey?36:12;
  if(e.key==='Enter'){fraction[a]=null;render();}
  else resize(e.key==='Home'?min:e.key==='End'?max:layerSize(a)+(e.key===keys[0]?-step:step)*direction());
  persist(a);
 };
 handle.ondblclick=()=>{const a=axis();fraction[a]=null;render();persist(a);};
 const observer=new ResizeObserver(render);observer.observe(dock);
 const dockObserver=new MutationObserver(()=>{
  if(drag&&drag.side!==side())end(drag.pointer,false);
  render();
 });
 dockObserver.observe(dock,{attributes:true,attributeFilter:['data-layer-dock']});
 window.addEventListener('erdene:site-language',render);
 render();
 return ()=>{observer.disconnect();dockObserver.disconnect();window.removeEventListener('erdene:site-language',render);};
}
