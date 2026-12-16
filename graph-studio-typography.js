import {siteText} from './site-i18n.js?v=165';
import {propertyIcon} from './graph-studio-property-icons.js?v=1';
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
export function setTypographyText(target,value){
  if(typeof value!=='string'||[...value].length>(target.maxLength??100)||target.required&&!value.trim())return false;
  if(target.textField==='cell'){const [r,c]=target.textIndex;target.item.rows[r][c]=value;}
  else if(target.textField==='column')target.item.colLabels[target.textIndex]=value;
  else if(target.textField==='valueText'||target.textField==='annotation'){
    const formatted=value.trim();if(formatted)target.item[target.textField]=formatted;else delete target.item[target.textField];
  }else target.item[target.textField]=value;
  return true;
}
// Edges and vertices keep editable text rows, but expose one sizing control
// for the selected objects, regardless of how many text rows are checked.
function useSharedSize(items){
  return items.every(t=>t.object?.type==='edge'||t.object?.type==='node')&&
    new Set(items.map(t=>t.object.type+':'+(t.object.id??t.object.i))).size>1;
}


export function createTypographyControls({tag,button,targets,apply,editText,editTexts,previewSize,showWeight,cancelEdit}){
  const element=tag('details','gs-properties gs-typography');
  const summary=tag('summary','','Бичвэр ба хэмжээ');summary.dataset.siteNoTranslate='';
  const body=tag('div','gs-properties-body');
  const list=tag('div','gs-typography-list');
  list.setAttribute('role','group');list.setAttribute('aria-label','Хэмжээг нь өөрчлөх бичвэрүүд');
  const actions=tag('div','gs-tools gs-typography-actions');
  const sizeTitle='Сонгосон бичвэрийн хэмжээ (px)';
  const label=tag('label','gs-field'),count=tag('small','gs-muted');
  count.setAttribute('aria-live','polite');
  const sizesPanel=tag('details','gs-typography-individual');
  sizesPanel.append(tag('summary','',siteText('Бичвэр тус бүрийн хэмжээ','Individual text sizes')));
  const individual=tag('div','gs-typography-individual-fields');sizesPanel.append(individual);
  const size=tag('input');
  size.type='number';size.min='8';size.max='96';size.step='any';size.dataset.typographyBulkSize='';
  size.setAttribute('aria-label',sizeTitle);label.append(size);
  const sizing=tag('div','gs-typography-sizing');
  sizing.append(tag('span','gs-muted',sizeTitle),label);
  const selectAll=button('Бүх бичвэрийг сонгох',()=>mark(true));
  const selectNone=button('Бичвэрийн сонголтыг арилгах',()=>mark(false));
  const reset=button('Автомат хэмжээнд буцаах',()=>change(undefined));
  actions.append(propertyIcon(selectAll,'all'),propertyIcon(selectNone,'clear'),propertyIcon(reset,'reset'));
  const tips=tag('details','gs-typography-tips');tips.append(tag('summary','',siteText('Тусламж ба товчлол','Help and shortcuts')),tag('small','gs-muted','Shift + бичвэр дээр дарах: олон бичвэр сонгоно. Давхар дарах: шууд засна. Томьёо: $...$.'));
  const selection=tag('div','gs-typography-selection');selection.append(actions,count);
  body.append(list,sizing,selection,sizesPanel,tips);element.append(summary,body);
  const bulk=tag('div','gs-vertex-bulk-text'),bulkLabel=tag('label','gs-check'),bulkCheck=tag('input');
  const bulkText=tag('input','gs-typography-text'),noteInput=tag('input','gs-typography-text');
  bulkCheck.type='checkbox';bulkText.type=noteInput.type='text';bulkText.maxLength=1000;noteInput.maxLength=200;
  bulkText.setAttribute('aria-label','Оройн утга');bulkText.dataset.bulkVertexLabel='';
  bulkLabel.append(bulkCheck,tag('span','',siteText('Оройн утга','Vertex label')));
  bulk.append(bulkLabel,bulkText);body.prepend(bulk);
  const noteField=tag('label','gs-vertex-note'),noteSwitch=tag('input');
  noteSwitch.type='checkbox';noteSwitch.setAttribute('role','switch');noteSwitch.dataset.bulkVertexNotes='';
  noteInput.setAttribute('aria-label','Оройн тайлбар');
  noteField.append(tag('span','',siteText('Оройн тайлбар','Vertex note')),noteSwitch);
  const notes=tag('div','gs-vertex-notes');notes.append(noteField,noteInput);
  const perText=tag('details','gs-typography-individual gs-per-target');
  perText.append(tag('summary','',siteText('Бичвэр тус бүрийг засах','Edit individual text')));
  const flowMore=button('',()=>setFlowExpanded(!flowExpanded));
  flowMore.className='gs-flow-more';flowMore.hidden=true;
  function setFlowExpanded(on){
    flowExpanded=on;flowMore.setAttribute('aria-expanded',String(on));
    flowMore.textContent=on?siteText('Бичвэрүүдийг хураах','Show fewer texts'):siteText('Бусад бичвэрийг харах','Show remaining texts');
    list.toggleAttribute('data-flow-expanded',on);
  }
  body.append(notes,perText,flowMore);
  let groupedVertices=false,vertexSet='',allowNotes=false,flowExpanded=false;
  const labels=()=>source.filter(t=>t.object?.type==='node'&&t.textField==='label');
  function syncMixed(input, items){
    const distinct=new Set(items.map(t=>t.text??''));
    if(document.activeElement!==input){input.value=distinct.size===1?[...distinct][0]:'';input.placeholder=distinct.size>1?siteText('Холимог','Mixed'):'';}
    input.disabled=!items.length;
  }
  bulkCheck.onchange=()=>{
    const active=new Set(labels().map(t=>t.key));
    choose(t=>active.has(t.key)?bulkCheck.checked:chosen.has(t.key));
  };
  bulkText.onchange=()=>{if(bulkText.value!==''||!bulkText.placeholder)editTexts?.(labels().filter(t=>chosen.has(t.key)),bulkText.value,bulkText);};
  noteSwitch.onchange=()=>{allowNotes=noteSwitch.checked;sync();};
  noteInput.onchange=()=>{if(noteInput.value!==''||!noteInput.placeholder)editTexts?.(source.filter(t=>t.object?.type==='node'&&t.textField==='annotation'),noteInput.value,noteInput);};
  element.hidden=true;element.open=true;
  let source=[],signature='',sharedSize=false,chosen=new Set(),rows=new Map();
  const current=key=>source.find(t=>t.key===key);
  const available=t=>!groupedVertices||t.textField!=='annotation'||allowNotes||t.text;
  function marked(){return source.filter(t=>chosen.has(t.key)&&available(t));}
  function sync(){
    const sizes=marked().map(typographySize),distinct=new Set(sizes);
    size.disabled=reset.disabled=!sizes.length;
    size.value=distinct.size===1&&sizes[0]!==undefined?String(sizes[0]):'';
    size.placeholder=distinct.size>1?siteText('Холимог','Mixed'):'Автомат';
    if(sharedSize&&distinct.size>1)size.setAttribute('aria-description','Сонгосон бичвэрийн хэмжээнүүд ялгаатай байна');
    else size.removeAttribute('aria-description');
    size.dispatchEvent(new Event('studio-size-sync'));
    const visibleText=source.filter(available);
    selectAll.disabled=!!visibleText.length&&sizes.length===visibleText.length;
    selectNone.disabled=!sizes.length;
    const picked=visibleText.filter(t=>chosen.has(t.key));
    count.textContent=siteText(picked.length+' / '+visibleText.length+' бичвэр сонгосон',picked.length+' / '+visibleText.length+' texts selected');
    if(groupedVertices){
      const values=labels(),active=values.filter(t=>chosen.has(t.key));
      bulkCheck.checked=active.length===values.length;bulkCheck.indeterminate=active.length>0&&!bulkCheck.checked;
      syncMixed(bulkText,active);noteSwitch.checked=allowNotes;noteInput.hidden=!allowNotes;
      syncMixed(noteInput,source.filter(t=>t.textField==='annotation'));
    }
  }
  function choose(predicate){
    chosen=new Set(source.filter(predicate).map(t=>t.key));
    for(const {checkbox} of rows.values())checkbox.checked=chosen.has(checkbox.dataset.typographyKey);
    sync();
  }
  function mark(on){choose(t=>on&&available(t));}
  function editTargets(predicate){
    choose(predicate);
    if(chosen.size){element.open=true;size.focus();size.select();}
  }
  function change(value,items=marked()){
    items=items.filter(t=>typographySize(t)!==value);
    if(items.length)apply(items,value);
    else sync();
  }
  const sizeInput=()=>{const input=tag('input');input.type='number';input.min='8';input.max='96';input.step='any';input.placeholder='Автомат';return input;};
  const blurOnEnter=input=>input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&input.tagName!=='TEXTAREA'){e.preventDefault();input.blur();}};
  size.oninput=()=>previewSize(marked(),size.value!==''&&size.checkValidity()?size.valueAsNumber:null);
  size.onblur=()=>{previewSize([],null);sync();};
  size.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.isComposing){e.stopPropagation();e.preventDefault();sync();previewSize([],null);}
  });
  size.onchange=()=>{
    if(size.value!==''&&size.checkValidity())change(size.valueAsNumber);
  };
  blurOnEnter(size);blurOnEnter(bulkText);blurOnEnter(noteInput);
  function fill(t,row){
    const own=typographySize(t);
    if(row.size&&document.activeElement!==row.size){
      row.size.value=own===undefined?'':String(own);
      row.size.placeholder=t.autoSize===undefined?'Автомат':'≈ '+Math.round(t.autoSize*10)/10;
      row.size.title=t.autoSize===undefined?'Автомат':Math.round(t.autoSize*10)/10+' px';
    }
    if(row.text&&document.activeElement!==row.text&&row.text.value!==t.text)row.text.value=t.text;
    if(row.preview)row.preview.textContent=t.position?t.position+(t.text?' · '+t.text:''):t.text;
    row.checkbox.setAttribute('aria-label',t.kind+(t.position?' '+t.position:'')+(t.text?' · '+t.text:''));
  }
  function refresh(){
    const candidates=targets(true);
    const grouped=useSharedSize(candidates)&&candidates.every(t=>t.object?.type==='node');
    const setKey=grouped?candidates.filter(t=>t.textField==='label').map(t=>t.key).join('|'):'';
    if(setKey!==vertexSet){vertexSet=setKey;allowNotes=grouped&&candidates.some(t=>t.textField==='annotation'&&t.text);perText.open=false;}
    groupedVertices=grouped;
    const latest=grouped?candidates:targets();sharedSize=useSharedSize(latest);
    element.toggleAttribute('data-multi-vertices',grouped);
    const shapesOnly=(!!element.closest('[data-flow-selection]')||latest.filter(t=>t.object?.type==='shape'&&['text','rect'].includes(t.item?.type)).length>1)&&latest.length>0&&latest.every(t=>t.object?.type==='connector'||t.object?.type==='shape'&&['text','rect'].includes(t.item?.type));
    element.toggleAttribute('data-shape-text-set',shapesOnly);
    flowMore.hidden=!shapesOnly||latest.length<=3;
    const singleType=latest.length===1?latest[0].item?.type:null;
    summary.textContent=grouped||singleType==='text'?siteText('Бичвэр','Text'):singleType==='rect'?siteText('Дүрсний текст','Shape text'):shapesOnly?siteText('Дүрсний бичвэрүүд','Shape texts'):siteText('Бичвэр ба хэмжээ','Text and size');
    const chart=latest.length>0&&latest.every(t=>['bar','pie'].includes(t.item?.type));
    element.toggleAttribute('data-chart-text',chart);
    bulk.hidden=notes.hidden=!grouped;perText.hidden=!(grouped||chart);
    if(grouped||chart){if(list.parentNode!==perText)perText.append(list,tips);if(chart&&perText.parentNode!==body)body.append(perText);}
    else if(list.parentNode!==body||!element.isConnected||!tips.isConnected){
      sizing.before(list,flowMore);body.append(perText,sizesPanel,tips);
    }

    const compactGraph=!sharedSize&&latest.length>0&&latest.every(t=>['edge','node'].includes(t.object?.type));
    sizesPanel.hidden=!compactGraph;element.toggleAttribute('data-compact-graph',compactGraph);
    const soloVertex=compactGraph&&latest[0].object.type==='node';
    const next=JSON.stringify([sharedSize,!!shapesOnly,...latest.map(t=>[t.key,t.kind,t.position,t.editLabel,!!t.textField])]);
    // Preserve edits, focus and checkboxes while rerendering the board on a commit.
    const changed=next!==signature;
    if(changed){
      const oldKeys=new Set(source.map(t=>t.key));
      chosen=new Set(latest.filter(t=>{
        if(groupedVertices&&t.textField==='annotation')return false;
        return oldKeys.has(t.key)?chosen.has(t.key):!soloVertex||t.textField!=='annotation';
      }).map(t=>t.key));
    }
    source=latest;element.hidden=!source.length;
    if(changed){
      setFlowExpanded(false);
      body.querySelector('.gs-note-disclosure')?.remove();rows=new Map();individual.replaceChildren();
      list.replaceChildren(...source.map(t=>{
        const row=tag('div','gs-typography-row'),check=tag('label','gs-check'),checkbox=tag('input');
        checkbox.type='checkbox';checkbox.checked=chosen.has(t.key);checkbox.dataset.typographyKey=t.key;
        checkbox.onchange=()=>{if(checkbox.checked)chosen.add(t.key);else chosen.delete(t.key);sync();};
        check.append(checkbox,tag('span','gs-typography-kind',t.kind+(t.position?' '+t.position:'')));
        const parts={checkbox};
        if(!sharedSize){
          parts.size=sizeInput();
          parts.size.dataset.typographySize=t.key;parts.size.setAttribute('aria-label',t.item?.type==='text'?siteText('Бичгийн хэмжээ (px)','Font size (px)'):t.kind+' · үсгийн хэмжээ');
          parts.size.onchange=()=>{
            const target=current(t.key);if(!target)return;
            if(parts.size.value==='')change(undefined,[target]);
            else if(parts.size.checkValidity())change(parts.size.valueAsNumber,[target]);
          };
          blurOnEnter(parts.size);
        }else row.style.gridTemplateColumns='minmax(0,1fr)';
        if(t.textField&&editText){
          const multiline=t.item?.type==='text'&&!shapesOnly;
          parts.text=tag(multiline?'textarea':'input','gs-typography-text');
          if(!multiline)parts.text.type='text';parts.text.maxLength=2*(t.maxLength??100);
          parts.text.dataset.typographyText=t.key;parts.text.setAttribute('aria-label',t.editLabel??(t.kind+(t.position?' '+t.position:'')+' · бичвэр'));
          parts.text.onkeydown=e=>{
            if(e.isComposing)return;
            if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancelEdit(parts.text);parts.text.blur();}
            else if(e.key==='Enter'&&!multiline){e.preventDefault();parts.text.blur();}
          };
          parts.text.oninput=e=>{if(e.isComposing||!parts.text.isConnected)return;const target=current(t.key);if(target)editText(target,parts.text.value);};
          parts.text.oncompositionend=parts.text.oninput;
          // A text shape cannot be blank; leaving the field empty restores its text.
          parts.text.onchange=()=>{const target=current(t.key);if(target&&parts.text.value!==target.text)parts.text.value=target.text;};

        }else{
          parts.preview=tag('span','gs-typography-source');parts.preview.dataset.siteNoTranslate='';
        }
        row.append(check,parts.text??parts.preview);
        if(parts.size&&compactGraph){
          const one=tag('label','gs-field',t.kind);one.append(parts.size);individual.append(one);
        }else if(parts.size&&shapesOnly){
          const field=tag('label','gs-flow-row-size');field.append(parts.size);row.append(field);
        }else if(parts.size)row.append(parts.size);
        rows.set(t.key,parts);fill(t,parts);
        if(soloVertex&&t.textField==='annotation'){
          const note=tag('details','gs-note-disclosure');
          note.open=!!t.text||checkbox.checked;
          note.append(tag('summary','',siteText('Оройн тайлбар','Vertex note')),row);
          return note;
        }
        if(compactGraph&&t.object.type==='edge'){
          const visible=tag('label','gs-check gs-weight-visible'),toggle=tag('input');
          toggle.type='checkbox';toggle.checked=!t.item.hideLabel;
          toggle.onchange=()=>{if(toggle.isConnected)showWeight(t.object.i,toggle.checked);};
          visible.append(toggle,tag('span','',siteText('Жин харуулах','Show weight')));
          row.prepend(visible);check.hidden=true;
        }
        return row;
      }));
      signature=next;
      const note=list.querySelector('.gs-note-disclosure');
      if(note)selection.after(note);
    }else for(const t of source)fill(t,rows.get(t.key));
    if(compactGraph)summary.textContent=soloVertex?siteText('Бичвэр','Text'):siteText('Ирмэгийн жин','Edge weight');
    if(document.activeElement!==size)sync();
  }
  return {element,individualPanel:perText,refresh,editTargets,checked:()=>new Set(chosen),
    moveAdvanced(parent){parent.append(sizesPanel,tips);},
    canvasPick(key,previous,toggle=false){
      if(!source.some(t=>t.key===key))return;
      const next=new Set(toggle?previous:[]);
      if(toggle&&next.has(key))next.delete(key);else next.add(key);
      choose(t=>next.has(t.key));element.open=true;
    },focusText(key){const input=rows.get(key)?.text;if(input){element.open=true;const note=input.closest('.gs-note-disclosure');if(note)note.open=true;if(element.hasAttribute('data-shape-text-set')&&[...rows.keys()].indexOf(key)>=3)setFlowExpanded(true);if(groupedVertices){const outer=perText.parentElement?.closest("details");if(outer)outer.open=true;perText.open=true;}input.focus();input.select();}}};
}
