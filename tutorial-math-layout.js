// Batch geometry reads before class changes. Many equations share one text column.
const observed=new Set();
function fitAll(boxes){
 const parents=new Map(),updates=[];
 for(const box of boxes){
  if(!box.isConnected)continue;
  // CHTML is a saved renderer preference, not just a transient loading state.
  const content=box.querySelector(':scope > svg, :scope > mjx-math');if(!content)continue;
  let parent=box.parentElement;
  while(parent&&getComputedStyle(parent).display==='inline')parent=parent.parentElement;
  if(!parent)continue;
  if(!parents.has(parent)){
   const style=getComputedStyle(parent);
   parents.set(parent,parent.getBoundingClientRect().width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-parseFloat(style.borderLeftWidth)-parseFloat(style.borderRightWidth));
  }
  updates.push([box,content.getBoundingClientRect().width>parents.get(parent)+0.01]);
 }
 for(const [box,wide]of updates)box.classList.toggle('inline-math-scroll',wide);
}
const observer=typeof ResizeObserver==='function'?new ResizeObserver(entries=>fitAll(entries.map(e=>e.target))):null;
export function refreshInlineMath(elements){
 for(const box of observed)if(!box.isConnected){observer?.unobserve(box);observed.delete(box);}
 const boxes=elements.flatMap(root=>[...root.querySelectorAll('mjx-container:not([display="true"])')]);
 fitAll(boxes);
 for(const box of boxes)if(!observed.has(box)){observed.add(box);observer?.observe(box);}
}
