import {propertyIcon} from './graph-studio-property-icons.js?v=1';
// Inspector for native chart series and table data. Each gesture replaces the
// complete shape in one history entry. Ranges and focus never enter the file.
import {cellRange,rangeHighlighted,mergeRange,spanAt,sizedTable,SERIES_LIMIT,TABLE_MAX_ROWS,TABLE_MAX_COLS,CHART_TEXT_LIMIT,CELL_TEXT_LIMIT,seriesColor,tableTrackWeights,validDataShape} from './graph-data-shapes.js?v=157';

import {editTableTrack,resizeTableBoundary,unmergeTableRange} from './graph-table-structure.js?v=212';
import {gridTextColor} from './tutorial-grid.js?v=145';

export const dataNames={pie:'Дугуй диаграмм',bar:'Баганан диаграмм',table:'Хүснэгт'};
export const dataModes={pie:'+ Дугуй диаграмм',bar:'+ Баганан диаграмм',table:'+ Хүснэгт'};
export const dataHelp='Диаграмм эсвэл хүснэгтийн хүрээг чирж зурна. Өгөгдлийг Тохиргоонд засна.';
const columnName=c=>(c<26?'':'A')+String.fromCharCode(65+c%26);
const labelCell=(r,c)=>columnName(c)+(r+1);

// Objects are addressed by their current shape index. Preferences belong to
// the actual series entry / cell rather than to the displayed label string.
export function dataTypographyTargets(shape,shapeIndex){
  const result=[],prefix=(shapeIndex+1)+' / ';
  if(shape.type==='table'){
    shape.colLabels?.forEach((text,c)=>result.push({key:JSON.stringify(['column',shapeIndex,c]),kind:'Баганын гарчиг',
      position:prefix+columnName(c),item:shape,mapField:'colLabelFontSizes',field:String(c),text,textField:'column',textIndex:c,maxLength:CELL_TEXT_LIMIT}));
    shape.rows.forEach((row,r)=>row.forEach((text,c)=>{
      const [y,x]=spanAt(shape,r,c);if(y!==r||x!==c)return;
      const field=r+','+c;
      result.push({key:JSON.stringify(['cell',shapeIndex,r,c]),kind:'Нүд',position:prefix+labelCell(r,c),
        item:shape,mapField:'cellFontSizes',field,text,textField:'cell',textIndex:[r,c],maxLength:CELL_TEXT_LIMIT});
    }));
  }else if(shape.type==='pie'||shape.type==='bar'){
    shape.series.forEach((entry,i)=>{
      const position=prefix+(i+1);
      for(const [field,kind,text] of [['labelSize','Ангилал',entry.label],['valueSize','Утга',entry.valueText??String(entry.value)]])
        result.push({key:JSON.stringify(['series',shapeIndex,i,field]),kind,position,text,item:entry,field,textField:field==='labelSize'?'label':'valueText',required:field==='labelSize',maxLength:CHART_TEXT_LIMIT});
    });
  }
  return result;
}

