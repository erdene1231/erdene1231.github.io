// The lesson reader's presentation-only utilities. Editor/Problem renderers
// keep their own controls and still use the original text and graph payloads.
const paths={
 link:'M10 13a4 4 0 0 0 6 .5l4-4a4 4 0 0 0-5.7-5.7l-2 2m1.7 5.2a4 4 0 0 0-6-.5l-4 4a4 4 0 0 0 5.7 5.7l2-2',
 copy:'M9 9h11v11H9zM15 9V4H4v11h5',
 check:'m5 12 4 4L19 6',
 play:'m9 5 11 7-11 7z',
 previous:'m15 18-6-6 6-6',
 next:'m9 18 6-6-6-6',
 restart:'M3 12a9 9 0 1 1 3 6.7M3 5v7h7',
};
function icon(key){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 for(const [attr,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(attr,value);
 p.setAttribute('d',paths[key]);svg.append(p);return svg;
}
function decorate(button,key,label){
 button.classList.add('lesson-icon-button');button.replaceChildren(icon(key));
 button.dataset.siteNoTranslate='';button.setAttribute('aria-label',label);button.title=label;
}
export function lessonCopyControl(button,text,label,lang,status=document.createElement('span'),key='copy'){
 const en=lang==='en',success=en?'Copied.':'Хуулагдлаа.',failure=key==='link'?(en?'Copy unavailable. Copy the link from the address bar.':'Хуулах боломжгүй байна. Хаягийн мөрөөс холбоосоо хуулна уу.'):(en?'Copy unavailable. Select the text to copy it.':'Хуулах боломжгүй байна. Текстээ сонгон хуулна уу.');
 let timer,attempt=0;status.classList.add('lesson-copy-status');status.setAttribute('role','status');status.dataset.siteNoTranslate='';
 decorate(button,key,label);
 button.onclick=async()=>{
  const turn=++attempt;clearTimeout(timer);
  try{
   await navigator.clipboard.writeText(typeof text==='function'?text():text);
   if(turn!==attempt||!button.isConnected)return;
   button.dataset.copied='';decorate(button,'check',label);button.title=success;status.textContent=success;
   timer=setTimeout(()=>{delete button.dataset.copied;decorate(button,key,label);status.textContent='';},1800);
  }catch{
   if(turn!==attempt||!button.isConnected)return;
   delete button.dataset.copied;decorate(button,key,label);status.textContent=failure;status.dataset.error='';
   timer=setTimeout(()=>{delete status.dataset.error;status.textContent='';},4500);
  }
  if(button.hasAttribute('data-copied'))delete status.dataset.error;
 };
 return status;
}

const tableObservers=new WeakMap();
function describeLessonTables(root,ui){
 tableObservers.get(root)?.disconnect();tableObservers.delete(root);
 const wrappers=[...root.querySelectorAll('.tutorial-table-wrap,.diagram-grid-wrap')],sections=new Map();
 const update=()=>{
  for(const wrap of wrappers){
   const scrollable=wrap.clientWidth>0&&wrap.scrollWidth-wrap.clientWidth>1;
   if(scrollable){
    wrap.tabIndex=0;wrap.setAttribute('role','region');
    const table=wrap.querySelector('table'),name=table?.caption?.textContent.trim()||table?.getAttribute('aria-label');
    wrap.setAttribute('aria-label',name?(ui==='en'?'Scrollable table: ':'Гүйлгэж харах хүснэгт: ')+name:(ui==='en'?'Scrollable table':'Гүйлгэж харах хүснэгт'));
   }else{
    wrap.removeAttribute('tabindex');wrap.removeAttribute('role');wrap.removeAttribute('aria-label');
   }
  }
 };
 for(const wrap of wrappers){
  const table=wrap.querySelector('table');
  if(!table)continue;
  const section=wrap.closest('section'),number=(sections.get(section)||0)+1;
  sections.set(section,number);
  const figure=wrap.closest('figure.tutorial-diagram'),caption=figure?.querySelector(':scope > figcaption')?.textContent?.trim();
  const heading=section?.querySelector(':scope > h3')?.textContent?.trim();
  if(!table.caption&&!table.hasAttribute('aria-label')&&!table.hasAttribute('aria-labelledby')){
   table.setAttribute('aria-label',caption||(heading?heading+' · ':'')+(ui==='en'?'Table ':'Хүснэгт ')+number);
  }
 }
 update();
 if(wrappers.length&&typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(update);
  tableObservers.set(root,observer);
  for(const wrap of wrappers){observer.observe(wrap);const table=wrap.querySelector('table');if(table)observer.observe(table);}
 }
}

export function decorateLessonVisualizations(root,ui='mn'){
 // Move a control into a reserved footer; its canvas and data stay untouched.
 for(const row of root.querySelectorAll('.tutorial-graph-action')){
  const previous=row.previousElementSibling;
  if(previous?.matches('.tutorial-diagram')){
   const caption=previous.querySelector(':scope > figcaption');
   previous.classList.add('lesson-visual-frame');previous.insertBefore(row,caption);
  }else if(previous?.matches('.tutorial-table-wrap')){
   const frame=document.createElement('div');frame.className='lesson-visual-frame';
   previous.before(frame);frame.append(previous,row);
  }
  const play=row.querySelector('.tutorial-graph-play');
  if(play){decorate(play,'play',ui==='en'?'View in Graph Studio':'Graph Studio-д харах');play.setAttribute('aria-description',ui==='en'?'Opens the editable diagram in a new tab.':'Засварлах боломжтой дүрсийг шинэ табд нээнэ.');}
 }
 for(const group of root.querySelectorAll('.algorithm-demo > .learning-nav')){
  [...group.querySelectorAll(':scope > button')].forEach((button,i)=>{
   const key=['previous','restart','next'][i];if(key)decorate(button,key,(ui==='en'?['Back','Reset','Next']:['Өмнөх','Дахин эхлэх','Дараах'])[i]);
  });
 }
 describeLessonTables(root,ui);
}
