import {siteText,onSiteLanguage} from './site-i18n.js?v=165';

// Move the original controls (and their listeners) only on narrow screens.
const browser=document.getElementById('tutorial-browser');
if(browser){
 const mobile=matchMedia('(max-width:700px)');
 const filters=browser.querySelector('.tutorial-filters');
 const search=document.getElementById('tutorial-search')?.closest('label');
 const targets=['tutorial-level','tutorial-priority-filter','tutorial-priority-sort','tutorial-category','tutorial-hide-supplements']
  .map(id=>document.getElementById(id)?.closest(id==='tutorial-hide-supplements'?'.tutorial-visibility-option':'label'));
 const moved=targets.filter(Boolean).map(node=>{
  const origin=document.createComment('tutorial mobile control');
  node.before(origin);
  return {node,origin};
 });
 const note=document.getElementById('tutorial-learning-guide');
 const credit=document.getElementById('tutorial-source-credit');
 const information=[note,credit].filter(Boolean).map(node=>{
  const origin=document.createComment('tutorial mobile information');node.before(origin);return {node,origin};
 });
 const create=(tag,cls)=>{const el=document.createElement(tag);if(cls)el.className=cls;return el;};
 const icon=(path)=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [name,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(name,value);
  const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d',path);svg.append(line);
  return svg;
 };
 const disclosure=(cls,path)=>{
  const details=create('details',cls),summary=create('summary'),label=create('span'),body=create('div','tutorial-mobile-disclosure-body');
  summary.dataset.siteNoTranslate='';summary.append(icon(path),label);details.append(summary,body);return {details,label,body};
 };
 const refinements=disclosure('tutorial-mobile-filter-panel','M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10M9 4v4m5 2v4m-8 2v4');
 const help=disclosure('tutorial-mobile-help','M12 11v6m0-10h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z');
 if(search){
  const lens=icon('M21 21l-4.4-4.4M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z');
  lens.classList.add('tutorial-mobile-search-icon');search.append(lens);
 }
 const label=()=>{
  refinements.label.textContent=siteText('Шүүлтүүр','Filters');
  help.label.textContent=siteText('Хичээлийн сангийн тухай','About the tutorial library');
 };
 label();onSiteLanguage(label);
 function update(){
  const focused=document.activeElement,map=document.getElementById('tutorial-prerequisite-map');
  if(mobile.matches){
   if(moved.some(({node})=>node.contains(focused)))refinements.details.open=true;
   if(information.some(({node})=>node.contains(focused))||map?.contains(focused))help.details.open=true;
   filters.before(refinements.details);browser.append(help.details);
   refinements.body.append(...moved.map(({node})=>node));help.body.append(...information.map(({node})=>node));
  }else{
   for(const {node,origin} of [...moved,...information])origin.after(node);
   refinements.details.remove();
  }
  // The prerequisite map is mounted immediately after the credit and may be
  // created before or after this module. Preserve that relationship on resize.
  if(map&&credit)credit.after(map);
  if(!mobile.matches)help.details.remove();
  if(focused?.isConnected&&focused!==document.body&&document.activeElement!==focused)focused.focus({preventScroll:true});
 }
 mobile.addEventListener('change',update);update();
}
