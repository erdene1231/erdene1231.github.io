// Selected graph objects can expose more than one string (vertex value and
// note, for example). Typography selection is separate from object geometry.
export const typographySize=t=>t.mapField?t.item[t.mapField]?.[t.field]:t.item[t.field];
export function setTypographySize(t,value){
  if(t.mapField){
    if(value!==undefined)(t.item[t.mapField]??={})[t.field]=value;
    else if(t.item[t.mapField]){
      delete t.item[t.mapField][t.field];
      if(!Object.keys(t.item[t.mapField]).length)delete t.item[t.mapField];
    }
  }else if(value===undefined)delete t.item[t.field];
  else t.item[t.field]=value;
}
export function createTypographyControls({tag,button,targets,apply}){
  const element=tag('details','gs-properties gs-typography');
  const summary=tag('summary','','Бичвэрийн хэмжээ');
  const body=tag('div','gs-properties-body');
  const list=tag('div','gs-typography-list');
  list.setAttribute('role','group');list.setAttribute('aria-label','Хэмжээг нь өөрчлөх бичвэрүүд');
  const actions=tag('div','gs-tools gs-typography-actions');
  const label=tag('label','gs-field','Үсгийн хэмжээ (px)');
  const size=tag('input');
  size.type='number';size.min='8';size.max='96';size.step='any';
  label.append(size);
  const selectAll=button('Бүх бичвэрийг сонгох',()=>mark(true));
  const selectNone=button('Бичвэрийн сонголтыг арилгах',()=>mark(false));
  const reset=button('Автомат хэмжээнд буцаах',()=>change(undefined));
  actions.append(selectAll,selectNone,reset);
  body.append(list,label,actions,tag('small','gs-muted','Томьёог $...$ хооронд бичнэ.'));element.append(summary,body);
  element.hidden=true;element.open=true;
  let source=[],signature='',chosen=new Set();
  function marked(){return source.filter(t=>chosen.has(t.key));}
  function sync(){
    const current=marked().map(typographySize),distinct=new Set(current);
    size.disabled=reset.disabled=!current.length;
    size.value=distinct.size===1&&current[0]!==undefined?String(current[0]):'';
    size.placeholder=distinct.size>1?'Ялгаатай хэмжээ':'Автомат';
    selectAll.disabled=!!source.length&&current.length===source.length;
    selectNone.disabled=!current.length;
  }
  function choose(predicate){
    chosen=new Set(source.filter(predicate).map(t=>t.key));
    for(const input of list.querySelectorAll('input'))input.checked=chosen.has(input.dataset.typographyKey);
    sync();
  }
  function mark(on){choose(()=>on);}
  function editTargets(predicate){
    choose(predicate);
    if(chosen.size){element.open=true;size.focus();size.select();}
  }
  function change(value){
    const items=marked().filter(t=>typographySize(t)!==value);
    if(items.length)apply(items,value);
    else sync();
  }
  size.onchange=()=>{
    if(size.value!==''&&size.checkValidity())change(size.valueAsNumber);
  };
  size.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();size.blur();}};
  function refresh(){
    const latest=targets(),next=JSON.stringify(latest.map(t=>[t.key,t.kind,t.position,t.text]));
    // Preserve edits and checkboxes while rerendering the board on a commit.
    const changed=next!==signature;
    if(changed){
      const oldKeys=new Set(source.map(t=>t.key));
      chosen=new Set(latest.filter(t=>!oldKeys.has(t.key)||chosen.has(t.key)).map(t=>t.key));
    }
    source=latest;element.hidden=!source.length;
    if(changed){
      list.replaceChildren(...source.map(t=>{
        const row=tag('label','gs-check'),checkbox=tag('input');
        checkbox.type='checkbox';checkbox.checked=chosen.has(t.key);checkbox.dataset.typographyKey=t.key;
        checkbox.onchange=()=>{if(checkbox.checked)chosen.add(t.key);else chosen.delete(t.key);sync();};
        const name=tag('span','gs-typography-kind',t.kind),value=tag('span','gs-typography-source',t.text);
        value.dataset.siteNoTranslate='';
        if(t.position){value.textContent=t.position+(t.text?' · '+t.text:'');}
        row.append(checkbox,name,value);return row;
      }));
      signature=next;
    }
    if(document.activeElement!==size)sync();
  }
  return {element,refresh,editTargets};
}
