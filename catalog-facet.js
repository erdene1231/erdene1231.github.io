// The catalog and shared problem-selection dialog use the same floating multi-picker.
const fieldText={
  source:{label:'Эх сурвалж',all:'Бүх эх сурвалж',help:'Сонгосон эх сурвалжийн аль нэгээс авсан бодлогыг харуулна.'},
  tag:{label:'Tag',all:'Бүх tag',help:'Сонгосон tag-ийн аль нэгтэй бодлогыг харуулна.'},
  status:{label:'Миний төлөв',all:'Бүх төлөв',help:'Сонгосон төлвийн аль нэгтэй бодлогыг харуулна.',en:['My status','All statuses','Show problems matching any selected status.'],choices:{new:['Эхлээгүй','Not started'],trying:['Оролдож байгаа','In progress'],solved:['Бодсон','Solved']}},
  sort:{label:'Эрэмбэ',all:'Rating ↑',help:'',en:['Sort','Rating ↑',''],choices:{'rating-asc':['Rating ↑','Rating ↑'],'rating-desc':['Rating ↓','Rating ↓'],priority:['Ач холбогдлоор','Priority first'],title:['Нэрээр','By title'],'number-asc':['Нэмсэн дарааллаар','By ID']}},
  priority:{label:'Priority',all:'Бүх priority',help:'Сонгосон priority-ийн аль нэгтэй бодлогыг харуулна.',en:['Priority','All priorities','Show problems matching any selected priority.'],choices:{high:['Өндөр','High'],medium:['Дунд','Medium'],low:['Бага','Low']}}
};
function element(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
}
let facetId=0,closeActive=null;
const chipLabels=new WeakMap();
// A single listener covers the permanent catalog and any attached picker.
if(typeof window!=='undefined')window.addEventListener('erdene:site-language',()=>{
  for(const chip of document.querySelectorAll('.facet-chip'))chipLabels.get(chip)?.();
});
function attachPopup(trigger,panel) {
  panel.id='catalog-facet-popup-'+(++facetId);
  panel.setAttribute('role','group');
  trigger.setAttribute('aria-controls',panel.id);trigger.setAttribute('aria-expanded','false');
  const native=typeof panel.showPopover==='function';
  let listeners,frame=0;
  function close(){
    if(native&&panel.matches(':popover-open'))panel.hidePopover();
    else end();
  }
  function end(){
    listeners?.abort();listeners=null;cancelAnimationFrame(frame);frame=0;
    if(closeActive===close)closeActive=null;
    delete panel.dataset.open;trigger.setAttribute('aria-expanded','false');
  }
  function place(){
    frame=0;
    if(!listeners)return;
    const r=trigger.getBoundingClientRect(),v=window.visualViewport,
      left=v?.offsetLeft??0,top=v?.offsetTop??0,
      right=left+Math.min(v?.width??Infinity,document.documentElement.clientWidth),
      bottom=top+(v?.height??document.documentElement.clientHeight);
    // Keep a picker inside the viewport (and inside its parent modal, if any).
    const dialog=trigger.closest('dialog')?.getBoundingClientRect();
    const x0=Math.max(left,dialog?.left??left)+8,x1=Math.min(right,dialog?.right??right)-8,
      y0=Math.max(top,dialog?.top??top)+8,y1=Math.min(bottom,dialog?.bottom??bottom)-8;
    if(!trigger.getClientRects().length||r.bottom<y0||r.top>y1||r.right<x0||r.left>x1){close();return;}
    const w=Math.min(x1-x0,Math.max(256,Math.min(352,r.width)));
    panel.style.width=w+'px';panel.style.left=Math.max(x0,Math.min(x1-w,r.left))+'px';
    const gap=5,below=Math.max(0,y1-r.bottom-gap),above=Math.max(0,r.top-gap-y0);
    const height=Math.min(336,panel.scrollHeight+2);
    const flip=below<height&&above>below;
    panel.style.maxHeight=Math.min(336,flip?above:below)+'px';
    panel.style.top=(flip?r.top-gap-panel.offsetHeight:r.bottom+gap)+'px';
  }
  function schedule(event){
    // Scrolling options never moves the anchor.
    if(!listeners||event?.target===panel||frame)return;
    frame=requestAnimationFrame(place);
  }
  function begin(){
    closeActive?.();closeActive=close;
    panel.dataset.open='';trigger.setAttribute('aria-expanded','true');
    listeners=new AbortController();const opts={signal:listeners.signal};
    window.addEventListener('resize',schedule,opts);
    document.addEventListener('scroll',schedule,{...opts,capture:true,passive:true});
    window.visualViewport?.addEventListener('resize',schedule,opts);
    window.visualViewport?.addEventListener('scroll',schedule,opts);
    window.addEventListener('hashchange',close,opts);
    trigger.closest('dialog')?.addEventListener('close',close,opts);
    const inside=e=>trigger.contains(e.target)||panel.contains(e.target);
    const parentDialog=trigger.closest('dialog');
    // Clicking a label can focus its dialog before the checkbox receives the click.
    document.addEventListener('focusin',e=>{if(e.target!==parentDialog&&!inside(e))close();},opts);
    if(!native)document.addEventListener('pointerdown',e=>{if(!inside(e))close();},{...opts,capture:true});
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&inside(e)){
        e.preventDefault();e.stopPropagation();close();trigger.focus({preventScroll:true});
      }
    },{...opts,capture:true});
    // Native beforetoggle fires just before display; measure once the popup is visible.
    schedule();
  }
  if(native){
    panel.setAttribute('popover','auto');trigger.setAttribute('popovertarget',panel.id);
    panel.addEventListener('beforetoggle',e=>e.newState==='open'?begin():end());
  }else{
    trigger.addEventListener('click',()=>listeners?close():begin());
  }
  return {reposition:schedule,close};
}
export function createCatalogFacet(container,kind,onChange,localize=(mn)=>mn,extraChoices={}, {compact=false}={}){
  const {label:originalLabel,all:originalAll,help:originalHelp,en,choices:defaults}=fieldText[kind],isTag=kind==='tag',single=kind==='sort';
  const [label,all,help]=compact&&kind==='priority'?['Ач холбогдол','Бүх ач холбогдол','Сонгосон ач холбогдлын аль нэгтэй бодлогыг харуулна.']:[originalLabel,originalAll,originalHelp];
  const choices=defaults?{...defaults,...extraChoices}:null;
  const copy={source:['Source','All sources','Show problems from any selected source.'],tag:['Tag','All tags','Show problems matching any selected tag.']}[kind];
  const translation=en||(compact?copy:null);
  const caption=(mn,index)=>translation?localize(mn,translation[index]):mn;
  const optionName=value=>choices?.[value]?localize(...choices[value]):value;
  if(translation)container.dataset.siteNoTranslate='';
  container.classList.add('catalog-facet');
  const heading=element('span','facet-heading',label),summary=element('button','facet-trigger'),
    body=element('div','facet-body'),hint=element('p','facet-hint',help),search=element('input'),
    list=element('div','facet-options'),empty=element('p','facet-hint','Тохирох сонголт олдсонгүй.'),
    chips=element('div','facet-chips');
  const searchLabel=compact?localize(label+' хайх','Search '+caption(label,0).toLowerCase()+' options'):label+' хайх';
  search.type='search';search.placeholder=searchLabel+'…';search.setAttribute('aria-label',searchLabel);
  if(compact)empty.textContent=localize('Тохирох сонголт олдсонгүй.','No matching options.');
  list.setAttribute('role','group');list.setAttribute('aria-label',label+' сонгох');
  const allBox=isTag?element('input'):null;
  if(isTag){
    const mode=element('label','facet-option facet-mode');allBox.type='checkbox';
    mode.append(allBox,element('span','',compact?localize('Сонгосон бүх tag-ийг шаардах','Require all selected tags'):'Сонгосон бүх tag-ийг шаардах'));body.append(mode);
    allBox.onchange=()=>{updateSummary();onChange();};
  }
  summary.type='button';body.setAttribute('aria-label',label);
  if(!single)body.append(hint,search);
  body.append(list,empty);container.append(heading,summary,body);
  if(!single)container.append(chips);
  const {reposition,close}=attachPopup(summary,body);
  let options=Object.keys(choices||{}),selected=new Set(single?[options[0]]:[]);
  const values=()=>options.filter(value=>selected.has(value));
  function updateSummary(){
    const names=values();
    summary.textContent=single?optionName(names[0]||options[0]):names.length?(translation?localize(names.length+' сонгосон',names.length+' selected'):names.length+' сонгосон'):caption(all,1);
    summary.setAttribute('aria-label',caption(label,0)+': '+summary.textContent);
    if(isTag)hint.textContent=allBox.checked?(compact?localize('Сонгосон tag бүрийг агуулсан бодлогыг харуулна.','Show problems containing every selected tag.'):'Сонгосон tag бүрийг агуулсан бодлогыг харуулна.'):caption(help,2);
    if(single)return;
    chips.replaceChildren();
    for(const value of names){
      const name=optionName(value),chip=element('button','facet-chip',name+' ×');chip.type='button';
      const announce=()=>chip.setAttribute('aria-label',localize(label+': '+name+' сонголтыг арилгах','Remove '+kind+': '+name));
      chipLabels.set(chip,announce);announce();
      chip.onclick=()=>{
        const position=values().indexOf(value);selected.delete(value);renderOptions();updateSummary();onChange();
        (chips.children[position]||chips.lastElementChild||summary).focus();
      };
      chips.append(chip);
    }
  }
  function searchOptions(){
    const query=search.value.trim().toLowerCase();let visible=0;
    for(const row of list.children){row.hidden=!(compact?optionName(row.firstChild.value):row.firstChild.value).toLowerCase().includes(query);if(!row.hidden)visible++;}
    empty.hidden=visible!==0;reposition();
  }
  function renderOptions(){
    list.replaceChildren();search.hidden=options.length<7;
    if(search.hidden)search.value='';
    for(const value of options){
      const row=element('label','facet-option'),box=element('input');box.type=single?'radio':'checkbox';if(single)box.name=body.id;box.value=value;box.checked=selected.has(value);
      box.onchange=()=>{if(single)selected.clear();if(box.checked)selected.add(value);else selected.delete(value);updateSummary();onChange();};
      row.append(box,element('span','',optionName(value)));list.append(row);
    }
    searchOptions();
  }
  search.oninput=searchOptions;
  const canon=s=>kind==='source'?s.toLowerCase():s;
  function setValues(items){
    // Accept old one-value problem return history; ignore removed catalog options.
    const keys=new Set((Array.isArray(items)?items:[items]).filter(x=>typeof x==='string').map(canon));
    selected=new Set(options.filter(v=>keys.has(canon(v))));renderOptions();updateSummary();
  }
  function refreshLabels(){
    if(translation){const name=caption(label,0);heading.textContent=name;body.setAttribute('aria-label',name);list.setAttribute('aria-label',name);hint.textContent=caption(help,2);}
    renderOptions();updateSummary();
  }
  refreshLabels();
  return {
    values,setValues,refreshLabels,close,
    focus(){summary.focus({preventScroll:true});},
    setOptions(items){const previous=values();options=[...items];setValues(previous);},
    get requireAll(){return allBox?.checked===true;},
    setRequireAll(value){if(allBox){allBox.checked=value===true;updateSummary();}},
    reset(){search.value='';if(allBox)allBox.checked=false;setValues(single?[options[0]]:[]);}
  };
}
