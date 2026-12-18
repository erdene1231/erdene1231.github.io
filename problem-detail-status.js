import {uiIcon} from './ui-icons.js?v=1';

const icons={new:'circle',trying:'clock',solved:'circle-check',later:'bookmark',retry:'rotate-cw',skipped:'x'};
export function setupProblemStatus(select,siteText) {
 if (!select || !('showPopover' in HTMLElement.prototype)) return null;
 const button=document.createElement('button'), popup=document.createElement('div');
 button.type='button';button.className='detail-status-trigger';button.id='detail-status-trigger';
 popup.className='detail-status-options';popup.id='detail-status-options';
 popup.setAttribute('popover','auto');popup.setAttribute('role','listbox');
 button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-controls',popup.id);
 button.setAttribute('aria-expanded','false');
 const root=select.parentElement;
 // Keep the native select as the status authority and the fallback on older browsers.
 select.hidden=true;select.setAttribute('aria-hidden','true');select.tabIndex=-1;
 root.dataset.customStatus='';
 root.after(button,popup);
 // The status field sits in its own label. Use an explicit association so the
 // popup buttons are siblings of the label, not nested interactive descendants.
 const label=root.closest('label');
 if(label) {
   const caption=document.createElement('span');caption.className=label.className;
   caption.append(...Array.from(label.childNodes));
   const group=document.createElement('div');group.className='problem-status-control';
   const labelId='detail-status-label';
   const text=document.createElement('span');text.id=labelId;text.className='detail-status-label';
   for(const n of [...caption.childNodes])if(n!==root)text.append(n);
   group.append(text,caption,button,popup);
   label.replaceWith(group);
   popup.setAttribute('aria-labelledby',labelId);
 }
 const glyph=(value)=>{
   const span=document.createElement('span');span.className='problem-status-mark';
   span.dataset.status=value;span.setAttribute('aria-hidden','true');span.append(uiIcon(icons[value]||'circle',16));return span;
 };
 const opened=()=>popup.matches(':popover-open');
 const close=(focus=false)=>{
   if(opened())popup.hidePopover();
   button.setAttribute('aria-expanded','false');
   if(focus&&!button.disabled)button.focus({preventScroll:true});
 };
 const buttons=()=>[...popup.querySelectorAll('button:not(:disabled)')];
 function place(){
   if(!opened())return;
   if(!button.getClientRects().length){close();return;}
   const r=button.getBoundingClientRect(),v=window.visualViewport;
   const vx=v?.offsetLeft??0,vy=v?.offsetTop??0,w=v?.width??innerWidth,h=v?.height??innerHeight;
   popup.style.width=Math.min(w-16,r.width)+'px';
   popup.style.maxHeight=Math.max(0,h-16)+'px';
   const bottom=r.bottom+5,top=r.top-5-popup.offsetHeight;
   popup.style.top=Math.max(vy+8,Math.min(bottom+popup.offsetHeight<=vy+h-8?bottom:top,vy+h-popup.offsetHeight-8))+'px';
   popup.style.left=Math.max(vx+8,Math.min(r.left,vx+w-popup.offsetWidth-8))+'px';
 }
 const labelText=()=>siteText('Миний төлөв','My status');
 function render(){
   const opt=select.selectedOptions[0];
   const text=document.createElement('span');text.className='detail-status-value';text.textContent=opt?.textContent||'';
   button.replaceChildren(glyph(opt?.value),text,uiIcon('chevron-down',16));
   button.setAttribute('aria-label',labelText()+': '+text.textContent);
   button.disabled=select.disabled;
   const caption=button.parentElement.querySelector('.detail-status-label');
   if(caption)caption.textContent=labelText();
   if(!opened())return;
   if(button.disabled){close();return;}
   const focusValue=document.activeElement?.dataset.value;
   fill();
   buttons().find(el=>el.dataset.value===focusValue)?.focus({preventScroll:true});
   place();
 }
 function fill(){
   popup.replaceChildren(...[...select.options].filter(opt=>!opt.hidden).map(opt=>{
     const b=document.createElement('button');b.type='button';b.setAttribute('role','option');
     b.setAttribute('aria-selected',String(opt.selected));b.disabled=opt.disabled;b.dataset.value=opt.value;b.tabIndex=-1;
     b.append(glyph(opt.value),document.createTextNode(opt.textContent));
     if(opt.selected)b.append(uiIcon('check',15));
     b.onclick=()=>{
       const changed=select.value!==opt.value;
       select.value=opt.value;close(true);
       if(changed)select.dispatchEvent(new Event('change',{bubbles:true}));
       else render();
     };return b;
   }));
 }
 function open(){
   if(button.disabled)return;
   if(opened()){close(true);return;}
   fill();popup.showPopover({source:button});button.setAttribute('aria-expanded','true');place();
   (buttons().find(el=>el.getAttribute('aria-selected')==='true')||buttons()[0])?.focus({preventScroll:true});
 }
 button.onclick=open;
 button.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!opened())open();}});
 popup.addEventListener('toggle',()=>button.setAttribute('aria-expanded',String(opened())));
 popup.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
   if(e.key==='Tab'){
     close(true);
     // Let Tab advance normally from the trigger rather than from a removed option.
     return;
   }
   if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
   e.preventDefault();
   const opts=buttons(),i=opts.indexOf(document.activeElement);
   if(!opts.length)return;
   const to=e.key==='Home'?0:e.key==='End'?opts.length-1:(i+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length;
   opts[to]?.focus({preventScroll:true});
 });
 window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
 window.visualViewport?.addEventListener('resize',place);window.visualViewport?.addEventListener('scroll',place);
 render();
 return {render,close};
}
