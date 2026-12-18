import {siteText} from './site-i18n.js?v=165';
import {propertyIcon} from './graph-studio-property-icons.js?v=1';
// Selected graph objects can expose more than one string (vertex value and
// note, for example). Typography selection is separate from object geometry.
export const typographySize=t=>t.mapField?t.item[t.mapField]?.[t.field]:t.item[t.field];
export const effectiveTypographySize=t=>typographySize(t)??t.autoSize;
export function fontSizeDisplay(sizes){
  const first=sizes[0];
  const mixed=sizes.some(size=>size!==first&&!(Number.isFinite(first)&&Number.isFinite(size)&&Math.abs(size-first)<1e-9));
  // Round the display only, after testing whether the actual sizes agree.
  return {mixed,value:!mixed&&Number.isFinite(first)?String(Math.round((first+Number.EPSILON)*10)/10):''};
}
export function showFontSize(input,sizes){
  const {mixed,value}=fontSizeDisplay(sizes);
  input.value=value;input.placeholder=mixed?siteText('Холимог','Mixed'):'';
  if(mixed)input.setAttribute('aria-description',siteText('Сонгосон бичвэрийн хэмжээнүүд ялгаатай байна','Selected texts have different font sizes'));
  else input.removeAttribute('aria-description');
  input.dispatchEvent(new Event('studio-size-sync'));
}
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

let checkboxLabelId=0;

