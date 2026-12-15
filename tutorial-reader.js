const focusKey='erdene:tutorial-focus';
const compactQuery='(max-width:900px), (hover:none) and (pointer:coarse)';
const editTarget='input,select,textarea,[contenteditable]:not([contenteditable="false"]),[role="textbox"]';

export function mountTutorialReader({reader,content,toc,tr,onSection,onAnchor}){
 const button=document.createElement('button');
 button.type='button';button.className='tutorial-focus-toggle';button.id='tutorial-reader-focus-toggle';
 button.setAttribute('aria-controls',reader.id);
 button.setAttribute('data-site-no-translate','');
 button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 6v14M3 5c4-1 6 0 9 2 3-2 5-3 9-2v13c-4-1-6 0-9 2-3-2-5-3-9-2Z"/></svg>';
 reader.querySelector('.tutorial-reader-actions').append(button);

 const panel=document.createElement('details'),summary=document.createElement('summary');
 panel.className='tutorial-contents';panel.id='tutorial-contents-panel';
 toc.before(panel);panel.append(summary,toc);
 const compact=matchMedia(compactQuery);
 panel.open=!compact.matches;
 let openRoute=false,step=false,frame=0,active=-1,preferred=false;
 try{preferred=localStorage.getItem(focusKey)==='true';}catch{}
 const sections=()=>Array.from(content.children).filter(el=>el.matches('section:not([hidden])'));
 const header=()=>document.querySelector('body > .top');
 const topEdge=()=>Math.max(0,header()?.getBoundingClientRect().bottom||0)+18;
 function label(){
  const name=tr('Төвлөрч унших','Focus reading');
  button.setAttribute('aria-label',name);button.setAttribute('aria-pressed',String(preferred));
  button.title=preferred?tr('Төвлөрч унших горимоос гарах','Exit focus reading'):name;
  button.querySelector('path').setAttribute('d',preferred?'M6 6l12 12M18 6 6 18':'M12 6v14M3 5c4-1 6 0 9 2 3-2 5-3 9-2v13c-4-1-6 0-9 2-3-2-5-3-9-2Z');
  summary.textContent=tr('Хичээлийн агуулга','Lesson contents');
 }

 function readingAnchor(){
  const rect=content.getBoundingClientRect(),y=topEdge()+8;
  // When a line crosses the reading edge, retain its text offset as the
  // geometry changes rather than just the page scroll offset.
  if(rect.top<=y&&rect.bottom>y){
   const x=Math.max(1,Math.min(innerWidth-1,rect.left+Math.min(rect.width/2,42)));
   const caret=document.caretPositionFromPoint?.(x,y)
    ||document.caretRangeFromPoint?.(x,y);
   const text=caret?.offsetNode||caret?.startContainer;
   const offset=caret?.offset??caret?.startOffset;
   if(text?.nodeType===Node.TEXT_NODE&&text.parentElement?.closest('article')===content&&offset!=null&&text.length){
    const range=document.createRange();const start=Math.min(offset,text.length-1);
    range.setStart(text,start);range.setEnd(text,start+1);
    const line=()=>range.getBoundingClientRect().top;
    return {line,top:line()};
   }
   const blocks=sections().flatMap(el=>[...el.children]);
   const block=blocks.find(el=>el.getBoundingClientRect().bottom>y);
   if(block){const line=()=>block.getBoundingClientRect().top;return {line,top:line()};}
  }
  const line=()=>reader.querySelector('#tutorial-title').getBoundingClientRect().top;
  return {line,top:line()};
 }

 function preserve(change){
  const {line,top}=readingAnchor();change();
  window.scrollBy({top:line()-top,behavior:'instant'});schedule();
 }
 function updateMode(){
  const focused=openRoute&&preferred;
  document.body.classList.toggle('tutorial-focused-reader',focused);
  reader.toggleAttribute('data-no-edge-swipe',focused);
  label();
 }
 function toggle(next){
  preserve(()=>{preferred=next;updateMode();});
  try{localStorage.setItem(focusKey,String(preferred));}catch{}
 }
 button.onclick=()=>toggle(!preferred);
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented||!openRoute||!preferred)return;
  if(document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')||
     event.target.closest?.(editTarget)||document.activeElement?.closest(editTarget))return;
  event.preventDefault();toggle(false);
 });
 compact.addEventListener('change',()=>{
  panel.open=!compact.matches;
  schedule();
 });
 toc.addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(!link||event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
  if(compact.matches)panel.open=false;
  if(link.hash===location.hash&&onAnchor){event.preventDefault();onAnchor(Array.from(toc.querySelectorAll('a')).indexOf(link));}
 });
 function spy(){
  frame=0;
  if(!openRoute||step||reader.hidden)return;
  const shown=sections();
  if(!shown.length)return;
  const edge=topEdge()+20;
  let selected=0;
  for(const section of shown){
   if(section.getBoundingClientRect().top>edge)break;
   selected=Array.prototype.indexOf.call(content.children,section);
  }
  if(window.scrollY>0&&window.scrollY+innerHeight>=document.scrollingElement.scrollHeight-2){
   const last=shown.at(-1);
   if(last.getBoundingClientRect().top<innerHeight)selected=Array.prototype.indexOf.call(content.children,last);
  }
  if(selected===active)return;
  active=selected;onSection(selected);
 }
 function schedule(){
  if(!frame&&openRoute)frame=requestAnimationFrame(spy);
 }
 window.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('resize',schedule);
 if(typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(content);
 return {panel,label,route(open){openRoute=open;updateMode();schedule();},
  refresh({section,sectionBySection}){active=section;step=sectionBySection;schedule();},
  jump(target,{focus=true}={}){
   if(!target)return;target.scrollIntoView({block:'start',behavior:'instant'});
   if(focus){
    const heading=target.matches('h2')?target:target.querySelector('h3')||target;
    heading.tabIndex=-1;heading.focus({preventScroll:true});
   }
   schedule();
  }};
}
