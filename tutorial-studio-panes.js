// Tutorial Studio chrome only. No document data, storage or RPC calls.
const policy={outline:[158,320,214],inspector:[190,400,266]};
const words={outline:['Агуулгын бүтэц','Outline'],inspector:['Хичээлийн тохиргоо','Lesson settings']};
const sides=Object.keys(policy),english=()=>document.documentElement.lang==='en';
const title=side=>words[side][english()?1:0];
const iconPath={outline:'M3 5h18v14H3zM9 5v14',inspector:'M3 5h18v14H3zM15 5v14',close:'m6 6 12 12M18 6 6 18'};
const paneIcon=kind=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="'+iconPath[kind]+'"/></svg>';
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
export function mountTutorialStudioPanes({layout,outline,inspector,canvasHead,settingsJump}){
 const panes={outline,inspector},want=Object.fromEntries(sides.map(s=>[s,policy[s][2]])),open={outline:true,inspector:true};
 const controls=document.createElement('div');controls.className='ts-pane-actions';canvasHead.append(controls);
 if(settingsJump)settingsJump.hidden=true;
 const buttons={},handles={},closeButtons={};let mode='desktop',drawer=null,frame=0,drag=null;
 const canvas=canvasHead.closest('.ts-canvas');
 layout.dataset.tsPanes='';
 const scrim=document.createElement('div');scrim.className='ts-pane-scrim';scrim.setAttribute('aria-hidden','true');scrim.addEventListener('click',()=>closeDrawer());layout.append(scrim);
 function closeDrawer(side,{restoreFocus=true}={}){
  if(mode!=='drawer'||!drawer||(side&&side!==drawer))return false;
  const prev=drawer;drawer=null;render();if(restoreFocus)buttons[prev].focus({preventScroll:true});return true;
 }
 function limit(side,other){
  const [min,max]=policy[side],splitters=sides.filter(s=>open[s]).length*10;
  return Math.max(min,Math.min(max,Math.floor(layout.clientWidth-340-splitters-other)));
 }
 function resize(side,width){
  const other=side==='outline'?'inspector':'outline';
  want[side]=clamp(Math.round(width),policy[side][0],limit(side,panes[other].hidden?0:panes[other].getBoundingClientRect().width));render();
 }
 for(const side of sides){
  const pane=panes[side],summary=pane.querySelector(':scope > summary');
  const btn=document.createElement('button');btn.type='button';btn.className='ts-pane-toggle';btn.dataset.tsPaneToggle=side;btn.dataset.siteNoTranslate='';btn.setAttribute('aria-controls',pane.id);btn.innerHTML=paneIcon(side);controls.append(btn);buttons[side]=btn;
  const close=document.createElement('button');close.type='button';close.className='ts-pane-close';close.dataset.siteNoTranslate='';close.innerHTML=paneIcon('close');close.onclick=()=>closeDrawer(side);summary.after(close);closeButtons[side]=close;
  btn.addEventListener('click',()=>{
   if(mode==='drawer'){
    if(drawer===side){closeDrawer(side);return;}
    drawer=side;render();summary.focus({preventScroll:true});
   }else{open[side]=!open[side];render();}
  });
  const handle=document.createElement('div');handle.tabIndex=0;handle.className='ts-pane-splitter';handle.dataset.tsPaneResize=side;handle.dataset.siteNoTranslate='';
  handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-controls',pane.id);layout.append(handle);handles[side]=handle;
  const sign=()=>(side==='outline'?1:-1)*(getComputedStyle(layout).direction==='rtl'?-1:1);
  handle.addEventListener('keydown',e=>{
   const width=pane.getBoundingClientRect().width,step=e.shiftKey?32:8;
   const values={ArrowLeft:width-step*sign(),ArrowRight:width+step*sign(),Home:policy[side][0],End:policy[side][1]};
   if(Object.hasOwn(values,e.key)){e.preventDefault();resize(side,values[e.key]);}
  });
  handle.addEventListener('pointerdown',e=>{
   if(mode!=='desktop'||!open[side]||e.button!==0||drag)return;
   e.preventDefault();handle.focus({preventScroll:true});handle.setPointerCapture(e.pointerId);
   drag={handle,id:e.pointerId,x:e.clientX,width:pane.getBoundingClientRect().width};layout.dataset.tsPaneDragging='';
  });
  handle.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId&&drag.handle===handle)resize(side,drag.width+(e.clientX-drag.x)*sign());});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(event,e=>{
   if(drag?.id===e.pointerId&&drag.handle===handle){drag=null;delete layout.dataset.tsPaneDragging;}
  });
  pane.addEventListener('toggle',()=>{
   if(mode==='drawer'){if(drawer===side&&!pane.open)closeDrawer(side);}
   else if(pane.open!==open[side]){open[side]=pane.open;render();if(!pane.open)btn.focus({preventScroll:true});}
  });
 }
 layout.addEventListener('keydown',e=>{
  if(mode!=='drawer'||!drawer||e.defaultPrevented||e.target.closest('dialog'))return;
  if(e.key==='Escape'&&closeDrawer()){e.preventDefault();e.stopPropagation();return;}
  if(e.key!=='Tab')return;
  const fields=[...panes[drawer].querySelectorAll('summary,button,input,select,textarea,a[href],[tabindex]')].filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length);
  const first=fields[0],last=fields.at(-1),current=document.activeElement;
  if(first&&((e.shiftKey&&current===first)||(!e.shiftKey&&current===last))){e.preventDefault();(e.shiftKey?last:first).focus();}
 });
 function render(){
  const mobile=mode==='drawer';layout.dataset.tsPaneMode=mode;layout.dataset.tsPaneDrawer=drawer||'';scrim.hidden=!mobile||!drawer;
  if(canvas)canvas.inert=mobile&&!!drawer;
  const left=open.outline?clamp(want.outline,policy.outline[0],limit('outline',open.inspector?policy.inspector[0]:0)):0;
  const right=open.inspector?clamp(want.inspector,policy.inspector[0],limit('inspector',left)):0;
  for(const side of sides){
   const active=mobile?drawer===side:open[side],value=side==='outline'?left:right,others=side==='outline'?right:left;
   panes[side].open=active;panes[side].hidden=!active;
   buttons[side].title=title(side);buttons[side].setAttribute('aria-label',title(side));
   const close=closeButtons[side];close.hidden=!mobile;close.title=english()?'Close '+title(side):title(side)+' хаах';close.setAttribute('aria-label',close.title);
   buttons[side].setAttribute('aria-expanded',String(active));
   const handle=handles[side];handle.hidden=mobile||!active;
   handle.setAttribute('aria-label',english()?'Resize '+title(side):title(side)+' самбарын өргөнийг өөрчлөх');
   handle.setAttribute('aria-valuemin',String(policy[side][0]));handle.setAttribute('aria-valuemax',String(limit(side,others)));
   handle.setAttribute('aria-valuenow',String(Math.max(value,policy[side][0])));
   layout.style.setProperty('--ts-'+side+'-width',active&&!mobile?value+'px':'0px');
   layout.style.setProperty('--ts-'+side+'-handle',active&&!mobile?'10px':'0px');
  }
 }
 function measure(){
  if(frame)return;frame=requestAnimationFrame(()=>{
   frame=0;const r=layout.getBoundingClientRect();if(!r.width)return;
   const previous=mode,active=document.activeElement;mode=r.width>=850?'desktop':'drawer';if(previous!==mode)drawer=null;
   layout.style.setProperty('--ts-panes-height',Math.max(320,Math.floor(document.documentElement.clientHeight-Math.max(0,r.top)-16))+'px');render();
   if(previous!==mode)for(const s of sides)if(panes[s].hidden&&panes[s].contains(active))buttons[s].focus({preventScroll:true});
  });
 }
 render();measure();if(typeof ResizeObserver==='function')new ResizeObserver(measure).observe(layout.parentElement);
 window.addEventListener('resize',measure);window.addEventListener('erdene:site-language',measure);
 return {closeDrawer,measure};
}
