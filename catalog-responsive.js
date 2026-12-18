export function setupCatalogFilters({siteText,onSiteLanguage}){
 const $=id=>document.getElementById(id),media=matchMedia('(max-width:700px)');
 const library=$('library');
 const filterPanel=$('catalog-filter-panel'),filterToggle=$('catalog-inline-filter');
 const filterDialog=$('catalog-filter-dialog'),filterSlot=$('catalog-filter-dialog-controls');
 const filterClose=$('catalog-filter-dialog-close'),filterDone=$('catalog-filter-dialog-done');
 const filterAnchor=document.createComment('Inline filter position');
 library.querySelector('.catalog-search-row').after(filterAnchor,filterPanel);
 filterPanel.open=false;
 function syncFilter(){
  filterToggle.setAttribute('aria-expanded',String(media.matches?filterDialog.open:filterPanel.open));
  filterToggle.setAttribute('aria-controls',media.matches?filterDialog.id:filterPanel.id);
  if(media.matches)filterToggle.setAttribute('aria-haspopup','dialog');else filterToggle.removeAttribute('aria-haspopup');
 }
 function openFilter(){
  if(!media.matches){filterPanel.open=true;syncFilter();return;}
  if(filterDialog.open)return;
  filterSlot.append(filterPanel);filterPanel.open=true;
  filterDialog.showModal();syncFilter();
 }
 filterToggle.onclick=()=>{
  if(!media.matches&&filterPanel.open){filterPanel.open=false;syncFilter();return;}
  openFilter();
 };
 filterClose.onclick=filterDone.onclick=()=>filterDialog.close();
 filterDialog.addEventListener('click',event=>{
  if(event.target!==filterDialog)return;
  const r=filterDialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)filterDialog.close();
 });
 filterDialog.addEventListener('close',()=>{
  // Restore the same controls so their values and event handlers are never copied.
  filterAnchor.after(filterPanel);filterPanel.open=false;syncFilter();
  if(filterToggle.getClientRects().length)filterToggle.focus({preventScroll:true});
 });
 filterPanel.addEventListener('toggle',syncFilter);

 function labels(){
  $('catalog-filter-dialog-title').textContent=siteText('Шүүлтүүр','Filters');
  filterClose.setAttribute('aria-label',siteText('Хаах','Close'));filterClose.title=siteText('Хаах','Close');
  filterDone.textContent=siteText('Болсон','Done');
 }
 function sync(){if(!media.matches&&filterDialog.open)filterDialog.close();syncFilter();}
 media.addEventListener('change',sync);onSiteLanguage(labels);labels();sync();
 return {open:openFilter,dialog:filterDialog};
}

// Phones use the same controls and state as desktop, in a different tab order.
export function setupCatalogResponsive({siteText,onSiteLanguage}){
 const $=id=>document.getElementById(id),media=matchMedia('(max-width:700px)');
 const library=$('library');
 const stats=document.querySelector('main > .stats'),progress=$('progress');
 const rating=library.querySelector('.catalog-rating-info'),ratingTrigger=rating.querySelector('summary');
 const density=$('problem-density'),views=library.querySelector('.catalog-view-switch'),input=$('search');
 const {dialog:filterDialog}=setupCatalogFilters({siteText,onSiteLanguage});

 const origins=new Map();
 const detailActions=['problem-link','problem-hints-button','problem-solvers-button','problem-editorial-button','problem-share','problem-share-message','problem-share-url'].map($).filter(Boolean);
 const detailToolbar=document.createElement('div');
 detailToolbar.className='phone-problem-actions';
 detailToolbar.hidden=true;
 $('problem-detail-body').prepend(detailToolbar);
 const progressJump=document.createElement('button');progressJump.type='button';progressJump.className='phone-problem-progress';
 const progressCard=$('problem-status').closest('.problem-progress-card');
 progressCard.id='problem-progress-card';progressCard.tabIndex=-1;
 progressJump.setAttribute('aria-controls',progressCard.id);
 progressJump.onclick=()=>{
  const drawer=$('detail').querySelector('.mobile-problem-drawer-toggle');
  if(drawer?.getAttribute('aria-expanded')==='false')drawer.click();
  progressCard.focus({preventScroll:true});progressCard.scrollIntoView({block:'start'});
 };

 function bind(node){if(node&&!origins.has(node)){const marker=document.createComment('catalog responsive origin');node.before(marker);origins.set(node,marker);}}
 for(const node of [progress,rating,$('results-count'),...detailActions])bind(node);
 function restore(node){const marker=origins.get(node);if(marker&&marker.nextSibling!==node)marker.after(node);}
 function labels(){
  const phone=document.body.classList.contains('catalog-phone');
  progressJump.textContent=siteText('Миний ахиц','My progress');
  input.placeholder=phone?siteText('Нэр, ID эсвэл tag…','Name, ID, or tag…'):siteText('Нэр, ID эсвэл tag: binary search, grid, dp…','Name, ID, or tag: binary search, grid, dp…');
  stats.querySelectorAll('.catalog-phone-label').forEach((node,i)=>{
   node.textContent=siteText(['Нийт','Оролдож буй','Ахиц'][i],['Total','Trying','Progress'][i]);
  });
  density.setAttribute('aria-label',siteText('Харагдах байдал','View mode'));
  const label=siteText('Rating-ийн тайлбар','About ratings');
  ratingTrigger.setAttribute('aria-label',label);ratingTrigger.title=label;
 }
 function sync(){
  const page=document.body.dataset.sitePage;
  const shell=!!page&&media.matches&&!document.body.matches('.ts-window,.ps-window');
  const phone=shell&&page==='library';
  if(!phone&&filterDialog.open)filterDialog.close();
  const detailPhone=shell&&page==='detail'&&!$('detail').hasAttribute('data-inline-tools');
  document.body.classList.toggle('site-phone-shell',shell);
  detailToolbar.hidden=!detailPhone;
  for(const node of detailActions){
   if(detailPhone){if(node.parentNode!==detailToolbar)detailToolbar.append(node);}
   else restore(node);
  }
  if(detailPhone){const original=$('problem-link');if(original.nextElementSibling!==progressJump)original.after(progressJump);}
  document.body.classList.toggle('catalog-phone',phone);
  if(phone){
   restore(progress);
   const count=$('results-count');
   if(count.nextElementSibling!==views)views.before(count);
   if(rating.previousElementSibling!==views)views.after(rating);
  }else{
   for(const node of [progress,rating,$('results-count')])restore(node);
  }
  labels();
 }
 // Route changes update the same responsive controls.
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-site-page','class']});
 media.addEventListener('change',sync);onSiteLanguage(sync);
 if(!$('site-language'))document.addEventListener('DOMContentLoaded',sync,{once:true});
 sync();
 document.addEventListener('pointerdown',event=>{if(rating.open&&!rating.contains(event.target))rating.open=false;});
 rating.addEventListener('keydown',event=>{if(event.key==='Escape'&&rating.open){rating.open=false;ratingTrigger.focus();event.stopPropagation();}});
}
