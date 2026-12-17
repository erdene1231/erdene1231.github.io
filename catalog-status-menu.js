// Shared by list rows. The callback uses the catalog's existing progress update path.
export function createCatalogStatusMenu({el,icon,siteText,labels}){
 let trigger=null,panel=null;
 function close(restore=false){
  const previous=trigger;
  if(!previous)return;
  trigger=null;
  panel.hidden=true;
  previous.setAttribute('aria-expanded','false');
  if(restore)previous.focus({preventScroll:true});
 }
 function place(){
  if(!trigger)return;
  const phone=matchMedia('(max-width:700px)').matches;
  const bounds=trigger.getBoundingClientRect(),pad=phone?14:8,gap=4;
  const vw=document.documentElement.clientWidth,vh=document.documentElement.clientHeight;
  const top=Math.max(0,document.querySelector('body > .top')?.getBoundingClientRect().bottom||0)+pad;
  if(bounds.bottom<=top-pad||bounds.top>=vh){close();return;}
  const below=vh-bounds.bottom-gap-pad,above=bounds.top-gap-top;
  panel.style.maxHeight=Math.min(286,Math.max(40,above,below))+'px';
  const up=below<panel.offsetHeight&&above>below;
  panel.style.left=Math.max(pad,Math.min(vw-pad-panel.offsetWidth,phone?bounds.right+26-panel.offsetWidth:bounds.left+(bounds.width-panel.offsetWidth)/2))+'px';
  panel.style.top=Math.max(top,Math.min(vh-pad-panel.offsetHeight,up?bounds.top-gap-panel.offsetHeight:bounds.bottom+gap))+'px';
 }
 function setup(){
  panel=el('section','catalog-status-menu');panel.id='catalog-status-menu';panel.hidden=true;
  panel.dataset.siteNoTranslate='';
  panel.setAttribute('role','dialog');panel.setAttribute('aria-labelledby','catalog-status-heading');
  document.body.append(panel);
  document.addEventListener('pointerdown',e=>{if(trigger&&!panel.contains(e.target)&&!trigger.contains(e.target))close();});
  document.addEventListener('focusin',e=>{if(trigger&&!panel.contains(e.target)&&!trigger.contains(e.target))close();});
  document.addEventListener('keydown',e=>{if(trigger&&e.key==='Escape'){e.preventDefault();close(true);}});
  addEventListener('resize',place);
  addEventListener('scroll',place,{passive:true});
 }
 function open(button,current,change,canChoose){
  if(trigger===button){close(true);return;}
  close();if(!panel)setup();
  const heading=el('h3','',siteText('Бодлогын төлөв','Problem status'));heading.id='catalog-status-heading';
  const options=Object.entries(labels).map(([status,label])=>{
   const item=el('button','catalog-status-option');item.type='button';
   item.dataset.status=status;item.disabled=!canChoose(status);
   item.setAttribute('aria-pressed',String(status===current));
   const dot=el('span','catalog-status-dot');dot.setAttribute('aria-hidden','true');
   const glyph={solved:'check',trying:'clock',retry:'refresh-cw',later:'bookmark',skipped:'x'}[status];
   if(glyph)dot.append(icon(glyph,12));
   item.append(dot,el('span','',label()));
   if(status===current)item.append(icon('check',14));
   item.onclick=()=>{close(true);if(status!==current)change(status);};
   return item;
  });
  panel.replaceChildren(heading,...options);
  panel.onkeydown=e=>{
   const enabled=options.filter(option=>!option.disabled);
   const index=enabled.indexOf(document.activeElement);
   if(index<0)return;
   const next={ArrowDown:(index+1)%enabled.length,ArrowUp:(index+enabled.length-1)%enabled.length,Home:0,End:enabled.length-1}[e.key];
   if(next!==undefined){e.preventDefault();enabled[next].focus();}
  };
  trigger=button;button.setAttribute('aria-expanded','true');panel.hidden=false;place();
  if(trigger)(options.find(el=>el.dataset.status===current&&!el.disabled)||options.find(el=>!el.disabled))?.focus({preventScroll:true});
 }
 return {close,bind(button,status,change,canChoose=()=>true){
  button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');
  button.onclick=()=>open(button,status,change,canChoose);
 }};
}
