import {showFontSize} from './graph-studio-typography.js?v=219';
import {propertyIcon} from './graph-studio-property-icons.js?v=1';
// Inspector for native chart series and table data. Each gesture replaces the
// complete shape in one history entry. Ranges and focus never enter the file.
import {cellRange,rangeHighlighted,mergeRange,spanAt,sizedTable,SERIES_LIMIT,TABLE_MAX_ROWS,TABLE_MAX_COLS,CHART_TEXT_LIMIT,CELL_TEXT_LIMIT,seriesColor,tableTrackWeights,validDataShape,dataAutoFontSizes} from './graph-data-shapes.js?v=162';

import {editTableTrack,resizeTableBoundary,unmergeTableRange} from './graph-table-structure.js?v=213';
import {siteText} from './site-i18n.js?v=165';

export const dataNames={pie:'Дугуй диаграмм',bar:'Баганан диаграмм',table:'Хүснэгт'};
export const dataModes={pie:'+ Дугуй диаграмм',bar:'+ Баганан диаграмм',table:'+ Хүснэгт'};
export const dataHelp='Диаграмм эсвэл хүснэгтийн хүрээг чирж зурна. Өгөгдлийг Тохиргоонд засна.';
const columnName=c=>(c<26?'':'A')+String.fromCharCode(65+c%26);
const labelCell=(r,c)=>columnName(c)+(r+1);
let sizeId=0;

// One transient selection is shared by the canvas and its Properties editor.
export function selectTableCell(state,r,c,extend=false){
  if(state.start&&(extend||state.picking))state.end=[r,c];
  else state.start=state.end=[r,c];
  state.axisSelection=null;state.picking=false;
}
export function tableSelectionRange(shape,state){
  if(!state?.start)return null;
  const H=shape.rows.length,W=shape.rows[0].length;
  const clamp=([r,c])=>[Math.max(0,Math.min(H-1,r)),Math.max(0,Math.min(W-1,c))];
  const start=clamp(state.start),end=clamp(state.end??state.start);
  if(state.axisSelection==='row')return cellRange(shape,[start[0],0],[start[0],W-1]);
  if(state.axisSelection==='column')return cellRange(shape,[0,start[1]],[H-1,start[1]]);
  return cellRange(shape,start,end);
}

// Objects are addressed by their current shape index. Preferences belong to
// the actual series entry / cell rather than to the displayed label string.
export function dataTypographyTargets(shape,shapeIndex,frame){
  const result=[],prefix=(shapeIndex+1)+' / ',auto=frame&&['table','bar','pie'].includes(shape.type)?dataAutoFontSizes(shape,frame):null;
  if(shape.type==='table'){
    shape.colLabels?.forEach((text,c)=>result.push({key:JSON.stringify(['column',shapeIndex,c]),kind:'Баганын гарчиг',
      position:prefix+columnName(c),item:shape,mapField:'colLabelFontSizes',field:String(c),text,textField:'column',textIndex:c,autoSize:auto?.column(c),maxLength:CELL_TEXT_LIMIT}));
    shape.rows.forEach((row,r)=>row.forEach((text,c)=>{
      const [y,x]=spanAt(shape,r,c);if(y!==r||x!==c)return;
      const field=r+','+c;
      result.push({key:JSON.stringify(['cell',shapeIndex,r,c]),kind:'Нүд',position:prefix+labelCell(r,c),
        item:shape,mapField:'cellFontSizes',field,text,textField:'cell',textIndex:[r,c],autoSize:auto?.cell(r,c),maxLength:CELL_TEXT_LIMIT});
    }));
  }else if(shape.type==='pie'||shape.type==='bar'){
    shape.series.forEach((entry,i)=>{
      const position=prefix+(i+1);
      for(const [field,kind,text] of [['labelSize','Ангилал',entry.label],['valueSize','Утга',entry.valueText??String(entry.value)]])
        result.push({key:JSON.stringify(['series',shapeIndex,i,field]),kind,position,text,item:entry,field,autoSize:field==='labelSize'?auto?.label():auto?.value(i),textField:field==='labelSize'?'label':'valueText',required:field==='labelSize',maxLength:CHART_TEXT_LIMIT});
    });
  }
  return result;
}

