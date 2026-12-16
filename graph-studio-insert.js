import {uiIcon} from './ui-icons.js?v=1';
import {renderConnectors} from './graph-connectors.js?v=164';
import {TABLE_MAX_ROWS,TABLE_MAX_COLS} from './graph-data-shapes.js?v=157';
import {shapeElement} from './graph-shapes.js?v=165';
import {siteLanguage,translateUI} from './site-i18n.js?v=165';
import {insertGroups,previewScene} from './graph-insert-presets.js?v=165';

const categoryIcons={
  shapes:'shapes',diagrams:'workflow',charts:'chart-column',text:'type',
  table:'table',graph:'network',image:'image',icons:'play',
};
const NS='http://www.w3.org/2000/svg';
let nonce=0;
function nativePreview(entry,en,options,large=false){
  const svg=document.createElementNS(NS,'svg');
  const frame=large?{x:12,y:9,w:216,h:107,scale:.94}:{x:8,y:5,w:80,h:50,scale:.64};
  const square=['shapes','icons'].some(id=>insertGroups.find(g=>g.id===id).items.includes(entry));
  if(square){frame.w=frame.h;frame.x=((large?240:96)-frame.w)/2;}
  svg.setAttribute('viewBox',large?'0 0 240 125':'0 0 96 60');
  svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  const scene=previewScene(entry,en,options);
  for(const shape of scene.shapes)svg.append(shapeElement(shape,frame,'var(--gs-ink)'));
  if(scene.connectors?.length)svg.append(renderConnectors(scene,frame,{ink:'var(--gs-ink)'}));
  return svg;
}

