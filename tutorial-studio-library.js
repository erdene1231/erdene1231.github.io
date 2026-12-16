import {uiIcon} from './ui-icons.js?v=1';
import {createRowMenu} from './studio-row-menu.js?v=1';

const byId=id=>document.getElementById(id);
function element(tag,cls,text){
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text)node.textContent=text;
 return node;
}
function button(text,action){
 const control=element('button',null,text);
 control.type='button';control.onclick=action;return control;
}
const names={
 all:['Бүгд','All'],published:['Нийтэлсэн','Published'],draft:['Ноорог','Draft'],unpublished:['Түр зогсоосон','Unpublished']
};
const visibility={
 published:{icon:'globe',action:'eye-off',label:['Нийтэлснийг болиулах','Unpublish']},
 draft:{icon:'file-text',action:'globe',label:['Нийтлэх','Publish']},
 unpublished:{icon:'eye-off',action:'globe',label:['Дахин нийтлэх','Republish']}
};

export function mountTutorialLibrary({siteText:t,onSiteLanguage,onOpen,onReview,onPreview,onEditTitle}){
 const library=byId('tutorial-studio-library'),toggle=byId('tutorial-library-toggle'),newLesson=byId('tutorial-library-new');
 const search=byId('tutorial-library-search'),list=byId('tutorial-library-list'),close=byId('tutorial-library-close');
 const query=element('div','ts-library-query'),field=element('div','studio-ref-search');
 const filters=element('fieldset','ts-library-filters'),legend=element('legend','ts-sr-only');
 const meta=element('div','studio-ref-meta'),result=element('p','ts-library-result'),hint=element('small');
 const sort=button('',()=>{alphabetical=!alphabetical;render();});
 let scope='all',alphabetical=false,state,signature='',opener=null;
 library.classList.add('studio-ref-library');
 library.dataset.siteNoTranslate='';
 close.before(newLesson);close.replaceChildren(uiIcon('x',20));
 library.querySelector('label[for=tutorial-library-search]').classList.add('ts-sr-only');
 search.before(query,meta);field.append(uiIcon('search'),search);
 filters.append(legend);query.append(field,filters);
 sort.className='studio-ref-sort';sort.append(uiIcon('arrow-down-wide-narrow'));
 result.setAttribute('role','status');meta.append(result,hint,sort);
 for(const key of Object.keys(names)){
  const control=button('',()=>{scope=key;render();});
  control.dataset.libraryScope=key;filters.append(control);
 }
 function labels(){
  byId('tutorial-library-title').textContent=t('Хичээлийн сан','Tutorial library');
  close.setAttribute('aria-label',t('Хаах','Close'));
  newLesson.replaceChildren(uiIcon('plus',17),t('Шинэ хичээл','New tutorial'));
  legend.textContent=t('Нийтлэлийн төлөв','Publication status');
  hint.textContent=t('Мөрийн ⋯ товчоор үйлдлээ сонгоно.','Use ⋯ on a row to choose an action.');
  search.placeholder=t('Нэр эсвэл ID-аар хайх…','Search by title or ID…');
  search.setAttribute('aria-label',t('Хичээл хайх','Search tutorials'));
  sort.title=t('Нэрээр эрэмбэлэх','Sort by title');sort.setAttribute('aria-label',sort.title);
  for(const control of filters.querySelectorAll('button'))control.textContent=t(...names[control.dataset.libraryScope]);
 }
 // The existing review workflows save a private draft before presenting
 // their final confirmation. Never start that save by opening a row menu.
 const consent=element('dialog','ts-library-consent');
 consent.setAttribute('aria-labelledby','ts-library-confirm-title');consent.dataset.siteNoTranslate='';
 library.after(consent);
 function confirmSave(row,review,proceed){
  const title=element('h3',null,review?t(...visibility[row.status].label):t('Хичээл нээх','Open tutorial'));
  title.id='ts-library-confirm-title';
  const identity=element('div','ts-library-identity');
  identity.append(element('strong',null,row.title||row.id),element('small',null,row.id));
  const actions=element('div','ts-library-buttons');
  const cancel=button(t('Цуцлах','Cancel'),()=>consent.close());
  const next=button(review?t('Хадгалаад шалгах','Save and review'):t('Хадгалаад нээх','Save and open'),()=>{
   if(!consent.open)return;
   consent.close();proceed();
  });
  next.className='primary';actions.append(cancel,next);
  consent.replaceChildren(title,identity);
  if(state.dirty&&state.active!==row.id)consent.append(element('p',null,t('Нээлттэй хичээлийн хадгалаагүй засварыг эхлээд ноорогт хадгална.','Your unsaved edits to the open tutorial will be saved as a draft first.')));
  if(review){
   consent.append(element('p',null,t('Шалгахын өмнө энэ хичээлийн хувийн нооргийг хадгална. Та дараагийн алхамд баталгаажуулах хүртэл нийтлэлийн төлөв өөрчлөгдөхгүй.','The editor will save a private draft of this tutorial before review. Visibility changes only if you confirm in the next step.')));
   if(row.status==='unpublished')consent.append(element('p',null,t('Хамгийн сүүлд нийтэлсэн хувилбарыг сэргээнэ. Хувийн ноорог нийтлэгдэхгүй.','Republishing restores the last public version. The private draft stays private.')));
  }
  consent.append(actions);consent.showModal();cancel.focus();
 }
 function choose(row,action='open'){
  const current=()=>library.open&&!state.locked&&location.hash==='#admin-tutorials'&&
   state.lessons.some(item=>item.id===row.id&&item.status===row.status);
  if(!current()||consent.open)return;
  async function proceed(){
   if(!current())return;
   library.close();
   const opened=await onOpen(row.id);
   if(!opened){
    if(!state.active&&!document.querySelector('dialog[open]'))show();
    return;
   }
   if(state.locked||state.active!==row.id||location.hash!=='#admin-tutorials')return;
   if(action==='review')onReview(row.id,row.status);
   if(action==='preview')onPreview();
   if(action==='rename')onEditTitle();
  }
  if(action==='review'||(state.dirty&&state.active!==row.id))confirmSave(row,action==='review',proceed);
  else void proceed();
 }
 function lessonRow(row){
  const li=element('li','ts-lesson-row'),open=button('',()=>choose(row));
  const name=row.title||row.id,icon=element('span','ts-library-glyph'),identity=element('span','ts-library-identity');
  icon.append(uiIcon('book-open',17));identity.append(element('strong',null,name),element('small',null,row.id));
  open.append(icon,identity);open.dataset.lessonId=row.id;open.disabled=state.locked;
  if(row.id===state.active)open.setAttribute('aria-current','page');
  const status=element('span','ts-lesson-status'),info=visibility[row.status];
  status.dataset.status=row.status;status.append(uiIcon(info.icon,15),t(...names[row.status]));
  const actions=[
   {label:t('Нээх','Open'),icon:'folder-open',onSelect:()=>choose(row)},
   {label:t('Гарчиг засах','Edit title'),icon:'pencil',onSelect:()=>choose(row,'rename')},
   {label:t('Урьдчилан харах','Preview'),icon:'eye',onSelect:()=>choose(row,'preview')},
   {label:t(...info.label)+'…',icon:info.action,onSelect:()=>choose(row,'review')}
  ];
  const menu=createRowMenu({label:t(name+' — үйлдэл','Actions for '+name),actions,disabled:state.locked});
  li.append(open,status,menu);return li;
 }
 function render(){
  if(!state||!library.open)return;
  sort.setAttribute('aria-pressed',String(alphabetical));
  for(const control of filters.querySelectorAll('button'))control.setAttribute('aria-pressed',String(scope===control.dataset.libraryScope));
  const q=search.value.trim().normalize('NFC').toLocaleLowerCase();
  const rows=state.lessons.filter(row=>(scope==='all'||row.status===scope)&&
   [row.title,row.alternateTitle,row.id,row.category].some(value=>String(value||'').normalize('NFC').toLocaleLowerCase().includes(q)));
  if(alphabetical)rows.sort((a,b)=>(a.title||a.id).localeCompare(b.title||b.id,document.documentElement.lang));
  const key=JSON.stringify([state.active,state.locked,state.lessons.length,rows.map(r=>[r.id,r.title,r.status])]);
  if(key===signature)return;signature=key;
  result.textContent=t('Харагдаж буй ','Showing ')+rows.length+' / '+state.lessons.length;
  const scroll=list.scrollTop;
  list.replaceChildren(...rows.map(lessonRow));
  list.scrollTop=scroll;
  if(!rows.length){
   const empty=element('li','ts-library-empty',state.lessons.length?t('Шүүлтүүрт тохирох хичээл алга.','No tutorials match these filters.'):t('Нээх хичээл хараахан алга.','No tutorials yet.'));
   if(scope!=='all'||q)empty.append(button(t('Шүүлтүүр арилгах','Clear filters'),()=>{scope='all';search.value='';render();search.focus();}));
   list.append(empty);
  }
 }
 function show(){
  if(toggle.disabled||library.open||location.hash!=='#admin-tutorials')return;
  opener=document.activeElement;signature='';labels();library.showModal();render();search.focus();
 }
 function hide(){if(consent.open)consent.close();if(library.open)library.close();}
 toggle.onclick=show;close.onclick=hide;
 byId('tutorial-file-open').onclick=()=>{
  const file=byId('tutorial-file-open').closest('details');file.open=false;file.querySelector('summary').focus();show();
 };
 newLesson.onclick=()=>{hide();byId('tutorial-admin-new').click();};
 search.oninput=render;
 library.addEventListener('close',()=>{
  if(consent.open)consent.close();
  if(document.activeElement===document.body&&opener?.isConnected)opener.focus({preventScroll:true});
 });
 library.addEventListener('keydown',event=>{
  if(event.defaultPrevented||!library.open)return;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();hide();return;}
  if(event.target!==search&&!event.target.matches('[data-lesson-id]'))return;
  const options=[...list.querySelectorAll('[data-lesson-id]:enabled')],index=options.indexOf(event.target);
  if(!options.length)return;
  if(event.key==='Enter'&&event.target===search){event.preventDefault();options[0].click();}
  if(['ArrowUp','ArrowDown'].includes(event.key)){
   event.preventDefault();options[event.key==='ArrowDown'?(index+1)%options.length:index<=0?options.length-1:index-1].focus();
  }
 });
 onSiteLanguage(()=>{signature='';labels();render();});labels();
 return {show,hide,update(next){
  state=next;toggle.disabled=byId('tutorial-file-open').disabled=newLesson.disabled=state.locked;
  if(consent.open&&(state.locked||!state.lessons.length))consent.close();
  render();
 }};
}
