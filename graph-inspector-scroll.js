// Layer changes synchronously rebuild both lists and Properties. Capture on
// the way down and restore only after the click handler's final rebuild.
// Ordinary edits and deliberate changes of selection keep native scrolling.
const selector='button[data-layer-shift]';
const direction=b=>b.dataset.layerShift||(b.textContent.trim()==='↑'?'1':'-1');
const memberPanels=aside=>[...aside.querySelectorAll('.gs-graph-object-properties details')].map(details=>({
  details,kind:details.querySelector('[data-graph-member]')?.dataset.graphMember,
  list:details.querySelector('.gs-graph-member-list')
})).filter(p=>p.kind&&p.list);

export function installLayerScrollGuard(aside){
  const pending=new WeakMap();
  aside.addEventListener('click',event=>{
    const b=event.target.closest?.(selector);
    if(!b||b.disabled)return;
    const list=b.closest('.gs-layer-list'),key=b.closest('[data-graph-layer-key]')?.dataset.graphLayerKey,owner=b.closest('.gs-layer-row')?.querySelector('.gs-layer-select');
    const scroll=[];
    for(let el=b.parentElement;el;el=el.parentElement){
      if(el===document.scrollingElement||/(scroll|auto)/.test(getComputedStyle(el).overflowY))
        scroll.push([el,el.scrollLeft,el.scrollTop]);
    }
    const properties=aside.querySelector('.gs-properties-window');
    if(properties&&!scroll.some(([node])=>node===properties))
      scroll.push([properties,properties.scrollLeft,properties.scrollTop]);
    const members=!owner||owner.getAttribute('aria-pressed')==='true'?memberPanels(aside)
      .map(({details,kind,list})=>[kind,details.open,list.scrollTop]):[];
    pending.set(event,{list,key,dir:direction(b),top:b.getBoundingClientRect().top,scroll,members});
  },true);
  aside.addEventListener('click',event=>{
    const keep=pending.get(event);
    if(!keep)return;
    const {list,key,dir,top,scroll,members}=keep;
    // Graph Properties owns per-kind disclosures and scrollable member lists.
    for(const {kind,details,list:items} of members.length?memberPanels(aside):[]){
      const old=members.find(m=>m[0]===kind);if(old){details.open=old[1];items.scrollTop=old[2];}
    }
    const active=document.activeElement;
    const row=list?.contains(active)?active.closest('.gs-layer-row'):null;
    const zone=list?(row??list.querySelector('.gs-layer-select[aria-pressed=true]')?.closest('.gs-layer-row')):
      key?[...aside.querySelectorAll('[data-graph-layer-key]')].find(row=>row.dataset.graphLayerKey===key):aside.querySelector('.gs-ins-body');
    const next=zone&&[...zone.querySelectorAll(selector)].find(b=>direction(b)===dir);
    if(next){
      // At an endpoint don't retarget a held Enter key to the opposite arrow.
      const fallback=zone.querySelector('.gs-layer-select')??next.parentElement;
      if(next.disabled&&!fallback.matches('button,[tabindex]'))fallback.tabIndex=-1;
      (next.disabled?fallback:next).focus({preventScroll:true});
    }
    // Rebuilding the node that held focus can clamp a container's offset.
    // Restore the outer inspector, modal/fullscreen container and page too.
    for(const [el,x,y] of scroll)if(el.isConnected&&(el.scrollLeft!==x||el.scrollTop!==y))
      el.scrollTo({left:x,top:y,behavior:'instant'});
    // In a long list the chosen object moves one row. Keep the same arrow
    // under the pointer so a second click doesn't move its former neighbour.
    if(list&&next&&list.isConnected){
      const dy=next.getBoundingClientRect().top-top;
      if(Math.abs(dy)>1)list.scrollTo({top:list.scrollTop+dy,behavior:'instant'});
    }
  });
}