const hints={
  mode:['Хэрэгслийг сонгоод самбар дээр байрлуулна.','Choose this tool, then place it on the canvas.'],
  scene:['Одоо байгаа зургийг солихгүйгээр нэмнэ. Дүрсүүдийг самбар дээр засаж болно.','Adds editable objects without replacing the current drawing.'],
  graph:['Бодлогын оролт эсвэл хадгалсан графаас, самбараа солихгүйгээр нэмнэ.','Add from problem input or your saved graphs without replacing the board.'],
  text:['Самбар дээр бичвэр байрлуулна. $…$ дотор томьёо бичиж болно.','Place a text box on the board. Write formulas inside $…$.'],
  table:['Хоосон нүдтэй хүснэгт нэмнэ. Тохиргооны самбараас утгуудыг засаж, нүд нэгтгэж эсвэл салгана.','Insert a blank table. Edit values, merge or unmerge cells in the inspector.'],
  image:['PNG, JPEG эсвэл хөдөлгөөнгүй WebP. Файлыг таны төхөөрөмж дээр багасгаад самбарт оруулна.',
    'PNG, JPEG, or still WebP. The file is compressed on your device and then placed on the board.'],
  charts:['Өнгө, ангилал, тоон утгыг Тохиргооны самбараас өөрчилнө.','Edit colors, category names, and numbers in the inspector.'],
};
const langPair=(words,en)=>words[en?1:0];
const textLabels={
  title:['Самбарт оруулах','Insert into the board'],
  intro:['Хэрэгсэл эсвэл бэлэн загвар сонгоно уу.','Choose a drawing tool or start from an editable preset.'],
  selectImage:['Зураг сонгох','Choose image'],
  action:['Оруулах','Insert'], next:['Үргэлжлүүлэх','Continue'], use:['Хэрэгсэл сонгох','Use tool'],
  cancel:['Болих','Cancel'], close:['Хаах','Close'], rows:['Мөрийн тоо','Rows'], cols:['Баганын тоо','Columns'],
  search:['Тэмдэг хайх','Search icons'], noIcons:['Тохирох тэмдэг алга.','No matching icons.'],
  categories:['Объектын төрлүүд','Object categories'], options:['Оруулах объект','Object to insert'],
};
export function mountInsertGallery(root,{tag,button,trigger,place,append,openGraph,openImage}){
  const dialog=tag('dialog','gs-dialog gs-insert-dialog');
  dialog.dataset.siteNoTranslate='';dialog.id='gs-insert-'+(++nonce);
  trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls',dialog.id);
  const shell=tag('div','gs-insert-shell'),head=tag('div','gs-insert-header'),heading=tag('div'),title=tag('h3'),intro=tag('p');
  title.id=dialog.id+'-title';dialog.setAttribute('aria-labelledby',title.id);
  const close=button('×',()=>dismiss(true),'gs-insert-close');
  heading.append(title,intro);head.append(heading,close);shell.append(head);
  const split=tag('div','gs-insert-body'),nav=tag('div','gs-insert-tabs'),content=tag('div','gs-insert-content');
  nav.setAttribute('role','group');
  const cards=tag('div','gs-insert-cards');cards.setAttribute('role','group');
  const detail=tag('aside','gs-insert-detail'),preview=tag('div','gs-insert-preview'),caption=tag('div','gs-insert-caption'),objectTitle=tag('h4'),desc=tag('p'),dimensions=tag('div','gs-insert-dimensions'),err=tag('p','gs-insert-warning');
  err.setAttribute('role','alert');err.hidden=true;
  caption.append(objectTitle,desc,dimensions,err);detail.append(preview,caption);
  const searchBox=tag('div','gs-insert-search'),query=tag('input');
  query.type='search';searchBox.append(query);query.oninput=()=>buildCards();searchBox.hidden=true;
  content.append(searchBox,cards);split.append(nav,content,detail);shell.append(split);
  const foot=tag('div','gs-insert-footer'),cancel=button('',()=>dismiss(true)),apply=button('',activate,'gs-primary');
  foot.append(cancel,apply);shell.append(foot);dialog.append(shell);root.append(dialog);

  let group=insertGroups[0],entry=group.items[0],en=siteLanguage()==='en',row=3,col=3;
  const tabs=new Map(),choices=new Map();
  function dismiss(focus=false){
    dialog.close();
    if(focus&&trigger.isConnected)trigger.focus({preventScroll:true});
  }
  function numberField(key,label,current,set){
    const wrapper=tag('label','gs-field',label),input=tag('input');
    const limit=key==='rows'?TABLE_MAX_ROWS:TABLE_MAX_COLS;
    input.type='number';input.min='1';input.max=String(limit);input.step='1';input.required=true;input.value=String(current);input.inputMode='numeric';
    input.dataset.insertDimension=key;
    input.oninput=()=>{
      const v=input.valueAsNumber;
      if(!Number.isInteger(v)||v<1||v>limit){apply.disabled=true;return;}
      set(v);apply.disabled=[...dimensions.querySelectorAll('input')].some(el=>!el.checkValidity());
      preview.replaceChildren(nativePreview(entry,en,{rows:row,cols:col},true));
    };
    wrapper.append(input);return wrapper;
  }
  function drawDetail(){
    if(!entry){
      objectTitle.textContent='';desc.textContent='';preview.replaceChildren();dimensions.replaceChildren();
      err.hidden=true;apply.disabled=true;apply.textContent=langPair(textLabels.action,en);return;
    }
    const options={rows:row,cols:col};
    objectTitle.textContent=en?entry.en:entry.mn;
    const descKey=entry.id==='text'||entry.id==='table'?entry.id:group.id==='charts'?'charts':entry.how;
    desc.textContent=langPair(entry.description??hints[descKey],en);
    preview.replaceChildren(nativePreview(entry,en,options,true));dimensions.replaceChildren();
    err.hidden=true;err.textContent='';apply.disabled=false;
    apply.textContent=langPair(textLabels[entry.how==='mode'?'use':entry.how==='graph'?'next':entry.how==='image'?'selectImage':'action'],en);
    if(entry.id==='table')dimensions.append(numberField('rows',langPair(textLabels.rows,en),row,v=>row=v),
      numberField('cols',langPair(textLabels.cols,en),col,v=>col=v));
  }
  function select(item,takeFocus=false){
    entry=item;
    for(const [e,b] of choices)b.setAttribute('aria-pressed',String(e===item));
    drawDetail();if(takeFocus)choices.get(item)?.focus();
  }
  function buildCards(){
    cards.replaceChildren();choices.clear();cards.dataset.category=split.dataset.category=group.id;
    const needle=group.id==='icons'?query.value.trim().toLocaleLowerCase():'';
    const visible=group.items.filter(it=>!needle||[it.id,it.mn,it.en].some(word=>word.toLocaleLowerCase().includes(needle)));
    if(!visible.length)cards.append(tag('p','gs-insert-empty',langPair(textLabels.noIcons,en)));
    if(!visible.includes(entry))entry=visible[0];
    for(const item of visible){
      const card=button('',()=>select(item),'gs-insert-card');
      card.dataset.insertItem=item.id;card.append(nativePreview(item,en,{rows:3,cols:3},group.id==='charts'),tag('span','',en?item.en:item.mn));
      card.ondblclick=()=>{if(entry!==item)select(item);activate();};
      card.onkeydown=e=>{
        const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
        if(step===undefined)return;
        e.preventDefault();const i=visible.indexOf(item),length=visible.length;
        select(visible[(i+step+length)%length],true);
      };
      choices.set(item,card);cards.append(card);
    }
    select(entry);
  }
  function selectGroup(target,takeFocus=false){
    if(group!==target){group=target;entry=group.items[0];query.value='';}
    searchBox.hidden=group.id!=='icons';
    for(const [g,b] of tabs)b.setAttribute('aria-pressed',String(g===group));
    buildCards();content.scrollTop=0;
    if(takeFocus)tabs.get(target)?.focus();
  }
  for(const g of insertGroups){
    const b=button('',()=>selectGroup(g));b.dataset.insertCategory=g.id;
    b.onkeydown=e=>{
      const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
      if(step===undefined)return; e.preventDefault();
      selectGroup(insertGroups[(insertGroups.indexOf(g)+step+insertGroups.length)%insertGroups.length],true);
    };
    tabs.set(g,b);nav.append(b);
  }
  function reword(){
    en=siteLanguage()==='en';
    const label=key=>langPair(textLabels[key],en);
    title.textContent=label('title');intro.textContent=label('intro');cancel.textContent=label('cancel');
    close.setAttribute('aria-label',label('close'));close.title=label('close');
    nav.setAttribute('aria-label',label('categories'));cards.setAttribute('aria-label',label('options'));
    query.setAttribute('aria-label',label('search'));query.placeholder=label('search');
    for(const [g,b] of tabs)b.replaceChildren(uiIcon(categoryIcons[g.id]),en?g.en:g.mn);
    selectGroup(group);
  }
  function activate(){
    if(apply.disabled||!dialog.open)return;
    if(entry.how==='scene'){
      try{append(entry.value(en,{rows:row,cols:col}),group.id);}
      catch(e){err.textContent=translateUI(e.message,root);err.hidden=false;return;}
      dismiss();place(null);return;
    }
    dismiss();
    if(entry.how==='graph')openGraph(trigger);else if(entry.how==='image')openImage(trigger);else place(entry.value);
  }
  const onLanguage=()=>{if(dialog.open)reword();};
  window.addEventListener('erdene:site-language',onLanguage);
  dialog.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();dismiss(true);});
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss(true);}
    else if(e.key==='Enter'&&dimensions.contains(e.target)){e.preventDefault();activate();}
  });
  return {get open(){return dialog.open;},show(){if(dialog.open)return;reword();dialog.showModal();tabs.get(group)?.focus();},
    destroy(){window.removeEventListener('erdene:site-language',onLanguage);if(dialog.open)dismiss();dialog.remove();}};
}