export function dataInspector(container,{tag,button,read,replace,preview,say,minHeight=1,tableSelection,fontFrame,renderTablePresets,onTableSelection}){
  const area=tag('div','gs-data-editor');container.append(area);
  const copy=(mn,en)=>siteText(mn,en);
  const heading=(mn,en)=>tag('h4','gs-data-section-label',copy(mn,en));
  const decorativeIcon=(d,strokeWidth=1.7)=>{
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    for(const [k,v] of Object.entries({width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':strokeWidth,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
    path.setAttribute('d',d);svg.append(path);return svg;
  };
  // Preserve imported empty pies, but never turn a saveable chart into one.
  const emptiesPie=next=>next.type==='pie'&&!next.series.some(item=>item.value>0)
    &&read().series.some(item=>item.value>0);
  // Render drafts without publishing partial numbers or pushing history.
  function draft(input,candidate){
    let initial;
    input.onfocus=()=>{initial=input.value;};
    input.oninput=e=>{
      if(e.isComposing||!input.isConnected)return;
      const next=candidate(read());
      preview?.(validDataShape(next,minHeight)&&!emptiesPie(next)?next:null);
    };
    input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();input.value=initial;preview?.(null);}
      else if(e.key==='Enter')input.blur();
    };
  }
  const apply=(s,input)=>{
    if(!s||!validDataShape(s,minHeight)){say('Өгөгдөл буруу байна.');return false;}
    if(emptiesPie(s)){
      preview?.(null);
      say(copy('Дугуй диаграммд ядаж нэг эерэг утга хэрэгтэй.','A pie chart needs at least one positive value.'));
      return false;
    }
    replace(s,input);return true;
  };
  const field=(name,input,into)=>{const lab=tag('label','gs-field',name);lab.append(input);into.append(lab);return input;};
  if(read().type!=='table'){
    const draw=(focusIndex=null,action=null)=>{
      const panel=area.closest('.gs-properties-content')??area.closest('.gs-inspector'),scrollTop=panel?.scrollTop;
      const contents=document.createDocumentFragment();
      const title=heading('Диаграммын өгөгдөл','Chart data');
      title.prepend(decorativeIcon('M3 3v18h18M7 17v-4m5 4V8m5 9V5'));
      contents.append(title);
      const shape=read(),pie=shape.type==='pie';
      const legend=tag('div','gs-series-legend');
      for(const names of [['Өнгө','Color'],['Ангилал','Category'],['Утга','Value']])legend.append(tag('span','',copy(...names)));contents.append(legend);
      for(const [i,entry] of shape.series.entries()){
        const row=tag('div','gs-series-row'),color=tag('input'),name=tag('input'),value=tag('input');
        const update=(key,v,input)=>{const s=read(),entry={...s.series[i]};
          if(v===undefined)delete entry[key];else entry[key]=v;
          const next={...s,series:s.series.map((p,j)=>i===j?entry:p)};
          if(!validDataShape(next,minHeight)){say(pie?'Дугуй диаграммын утга сөрөг байж болохгүй. Нэр хоосон байж болохгүй.':'Ангиллын нэр ба тоон утга оруулна уу.');return false;}
          return apply(next,input);};
        color.type='color';color.value=entry.color;color.setAttribute('aria-label',copy('Өнгө','Color')+' '+(i+1));color.onchange=()=>update('color',color.value,color);
        // Native maxLength counts UTF-16 code units. Leave room for astral characters; the model checks actual Unicode code points.
        name.type='text';name.maxLength=2*CHART_TEXT_LIMIT;name.value=entry.label;name.setAttribute('aria-label',copy('Ангилал','Category')+' '+(i+1));
        name.onchange=()=>{if([...name.value.trim()].length>CHART_TEXT_LIMIT){say('Ангиллын нэр 96 тэмдэгтээс урт байж болохгүй.');name.value=read().series[i].label;return;}if(!update('label',name.value.trim(),name))name.value=read().series[i].label;else name.value=name.value.trim();};
        value.type='number';value.step='any';value.min=pie?0:-1e9;value.max=1e9;value.value=entry.value;value.setAttribute('aria-label',copy('Утга','Value')+' '+(i+1));
        value.onchange=()=>{if(!update('value',value.valueAsNumber,value))value.value=read().series[i].value;};
        const remove=button(copy('Ангилал хасах','Remove category'),()=>{const s=read(),next={...s,series:s.series.filter((_,j)=>j!==i)};
          if(apply(next))draw(Math.min(i,next.series.length-1));});
        remove.dataset.removeSeries='';propertyIcon(remove,'trash',copy('Ангилал хасах','Remove category')+' '+(i+1));
        remove.disabled=shape.series.length===1;
        const actions=tag('div','gs-series-actions');
        for(const [delta,symbol,title] of [[-1,'up',copy('Ангиллыг дээш зөөх','Move category up')],[1,'down',copy('Ангиллыг доош зөөх','Move category down')]]){
          const dest=i+delta;
          const move=button(title,()=>{
            const s=read(),series=s.series.slice();
            [series[i],series[dest]]=[series[dest],series[i]];
            if(apply({...s,series}))draw(dest,delta);
          });
          move.disabled=dest<0||dest>=shape.series.length;
          move.dataset.moveSeries=String(delta);propertyIcon(move,symbol,title+' '+(i+1));
          actions.append(move);
        }
        actions.append(remove);row.append(color,name,value);
        const custom=tag('input');custom.type='text';custom.maxLength=2*CHART_TEXT_LIMIT;custom.value=entry.valueText??'';
        custom.setAttribute('aria-label',copy('Утгын бичвэр','Value text')+' '+(i+1));custom.placeholder=String(entry.value);
        custom.onchange=()=>{const text=custom.value.trim();
          if([...text].length>CHART_TEXT_LIMIT){say('Утгын бичвэр 96 тэмдэгтээс урт байж болохгүй.');custom.value=read().series[i].valueText??'';return;}
          if(text!==(read().series[i].valueText??''))update('valueText',text||undefined,custom);
          custom.value=read().series[i].valueText??'';
        };
        for(const [field,control] of [['label',name],['value',value],['valueText',custom]]){
          draft(control,s=>{
            const item={...s.series[i]};
            if(field==='valueText'&&!control.value.trim())delete item.valueText;
            else item[field]=field==='value'?control.valueAsNumber:control.value.trim();
            return {...s,series:s.series.map((entry,j)=>i===j?item:entry)};
          });
        }
        value.addEventListener('change',()=>{custom.placeholder=String(read().series[i].value);});
        const lab=tag('label','gs-series-display');lab.append(tag('span','',copy('Утгын бичвэр','Value text')),custom);
        const details=tag('details','gs-series-more'),summary=tag('summary'),body=tag('div','gs-series-detail');
        summary.append(decorativeIcon('M4 12h.01M12 12h.01M20 12h.01',3));
        // A keyboard user can dismiss the current row without tabbing past it.
        details.onkeydown=e=>{if(e.key==='Escape'&&details.open){e.stopPropagation();e.preventDefault();details.open=false;summary.focus();}};
        summary.setAttribute('aria-label',siteText('Ангиллын тохиргоо','Category options')+' '+(i+1));summary.title=summary.getAttribute('aria-label');
        details.open=focusIndex===i&&action!==null;
        details.ontoggle=()=>{if(details.open&&details.isConnected)for(const other of area.querySelectorAll('.gs-series-more[open]'))if(other!==details)other.open=false;};
        custom.title=copy('Томьёог $...$ хооронд бичнэ.','Write formulas between $...$.');
        body.append(lab,actions);details.append(summary,body);row.append(details);contents.append(row);
      }
      const add=button(copy('Ангилал нэмэх','Add category'),()=>{const s=read(),count=s.series.length;
        if(apply({...s,series:[...s.series,{label:String.fromCharCode(65+count),value:1,color:seriesColor(count)}]}))draw(count);});
      add.classList.add('gs-series-add');add.disabled=shape.series.length>=SERIES_LIMIT;
      add.prepend(decorativeIcon('M12 5v14M5 12h14'));
      const hint=tag('small','gs-muted gs-series-hint');
      hint.append(tag('span','',copy('Тоон утгаар хэмжээг тооцно.','Sizes use numeric values.')),
        tag('span','',copy('Бичвэрийг мөрийн цэсээс засна.','Edit display text in the row menu.')));
      contents.append(add,hint);
      area.replaceChildren(contents);
      if(panel)panel.scrollTop=scrollTop;

      if(focusIndex!==null){
        const row=area.querySelectorAll('.gs-series-row')[focusIndex];
        const next=row.querySelector('[data-move-series="'+action+'"]:enabled')??row.querySelector('input[type=text]');
        next.focus({preventScroll:true});
      }
    };
    area.dataset.graphData='chart';draw();return;
  }
  area.dataset.graphData='table';
  const state=tableSelection??{start:null,end:null,picking:false,axisSelection:null};
  function draw(focusKey=null){
    const s=read(),H=s.rows.length,W=s.rows[0].length,highlighted=new Set(s.cellHighlights);
    const start=state.start??[0,0],primary=spanAt(s,Math.min(start[0],H-1),Math.min(start[1],W-1));
    const activeRange=tableSelectionRange(s,state),range=activeRange??primary;
    const [rr,cc,rh,cw]=range,hasRange=!!activeRange;
    const single=hasRange&&rr===primary[0]&&cc===primary[1]&&rh===primary[2]&&cw===primary[3];
    const group=tag('div','gs-data-actions gs-table-range-actions'),rangeButton=button(copy('Муж сонгох','Select range'),()=>{
      state.axisSelection=null;state.picking=!state.picking;state.end=state.start;draw('range');
    });
    function brief(btn,mn,en){
      const name=btn.textContent;btn.title=name;btn.setAttribute('aria-label',name);
      const desktop=tag('span','gs-data-short',copy(mn,en)),mobile=tag('span','gs-data-long',name);
      desktop.setAttribute('aria-hidden','true');mobile.setAttribute('aria-hidden','true');
      btn.replaceChildren(desktop,mobile);return btn;
    }
    brief(rangeButton,'Муж','Range');rangeButton.dataset.field='range';rangeButton.disabled=!hasRange;
    rangeButton.setAttribute('aria-pressed',String(state.picking||hasRange&&!single&&!state.axisSelection));group.append(rangeButton);
    const merge=button(copy('Нүд нэгтгэх','Merge cells'),()=>{const next=mergeRange(read(),range);if(apply(next)){selectTableCell(state,rr,cc);draw(labelCell(rr,cc));}});
    const split=button(copy('Нүд салгах','Unmerge cells'),()=>{
      const next=unmergeTableRange(read(),range);
      if(next&&apply(next))draw(labelCell(primary[0],primary[1]));
    });
    merge.disabled=!hasRange||!mergeRange(s,range);split.disabled=!hasRange||!unmergeTableRange(s,range);
    for(const [axis,label] of [['row','Мөр сонгох'],['column','Багана сонгох']]){
      const select=button(axis==='row'?copy(label,'Select row'):copy(label,'Select column'),()=>{
        state.axisSelection=state.axisSelection===axis?null:axis;
        state.end=state.start;state.picking=false;draw(axis);
      });
      select.setAttribute('aria-pressed',String(state.axisSelection===axis));
      select.disabled=!hasRange;select.dataset.field=axis;group.append(axis==='row'?brief(select,'Мөр','Row'):brief(select,'Багана','Column'));
    }
    const mergeActions=tag('div','gs-data-actions gs-table-merge-actions');
    mergeActions.append(brief(merge,'Нэгтгэх','Merge'),brief(split,'Салгах','Unmerge'));
    const input=tag('input');input.type='text';input.maxLength=2*CELL_TEXT_LIMIT;input.value=s.rows[primary[0]][primary[1]];
    input.setAttribute('aria-label',copy('Нүдний утга','Cell value'));input.dataset.field='value';
    input.onchange=()=>{const now=read(),[r,c]=primary;
      if([...input.value].length>CELL_TEXT_LIMIT){say('Нүдний бичвэр 160 тэмдэгтээс урт байж болохгүй.');input.value=now.rows[r][c];return;}
      const rows=now.rows.map((a,y)=>y===r?a.map((v,x)=>x===c?input.value:v):a);
      if(!apply({...now,rows},input))input.value=now.rows[r][c];};
    const cellValue=tag('div','gs-data-value gs-data-cell-value');
    if(single){
      field(copy('Нүдний утга','Cell value'),input,cellValue);
      draft(input,s=>({...s,rows:s.rows.map((row,r)=>r===rr?row.map((v,c)=>c===cc?input.value:v):row)}));
    }
    const fields=tag('div','gs-data-value gs-data-cell-format');
    const formatTitle=heading('Бичвэр ба өнгө','Text and color');
    formatTitle.prepend(decorativeIcon('M4 5h16M12 5v14m-4 0h8'));
    fields.append(formatTitle);
    // Recolor/toggle the complete selected range, including cells under merges.
    const keys=new Set(),seen=new Set();let allHigh=true;
    for(let r=rr;r<rr+rh;r++)for(let c=cc;c<cc+cw;c++){
      const [y,x,h,w]=spanAt(s,r,c),origin=y+','+x;
      if(seen.has(origin))continue;seen.add(origin);
      if(!rangeHighlighted(highlighted,y,x,h,w))allHigh=false;
      for(let i=y;i<y+h;i++)for(let j=x;j<x+w;j++)keys.add(i+','+j);
    }
    if(hasRange){
      const size=tag('input');size.type='number';size.min='8';size.max='96';size.step='any';size.dataset.tableCellFont='';
      const syncSize=table=>{
        const auto=fontFrame&&dataAutoFontSizes(table,fontFrame());
        showFontSize(size,[...seen].map(key=>table.cellFontSizes?.[key]??auto?.cell(...key.split(',').map(Number))));
      };
      syncSize(s);
      const writeSize=reset=>{
        if(!reset&&(size.value===''||!size.checkValidity()))return;
        const next={...read()},map={...next.cellFontSizes};
        for(const key of seen){if(reset)delete map[key];else map[key]=size.valueAsNumber;}
        if(Object.keys(map).length)next.cellFontSizes=map;else delete next.cellFontSizes;
        if(apply(next,size))syncSize(next);
      };
      size.onchange=()=>writeSize(false);
      const sizeRow=tag('div','gs-cell-font-row');fields.append(sizeRow);
      size.setAttribute('aria-label',siteText('Сонгосон нүдний үсгийн хэмжээ (px)','Selected cell font size (px)'));
      const sizeCaption=tag('label','gs-data-font-caption',copy('Үсгийн хэмжээ (px)','Font size (px)'));
      size.id='gs-cell-font-'+(++sizeId);sizeCaption.htmlFor=size.id;sizeRow.append(sizeCaption);
      field('',size,sizeRow);
      const alignment=tag('div','gs-data-actions gs-cell-align');
      const reset=button(siteText('Автомат хэмжээнд буцаах','Reset to auto font size'),()=>writeSize(true));sizeRow.append(propertyIcon(reset,'reset'));
      const ns='http://www.w3.org/2000/svg';
      const align=[['left','Зүүн','Left','M3 4v16m4-12h12M7 12h8m-8 4h12'],['center','Хэвтээгээр голлуулах','Center horizontally','M12 3v18M4 7h16M7 12h10M4 17h16'],['right','Баруун','Right','M21 4v16M5 8h12M9 12h8M5 16h12'],['top','Дээд','Top','M4 3h16M8 7v12m4-12v8m4-8v12'],['middle','Босоогоор голлуулах','Center vertically','M3 12h18M7 4v16m5-13v10m5-13v16'],['bottom','Доод','Bottom','M4 21h16M8 5v12m4-8v8m4-12v12']];
      const readAlign=(table,key)=>table.cellAlignments?.[key]||['center','middle'];
      for(const [value,mn,en,d] of align){
        const axis=['left','center','right'].includes(value)?0:1;
        const name=siteText(mn,en),b=button(name,()=>{
          const now=read(),next={...now},map={...next.cellAlignments};
          for(const key of seen){const pair=[...readAlign(now,key)];pair[axis]=value;if(pair[0]==='center'&&pair[1]==='middle')delete map[key];else map[key]=pair;}
          if(Object.keys(map).length)next.cellAlignments=map;else delete next.cellAlignments;
          if(apply(next))for(const control of alignment.querySelectorAll('[data-cell-align]')){
            const candidate=control.dataset.cellAlign,ix=['left','center','right'].includes(candidate)?0:1;
            control.setAttribute('aria-pressed',String([...seen].every(key=>readAlign(next,key)[ix]===candidate)));
          }
        });
        const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
        for(const [attr,v] of Object.entries({viewBox:'0 0 24 24',width:'19',height:'19',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','aria-hidden':'true'}))svg.setAttribute(attr,v);
        path.setAttribute('d',d);svg.append(path);b.replaceChildren(svg);b.title=name;b.setAttribute('aria-label',name);b.dataset.cellAlign=value;
        b.setAttribute('aria-pressed',String([...seen].every(key=>readAlign(s,key)[axis]===value)));alignment.append(b);
      }
      fields.append(alignment);
    }
    const format=tag('div','gs-data-actions gs-table-paint-actions'),swatch=tag('input');swatch.type='color';
    const cellPaint=new Set([...keys].map(key=>s.cellColors?.[key]));
    const mixedPaint=cellPaint.size>1,stored=cellPaint.size===1?[...cellPaint][0]:undefined;
    swatch.value=stored??'#b9e7de';
    const colorRow=tag('div','gs-table-color-row');
    const colorLabel=tag('div','gs-field',siteText('Нүдний өнгө','Cell color'));
    const samples=tag('div','gs-table-color-samples'),colorCode=tag('input');
    colorCode.type='text';colorCode.maxLength=7;colorCode.value=stored??'';
    colorCode.placeholder=mixedPaint?siteText('Холимог','Mixed'):siteText('Анхны','Default');
    colorCode.dataset.tableColorCode='';colorCode.setAttribute('aria-label',siteText('Нүдний өнгө HEX','Cell color HEX'));
    swatch.setAttribute('aria-label',siteText('Нүдний өнгө','Cell color'));
    if(mixedPaint)swatch.setAttribute('aria-description',siteText('Сонгосон нүднүүд өөр өнгөтэй.','Selected cells have different colors.'));
    samples.append(swatch,colorCode);colorLabel.append(samples);colorRow.append(colorLabel);
    if(hasRange)fields.append(colorRow);
    const paint=color=>{
      const next={...read()},colors={...next.cellColors};
      for(const k of keys){if(color)colors[k]=color;else delete colors[k];}
      if(Object.keys(colors).length)next.cellColors=colors;else delete next.cellColors;
      if(apply(next))draw();
    };
    swatch.onchange=()=>paint(swatch.value);
    const validColor=()=>/^#[a-f0-9]{6}$/i.test(colorCode.value.trim());
    const applyColor=button('Өнгө хэрэглэх',()=>{if(validColor())paint(colorCode.value.trim());});
    applyColor.disabled=!validColor();
    colorCode.oninput=()=>{applyColor.disabled=!validColor();};
    colorCode.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(validColor())paint(colorCode.value.trim());}};
    format.append(applyColor,button('Өнгө арилгах',()=>paint(null)));
    const highButton=button(allHigh?copy('Нүдний тодруулгыг арилгах','Remove cell highlight'):copy('Нүд тодруулах','Highlight cells'),()=>{
      const next={...read()},hi=new Set(next.cellHighlights);
      for(const k of keys){if(allHigh)hi.delete(k);else hi.add(k);}
      if(hi.size)next.cellHighlights=[...hi];else delete next.cellHighlights;
      if(apply(next))draw();
    });highButton.setAttribute('aria-pressed',String(allHigh));format.append(highButton);
    const paintSettings=tag('details','gs-properties gs-table-paint-settings');
    paintSettings.open=!!state.paintOpen;
    paintSettings.ontoggle=()=>{if(paintSettings.isConnected)state.paintOpen=paintSettings.open;};
    const paintSummary=tag('summary','gs-property-summary');
    paintSummary.append(decorativeIcon('M19 11a7 7 0 1 0-8 8h2a1 1 0 0 0 .7-1.7 1 1 0 0 1 .7-1.7h1.5c2 0 3.1-2 3.1-4.6zM8 11h.01M10 8h.01M14 8h.01M16 11h.01'),tag('span','',copy('Өнгө ба хэмжээ','Color and size')));
    format.classList.add('gs-properties-body');
    paintSettings.append(paintSummary,format);
    function allowShrink(h,w,row=null,column=null){
      const lost=read().rows.reduce((n,cells,r)=>n+cells.filter((v,c)=>v&&(r>=h||c>=w||r===row||c===column)).length,0);
      return !lost||window.confirm(siteText(lost+' нүдний өгөгдөл устах болно. Үргэлжлүүлэх үү?',lost+' populated cells will be removed. Continue?'));
    }
    const shapeActions=tag('div','gs-data-actions gs-data-size'),resize=(h,w)=>{if(!allowShrink(h,w))return;const next=sizedTable(read(),h,w);if(apply(next)){state.picking=false;draw();}};
    for(const [axis,caption,plus,minus,limit] of [
      ['row',copy('Мөр','Row'),copy('Мөр нэмэх','Add row'),copy('Сүүлийн мөр хасах','Remove last row'),TABLE_MAX_ROWS],
      ['column',copy('Багана','Column'),copy('Багана нэмэх','Add column'),copy('Сүүлийн багана хасах','Remove last column'),TABLE_MAX_COLS]
    ]){
      const row=axis==='row',count=row?H:W;
      const pair=tag('div','gs-data-track-pair');pair.setAttribute('role','group');pair.setAttribute('aria-label',caption);
      pair.append(tag('span','',caption));
      for(const [delta,title] of [[1,plus],[-1,minus]]){
        const btn=button(title,()=>resize(row?H+delta:H,row?W:W+delta));
        btn.disabled=delta===1?count===limit:count===1;
        pair.append(propertyIcon(btn,delta===1?'add':'trash'));
      }
      shapeActions.append(pair);
    }
    const trackActions=tag('div','gs-data-actions');
    for(const [axis,delta,label] of [['row',1,'Дээр нь мөр оруулах'],['row',-1,'Сонгосон мөрийг хасах'],
      ['column',1,'Зүүн талд багана оруулах'],['column',-1,'Сонгосон баганыг хасах']]){
      const row=axis==='row',size=row?H:W,index=primary[row?0:1];
      const btn=button(label,()=>{
        if(delta<0&&!allowShrink(H,W,axis==='row'?index:null,axis==='column'?index:null))return;
        const next=editTableTrack(read(),axis,index,delta);
        if(!apply(next))return;
        const [r,c]=primary;
        const active=spanAt(next,Math.min(r,next.rows.length-1),Math.min(c,next.rows[0].length-1));
        selectTableCell(state,active[0],active[1]);draw(labelCell(active[0],active[1]));
      });
      btn.disabled=!hasRange||(delta<0?size===1:size===(row?TABLE_MAX_ROWS:TABLE_MAX_COLS));
      trackActions.append(propertyIcon(btn,delta>0?'add':'trash'));
    }
    const dimensions=tag('div','gs-data-value');
    for(const [axis,title,index] of [['row','Мөрийн өндөр (%)',primary[0]],['column','Баганын өргөн (%)',primary[1]]]){
      const input=tag('input');input.type='number';input.min='0.01';input.max='100';input.step='0.01';
      input.dataset.tableTrackSize=axis;
      const refresh=()=>{
        const weights=tableTrackWeights(read(),axis),n=weights.length;
        input.value=(100*weights[index]/n).toFixed(2);input.disabled=n<2;
      };
      refresh();
      input.onchange=()=>{
        const live=read(),weights=tableTrackWeights(live,axis),n=weights.length,percent=input.valueAsNumber;
        if(Number.isFinite(percent)&&percent>0&&percent<=100&&n>1){
          const last=index===n-1,delta=percent/100-weights[index]/n;
          const next=resizeTableBoundary(live,axis,last?index:index+1,last?-delta:delta);
          if(next)apply(next,input);
        }
        refresh();
      };
      field(title,input,dimensions);
    }
    if(s.columnWidths||s.rowHeights)trackActions.append(button('Мөр болон баганыг тэнцүүлэх',()=>{
      const next={...read()};delete next.columnWidths;delete next.rowHeights;
      if(apply(next))draw();
    }));
    const status=tag('output','gs-data-range',hasRange?
      labelCell(rr,cc)+(single?'':' : '+labelCell(rr+rh-1,cc+cw-1)):
      siteText('Нүд сонгоно уу.','Select a cell.'));
    status.dataset.tableSelection='';status.dataset.siteNoTranslate='';status.setAttribute('aria-live','polite');
    const selectionHeader=tag('div','gs-data-heading');
    const title=tag('h4','',single?copy('Сонгосон нүд','Selected cell'):hasRange?copy('Сонгосон муж','Selected range'):copy('Хүснэгтийн өгөгдөл','Table data'));
    title.prepend(decorativeIcon(single?'M4 4h16v16H4zM4 10h16M10 4v16':'M3 7V3h4m10 0h4v4m0 10v4h-4M7 21H3v-4m5-8h8v6H8z'));
    const mobileName=tag('h4','gs-data-phone-name',single?copy('Нүд','Cell'):copy('Муж','Range'));
    selectionHeader.append(title,mobileName,status);
    if(hasRange&&!single){
      cellValue.classList.add('gs-data-range-note');
      cellValue.append(tag('strong','',copy(keys.size+' нүд сонгосон',keys.size+' cells selected')),
        tag('small','gs-muted',copy('Загварыг хамтад нь өөрчилнө.','Formatting applies to the selection.')));
    }
    const counts=tag('div','gs-data-value gs-data-counts');
    for(const [axis,words,current,limit] of [
      ['rows',['Мөрийн тоо','Rows'],H,TABLE_MAX_ROWS],['columns',['Баганын тоо','Columns'],W,TABLE_MAX_COLS]
    ]){
      const input=tag('input');input.type='number';input.min='1';input.max=String(limit);input.step='1';
      input.inputMode='numeric';input.value=current;input.dataset.tableCount=axis;input.dataset.field=axis;
      input.onchange=()=>{
        const count=input.valueAsNumber,live=read();
        if(!Number.isInteger(count)||count<1||count>limit){
          input.value=axis==='rows'?live.rows.length:live.rows[0].length;
          say(siteText('Тоо 1–'+limit+' хооронд бүхэл байх ёстой.','Enter a whole number from 1 to '+limit+'.'));return;
        }
        const h=axis==='rows'?count:live.rows.length,w=axis==='columns'?count:live.rows[0].length;
        if(h===live.rows.length&&w===live.rows[0].length)return;
        if(!allowShrink(h,w)){input.value=current;return;}
        const next=sizedTable(live,h,w);
        if(apply(next,input)){
          for(const key of ['start','end'])if(state[key])state[key]=[Math.min(state[key][0],h-1),Math.min(state[key][1],w-1)];
          state.picking=false;draw(document.activeElement===input?axis:null);
        }
      };
      field(siteText(...words),input,counts);
    }
    const caption=tag('div','gs-data-heading');
    caption.append(heading('Хүснэгтийн өгөгдөл','Table data'));
    const presets=renderTablePresets?tag('div','gs-table-presets'):null;
    if(presets)renderTablePresets({container:presets,shape:s,apply,refresh:draw});
    const tableControls=tag('div','gs-table-general');tableControls.append(...(!hasRange?[caption]:[]),counts,shapeActions);
    const tableSettings=tag('details','gs-properties gs-table-settings');tableSettings.dataset.tableSettings='';
    tableSettings.open=!!state.settingsOpen;
    tableSettings.ontoggle=()=>{if(tableSettings.isConnected)state.settingsOpen=tableSettings.open;};
    const tableSummary=tag('summary','gs-property-summary');
    tableSummary.append(tag('span','',siteText('Хүснэгтийн өгөгдөл','Table data')),tag('span','gs-property-count',H+' × '+W));
    tableSettings.append(tableSummary,tableControls);
    const tracks=tag('details','gs-properties gs-table-tracks');
    tracks.open=!!state.tracksOpen;
    tracks.ontoggle=()=>{if(tracks.isConnected)state.tracksOpen=tracks.open;};
    const trackTitle=tag('summary','gs-property-summary');
    trackTitle.append(tag('span','',siteText('Мөр, баганын хэмжээ','Row and column sizes')),tag('span','gs-property-count','%'));
    const trackContent=tag('div','gs-properties-body');trackContent.append(dimensions,trackActions);
    tracks.append(trackTitle,trackContent);
    const help=tag('small','gs-muted',state.picking?siteText('Мужийн нөгөө захын нүдийг сонгоно уу.','Select the other corner of the range.'):
        siteText('Самбар дээр нүд сонгоно. Муж сонгохдоо чирэх эсвэл Shift ашиглана. Хүснэгтийг дээрх бариулаар зөөнө.','Select a cell on the canvas. Drag or Shift-click to select a range. Move the table with its top handle.'));
    area.dataset.tableState=single?'cell':hasRange?'range':'table';
    const selected=tag('div','gs-data-selection');
    if(hasRange){
      if(state.picking)help.classList.add('gs-data-selection-help');
      selected.append(selectionHeader,group,...(state.picking?[help]:[]),cellValue,fields,mergeActions);
    }
    area.replaceChildren(...(hasRange?[selected,paintSettings,tracks,tableSettings]:[tableControls]),
      ...(presets?[presets]:[]),...(!hasRange?[help]:[]));
    onTableSelection?.();

    if(focusKey)area.querySelector('[data-field="'+focusKey+'"]')?.focus({preventScroll:true});
  }
  state.refresh=draw;draw();
}
