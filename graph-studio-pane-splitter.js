// A layout preference, never an edit to the active graph document.
const storageKey='erdene.graph-studio.layer-split';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function installPaneSplitter(dock,layers,properties,handle){
 let fraction=null,drag=null;
 try{
  const saved=Number(localStorage.getItem(storageKey));if(saved>0&&saved<1)fraction=saved;
 }catch{}
 handle.setAttribute('role','separator');
 handle.setAttribute('aria-orientation','horizontal');
 handle.setAttribute('aria-label','Давхарга ба тохиргооны өндрийг өөрчлөх');
 handle.title='Самбарын өндрийг чирж өөрчлөх';
 handle.tabIndex=0;handle.setAttribute('aria-controls',layers.id+' '+properties.id);
 const dimensions=()=>{
  const height=dock.clientHeight,bar=handle.offsetHeight;
  const min=Math.min(63,Math.round(height*.25)),max=Math.max(min,height-bar-Math.min(112,Math.round(height*.34)));
  return {height,min,max};
 };
 const render=()=>{
  const {height,min,max}=dimensions();if(!height)return;
  if(fraction===null){
   delete dock.dataset.layerSplit;dock.style.removeProperty('--gs-layer-height');
  }else{
   dock.dataset.layerSplit='';
   dock.style.setProperty('--gs-layer-height',Math.round(clamp(fraction*height,min,max))+'px');
  }
  const current=clamp(layers.offsetHeight,min,max),asPercent=v=>String(Math.round(v/height*100));
  handle.setAttribute('aria-valuemin',asPercent(min));handle.setAttribute('aria-valuemax',asPercent(max));
  handle.setAttribute('aria-valuenow',asPercent(current));
 };
 function persist(){
  try{if(fraction===null)localStorage.removeItem(storageKey);else localStorage.setItem(storageKey,String(fraction));}catch{}
 }
 function resize(px){
  const {height,min,max}=dimensions();if(!height)return;
  fraction=clamp(px,min,max)/height;render();
 }
 handle.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||drag)return;
  const original=layers.offsetHeight;drag={pointer:e.pointerId,y:e.clientY,original,fraction};
  handle.setPointerCapture(e.pointerId);handle.focus({preventScroll:true});
  dock.setAttribute('data-split-dragging','');e.preventDefault();
 };
 handle.onpointermove=e=>{
  if(e.pointerId===drag?.pointer)resize(drag.original+e.clientY-drag.y);
 };
 const end=e=>{
  if(e.pointerId!==drag?.pointer)return;
  if(e.type==='pointercancel'){fraction=drag.fraction;render();}
  drag=null;dock.removeAttribute('data-split-dragging');
  if(handle.hasPointerCapture(e.pointerId))handle.releasePointerCapture(e.pointerId);
  persist();
 };
 handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=end;
 handle.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown','Home','End','Enter'].includes(e.key))return;
  e.preventDefault();const {min,max}=dimensions(),step=e.shiftKey?36:12;
  if(e.key==='Enter'){fraction=null;render();}
  else resize(e.key==='Home'?min:e.key==='End'?max:layers.offsetHeight+(e.key==='ArrowUp'?-step:step));
  persist();
 };
 handle.ondblclick=()=>{fraction=null;render();persist();};
 const observer=new ResizeObserver(render);observer.observe(dock);
 render();
 return ()=>observer.disconnect();
}