export function dataInspector(container,{tag,button,read,replace,say,minHeight=1,editCellFonts}){
  const area=tag('div','gs-data-editor');container.append(area);
  const apply=(s,input)=>{
    if(!s||!validDataShape(s,minHeight)){say('Өгөгдөл буруу байна.');return false;}
    replace(s,input);return true;
  };
  const field=(name,input,into)=>{const lab=tag('label','gs-field',name);lab.append(input);into.append(lab);return input;};
  if(read().type!=='table'){
    const draw=(focusIndex=null,action=null)=>{
      const panel=area.closest('.gs-inspector'),scrollTop=panel?.scrollTop;
      const contents=document.createDocumentFragment();
      contents.append(tag('h4','','Диаграммын өгөгдөл'));
      const shape=read(),pie=shape.type==='pie';
      const heading=tag('div','gs-series-legend');
      for(const name of ['Өнгө','Ангилал','Утга'])heading.append(tag('span','',name));contents.append(heading);
      for(const [i,entry] of shape.series.entries()){
        const row=tag('div','gs-series-row'),color=tag('input'),name=tag('input'),value=tag('input');
        const update=(key,v,input)=>{const s=read(),entry={...s.series[i]};
          if(v===undefined)delete entry[key];else entry[key]=v;
          const next={...s,series:s.series.map((p,j)=>i===j?entry:p)};
          if(!validDataShape(next,minHeight)){say(pie?'Дугуй диаграммын утга сөрөг байж болохгүй, ядаж нэг нь эерэг байна. Нэр хоосон байж болохгүй.':'Ангиллын нэр ба тоон утга оруулна уу.');return false;}
          return apply(next,input);};
        color.type='color';color.value=entry.color;color.setAttribute('aria-label','Өнгө '+(i+1));color.onchange=()=>update('color',color.value,color);
        // Native maxLength counts UTF-16 code units. Leave room for astral characters; the model checks actual Unicode code points.
        name.type='text';name.maxLength=2*CHART_TEXT_LIMIT;name.value=entry.label;name.setAttribute('aria-label','Ангилал '+(i+1));
        name.onchange=()=>{if([...name.value.trim()].length>CHART_TEXT_LIMIT){say('Ангиллын нэр 96 тэмдэгтээс урт байж болохгүй.');name.value=read().series[i].label;return;}if(!update('label',name.value.trim(),name))name.value=read().series[i].label;else name.value=name.value.trim();};
        value.type='number';value.step='any';value.min=pie?0:-1e9;value.max=1e9;value.value=entry.value;value.setAttribute('aria-label','Утга '+(i+1));
        value.onchange=()=>{if(!update('value',value.valueAsNumber,value))value.value=read().series[i].value;};
        const remove=button('×',()=>{const s=read(),next={...s,series:s.series.filter((_,j)=>j!==i)};
          if(apply(next))draw(Math.min(i,next.series.length-1));});
        remove.dataset.removeSeries='';remove.title='Ангилал хасах';remove.setAttribute('aria-label','Ангилал хасах '+(i+1));
        remove.disabled=shape.series.length===1||(pie&&entry.value>0&&shape.series.filter(e=>e.value>0).length===1);
        const actions=tag('div','gs-series-actions');
        for(const [delta,symbol,title] of [[-1,'↑','Ангиллыг дээш зөөх'],[1,'↓','Ангиллыг доош зөөх']]){
          const dest=i+delta;
          const move=button(symbol,()=>{
            const s=read(),series=s.series.slice();
            [series[i],series[dest]]=[series[dest],series[i]];
            if(apply({...s,series}))draw(dest,delta);
          });
          move.disabled=dest<0||dest>=shape.series.length;
          move.dataset.moveSeries=String(delta);move.title=title;move.setAttribute('aria-label',title+' '+(i+1));
          actions.append(move);
        }
        actions.append(remove);row.append(color,name,value);
        const custom=tag('input');custom.type='text';custom.maxLength=2*CHART_TEXT_LIMIT;custom.value=entry.valueText??'';
        custom.setAttribute('aria-label','Утгын бичвэр '+(i+1));custom.placeholder=String(entry.value);
        custom.onchange=()=>{const text=custom.value.trim();
          if([...text].length>CHART_TEXT_LIMIT){say('Утгын бичвэр 96 тэмдэгтээс урт байж болохгүй.');custom.value=read().series[i].valueText??'';return;}
          if(text!==(read().series[i].valueText??''))update('valueText',text||undefined,custom);
          custom.value=read().series[i].valueText??'';
        };
        value.addEventListener('change',()=>{custom.placeholder=String(read().series[i].value);});
        const lab=tag('label','gs-series-display');lab.append(tag('span','','Утгын бичвэр'),custom);
        row.append(lab,actions);contents.append(row);
      }
      const add=button('Ангилал нэмэх',()=>{const s=read(),count=s.series.length;
        if(apply({...s,series:[...s.series,{label:String.fromCharCode(65+count),value:1,color:seriesColor(count)}]}))draw(count);});
      propertyIcon(add,'add');add.disabled=shape.series.length>=SERIES_LIMIT;contents.append(add,
        tag('small','gs-muted','Утгын бичвэрийг хоосон үлдээвэл тоог харуулна. $...$ томьёо бичиж болно. Диаграммын хэмжээ тоон утгаар хэвээр тооцогдоно.'));
      area.replaceChildren(contents);
      if(panel)panel.scrollTop=scrollTop;
      // Validity of removing a segment can change when an author types a value.
      area.onchange=()=>{const s=read(),positive=s.series.filter(e=>e.value>0).length;
        area.querySelectorAll('[data-remove-series]').forEach((b,j)=>b.disabled=s.series.length===1||(s.type==='pie'&&positive===1&&s.series[j].value>0));};
      if(focusIndex!==null){
        const row=area.querySelectorAll('.gs-series-row')[focusIndex];
        const next=row.querySelector('[data-move-series="'+action+'"]:enabled')??row.querySelector('input[type=text]');
        next.focus({preventScroll:true});
      }
    };
    draw();return;
  }
  let start=[0,0],end=[0,0],picking=false,axisSelection=null;
  function draw(focusKey=null){
    const oldScroll=area.querySelector('.gs-data-scroll')?.scrollLeft??0;
    const s=read(),H=s.rows.length,W=s.rows[0].length,highlighted=new Set(s.cellHighlights);
    for(const p of [start,end]){p[0]=Math.min(p[0],H-1);p[1]=Math.min(p[1],W-1);}
    const primary=spanAt(s,...start);
    const range=axisSelection==='row'?cellRange(s,[start[0],0],[start[0],W-1]):
      axisSelection==='column'?cellRange(s,[0,start[1]],[H-1,start[1]]):cellRange(s,start,end);
    const [rr,cc,rh,cw]=range;
    const group=tag('div','gs-data-actions'),rangeButton=button('Муж сонгох',()=>{axisSelection=null;picking=!picking;end=[...start];draw('range');});
    rangeButton.dataset.field='range';rangeButton.setAttribute('aria-pressed',String(picking));group.append(rangeButton);
    const place=(r,c,extend)=>{axisSelection=null;if(extend||picking){end=[r,c];picking=false;}else{start=[r,c];end=[r,c];}draw(labelCell(r,c));};
    const grid=tag('div','gs-data-grid'),scroll=tag('div','gs-data-scroll');scroll.append(grid);
    grid.style.setProperty('--gs-table-cols',W);
    grid.setAttribute('role','group');grid.setAttribute('aria-label','Хүснэгтийн нүд');
    for(let r=0;r<H;r++)for(let c=0;c<W;c++){
      const [y,x,h,w]=spanAt(s,r,c);if(y!==r||x!==c)continue;
      const name=labelCell(r,c),text=s.rows[r][c];
      const b=button(text||name,e=>place(r,c,e.shiftKey));b.dataset.field=name;
      const color=s.cellColors?.[r+','+c];
      if(color){b.style.backgroundColor=color;b.style.color=gridTextColor(color);}
      if(rangeHighlighted(highlighted,r,c,h,w))b.dataset.cellHighlight='';
      b.dataset.siteNoTranslate='';b.setAttribute('aria-label',name+(text?': '+text:''));b.title=b.getAttribute('aria-label');
      b.setAttribute('aria-pressed',String(r>=rr&&r<rr+rh&&c>=cc&&c<cc+cw));
      b.style.gridArea=`${r+1} / ${c+1} / span ${h} / span ${w}`;grid.append(b);
    }
    const merge=button('Нүд нэгтгэх',()=>{const next=mergeRange(read(),range);if(apply(next)){axisSelection=null;start=[rr,cc];end=[rr,cc];draw(labelCell(rr,cc));}});
    const split=button('Нүд салгах',()=>{
      const next=unmergeTableRange(read(),range);
      if(next&&apply(next))draw(labelCell(...start));
    });
    merge.disabled=!mergeRange(s,range);split.disabled=!unmergeTableRange(s,range);
    for(const [axis,label] of [['row','Мөр сонгох'],['column','Багана сонгох']]){
      const select=button(label,()=>{
        axisSelection=axisSelection===axis?null:axis;
        end=[...start];picking=false;draw(axis);
      });
      select.setAttribute('aria-pressed',String(axisSelection===axis));
      select.dataset.field=axis;group.append(select);
    }
    group.append(propertyIcon(merge,'group'),propertyIcon(split,'unlink'));
    if(editCellFonts)group.append(button('Сонгосон нүдний үсгийн хэмжээ',()=>{
      const live=read(),cells=new Set();
      for(let r=rr;r<rr+rh;r++)for(let c=cc;c<cc+cw;c++){const [y,x]=spanAt(live,r,c);cells.add(y+','+x);}
      editCellFonts(cells);
    }));
    const input=tag('input');input.type='text';input.maxLength=2*CELL_TEXT_LIMIT;input.value=s.rows[primary[0]][primary[1]];
    input.setAttribute('aria-label','Нүдний утга');input.dataset.field='value';
    input.onchange=()=>{const now=read(),[r,c]=primary;
      if([...input.value].length>CELL_TEXT_LIMIT){say('Нүдний бичвэр 160 тэмдэгтээс урт байж болохгүй.');input.value=now.rows[r][c];return;}
      const rows=now.rows.map((a,y)=>y===r?a.map((v,x)=>x===c?input.value:v):a);
      if(apply({...now,rows},input)){
        const name=labelCell(r,c),b=grid.querySelector('[data-field="'+name+'"]');
        if(b){b.textContent=input.value||name;b.setAttribute('aria-label',name+(input.value?': '+input.value:''));b.title=b.getAttribute('aria-label');}
      }else input.value=now.rows[r][c];};
    const fields=tag('div','gs-data-value');field('Нүдний утга',input,fields);
    // Recolor/toggle the complete selected range, including cells under merges.
    const keys=new Set(),seen=new Set();let allHigh=true;
    for(let r=rr;r<rr+rh;r++)for(let c=cc;c<cc+cw;c++){
      const [y,x,h,w]=spanAt(s,r,c),origin=y+','+x;
      if(seen.has(origin))continue;seen.add(origin);
      if(!rangeHighlighted(highlighted,y,x,h,w))allHigh=false;
      for(let i=y;i<y+h;i++)for(let j=x;j<x+w;j++)keys.add(i+','+j);
    }
    const format=tag('div','gs-data-actions'),swatch=tag('input');swatch.type='color';
    swatch.value=s.cellColors?.[primary.slice(0,2).join(',')]??'#b9e7de';field('Нүдний өнгө',swatch,fields);
    const paint=color=>{
      const next={...read()},colors={...next.cellColors};
      for(const k of keys){if(color)colors[k]=color;else delete colors[k];}
      if(Object.keys(colors).length)next.cellColors=colors;else delete next.cellColors;
      if(apply(next))draw();
    };
    swatch.onchange=()=>paint(swatch.value);
    format.append(button('Өнгө хэрэглэх',()=>paint(swatch.value)),button('Өнгө арилгах',()=>paint(null)));
    const highButton=button(allHigh?'Нүдний тодруулгыг арилгах':'Нүд тодруулах',()=>{
      const next={...read()},hi=new Set(next.cellHighlights);
      for(const k of keys){if(allHigh)hi.delete(k);else hi.add(k);}
      if(hi.size)next.cellHighlights=[...hi];else delete next.cellHighlights;
      if(apply(next))draw();
    });highButton.setAttribute('aria-pressed',String(allHigh));format.append(highButton);
    const header=tag('input');header.type='text';header.maxLength=2*CELL_TEXT_LIMIT;
    header.value=s.colLabels?.[primary[1]]??'';field('Баганын гарчиг',header,fields);
    header.onchange=()=>{
      const now=read(),c=primary[1];
      if([...header.value].length>CELL_TEXT_LIMIT){header.value=now.colLabels?.[c]??'';say('Нүдний бичвэр 160 тэмдэгтээс урт байж болохгүй.');return;}
      const labels=now.colLabels?.slice()??Array(W).fill('');labels[c]=header.value;
      const next={...now,colLabels:labels};
      if(!labels.some(Boolean)){delete next.colLabels;delete next.colLabelFontSizes;}
      apply(next,header);
    };
    const shapeActions=tag('div','gs-data-actions gs-data-size'),resize=(h,w)=>{const next=sizedTable(read(),h,w);if(apply(next)){picking=false;draw();}};
    for(const [label,h,w,disabled] of [['Мөр нэмэх',H+1,W,H===TABLE_MAX_ROWS],['Багана нэмэх',H,W+1,W===TABLE_MAX_COLS],['Сүүлийн мөр хасах',H-1,W,H===1],['Сүүлийн багана хасах',H,W-1,W===1]]){
      const btn=button(label,()=>resize(h,w));btn.disabled=disabled;shapeActions.append(propertyIcon(btn,h>H||w>W?'add':'trash'));
    }
    const trackActions=tag('div','gs-data-actions');
    for(const [axis,delta,label] of [['row',1,'Дээр нь мөр оруулах'],['row',-1,'Сонгосон мөрийг хасах'],
      ['column',1,'Зүүн талд багана оруулах'],['column',-1,'Сонгосон баганыг хасах']]){
      const row=axis==='row',size=row?H:W,index=primary[row?0:1];
      const btn=button(label,()=>{
        const next=editTableTrack(read(),axis,index,delta);
        if(!apply(next))return;
        const [r,c]=primary;
        const active=spanAt(next,Math.min(r,next.rows.length-1),Math.min(c,next.rows[0].length-1));
        start=active.slice(0,2);end=[...start];picking=false;axisSelection=null;draw(labelCell(...start));
      });
      btn.disabled=delta<0?size===1:size===(row?TABLE_MAX_ROWS:TABLE_MAX_COLS);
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
    const status=tag('output','gs-data-range',labelCell(rr,cc)+(rh*cw>1?' : '+labelCell(rr+rh-1,cc+cw-1):''));
    status.dataset.siteNoTranslate='';status.setAttribute('aria-live','polite');
    const caption=tag('div','gs-data-heading');
    caption.append(tag('h4','','Хүснэгтийн өгөгдөл'),tag('span','gs-data-range',H+' × '+W));
    area.replaceChildren(caption,
      tag('small','gs-muted',picking?'Мужийн нөгөө захын нүдийг сонгоно уу.':'Нэг нүд сонгоно. Муж сонгох товч эсвэл Shift ашиглан нөгөө захыг тэмдэглэнэ.'),
      scroll,status,group,fields,dimensions,format,trackActions,shapeActions);
    scroll.scrollLeft=oldScroll;
    if(focusKey)area.querySelector('[data-field="'+focusKey+'"]')?.focus({preventScroll:true});
  }
  draw();
}