export function createTypographyControls({tag,button,targets,apply,editText,editTexts,previewSize,cancelEdit}){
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
  const perText=tag('details','gs-typography-individual gs-per-target');
  perText.append(tag('summary','',siteText('Бичвэр тус бүрийг засах','Edit individual text')));
  const flowMore=button('',()=>setFlowExpanded(!flowExpanded));
  flowMore.className='gs-flow-more';flowMore.hidden=true;
  function setFlowExpanded(on){
    flowExpanded=on;flowMore.setAttribute('aria-expanded',String(on));
    flowMore.textContent=on?siteText('Бичвэрүүдийг хураах','Show fewer texts'):siteText('Бусад бичвэрийг харах','Show remaining texts');
    list.toggleAttribute('data-flow-expanded',on);
  }
  body.append(perText,flowMore);
  let flowExpanded=false;
  element.hidden=true;element.open=true;
  let source=[],signature='',sharedSize=false,chosen=new Set(),rows=new Map();
  const current=key=>source.find(t=>t.key===key);
  function marked(){return source.filter(t=>chosen.has(t.key));}
  function sync(){
    const sizes=marked().map(effectiveTypographySize);
    size.disabled=reset.disabled=!sizes.length;
    showFontSize(size,sizes);
    const visibleText=source;
    selectAll.disabled=!!visibleText.length&&sizes.length===visibleText.length;
    selectNone.disabled=!sizes.length;
    const picked=visibleText.filter(t=>chosen.has(t.key));
    count.textContent=siteText(picked.length+' / '+visibleText.length+' бичвэр сонгосон',picked.length+' / '+visibleText.length+' texts selected');
  }
  function choose(predicate){
    chosen=new Set(source.filter(predicate).map(t=>t.key));
    for(const {checkbox} of rows.values())checkbox.checked=chosen.has(checkbox.dataset.typographyKey);
    sync();
  }
  function mark(on){choose(()=>on);}
  function change(value,items=marked()){
    items=items.filter(t=>typographySize(t)!==value);
    if(items.length)apply(items,value);
    else sync();
  }
  const sizeInput=()=>{const input=tag('input');input.type='number';input.min='8';input.max='96';input.step='any';return input;};
  const blurOnEnter=input=>input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&input.tagName!=='TEXTAREA'){e.preventDefault();input.blur();}};
  size.oninput=()=>previewSize(marked(),size.value!==''&&size.checkValidity()?size.valueAsNumber:null);
  size.onblur=()=>{previewSize([],null);sync();};
  size.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.isComposing){e.stopPropagation();e.preventDefault();sync();previewSize([],null);}
  });
  size.onchange=()=>{
    if(size.value!==''&&size.checkValidity())change(size.valueAsNumber);
  };
  blurOnEnter(size);
  function fill(t,row){
    if(row.size&&document.activeElement!==row.size)showFontSize(row.size,[effectiveTypographySize(t)]);
    if(row.text&&document.activeElement!==row.text&&row.text.value!==t.text)row.text.value=t.text;
    if(row.preview)row.preview.textContent=t.position?t.position+(t.text?' · '+t.text:''):t.text;
    const description=t.text?'· '+t.text:'';
    if(row.description.textContent!==description)row.description.textContent=description;
  }
  // Keep both vertex text fields mounted
  // while typing, even when a canvas repaint refreshes their backing objects.
  let vertexKey='',vertexSync;
  function vertexFields(items){
    const key=JSON.stringify(items.map(t=>t.key));
    if(vertexKey!==key){
      vertexKey=key;signature='';rows=new Map();chosen=new Set(items.filter(t=>t.textField==='label').map(t=>t.key));
      const fields=tag('div','gs-properties-body gs-vertex-fields'),syncs=[];
      (element.querySelector('.gs-vertex-fields')??body).replaceWith(fields);
      for(const field of ['label','annotation']){
        const labelField=field==='label',targets=()=>source.filter(t=>t.textField===field);
        const title=labelField?siteText('Оройн нэр','Vertex label'):siteText('Оройн тайлбар','Vertex annotation');
        const sizeTitle=labelField?siteText('Оройн нэрийн хэмжээ (px)','Vertex label size (px)'):siteText('Оройн тайлбарын хэмжээ (px)','Vertex annotation size (px)');
        const section=tag('section','gs-vertex-field'),heading=tag('div','gs-vertex-heading');
        section.dataset.vertexField=field;
        const auto=button(siteText('Автомат','Auto'),()=>change(undefined,targets()));
        auto.setAttribute('aria-label',title+siteText(' · автомат хэмжээ',' · automatic size'));
        heading.append(tag('strong','',title),auto);section.append(heading);
        const texts=tag('div','gs-vertex-texts'),many=targets().length>1;
        const groups=many&&!labelField?[targets()]:targets().map(t=>[t]);
        for(const group of groups){
          const first=group[0],all=group.length>1,input=tag('input','gs-typography-text');
          input.type='text';input.maxLength=first.maxLength*2;
          input.dataset.typographyText=first.key;
          const id=many&&labelField?first.object.id:'';
          input.setAttribute('aria-label',id?title+' · '+id:title);
          if(id){
            const row=tag('label','gs-vertex-text-row');
            row.append(tag('span','gs-muted',id),input);texts.append(row);
          }else texts.append(input);
          for(const t of group)rows.set(t.key,{text:input});
          const update=()=>{
            if(!input.isConnected)return;
            if(all)editTexts(targets(),input.value,input);
            else editText(current(first.key),input.value);
          };
          input.oninput=e=>{if(!e.isComposing&&!all)update();};
          input.oncompositionend=()=>{if(!all)update();};
          input.onchange=()=>{if(all)update();};
          input.onblur=()=>{
            if(input.validity.customError){error.hidden=true;cancelEdit(input);input.setCustomValidity('');input.removeAttribute('aria-invalid');}
            if(input.isConnected)vertexSync?.();
          };
          input.onkeydown=e=>{
            if(e.isComposing)return;
            if(e.key==='Escape'){
              e.stopPropagation();e.preventDefault();
              input.value=all?input.defaultValue:current(first.key).text;
              input.setCustomValidity('');input.removeAttribute('aria-invalid');error.hidden=true;cancelEdit(input);input.blur();
            }else if(e.key==='Enter')input.blur();
          };
          syncs.push(()=>{
            if(document.activeElement===input)return;
            const values=new Set((all?targets():[current(first.key)]).map(t=>t.text));
            input.placeholder=values.size>1?siteText('Холимог','Mixed'):'';
            input.defaultValue=input.value=values.size===1?[...values][0]:'';
          });
        }
        const sizing=tag('div','gs-typography-sizing'),holder=tag('label','gs-field'),number=sizeInput();
        number.dataset.typographyBulkSize=field;number.dataset.vertexSize=field;
        number.setAttribute('aria-label',sizeTitle);holder.append(number);
        sizing.append(tag('span','gs-muted',sizeTitle),holder);
        const error=tag('small','gs-vertex-error');error.setAttribute('role','alert');error.hidden=true;
        section.append(texts,error,sizing);fields.append(section);
        const syncSize=()=>showFontSize(number,targets().map(effectiveTypographySize));
        syncs.push(()=>{if(document.activeElement!==number)syncSize();});
        number.oninput=()=>previewSize(targets(),number.value&&number.checkValidity()?number.valueAsNumber:null);
        number.onchange=()=>{if(number.value&&number.checkValidity())change(number.valueAsNumber,targets());};
        number.onblur=()=>{previewSize([],null);syncSize();};
        number.onkeydown=e=>{
          if(e.isComposing)return;
          if(e.key==='Enter')number.blur();
          if(e.key==='Escape'){e.stopPropagation();e.preventDefault();syncSize();previewSize([],null);}
        };
      }
      vertexSync=()=>syncs.forEach(fn=>fn());
    }
    vertexSync();
  }
  function refresh(){
    const candidates=targets(true);
    const vertices=candidates.length>0&&candidates.every(t=>t.object.type==='node');
    element.toggleAttribute('data-multi-vertices',vertices&&candidates.length>2);
    if(vertices){
      source=candidates;element.hidden=false;
      element.removeAttribute('data-chart-text');element.removeAttribute('data-shape-text-set');
      element.removeAttribute('data-compact-graph');
      summary.textContent=siteText('Бичвэр','Text');
      vertexFields(candidates);return;
    }
    if(vertexKey){
      element.querySelector('.gs-vertex-fields').replaceWith(body);
      vertexKey='';vertexSync=null;source=[];rows.clear();
    }
    const latest=targets();sharedSize=useSharedSize(latest);
    const shapesOnly=(!!element.closest('[data-flow-selection]')||latest.filter(t=>t.object?.type==='shape'&&['text','rect'].includes(t.item?.type)).length>1)&&latest.length>0&&latest.every(t=>t.object?.type==='connector'||t.object?.type==='shape'&&['text','rect'].includes(t.item?.type));
    element.toggleAttribute('data-shape-text-set',shapesOnly);
    flowMore.hidden=!shapesOnly||latest.length<=3;
    const singleType=latest.length===1?latest[0].item?.type:null;
    summary.textContent=singleType==='text'?siteText('Бичвэр','Text'):singleType==='rect'?siteText('Дүрсний текст','Shape text'):shapesOnly?siteText('Дүрсний бичвэрүүд','Shape texts'):siteText('Бичвэр ба хэмжээ','Text and size');
    const chart=latest.length>0&&latest.every(t=>['bar','pie'].includes(t.item?.type));
    element.toggleAttribute('data-chart-text',chart);
    perText.hidden=!chart;
    if(chart){if(list.parentNode!==perText)perText.append(list,tips);if(chart&&perText.parentNode!==body)body.append(perText);}
    else if(list.parentNode!==body||!element.isConnected||!tips.isConnected){
      sizing.before(list,flowMore);body.append(perText,sizesPanel,tips);
    }

    const compactGraph=!sharedSize&&latest.length>0&&latest.every(t=>['edge','node'].includes(t.object?.type));
    sizesPanel.hidden=!compactGraph;element.toggleAttribute('data-compact-graph',compactGraph);
    const next=JSON.stringify([sharedSize,!!shapesOnly,...latest.map(t=>[t.key,t.kind,t.position,t.editLabel,!!t.textField])]);
    // Preserve edits, focus and checkboxes while rerendering the board on a commit.
    const changed=next!==signature;
    if(changed){
      const oldKeys=new Set(source.map(t=>t.key));
      chosen=new Set(latest.filter(t=>{
        return oldKeys.has(t.key)?chosen.has(t.key):true;
      }).map(t=>t.key));
    }
    source=latest;element.hidden=!source.length;
    if(changed){
      setFlowExpanded(false);
      rows=new Map();individual.replaceChildren();
      list.replaceChildren(...source.map(t=>{
        const row=tag('div','gs-typography-row'),check=tag('label','gs-check'),checkbox=tag('input');
        checkbox.type='checkbox';checkbox.checked=chosen.has(t.key);checkbox.dataset.typographyKey=t.key;
        checkbox.onchange=()=>{if(checkbox.checked)chosen.add(t.key);else chosen.delete(t.key);sync();};
        const kind=tag('span','gs-typography-kind'),caption=tag('span','',t.kind),description=tag('span');
        const id='gs-typography-label-'+(++checkboxLabelId);
        kind.id=id;description.id=id+'-text';description.hidden=true;description.dataset.siteNoTranslate='';
        kind.append(caption);
        if(t.position){
          const position=tag('span','',' '+t.position);position.dataset.siteNoTranslate='';kind.append(position);
        }
        checkbox.setAttribute('aria-labelledby',kind.id+' '+description.id);
        check.append(checkbox,kind,description);
        const parts={checkbox,description};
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
        return row;
      }));
      signature=next;
    }else for(const t of source)fill(t,rows.get(t.key));
    if(compactGraph)summary.textContent=siteText('Ирмэгийн жин','Edge weight');
    if(document.activeElement!==size)sync();
  }
  return {element,refresh,checked:()=>new Set(chosen),
    moveAdvanced(parent){parent.append(sizesPanel,tips);},
    canvasPick(key,previous,toggle=false){
      if(vertexKey){chosen=new Set(toggle?previous:[]);chosen.add(key);element.open=true;return;}
      if(!source.some(t=>t.key===key))return;
      const next=new Set(toggle?previous:[]);
      if(toggle&&next.has(key))next.delete(key);else next.add(key);
      choose(t=>next.has(t.key));element.open=true;
    },focusText(key){const input=rows.get(key)?.text;if(input){element.open=true;if(element.hasAttribute('data-shape-text-set')&&[...rows.keys()].indexOf(key)>=3)setFlowExpanded(true);input.focus();input.select();}}};
}
