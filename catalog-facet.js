// Native disclosures and checkboxes work the same with a mouse, touch or keyboard.
const fieldText={
  source:{label:'Эх сурвалж',all:'Бүх эх сурвалж',help:'Сонгосон эх сурвалжийн аль нэгээс авсан бодлогыг харуулна.'},
  tag:{label:'Tag',all:'Бүх tag',help:'Сонгосон tag-ийн аль нэгтэй бодлогыг харуулна.'}
};
function element(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
}
export function createCatalogFacet(container,kind,onChange){
  const {label,all,help}=fieldText[kind],isTag=kind==='tag';
  container.classList.add('catalog-facet');
  const heading=element('span','facet-heading',label),details=element('details'),summary=element('summary'),
    body=element('div','facet-body'),hint=element('p','facet-hint',help),search=element('input'),
    list=element('div','facet-options'),empty=element('p','facet-hint','Тохирох сонголт олдсонгүй.'),
    chips=element('div','facet-chips');
  search.type='search';search.placeholder=label+' хайх…';search.setAttribute('aria-label',label+' хайх');
  list.setAttribute('role','group');list.setAttribute('aria-label',label+' сонгох');
  const allBox=isTag?element('input'):null;
  if(isTag){
    const mode=element('label','facet-option facet-mode');allBox.type='checkbox';
    mode.append(allBox,element('span','','Сонгосон бүх tag-ийг шаардах'));body.append(mode);
    allBox.onchange=()=>{updateSummary();onChange();};
  }
  body.append(hint,search,list,empty);details.append(summary,body);container.append(heading,details,chips);
  let options=[],selected=new Set();
  const values=()=>options.filter(value=>selected.has(value));
  function updateSummary(){
    const names=values();
    summary.textContent=names.length?names.length+' сонгосон':all;
    summary.setAttribute('aria-label',label+': '+summary.textContent);
    if(isTag)hint.textContent=allBox.checked?'Сонгосон tag бүрийг агуулсан бодлогыг харуулна.':help;
    chips.replaceChildren();
    for(const value of names){
      const chip=element('button','facet-chip',value+' ×');chip.type='button';
      chip.setAttribute('aria-label',label+': '+value+' сонголтыг арилгах');
      chip.onclick=()=>{
        const position=values().indexOf(value);selected.delete(value);renderOptions();updateSummary();onChange();
        (chips.children[position]||chips.lastElementChild||summary).focus();
      };
      chips.append(chip);
    }
  }
  function searchOptions(){
    const query=search.value.trim().toLowerCase();let visible=0;
    for(const row of list.children){row.hidden=!row.firstChild.value.toLowerCase().includes(query);if(!row.hidden)visible++;}
    empty.hidden=visible!==0;
  }
  function renderOptions(){
    list.replaceChildren();search.hidden=options.length<7;
    if(search.hidden)search.value='';
    for(const value of options){
      const row=element('label','facet-option'),box=element('input');box.type='checkbox';box.value=value;box.checked=selected.has(value);
      box.onchange=()=>{if(box.checked)selected.add(value);else selected.delete(value);updateSummary();onChange();};
      row.append(box,element('span','',value));list.append(row);
    }
    searchOptions();
  }
  search.oninput=searchOptions;
  details.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&details.open){e.stopPropagation();e.preventDefault();details.open=false;summary.focus();}
  });
  const canon=s=>kind==='source'?s.toLowerCase():s;
  function setValues(items){
    // Accept old one-value problem return history; ignore removed catalog options.
    const keys=new Set((Array.isArray(items)?items:[items]).filter(x=>typeof x==='string').map(canon));
    selected=new Set(options.filter(v=>keys.has(canon(v))));renderOptions();updateSummary();
  }
  renderOptions();updateSummary();
  return {
    values,setValues,
    setOptions(items){const previous=values();options=[...items];setValues(previous);},
    get requireAll(){return allBox?.checked===true;},
    setRequireAll(value){if(allBox){allBox.checked=value===true;updateSummary();}},
    reset(){search.value='';if(allBox)allBox.checked=false;setValues([]);}
  };
}
