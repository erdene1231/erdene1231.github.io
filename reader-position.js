// A route owns its normal navigation. Only visual language/theme changes
// request an anchor, and input that deliberately scrolls cancels the restore.
let cancel;
export function preserveReaderPosition(){
 cancel?.();
 const root=document.querySelector('body[data-site-page="tutorials"] #tutorial-reader:not([hidden]) #tutorial-content,body[data-site-page="detail"] #problem-detail-body:not([hidden])');
 if(!root?.isConnected)return;
 const top=Math.max(0,document.querySelector('body > .top')?.getBoundingClientRect().bottom||0);
 const selector='[data-reader-block],table,.tutorial-code,.tutorial-artboard,[id^="tutorial-"]';
 const candidates=()=>[...root.querySelectorAll(selector)].filter(el=>el.getClientRects().length);
 const elements=candidates();
 const eligible=elements.filter(el=>{const r=el.getBoundingClientRect();return r.bottom>top+1&&r.top<innerHeight-1;});
 const chosen=eligible.find(el=>el.getBoundingClientRect().top>=top&&el.matches('[data-reader-block],table'))||eligible[0];
 if(!chosen)return;
 const offset=chosen.getBoundingClientRect().top,href=location.href,index=elements.indexOf(chosen),key=chosen.getAttribute('data-reader-block'),id=chosen.id;
 const section=chosen.closest('[id^="tutorial-"]')?.id;
 const scroller=chosen.closest('.tutorial-table-wrap,.table-scroll')||chosen.querySelector('.tutorial-table-wrap,.table-scroll,pre');
 const local=scroller?.scrollLeft||0;
 let active=true,frame=0,deadline=0;const signal=new AbortController();
 const stop=()=>{active=false;cancelAnimationFrame(frame);clearTimeout(deadline);signal.abort();size?.disconnect();if(cancel===stop)cancel=null;};
 const fix=()=>{
  if(!active||location.href!==href||!root.isConnected||!root.getClientRects().length){stop();return;}
  const next=candidates(),node=(key!==null?next.find(el=>el.getAttribute('data-reader-block')===key):null)||
   (id?document.getElementById(id):null)||next[index]||(section?document.getElementById(section):null);
  if(!node)return;
  const difference=node.getBoundingClientRect().top-offset;
  if(Math.abs(difference)>1)window.scrollBy({top:difference,behavior:'instant'});
  if(local){
   const h=node.closest('.tutorial-table-wrap,.table-scroll')||node.querySelector('.tutorial-table-wrap,.table-scroll,pre');if(h)h.scrollLeft=local;
  }
 };
 const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(fix);});};
 const size=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
 for(const name of ['wheel','touchstart','pointerdown','hashchange','popstate'])window.addEventListener(name,stop,{passive:true,capture:true,signal:signal.signal});
 window.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(e.key))stop();},{capture:true,signal:signal.signal});
 window.addEventListener('erdene-mathjax-ready',schedule,{signal:signal.signal});
 size?.observe(root);cancel=stop;
 schedule();document.fonts?.ready.then(()=>{if(active)schedule();});
 deadline=setTimeout(()=>{fix();stop();},1600);
}
