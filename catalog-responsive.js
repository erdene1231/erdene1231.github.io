// Phones use the same controls and state as desktop, in a different tab order.
export function setupCatalogResponsive({siteText,onSiteLanguage}){
 const $=id=>document.getElementById(id),media=matchMedia('(max-width:700px)');
 const library=$('library');
 const stats=document.querySelector('main > .stats'),progress=$('progress');
 const nav=$('site-navigation'),top=document.querySelector('body > .top .top-actions');
 const rating=library.querySelector('.catalog-rating-info'),ratingTrigger=rating.querySelector('summary');
 const density=$('problem-density'),input=$('search');
 const preferences=document.createElement('div');preferences.className='catalog-phone-preferences';preferences.hidden=true;nav.prepend(preferences);
 const origins=new Map();
 function bind(node){if(node&&!origins.has(node)){const marker=document.createComment('catalog responsive origin');node.before(marker);origins.set(node,marker);}}
 for(const node of [progress,rating,$('results-count'),$('site-refresh')])bind(node);
 function restore(node){const marker=origins.get(node);if(marker&&marker.nextSibling!==node)marker.after(node);}
 function labels(){
  const phone=document.body.classList.contains('catalog-phone');
  input.placeholder=phone?siteText('Нэр, ID эсвэл tag…','Name, ID, or tag…'):siteText('Нэр, ID эсвэл tag: binary search, grid, dp…','Name, ID, or tag: binary search, grid, dp…');
  stats.querySelectorAll('.catalog-phone-label').forEach((node,i)=>{
   node.textContent=siteText(['Нийт','Оролдож буй','Ахиц'][i],['Total','Trying','Progress'][i]);
  });
  density.setAttribute('aria-label',siteText('Харагдах байдал','View mode'));
  const label=siteText('Rating-ийн тайлбар','About ratings');
  ratingTrigger.setAttribute('aria-label',label);ratingTrigger.title=label;
 }
 function sync(){
  const phone=media.matches&&document.body.dataset.sitePage==='library';
  document.body.classList.toggle('catalog-phone',phone);
  const language=$('site-language')?.closest('label');
  if(language?.parentNode===top)bind(language);
  preferences.hidden=!phone;
  if(phone){
   if(progress.parentNode!==stats)stats.append(progress);
   const count=$('results-count');
   if(count.nextElementSibling!==density.parentNode)density.parentNode.before(count);
   if(rating.previousElementSibling!==density.parentNode)density.parentNode.after(rating);
   for(const control of [language,$('site-refresh')])if(origins.has(control)&&control.parentNode!==preferences)preferences.append(control);
  }else{
   for(const node of [progress,rating,$('results-count'),...preferences.children])restore(node);
  }
  labels();
 }
 // Route changes retain a single live language selector and refresh action.
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-site-page']});
 media.addEventListener('change',sync);onSiteLanguage(sync);
 if(!$('site-language'))document.addEventListener('DOMContentLoaded',sync,{once:true});
 sync();
 document.addEventListener('pointerdown',event=>{if(rating.open&&!rating.contains(event.target))rating.open=false;});
 rating.addEventListener('keydown',event=>{if(event.key==='Escape'&&rating.open){rating.open=false;ratingTrigger.focus();event.stopPropagation();}});
}
