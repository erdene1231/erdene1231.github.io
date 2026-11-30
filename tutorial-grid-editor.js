import {gridDimensions,gridKey,gridLayout,regionCells,sizeGridText,validGridFontSize,renderGridHeaders,renderGridRows,prepareGridTable,validateGridPresentation,mergeGridCells,unmergeGridCells,colorGridCells} from './tutorial-grid.js?v=145';

const stateFor=new WeakMap();
const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function gridControls(root,b,change,{locked=()=>false,validate=()=>{},typeset}={}) {
    let state=stateFor.get(b);
    if(!state){state={selected:new Set(),anchor:null,multiple:false,color:'#dbeafe',open:true};stateFor.set(b,state);}
    const group=make('details'),summary=make('summary','Нүдний текст, өнгө ба нэгтгэл');group.className='grid-controls';group.open=state.open;group.ontoggle=()=>state.open=group.open;group.append(summary);root.append(group);
    const message=make('p');message.className='grid-selection-status';message.setAttribute('role','status');
    let dimensions;
    try{dimensions=gridDimensions(b);validateGridPresentation(b);}catch(e){message.textContent=e.message;group.append(message);return;}
    const {rows,cols}=dimensions,layout=gridLayout(b),selection=()=>[...state.selected].map(k=>k.split(':').map(Number));
    // A stale selection is UI state only, never silently applied to resized content.
    for(const key of state.selected){const[r,c]=key.split(':').map(Number);if(r>=rows||c>=cols)state.selected.delete(key);}
    const hint=make('p','Нүд дээр дарж сонгоно. Shift-ээр хүрээ, Ctrl/⌘ эсвэл «Олон нүд» горимоор нэмнэ. Сумтай товчоор шилжинэ. Нэгтгэхэд текст устахгүй; ялгаатай текстүүд хамт харагдана. Нэгтгэсэн бүс зүүн дээд нүдний өнгөөр харагдана.');hint.className='muted';group.append(hint);
    if(b.type==='table')group.append(make('small','Гарчгийн нүдийг сонгож үсгийн хэмжээг нь өөрчилж болно. Өнгө ба нэгтгэл зөвхөн өгөгдлийн нүдэнд үйлчилнэ.'));
    const actions=make('div');actions.className='grid-actions';group.append(actions);
    const btn=(label,fn)=>{const e=make('button',label);e.type='button';e.onclick=()=>{if(!locked())fn();};return e;};
    const run=operation=>{try{const next=operation();change(()=>{if(next===undefined)delete b.gridPresentation;else b.gridPresentation=next;},b,true);}catch(e){message.textContent=e.message;}};
    const multiple=btn('Олон нүд',()=>{state.multiple=!state.multiple;multiple.setAttribute('aria-pressed',String(state.multiple));});multiple.setAttribute('aria-pressed',String(state.multiple));
    const clear=btn('Сонголт цэвэрлэх',()=>{state.selected.clear();state.anchor=null;update();});
    const merge=btn('Нүд нэгтгэх',()=>run(()=>mergeGridCells(b,selection()))),unmerge=btn('Нэгтгэл салгах',()=>run(()=>unmergeGridCells(b,selection())));
    actions.append(multiple,clear,merge,unmerge);
    const colors=make('div');colors.className='grid-colors';group.append(colors);
    const label=make('label','Нүдний өнгө'),picker=make('input');picker.type='color';picker.value=state.color;picker.setAttribute('aria-label','Нүдний өнгө');picker.oninput=()=>state.color=picker.value;label.append(picker);colors.append(label);
    const apply=btn('Өнгө өгөх',()=>run(()=>colorGridCells(b,selection(),state.color))),reset=btn('Өнгө арилгах',()=>run(()=>colorGridCells(b,selection(),undefined)));colors.append(apply,reset);
    const palette=make('div');palette.className='grid-palette';colors.append(palette);const swatches=[];
    for(const[name,color]of[['Хөх','#dbeafe'],['Ногоон','#dcfce7'],['Шар','#fef3c7'],['Ягаан','#fce7f3'],['Нил','#e0e7ff'],['Саарал','#e5e7eb']]){const e=btn(name,()=>{state.color=color;run(()=>colorGridCells(b,selection(),color));});e.setAttribute('aria-label',name+' өнгө өгөх');e.style.backgroundColor=color;e.style.color='#000000';palette.append(e);swatches.push(e);}
    const typography=make('div');typography.className='grid-typography';group.append(typography);
    const fontLabel=make('label','Үсгийн хэмжээ (px)'),font=make('input');font.type='number';font.min=8;font.max=96;font.step='any';fontLabel.append(font);
    const targetLabel=make('label','Нэгтгэсэн нүдний текст'),target=make('select');target.setAttribute('aria-label','Нэгтгэсэн нүдний текст');targetLabel.append(target);
    const targets=()=>target.value? [target.value.split(':').map(Number)] : selection();
    const applySize=btn('Хэмжээ өгөх',()=>run(()=>sizeGridText(b,targets(),font.valueAsNumber)));
    const resetSize=btn('Үндсэн хэмжээнд буцаах',()=>run(()=>sizeGridText(b,targets(),undefined)));
    typography.append(targetLabel,fontLabel,applySize,resetSize);
    target.onchange=()=>{state.target=target.value;showSizes();};
    font.oninput=()=>disabled(applySize,!targets().length||!validGridFontSize(font.valueAsNumber));
    font.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(!applySize.disabled)applySize.click();}};
    function showSizes(){
        const sizes=new Set(targets().map(([r,c])=>layout.fontSizes.get(gridKey(r,c))));
        font.value=sizes.size===1?([...sizes][0]??''):'';
        font.placeholder=sizes.size>1?'Холимог':'Үндсэн';
        disabled(font,!sizes.size);font.oninput();
        disabled(resetSize,![...sizes].some(v=>v!==undefined));
    }
    const wrap=make('div'),table=make('table'),tbody=make('tbody');wrap.className='grid-editor-scroll';table.className='grid-editor-preview';table.style.width=(cols*48)+'px';table.style.tableLayout='fixed';prepareGridTable(table,b,{fixed:true});
    const buttons=[];
    if(b.type==='table'){const thead=make('thead');buttons.push(...renderGridHeaders(thead,b,{editor:true,onCell:select}));table.append(thead);}
    table.append(tbody);wrap.append(table);group.append(wrap,message);
    buttons.push(...renderGridRows(tbody,b,{editor:true,onCell:select}));
    // Share the reader's safe, serialized MathJax runtime. Only attached, current previews typeset.
    if(typeset && /[$\\]/.test(table.textContent))setTimeout(()=>{
        if(table.isConnected)void typeset([table],undefined,()=>table.isConnected).catch(()=>{/* Keep editable TeX visible offline. */});
    },120);
    function disabled(e,value){e.disabled=locked()||value;e.dataset.boundaryDisabled=String(value);}
    function update(){
        for(const e of group.querySelectorAll('button,input'))e.disabled=locked();
        for(const{button,region}of buttons){const active=regionCells(region).every(c=>state.selected.has(gridKey(...c)));button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));}
        const count=state.selected.size,hasHeaders=selection().some(([r])=>r===-1);
        // An entire merged cell is the default target. Its individual source strings
        // can still be formatted without unmerging or overwriting the other sizes.
        const individual=selection().filter(([r,c])=>layout.regions.has(gridKey(r,c)));
        const all=make('option','Сонгосон бүх нүд');all.value='';target.replaceChildren(all);
        for(const [r,c] of individual){const o=make('option',(r+1)+':'+(c+1)+' '+b.rows[r][c].slice(0,60));o.value=gridKey(r,c);o.dataset.siteNoTranslate='';target.append(o);}
        if(individual.some(p=>gridKey(...p)===state.target))target.value=state.target;else state.target='';
        targetLabel.hidden=!individual.length;disabled(target,!individual.length);showSizes();
        message.textContent=count?count+' нүд сонгосон. Нэгтгэх сонголт тэгш өнцөгт байна.':'Засах нүднүүдээ сонгоно уу.';
        disabled(clear,!count);for(const e of[apply,reset,...swatches])disabled(e,!count||hasHeaders);disabled(merge,count<2||hasHeaders);disabled(unmerge,hasHeaders||![...state.selected].some(k=>layout.regions.has(k)));
    }
    function select(m,e){
        if(locked())return;
        state.target='';const cells=regionCells(m);
        if(e.shiftKey&&state.anchor){const a=state.anchor;const loR=Math.min(a.row,m.row),hiR=Math.max(a.row+a.rowSpan,m.row+m.rowSpan),loC=Math.min(a.col,m.col),hiC=Math.max(a.col+a.colSpan,m.col+m.colSpan);state.selected.clear();for(let r=loR;r<hiR;r++)for(let c=loC;c<hiC;c++){const covered=layout.regions.get(gridKey(r,c))||{row:r,col:c,rowSpan:1,colSpan:1};for(const cell of regionCells(covered))state.selected.add(gridKey(...cell));}}
        else if(state.multiple||e.ctrlKey||e.metaKey){const all=cells.every(c=>state.selected.has(gridKey(...c)));for(const c of cells){if(all)state.selected.delete(gridKey(...c));else state.selected.add(gridKey(...c));}state.anchor=m;}
        else{state.selected=new Set(cells.map(c=>gridKey(...c)));state.anchor=m;}
        update();
    }
    for(const{button,region:m}of buttons)button.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)||locked())return;e.preventDefault();let r=m.row,c=m.col;
        if(e.key==='ArrowLeft')c--;if(e.key==='ArrowRight')c+=m.colSpan;if(e.key==='ArrowUp')r--;if(e.key==='ArrowDown')r+=m.rowSpan;
        if(r<(b.type==='table'?-1:0)||r>=rows||c<0||c>=cols)return;const region=layout.regions.get(gridKey(r,c))||{row:r,col:c,rowSpan:1,colSpan:1};const next=buttons.find(x=>x.region.row===region.row&&x.region.col===region.col);next?.button.focus();if(e.shiftKey)select(region,e);
    };
    const files=make('div');files.className='grid-files';group.append(files);
    const importer=make('input');importer.type='file';importer.accept='.json,application/json';importer.setAttribute('aria-label','Нүдтэй хүснэгтийн JSON оруулах');
    importer.onchange=async()=>{try{const file=importer.files?.[0];if(!file)return;if(file.size>1048576)throw Error('Хүснэгтийн JSON 1MB-ээс ихгүй байна.');const value=JSON.parse(await file.text());if(locked()||!importer.isConnected)return;
        if(value.type!==b.type||(b.type==='diagram'&&!['array','dp'].includes(value.kind)))throw Error('Ижил төрлийн хүснэгт эсвэл array/DP JSON сонгоно уу.');validate(value);gridDimensions(value);validateGridPresentation(value);
        state.selected.clear();state.anchor=null;change(()=>{const key=b.key;for(const k of Object.keys(b))delete b[k];for(const k of Object.keys(value))Object.defineProperty(b,k,{value:value[k],writable:true,enumerable:true,configurable:true});if(key!==undefined)b.key=key;},importer,true);
    }catch(e){message.textContent=e instanceof SyntaxError?'JSON файлын бүтэц буруу.':e.message;}};
    const importLabel=make('label','Хүснэгтийн JSON оруулах');importLabel.append(importer);files.append(importLabel,btn('Хүснэгтийн JSON татах',()=>{try{validate(b);validateGridPresentation(b);const content=JSON.stringify(b,null,2);if(new Blob([content]).size>1048576)throw Error('Хүснэгтийн JSON 1MB-ээс ихгүй байна.');const url=URL.createObjectURL(new Blob([content],{type:'application/json'})),a=make('a');a.href=url;a.download='grid.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){message.textContent=e.message;}}));
    update();
}
