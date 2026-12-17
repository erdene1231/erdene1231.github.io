// Keep one lightweight popover for the whole catalog, not one per problem.
export function createCatalogListTags({siteText,el,icon}){
 let popup,trigger;
 const resize=new ResizeObserver(entries=>{
  for(const {target} of entries){
   const [preview,more]=target.children;
   if(!target.clientWidth)continue;
   const overflow=preview.scrollWidth>target.clientWidth;
   more.hidden=!overflow;
   const limit=preview.getBoundingClientRect().right;
   for(const [index,tag] of Array.from(preview.children).entries()){
    // Favor whole tags; show a clipped prefix only if even the first tag cannot fit.
    tag.style.visibility=overflow&&index>0&&tag.getBoundingClientRect().right>limit?'hidden':'';
   }
  }
  if(trigger)position();
 });
 function position(){
  const anchor=trigger.getBoundingClientRect(),pad=8,gap=4;
  const vw=document.documentElement.clientWidth,vh=document.documentElement.clientHeight;
  const header=Math.max(0,document.querySelector(document.body.classList.contains('ps-window')?'.ps-header':'body > .top')?.getBoundingClientRect().bottom||0);
  const top=header+pad;
  if(!anchor.height||anchor.bottom<=header||anchor.top>=vh){close();return;}
  const above=anchor.top-top-gap,below=vh-anchor.bottom-pad-gap;
  const up=above>below;
  const room=Math.max(36,up?above:below);
  popup.style.maxHeight=Math.min(220,room)+'px';
  popup.style.left=Math.max(pad,Math.min(vw-pad-popup.offsetWidth,anchor.right-popup.offsetWidth))+'px';
  popup.style.top=Math.max(top,Math.min(vh-pad-popup.offsetHeight,up?anchor.top-gap-popup.offsetHeight:anchor.bottom+gap))+'px';
 }
 function close(restore=false){
  if(!trigger)return;
  popup.hidden=true;
  trigger.setAttribute('aria-expanded','false');
  const button=trigger;trigger=null;
  if(restore&&!button.hidden)button.focus({preventScroll:true});
 }
 function show(button,problem){
  if(trigger===button){close(true);return;}
  close();
  if(!popup){
   popup=el('section','catalog-list-tag-popup');
   popup.id='catalog-list-tag-popup';popup.hidden=true;
   popup.tabIndex=-1;popup.setAttribute('role','dialog');popup.setAttribute('aria-labelledby','catalog-list-tag-title');
   (document.fullscreenElement||document.body).append(popup);
   document.addEventListener('pointerdown',event=>{
    if(trigger&&!popup.contains(event.target)&&!trigger.contains(event.target))close();
   });
   document.addEventListener('keydown',event=>{
    if(trigger&&event.key==='Escape'){event.preventDefault();close(true);}
   });
   document.addEventListener('focusin',event=>{
    if(trigger&&!popup.contains(event.target)&&!trigger.contains(event.target))close();
   });
   addEventListener('resize',()=>{if(trigger)position();});
   addEventListener('scroll',()=>{if(trigger)position();},{passive:true});
  }
  const root=document.fullscreenElement||document.body;if(popup.parentElement!==root)root.append(popup);
  const heading=el('strong','',siteText('Бүх tag','All tags')+' · '+problem.tags.length);
  heading.dataset.siteNoTranslate='';
  heading.id='catalog-list-tag-title';
  const dismiss=el('button','catalog-list-tag-dismiss');dismiss.type='button';
  dismiss.append(icon('x',16));dismiss.setAttribute('aria-label',siteText('Хаах','Close'));dismiss.onclick=()=>close(true);
  const header=el('div','catalog-list-tag-head');header.append(heading,dismiss);
  const tags=el('ul','catalog-list-all-tags');
  tags.dataset.siteNoTranslate='';
  for(const tag of problem.tags)tags.append(el('li','',tag));
  popup.replaceChildren(header,tags);
  trigger=button;trigger.setAttribute('aria-expanded','true');
  popup.hidden=false;position();if(trigger)popup.focus({preventScroll:true});
 }
 return {
  make(problem){
   const element=el('div','catalog-list-tags');
   const preview=el('span','');preview.dataset.siteNoTranslate='';
   for(const [index,tag] of problem.tags.entries())preview.append(el('span','',(index?', ':'')+tag));
   const more=el('button','catalog-list-tag-more');more.type='button';more.hidden=true;more.append(icon('ellipsis',18));
   more.title=siteText('Бүх сэдвийг харах','Show all tags');
   more.setAttribute('aria-label',more.title+' — '+problem.title);
   more.setAttribute('aria-controls','catalog-list-tag-popup');more.setAttribute('aria-expanded','false');
   more.onclick=()=>show(more,problem);
   element.append(preview,more);resize.observe(element);
   return element;
  },
  reset(){resize.disconnect();close();}
 };
}
