import {uiIcon} from './ui-icons.js?v=1';

// Keep one live filter set. The phone dialog edits temporary copies so Escape
// and light dismissal cannot change the list, persistence or reader history.
export function tutorialCatalogControls({node,tr,matchCount,resetFilters}){
 const id=name=>document.getElementById('tutorial-'+name);
 const browser=id('browser'),filters=browser.querySelector('.tutorial-filters');
 const visibility=browser.querySelector('.tutorial-visibility-option');
 const search=id('search'),hide=id('hide-supplements'),sort=id('priority-sort');
 const fields=[id('level'),id('category'),id('priority-filter'),sort];
 const phone=matchMedia('(max-width:700px)');
 const button=(cls,icon,size=17)=>{
  const b=node('button',undefined,cls);b.type='button';
  if(icon)b.append(uiIcon(icon,size));
  return b;
 };
 const decorate=(input,icon)=>{
  const label=input.closest('label'),caption=node('span',label.firstChild.textContent,'tutorial-control-label');
  label.firstChild.replaceWith(caption,uiIcon(icon,17));
  if(input!==search)label.append(uiIcon('chevron-down',16));
  return label;
 };
 const searchField=decorate(search,'search');
 const shortcut=node('kbd','/');shortcut.setAttribute('aria-hidden','true');searchField.append(shortcut);
 search.setAttribute('aria-keyshortcuts','/');
 document.addEventListener('keydown',event=>{
  if(event.key!=='/'||event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey||event.isComposing||
     location.hash!=='#tutorials'||browser.hidden||document.querySelector('dialog[open]')||
     event.target.closest?.('input,select,textarea,[contenteditable]:not([contenteditable=false]),[role=textbox]'))return;
  event.preventDefault();search.focus();
 });
 const labels=fields.map((field,i)=>decorate(field,['graduation-cap','layers','chart-no-axes-column','arrow-up-down'][i]));
 filters.append(...labels);
 const reset=button('tutorial-reset-filters');
 reset.onclick=resetFilters;
 const filterButton=button('tutorial-filter-button','sliders-horizontal',19);
 filterButton.setAttribute('aria-haspopup','dialog');
 filters.append(filterButton);
 const source=button('tutorial-source-button'),popover=node('div',undefined,'tutorial-credit-popover');
 popover.id='tutorial-credit-popover';
 popover.setAttribute('popover','auto');
 popover.setAttribute('role','region');
 popover.setAttribute('aria-labelledby','tutorial-credit-heading');
 source.setAttribute('popovertarget',popover.id);
 const credit=id('source-credit'),heading=node('h3'),closeCredit=button('tutorial-close','x');
 heading.id='tutorial-credit-heading';
 const header=node('header');
 header.append(heading,closeCredit);popover.append(header,credit);
 visibility.append(reset,source,popover);
 closeCredit.onclick=()=>{popover.hidePopover();source.focus();};
 function positionCredit(){
  if(!popover.matches(':popover-open'))return;
  const trigger=source.getBoundingClientRect(),container=browser.getBoundingClientRect();
  const top=trigger.bottom+(phone.matches?3:2);
  popover.style.left=Math.max(8,container.right-popover.offsetWidth)+'px';
  popover.style.top=Math.max(8,Math.min(top,innerHeight-popover.offsetHeight-8))+'px';
 }
 popover.addEventListener('toggle',positionCredit);
 window.addEventListener('resize',positionCredit);
 window.addEventListener('scroll',positionCredit,{passive:true});

 const sheet=node('dialog',undefined,'tutorial-filter-sheet'),sheetTitle=node('h3'),dismiss=button('tutorial-close','x',20);
 sheetTitle.id='tutorial-filter-title';sheet.id='tutorial-filter-sheet';
 sheet.setAttribute('aria-labelledby',sheetTitle.id);
 filterButton.setAttribute('aria-controls',sheet.id);
 const sheetHead=node('header'),body=node('div',undefined,'tutorial-filter-fields'),footer=node('footer');
 const clear=button('tutorial-filter-clear'),apply=button('primary');
 sheetHead.append(sheetTitle,dismiss);footer.append(clear,apply);sheet.append(sheetHead,body,footer);
 browser.append(sheet);
 function updateCount(){
  const count=matchCount([...body.querySelectorAll('select')],body.querySelector('input').checked);
  apply.textContent=tr(count+' хичээл харах','Show '+count+(count===1?' lesson':' lessons'));
 }
 body.onchange=updateCount;
 filterButton.onclick=()=>{
  const copies=labels.map((label,i)=>{
   const copy=label.cloneNode(true),select=copy.querySelector('select');
   select.removeAttribute('id');select.value=fields[i].value;
   if(fields[i]===id('priority-filter'))select.options[0].textContent=tr('Бүгд','All');
   return copy;
  });
  const supplements=hide.closest('label').cloneNode(true);
  for(const el of supplements.querySelectorAll('[id]'))el.removeAttribute('id');
  const check=supplements.querySelector('input');
  check.checked=hide.checked;
  const scope=node('small',id('supplement-scope').textContent);
  scope.id='tutorial-sheet-scope';check.setAttribute('aria-describedby',scope.id);
  body.replaceChildren(...copies,supplements,scope);
  updateCount();sheet.showModal();
 };
 clear.onclick=()=>{
  for(const select of body.querySelectorAll('select'))select.value='';
  body.querySelector('input').checked=false;updateCount();
 };
 apply.onclick=()=>{
  body.querySelectorAll('select').forEach((select,i)=>fields[i].value=select.value);
  hide.checked=body.querySelector('input').checked;
  sheet.close();hide.dispatchEvent(new Event('change'));
 };
 dismiss.onclick=()=>sheet.close();
 sheet.onclick=event=>{
  const r=sheet.getBoundingClientRect();
  if(event.target===sheet&&(event.clientY<r.top||event.clientY>r.bottom||event.clientX<r.left||event.clientX>r.right))sheet.close();
 };
 sheet.onclose=()=>{if(sheet.open)return;body.replaceChildren();if(phone.matches&&location.hash==='#tutorials')filterButton.focus({preventScroll:true});};
 function layout(){
  if(sheet.open&&!phone.matches)sheet.close();
  if(phone.matches){if(labels[3].parentElement!==visibility)visibility.prepend(labels[3]);}
  else if(labels[3].parentElement!==filters)filterButton.before(labels[3]);
  search.placeholder=phone.matches?tr('Хичээл хайх…','Search tutorials…'):tr('Нэр эсвэл түлхүүр үгээр хайх…','Search by title or keyword…');
  source.replaceChildren(uiIcon('info',16),phone.matches?tr('Эх сурвалж','Source'):heading.textContent);
  if(!phone.matches)source.append(uiIcon('chevron-down',14));
 }
 phone.addEventListener('change',layout);
 window.addEventListener('hashchange',()=>{
  if(sheet.open)sheet.close();
  if(popover.matches(':popover-open'))popover.hidePopover();
 });
 function sync(){
  const count=fields.slice(0,3).filter(field=>field.value).length+Number(hide.checked);
  filterButton.toggleAttribute('data-filtered',count>0);
  filterButton.title=tr('Шүүлтүүр','Filters')+(count?' ('+count+')':'');
  filterButton.setAttribute('aria-label',filterButton.title);
  if(sheet.open)updateCount();
 }
 function label(){
  const close=tr('Хаах','Close');
  for(const x of [dismiss,closeCredit]){x.title=close;x.setAttribute('aria-label',close);}
  reset.replaceChildren(uiIcon('rotate-ccw',15),tr('Шүүлтүүр цэвэрлэх','Clear filters'));
  clear.textContent=tr('Цэвэрлэх','Clear');
  sheetTitle.textContent=tr('Шүүлтүүр','Filters');
  heading.textContent=tr('Эх сурвалж, лиценз','Source and license');
  const book=node('a','Competitive Programmer’s Handbook'),license=node('a','CC BY-NC-SA 4.0');
  book.href='https://cses.fi/book/index.php';license.href='https://creativecommons.org/licenses/by-nc-sa/4.0/';
  for(const link of [book,license]){link.target='_blank';link.rel='noopener noreferrer';}
  license.append(uiIcon('arrow-up-right',14));
  credit.replaceChildren(book,node('span','Antti Laaksonen'),license,
   node('span',tr('MN/EN найруулга, жишээнд энэ лиценз үйлчилнэ. Номыг жишиг болгон шинэчилж, кодын тайлбар, дасгал нэмсэн. Албан ёсны орчуулга биш.','This license covers adapted MN/EN prose and examples. These unofficial revisions follow the handbook and add code walkthroughs and practice.')));
  layout();sync();
 }
 return {label,sync,fields};
}
