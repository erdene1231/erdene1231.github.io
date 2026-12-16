import {segmentTreeControls} from './tutorial-segment-tree-editor.js?v=128';
import {gridControls} from './tutorial-grid-editor.js?v=145';
import {validateGridPresentation,validateGridDocument} from './tutorial-grid.js?v=145';
import {graphControls} from './tutorial-graph.js?v=179';
import {openProblemSelection} from './problem-selection-dialog.js?v=176';
import {BLOCK_TYPES,TONES,createBlock,safeLink,validateExtendedBlock,validTutorialAsset} from './tutorial-blocks.js?v=168';
import {appendInline,renderExtendedBlock} from './tutorial-block-renderer.js?v=179';
import {visualDestination,restoreVisualDestination} from './tutorial-visual-stages.js?v=151';
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const iconPaths={
 bold:'M6 4h7a4 4 0 0 1 0 8H6V4zm0 8h8a4 4 0 0 1 0 8H6v-8z',
 italic:'M19 4h-9m4 16H5m11-16L8 20',
 underline:'M6 4v7a6 6 0 0 0 12 0V4M4 20h16',
 strikeThrough:'M4 12h16m-3-5c-.5-2-2.5-3-5-3-3 0-5 1.5-5 4 0 2 2 3 5 4s5 2 5 4c0 2.5-2 4-5 4-2.5 0-4.5-1-5-3',
 code:'m8 6-6 6 6 6m8-12 6 6-6 6',
 link:'M10 13a4 4 0 0 0 6 .5l4-4a4 4 0 0 0-5.7-5.7l-2 2m1.7 5.2a4 4 0 0 0-6-.5l-4 4a4 4 0 0 0 5.7 5.7l2-2',
 undo:'m9 14-5-5 5-5M4 9h11a5 5 0 0 1 0 10h-2',
 redo:'m15 14 5-5-5-5m5 5H9a5 5 0 0 0 0 10h2',
 up:'M12 20V4m-6 6 6-6 6 6',
 down:'M12 4v16m-6-6 6 6 6-6',
 duplicate:'M8 8h12v12H8zM16 4H4v12',
 remove:'M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5',
 close:'m6 6 12 12M18 6 6 18',
  focus:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
  formula:'M19 4H5l7 8-7 8h14',
  text:'M4 7V4h16v3M9 20h6M12 4v16',
  eye:'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  table:'M4 4h16v16H4zM4 9h16M4 14h16M10 4v16',
  image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 4M16 8h.01',
  info:'M12 11v5m0-9h.01M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0Z',
  bulb:'M9 18h6m-5 4h4M9 14a6 6 0 1 1 6 0v1H9z',
  warning:'M12 3 2 21h20zM12 9v5m0 3h.01',
  settings:'M4 7h16M4 17h16M8 4v6m8 4v6',
 graph:'M7 8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm10 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm-10 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm0-12v7m2-8 6 8.5'
};
// SVG 16 uses this outline set for the Graph block, not the shared editor glyphs.
const graphBlockIconPaths={
 up:'m5 12 7-7 7 7 M12 19V5',
 down:'M12 5v14 m7-7-7 7-7-7',
 duplicate:'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2ZM4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2',
 remove:'M10 11v6 M14 11v6 M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6 M3 6h18 M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
 replace:'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8 M21 3v5h-5 M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16 M8 16H3v5',
 focus:'M8 3H5a2 2 0 0 0-2 2v3 M21 8V5a2 2 0 0 0-2-2h-3 M3 16v3a2 2 0 0 0 2 2h3 M16 21h3a2 2 0 0 0 2-2v-3'
};
function graphBlockIcon(name){
 const svg=editorIcon(name==='replace'?'redo':name);
 svg.firstChild.setAttribute('d',graphBlockIconPaths[name]);return svg;
}
let nextLinkPanel=0;
function editorIcon(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,value);
 path.setAttribute('d',iconPaths[name]);svg.append(path);return svg;
}
export function attachProblemPreview(actions){
 const control=document.createElement('button');control.type='button';control.className='ps-preview-trigger tutorial-editor-action';
 const label=document.documentElement.lang==='en'?'Preview draft':'Ноорог урьдчилан харах';
 control.dataset.problemPreview=control.dataset.siteNoTranslate='';control.title=label;control.setAttribute('aria-label',label);control.setAttribute('aria-haspopup','dialog');control.append(editorIcon('eye'));actions.append(control);
}
const visualSlot='graph-studio';
const boxPresets=[['observation','Ажиглалт','Observation'],['proof','Баталгаа','Proof'],['complexity','Хугацааны үнэлгээ','Complexity'],['example','Жишээ','Example'],['mistake','Түгээмэл алдаа','Common mistake'],['important','Хэрэгжүүлэлтийн тайлбар','Implementation note']];
const englishTypes={rich:'Formatted text',heading:'Heading H1–H4',code:'Code',math:'Formula',list:'List',ordered:'Numbered list',checklist:'Checklist',table:'Table',links:'Source links',quote:'Quote',callout:'Callout',note:'Expandable note',divider:'Divider',image:'Upload image',diagram:'Diagram',problem:'Problem',tutorial:'Tutorial link',quiz:'Quiz'};
let pickerId=0;

const names={'graph-studio':'Graph Studio',p:'Текст',rich:'Formatting бүхий текст',heading:'Гарчиг H1–H4',code:'Код',math:'Томъёо',list:'Жагсаалт',ordered:'Дугаартай жагсаалт',checklist:'Checklist',table:'Хүснэгт',links:'Эх сурвалжийн холбоос',quote:'Эшлэл',callout:'Тайлбарын хайрцаг',note:'Нээж унших тайлбар',divider:'Тусгаарлагч',image:'Зураг upload',diagram:'Diagram',problem:'Бодлого',tutorial:'Хичээлийн холбоос',quiz:'Сонголтот тест'};
function inlineFromDOM(root){
 const result=[];function add(text,marks,href){if(!text)return;const previous=result[result.length-1],next={text,marks:[...new Set(marks)].sort()};if(href)next.href=href;if(previous&&JSON.stringify(previous.marks)===JSON.stringify(next.marks)&&previous.href===next.href)previous.text+=text;else result.push(next);}
 function visit(n,marks=[],href){if(n.nodeType===3){add(n.textContent,marks,href);return;}if(n.nodeType!==1)return;if(n.tagName==='BR'){add('\n',marks,href);return;}const mark={B:'bold',STRONG:'bold',I:'italic',EM:'italic',U:'underline',S:'strike',STRIKE:'strike',DEL:'strike',CODE:'code'}[n.tagName],next=mark?marks.concat(mark):marks,link=n.tagName==='A'?safeLink(n.getAttribute('href')):href;if(['DIV','P'].includes(n.tagName)&&result.length&&!result[result.length-1].text.endsWith('\n'))add('\n',marks,href);for(const child of n.childNodes)visit(child,next,link);}
 for(const n of root.childNodes)visit(n);return result.length?result:[{text:'',marks:[]}];
}
export function mountBlockEditor(root,sections,options={}){
 const compact=!!options.compact||!!root.closest('#admin-tutorials'),slotMode=compact&&!!options.openGraphLibrary;
 const t=(mn,en)=>document.documentElement.lang==='en'?en:mn;
 const isVisual=b=>b.type===visualSlot||b.studioVisual===true||!!(b.type==='diagram'&&b.lessonGrid&&b.key);
 const emptyVisual=()=>({type:visualSlot,key:crypto.randomUUID()});
 let destroyed=false,lastUndo=0,lastField=null;const undo=[],redo=[],opened=new Set(sections.slice(0,1).map((s,i)=>s.key||String(i)));let selectedRange=null,closeGraphLibrary=null,activeVisualSection=null;const uploads=new WeakMap(),stagedVisuals=options.visualStages||new Map();let richCaptures=[],openPicker=null;
 const selectionChanged=()=>richCaptures.forEach(fn=>fn());document.addEventListener('selectionchange',selectionChanged);
 const note=text=>options.message?.(text),changed=()=>{if(!destroyed)options.changed?.();};
 function remember(field,force=false){if(force||field!==lastField||Date.now()-lastUndo>1200){undo.push(structuredClone(sections));if(undo.length>25)undo.shift();redo.length=0;lastUndo=Date.now();lastField=field;}}
 function change(fn,field,paint=false){if(destroyed||options.locked?.())return;remember(field,paint);fn();changed();if(paint)render();else{root.querySelector('[data-undo]').disabled=!undo.length;root.querySelector('[data-redo]').disabled=!redo.length;}}
 function button(text,fn,cls){const b=make('button',text,cls);b.type='button';b.onclick=fn;return b;}
 function action(text,fn,icon,accessible=text){
  const b=button(text,fn);
  if(compact){b.classList.add('tutorial-editor-action');b.dataset.editorIcon=icon;b.replaceChildren(editorIcon(icon));b.title=accessible;b.setAttribute('aria-label',accessible);}
  return b;
 }
 function field(parent,label,value,onChange,{rows=3,type='text',placeholder=''}={}){const l=make('label',label),i=make(rows?'textarea':'input');if(!rows)i.type=type;i.value=value??'';i.placeholder=placeholder;i.spellcheck=false;if(rows)i.rows=rows;i.oninput=()=>change(()=>onChange(i.value),i);l.append(i);parent.append(l);return i;}
 function select(parent,label,values,value,onChange){const l=make('label',label),s=make('select');for(const entry of values){const[value,text]=Array.isArray(entry)?entry:[entry,entry],o=make('option',text);o.value=value;s.append(o);}s.value=value;s.onchange=()=>change(()=>onChange(s.value),s,true);l.append(s);parent.append(l);return s;}
 function insertAtSelection(editable,text){if(destroyed||options.locked?.())return;const selection=window.getSelection();let range=selectedRange&&editable.contains(selectedRange.commonAncestorContainer)?selectedRange:selection.rangeCount?selection.getRangeAt(0):null;if(!range||!editable.contains(range.commonAncestorContainer)){range=document.createRange();range.selectNodeContents(editable);range.collapse(false);}range.deleteContents();const textNode=document.createTextNode(text);range.insertNode(textNode);range.setStartAfter(textNode);range.collapse(true);selection.removeAllRanges();selection.addRange(range);selectedRange=range.cloneRange();editable.dispatchEvent(new Event('input',{bubbles:true}));}
 function richEditor(container,b,si,bi){
  const toolbar=make('div',undefined,'inline-toolbar'),editable=make('div',undefined,'block-rich-input');editable.contentEditable='true';editable.setAttribute('role','textbox');editable.setAttribute('aria-label','Formatting бүхий тайлбар');editable.setAttribute('aria-multiline','true');appendInline(editable,b.content||[{text:b.text||'',marks:[]}]);
  if(compact)toolbar.classList.add('tutorial-editor-rich-tools');
  const marksButtons=[];const capture=()=>{const s=window.getSelection();if(s.rangeCount&&editable.contains(s.getRangeAt(0).commonAncestorContainer)){selectedRange=s.getRangeAt(0).cloneRange();for(const [button,command] of marksButtons)button.setAttribute('aria-pressed',String(document.queryCommandState(command)));}};richCaptures.push(capture);editable.onkeyup=capture;editable.onmouseup=capture;
  editable.oninput=()=>change(()=>{if(b.type==='p')b.type='rich';b.content=inlineFromDOM(editable);delete b.text;},editable);
  function wrap(tag,href){if(destroyed||options.locked?.())return false;if(!selectedRange||!editable.contains(selectedRange.commonAncestorContainer)||selectedRange.collapsed){note('Formatting хийх текстээ эхлээд сонгоно уу.');return false;}const range=selectedRange.cloneRange(),e=make(tag);if(href){e.href=href;if(!href.startsWith('#')){e.target='_blank';e.rel='noopener noreferrer';}}e.append(range.extractContents());range.insertNode(e);range.selectNodeContents(e);if(compact)editable.focus({preventScroll:true});const s=window.getSelection();s.removeAllRanges();s.addRange(range);selectedRange=range;editable.dispatchEvent(new Event('input',{bubbles:true}));return true;}
  // Native inline commands support both selected text and typing at the caret.
  // Force semantic tags so serialization never depends on browser inline styles.
  function format(command){if(destroyed||options.locked?.())return;editable.focus({preventScroll:true});
   const selection=window.getSelection();if(selectedRange&&editable.contains(selectedRange.commonAncestorContainer)){selection.removeAllRanges();selection.addRange(selectedRange.cloneRange());}
   document.execCommand('styleWithCSS',false,false);document.execCommand(command,false);capture();
  }
  for(const[label,command,icon,key]of[['Bold','bold','B','B'],['Italic','italic','I','I'],['Underline','underline','U','U'],['Strike','strikeThrough','S','']]){const b=action(icon,()=>format(command),command,label);b.classList.add('format-icon','format-'+command);b.setAttribute('aria-label',label);b.title=label+(key?' (Ctrl/⌘+'+key+')':'');if(key)b.setAttribute('aria-keyshortcuts','Control+'+key+' Meta+'+key);b.onmousedown=e=>e.preventDefault();b.setAttribute('aria-pressed','false');marksButtons.push([b,command]);toolbar.append(b);}
  toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Текст форматлах');const code=action('</>',()=>wrap('code'),'code','Inline code');code.classList.add('format-icon','format-code');code.setAttribute('aria-label','Inline code');code.title='Inline code';code.onmousedown=e=>e.preventDefault();toolbar.append(code);
  const link=make('input');link.type='url';link.placeholder='https://… эсвэл #tutorial/id';link.setAttribute('aria-label','Текстийн холбоос');
  const applyLink=()=>{const url=safeLink(link.value.trim());if(!url){note('HTTPS эсвэл дотоод хичээлийн холбоос оруулна уу.');return false;}return wrap('a',url);};
  let showLink=null;
  if(compact){
   const linkPanel=make('div',undefined,'tutorial-editor-link-popover'),feedback=make('small',undefined,'tutorial-editor-link-feedback');
   linkPanel.id='tutorial-editor-link-'+(++nextLinkPanel);linkPanel.hidden=true;linkPanel.setAttribute('role','group');linkPanel.setAttribute('aria-label','Текстийн холбоос');
   feedback.id=linkPanel.id+'-feedback';feedback.setAttribute('aria-live','polite');link.setAttribute('aria-describedby',feedback.id);
   let linkRange=null;
   function resetFeedback(){feedback.textContent='';link.removeAttribute('aria-invalid');}
   function closeLink(focus=false){linkPanel.hidden=true;linkButton.setAttribute('aria-expanded','false');if(focus)linkButton.focus({preventScroll:true});}
   showLink=()=>{
    if(destroyed||options.locked?.())return;
    if(!linkPanel.hidden){closeLink(true);return;}
    capture();linkRange=selectedRange&&editable.contains(selectedRange.commonAncestorContainer)?selectedRange.cloneRange():null;
    link.value='';resetFeedback();linkPanel.hidden=false;linkButton.setAttribute('aria-expanded','true');link.focus({preventScroll:true});
   };
   const linkButton=action('Link',showLink,'link','Холбоос');linkButton.title='Холбоос';linkButton.setAttribute('aria-controls',linkPanel.id);linkButton.setAttribute('aria-expanded','false');linkButton.setAttribute('aria-keyshortcuts','Control+K Meta+K');linkButton.onmousedown=e=>e.preventDefault();
   function submitLink(){
    const message=!safeLink(link.value.trim())?'HTTPS эсвэл дотоод хичээлийн холбоос оруулна уу.':
     !linkRange||linkRange.collapsed||!editable.contains(linkRange.commonAncestorContainer)?'Formatting хийх текстээ эхлээд сонгоно уу.':'';
    if(message){feedback.textContent=message;link.setAttribute('aria-invalid','true');return;}
    selectedRange=linkRange;if(applyLink())closeLink();
   }
   link.oninput=resetFeedback;
   link.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submitLink();}};
   toolbar.onkeydown=e=>{if(!linkPanel.hidden&&e.key==='Escape'){e.preventDefault();e.stopPropagation();closeLink(true);}};
   toolbar.onfocusout=e=>{if(!linkPanel.hidden&&!toolbar.contains(e.relatedTarget))closeLink();};
   linkPanel.append(link,button('Хадгалах',submitLink),feedback);toolbar.append(linkButton,linkPanel);
  }else{
   link.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();applyLink();}};toolbar.append(link,button('Link',applyLink));
  }
  editable.onkeydown=e=>{
   if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
   const key=e.key.toLowerCase();
   if(['b','i','u'].includes(key)){e.preventDefault();format({b:'bold',i:'italic',u:'underline'}[key]);}
   else if(key==='k'&&!e.shiftKey&&showLink){e.preventDefault();showLink();}
  };
  function transfer(data,isDrop=false){
   const files=[...(data.files||[])];
   const file=files.find(f=>f.type.startsWith('image/'))||[...(data.items||[])].find(item=>item.kind==='file'&&item.type.startsWith('image/'))?.getAsFile()||(!options.openGraphLibrary&&isDrop?files[0]:null);
   if(file){if(options.openGraphLibrary)stageRichImage(b,si,file,editable);else void addImage(si,bi+1,file);return;}
   insertAtSelection(editable,data.getData('text/plain'));
  }
  editable.onpaste=e=>{e.preventDefault();transfer(e.clipboardData);};editable.ondragover=e=>e.preventDefault();editable.ondrop=e=>{e.preventDefault();transfer(e.dataTransfer,true);};
  const help=make('small',t('Текстээ сонгоод хэлбэржүүлнэ. $…$ мөр доторх томьёо, $$…$$ тусдаа мөрийн томьёо. Код болон холбоосыг томьёо болгохгүй. Хуулсан текстийг HTML-гүй оруулна.','Select text to format it. Use $…$ for inline math and $$…$$ on a separate line. Code and links stay literal. Pasting strips HTML.'),'muted');
  if(!compact){container.append(toolbar,editable,help);return;}
  const sheet=make('div',undefined,'studio-rich-sheet');help.hidden=true;help.dataset.siteNoTranslate='';
  const info=action('',()=>{help.hidden=!help.hidden;info.setAttribute('aria-expanded',String(!help.hidden));},'info',t('Бичих тусламж','Writing help'));
  info.classList.add('studio-rich-help');info.setAttribute('aria-expanded','false');
  help.id='studio-rich-help-'+(++nextLinkPanel);info.setAttribute('aria-controls',help.id);
  const formulaPanel=make('div',undefined,'studio-formula-quick'),formulaInput=make('input'),feedback=make('p',undefined,'muted');
  formulaPanel.hidden=true;formulaPanel.id='studio-formula-'+(++nextLinkPanel);
  formulaInput.type='text';formulaInput.maxLength=2000;formulaInput.placeholder='\\sqrt{x}';formulaInput.setAttribute('aria-label',t('TeX томьёо','TeX formula'));
  feedback.setAttribute('role','status');feedback.id=formulaPanel.id+'-feedback';formulaInput.setAttribute('aria-describedby',feedback.id);
  let formulaRange=null;
  const resetFormula=()=>{formulaPanel.hidden=true;formula.setAttribute('aria-expanded','false');};
  const formula=action('',()=>{
   if(destroyed||options.locked?.())return;
   if(!formulaPanel.hidden){resetFormula();return;}
   capture();const selection=window.getSelection();
   formulaRange=selection.rangeCount&&editable.contains(selection.getRangeAt(0).commonAncestorContainer)?selectedRange?.cloneRange():null;
   if(!formulaRange){formulaRange=document.createRange();formulaRange.selectNodeContents(editable);formulaRange.collapse(false);}
   formulaInput.value=formulaRange.toString();feedback.textContent='';formulaPanel.hidden=false;formula.setAttribute('aria-expanded','true');formulaInput.focus();
  },'formula',t('Мөр дотор томьёо оруулах','Insert inline formula'));
  formula.onmousedown=event=>{event.preventDefault();capture();};
  formula.setAttribute('aria-controls',formulaPanel.id);formula.setAttribute('aria-expanded','false');
  const putFormula=()=>{
   if(!formulaRange||destroyed||options.locked?.()||!editable.contains(formulaRange.commonAncestorContainer))return;
   if([...editable.querySelectorAll('a,code')].some(node=>formulaRange.intersectsNode(node))){
    feedback.textContent=t('Код эсвэл холбоосыг томьёо болгож болохгүй.','Code or links cannot be converted into a formula.');return;
   }
   const tex=formulaInput.value.trim().replace(/^\$(.*?)\$$/,'$1');
   if(!tex||tex.includes('$')){feedback.textContent=t('TeX томьёог $ тэмдэггүй бичнэ үү.','Enter the TeX formula without dollar signs.');return;}
   resetFormula();editable.focus({preventScroll:true});selectedRange=formulaRange;
   insertAtSelection(editable,'$'+tex+'$');
  };
  formulaInput.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();putFormula();}};
  formulaPanel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();resetFormula();formula.focus({preventScroll:true});}});
  formulaPanel.append(formulaInput,button(t('Оруулах','Insert'),putFormula),feedback);
  toolbar.append(formula,info);
  sheet.append(toolbar,formulaPanel,editable,help);container.append(sheet);
 }
 async function addImage(si,index,file){if(destroyed||options.locked?.())return;if(sections[si].blocks.length>=100){note('Нэг хэсэгт 100 хүртэл block нэмнэ. Шинэ хэсэг үүсгэнэ үү.');return;}if(!options.uploadImage){note('Image upload холболт шаардлагатай.');return;}const block=createBlock('image');change(()=>sections[si].blocks.splice(index,0,block),'insert-image',true);await upload(block,file);}
 async function upload(b,file){
  if(destroyed||options.locked?.()||!options.uploadImage)return;
  const turn=(uploads.get(b)||0)+1;uploads.set(b,turn);
  const current=()=>!destroyed&&uploads.get(b)===turn&&sections.some(s=>s.blocks.includes(b));
  try{note('Зургийг шалгаж upload хийж байна…');const result=await options.uploadImage(file,current);if(!current())return;
   if(options.locked?.()){note('Засвар түгжигдсэн тул зураг ноорогт нэмэгдсэнгүй. Дахин сонгоно уу.');return;}
   change(()=>{delete b.assetPath;Object.assign(b,result);},b,true);note('Зураг upload хийгдлээ. Alt text болон caption-аа бөглөөрэй.');
  }catch(e){if(current())note(e.message||'Зургийг upload хийж чадсангүй.');}
 }
 function gridRowsFit(b,rows){try{validateGridPresentation({...b,rows});return true;}catch{return false;}}
 function validateGridBlock(b){if(b.type==='diagram')validateExtendedBlock(b);validateGridDocument(b);}
 function clearGridMath(host){const old=[...host.querySelectorAll('.grid-editor-preview')];if(old.length)window.MathJax?.typesetClear?.(old);}
 function presentationControls(container,b){const host=make('div');container.append(host);const refresh=()=>{clearGridMath(host);host.replaceChildren();gridControls(host,b,change,{typeset:options.typeset,locked:()=>destroyed||!!options.locked?.()||!!container.querySelector('textarea:invalid'),validate:validateGridBlock});};refresh();return refresh;}
 function blockFields(container,b,si,bi){
  if(slotMode&&isVisual(b)){visualFields(container,sections[si],b);return;}
  if(['p','rich'].includes(b.type)){richEditor(container,b,si,bi);return;}
  if(b.type==='heading'){select(container,'Гарчгийн түвшин',[['1','H1'],['2','H2'],['3','H3'],['4','H4']],String(b.level),v=>b.level=Number(v));field(container,'Гарчиг',b.text,v=>b.text=v,{rows:0});}
  else if(b.type==='code'){
   select(container,'Кодын төрөл',['C++17','Python','Java','JavaScript','Text','Input','Output'],b.language||'C++17',v=>b.language=v);const input=field(container,'Код',b.text,v=>b.text=v,{rows:12});input.className='block-code-input';input.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();const start=input.selectionStart,end=input.selectionEnd;input.setRangeText('    ',start,end,'end');input.dispatchEvent(new Event('input',{bubbles:true}));}else if(e.key==='Enter'){e.preventDefault();const previous=input.value.slice(0,input.selectionStart).split('\n').pop(),indent=(previous.match(/^\s*/)||[''])[0]+(previous.trimEnd().endsWith('{')?'    ':'');input.setRangeText('\n'+indent,input.selectionStart,input.selectionEnd,'end');input.dispatchEvent(new Event('input',{bubbles:true}));}};container.append(button('Tab-ыг 4 space болгох',()=>change(()=>b.text=b.text.replace(/\t/g,'    ').split('\n').map(s=>s.trimEnd()).join('\n'),b,true)));
  }
  else if(b.type==='quiz'){
   field(container,'Асуулт',b.question,v=>b.question=v);
   b.options.forEach((o,i)=>{const row=make('div',undefined,'quiz-option-editor');field(row,'Сонголт '+(i+1),o.text,v=>o.text=v,{rows:2});row.append(button('↑',()=>{if(i>0)change(()=>{[b.options[i-1],b.options[i]]=[b.options[i],b.options[i-1]];},row,true);}),button('Хасах',()=>{if(b.options.length>2)change(()=>{b.options.splice(i,1);if(b.answerId===o.id)b.answerId='';},row,true);}));container.append(row);});
   const add=button('Сонголт нэмэх',()=>{if(b.options.length<6)change(()=>b.options.push({id:crypto.randomUUID(),text:'Шинэ сонголт'}),b,true);});add.disabled=b.options.length>=6;container.append(add);
   select(container,'Зөв хариулт',[['','Зөв хариулт сонгох'],...b.options.map((o,i)=>[o.id,'Сонголт '+String(i+1)])],b.answerId,v=>b.answerId=v).setAttribute('aria-label','Зөв хариулт');
   field(container,'Шалгасны дараах тайлбар',b.explanation,v=>b.explanation=v,{rows:4});
   container.append(make('small','Энэ бол дадлагын тест. Хариулт нь client агуулгад байдаг; хамгаалалттай шалгалт биш.','muted'));
  }
  else if(b.type==='math')field(container,'TeX — гаднах $ тэмдэггүй',b.tex,v=>b.tex=v,{rows:4});
  else if(['list','ordered'].includes(b.type))field(container,'Мөр бүр нэг item',b.items.join('\n'),v=>b.items=v.split('\n'),{rows:5});
  else if(b.type==='checklist'){
   b.items.forEach((item,i)=>{const row=make('div',undefined,'editor-check-row'),check=make('input');check.type='checkbox';check.checked=item.checked;check.onchange=()=>change(()=>item.checked=check.checked,check);row.append(check);field(row,'Мөр '+(i+1),item.text,v=>item.text=v,{rows:0});row.append(button('Хасах',()=>{if(b.items.length>1)change(()=>b.items.splice(i,1),row,true);}));boundary(row.lastElementChild,b.items.length<=1);container.append(row);});const addItem=button('Checklist мөр нэмэх',()=>{if(b.items.length<100)change(()=>b.items.push({text:'Шинэ мөр',checked:false}),b,true);});boundary(addItem,b.items.length>=100);container.append(addItem);
  }
  else if(b.type==='table'){
   let refreshGrid=()=>{};const wrap=make('div',undefined,'editor-table-wrap'),table=make('table');[b.headers,...b.rows].forEach((row,i)=>{const tr=make('tr');row.forEach((cell,j)=>{const td=make(i===0?'th':'td'),input=make('input');input.value=cell;input.setAttribute('aria-label',(i===0?'Багана ':'Мөр '+i+' нүд ')+(j+1));input.oninput=()=>{change(()=>row[j]=input.value,input);refreshGrid();};td.append(input);tr.append(td);});table.append(tr);});wrap.append(table);const addRow=button('+ Мөр',()=>{if(b.rows.length<100)change(()=>b.rows.push(b.headers.map(()=>'')),b,true);});boundary(addRow,b.rows.length>=100);container.append(wrap,addRow,button('+ Багана',()=>{if(b.headers.length>=8)return;change(()=>{b.headers.push('Гарчиг');b.rows.forEach(r=>r.push(''));},b,true);}),button('Сүүлийн мөр хасах',()=>{if(b.rows.length>1){if(!gridRowsFit(b,b.rows.slice(0,-1))){note('Таслагдах нүдний үсгийн хэмжээ, өнгө, нэгтгэлийг эхлээд арилгана уу.');return;}change(()=>b.rows.pop(),b,true);}}),button('Сүүлийн багана хасах',()=>{if(b.headers.length>1){if(!gridRowsFit(b,b.rows.map(r=>r.slice(0,-1)))){note('Таслагдах нүдний үсгийн хэмжээ, өнгө, нэгтгэлийг эхлээд арилгана уу.');return;}change(()=>{b.headers.pop();b.rows.forEach(r=>r.pop());},b,true);}}));boundary(addRow.nextElementSibling,b.headers.length>=8);boundary(addRow.nextElementSibling.nextElementSibling,b.rows.length<=1);boundary(container.lastElementChild,b.headers.length<=1);if(options.gridPresentationAllowed?.(si,b)!==false)refreshGrid=presentationControls(container,b);
   else if(b.gridPresentation!==undefined)container.append(button('Хүснэгтийн дүрслэлийн тохиргоог арилгах',()=>change(()=>delete b.gridPresentation,b,true)));
  }
  else if(b.type==='image'){
   if(!options.uploadImage){container.append(make('p','Зураг upload холболт шаардлагатай. Одоогийн зураг хадгалагдана.'));return;}
   const input=make('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.setAttribute('aria-label','Tutorial зураг upload');input.onchange=()=>{if(input.files?.[0])void upload(b,input.files[0]);input.value='';};const drop=make('div','PNG / JPEG / WebP · 5 MB хүртэл. Энд зураг чирж оруулж болно.','editor-image-drop');drop.ondragover=e=>{e.preventDefault();drop.classList.add('dragging');};drop.ondragleave=()=>drop.classList.remove('dragging');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('dragging');if(e.dataTransfer.files[0])void upload(b,e.dataTransfer.files[0]);};drop.append(input);container.append(drop);if(b.path)container.append(make('small','Upload хийгдсэн · '+(b.pixelWidth||'')+' × '+(b.pixelHeight||''),'muted'));field(container,'Alt text — зураг юу харуулж байгааг тайлбарла',b.alt,v=>b.alt=v,{rows:2});field(container,'Caption',b.caption,v=>b.caption=v,{rows:2});select(container,'Байрлал',[['left','Зүүн'],['center','Төв'],['right','Баруун']],b.align,v=>b.align=v);const width=field(container,'Өргөн (%)',b.width,v=>b.width=Number(v),{rows:0,type:'number'});width.min=20;width.max=100;
   if(validTutorialAsset(b.assetPath)){const img=make('img');img.alt=b.alt;img.className='editor-image-preview';img.src=new URL('./'+b.assetPath,import.meta.url).href;container.append(img,make('small','Зөвшөөрөгдсөн албан зураг · '+b.assetPath,'muted'));}
   if(b.path&&options.imageUrl){const img=make('img');img.alt=b.alt||'';img.className='editor-image-preview';const path=b.path;
    options.imageUrl(path).then(url=>{if(!destroyed&&img.isConnected&&b.path===path)img.src=url;}).catch(()=>{if(!destroyed&&img.isConnected)img.replaceWith(make('small','Зургийн preview ачаалсангүй. Нооргийг дахин ачаалж оролдоно уу.'));});container.append(img);}
  }
  else if(b.type==='diagram'){
   // This presentation owns a real array row and metadata; neither the raw
   // DP textarea nor Graph Studio should silently turn it into another type.
   if(b.segmentTree){
    segmentTreeControls(container,b,(candidate,control)=>{
     let applied=false;change(()=>{b.rows=candidate.rows;b.segmentTree=candidate.segmentTree;applied=true;},control);return applied;
    });
    field(container,'Diagram caption',b.caption,v=>b.caption=v,{rows:2});
    return;
   }
   select(container,'Diagram төрөл',['array','dp','graph','tree'],b.kind,v=>{b.kind=v;if(['graph','tree'].includes(v)){b.nodes??=[{id:'1',label:'$1$'},{id:'2',label:'$2$'}];b.edges??=[['1','2']];}else b.rows??=[['$1$','$2$']];});
   if(['array','dp'].includes(b.kind)){
    let refreshGrid=()=>{};const input=field(container,'Мөр бүр нэг row; нүдүүдийг | тэмдэгтээр тусгаарла',b.rows.map(r=>r.join(' | ')).join('\n'),()=>{},{rows:5});
    input.oninput=()=>{const rows=input.value.split('\n').map(r=>r.split('|').map(x=>x.trim()));try{validateGridPresentation({...b,rows});input.setCustomValidity('');change(()=>b.rows=rows,input);refreshGrid();}catch(e){input.setCustomValidity(e.message);note('Хэмжээ багасгахын өмнө таслагдах нүдний үсгийн хэмжээ, өнгө, нэгтгэлийг арилгана уу. '+e.message);refreshGrid();}};
    refreshGrid=presentationControls(container,b);
   }
   else {const nodesInput=field(container,'Орой бүр: id | label | x | y (x,y сонголттой, 0–100)',b.nodes.map(n=>[n.id,n.label,n.x??'',n.y??''].join(' | ')).join('\n'),v=>b.nodes=v.split('\n').filter(Boolean).map(line=>{const[id,label,x,y]=line.split('|').map(x=>x.trim()),n={...b.nodes.find(n=>n.id===id),id,label};if(x)n.x=Number(x);else delete n.x;if(y)n.y=Number(y);else delete n.y;return n;}),{rows:5});nodesInput.onchange=()=>render();const edgesInput=field(container,'Ирмэг бүр: эхлэл төгсгөл',b.edges.map(e=>e.join(' ')).join('\n'),v=>{const old=b.edges,styles=b.edgeStyles,used=new Set(),next=v.split('\n').filter(Boolean).map(s=>s.trim().split(/\s+/));if(styles)b.edgeStyles=next.map(e=>{let i=old.findIndex((x,j)=>!used.has(j)&&x[0]===e[0]&&x[1]===e[1]);if(i<0&&!b.directed)i=old.findIndex((x,j)=>!used.has(j)&&x[0]===e[1]&&x[1]===e[0]);if(i<0)return{};used.add(i);const style=styles[i]||{};if(old[i][0]!==e[0]&&(style.direction==='forward'||style.direction==='reverse'))return {...style,direction:style.direction==='forward'?'reverse':'forward'};return style;});b.edges=next;},{rows:4});edgesInput.onchange=()=>render();graphControls(container,b,(fn,el,paint)=>{change(fn,el,paint);if(!paint)nodesInput.value=b.nodes.map(n=>[n.id,n.label,n.x??'',n.y??''].join(' | ')).join('\n');},validateExtendedBlock,render);}
   field(container,'Тодруулах ID-ууд — таслалаар (array: 0:1)',(b.highlights||[]).join(', '),v=>b.highlights=v.split(',').map(x=>x.trim()).filter(Boolean),{rows:0});field(container,'Diagram caption',b.caption,v=>b.caption=v,{rows:2});
  }
  else if(b.type==='problem'){
   const summary=make('p',b.problemKey||'Бодлого сонгоогүй');container.append(summary,button('Бодлого сонгох…',()=>{openProblemSelection({problems:()=>options.problems?.()||[],progress:()=>options.progress?.()||{},maxSelected:Math.max(1,(81-sections.length)*100-sections[si].blocks.length+1),selected:b.problemKey?[b.problemKey]:[],valid:()=>!destroyed&&!options.locked?.()&&sections[si]?.blocks.includes(b),onSelect:(rows,keys)=>change(()=>{b.problemKey=keys[0]||'';sections[si].blocks.splice(bi+1,0,...keys.slice(1).map(problemKey=>({...createBlock('problem'),problemKey})));const overflow=sections[si].blocks.splice(100);const extra=[];while(overflow.length)extra.push({key:crypto.randomUUID(),title:sections[si].title+' — үргэлжлэл',blocks:overflow.splice(0,100)});sections.splice(si+1,0,...extra);},Symbol('problem-selection'),true)});}));
  }
  else if(b.type==='tutorial')select(container,'Холбогдох tutorial',(options.topics?.()||[]).map(t=>[t.id,t.title]),b.tutorialId,v=>b.tutorialId=v);
  else if(b.type==='links')field(container,'Мөр бүр: нэр | https://…',b.items.map(x=>x.label+' | '+x.url).join('\n'),v=>b.items=v.split('\n').filter(Boolean).map(line=>{const at=line.lastIndexOf('|');return {label:line.slice(0,at).trim(),url:line.slice(at+1).trim()};}),{rows:4});
  else if(['note','quote','callout'].includes(b.type)){if(b.type==='callout'){select(container,'Callout төрөл',TONES,b.tone,v=>b.tone=v);field(container,'Товч гарчиг',b.title,v=>b.title=v,{rows:0});}if(b.content)richEditor(container,b,si,bi);else field(container,'Агуулга',b.text,v=>b.text=v,{rows:5});if(b.type==='note'){const l=make('label','Нээж унших тайлбар'),c=make('input');c.type='checkbox';c.checked=!!b.collapsible;c.onchange=()=>change(()=>b.collapsible=c.checked,c);l.prepend(c);container.append(l);field(container,'Нээх товчны нэр',b.label||'Тайлбар харах',v=>b.label=v,{rows:0});}}
 }
 function openVisualEntry(s,detail,opener,{file,after,record,initialPosition}={}){
  if(destroyed||options.locked?.()||!sections.includes(s)||!options.openGraphLibrary)return;
  closeGraphLibrary?.();closeGraphLibrary=null;
  const targets=s.blocks.slice(),afterIndex=after?targets.indexOf(after)+1:-1;
  const initial=initialPosition!==undefined?initialPosition:after&&afterIndex>0?afterIndex:targets.length;
  record??={id:crypto.randomUUID(),...(file?{file}:{}),...(initial===null?{}:{origin:visualDestination(s,initial,after)})};
  const remember=stage=>{if(stage.file||stage.document)stagedVisuals.set(stage.id,stage);};
  remember(record);
  if(s.blocks.length>=100){note('Нэг хэсэгт 100 хүртэл block нэмнэ. Шинэ хэсэг үүсгэнэ үү.');renderPendingVisuals();return;}
  const sectionLabel=(sections.indexOf(s)+1)+'. '+(s.title?.trim()||'Шинэ хэсэг');
  const valid=()=>!destroyed&&!options.locked?.()&&opener.isConnected&&detail?.open&&sections.includes(s)&&s.blocks.length<100&&(!after||s.blocks.includes(after));
  const insert=(snapshot,name,index=targets.length)=>{
   if(!valid())return false;
   const at=after&&index===afterIndex?s.blocks.indexOf(after)+1:index===targets.length?s.blocks.length:s.blocks.indexOf(targets[index]);
   if(!Number.isInteger(index)||index<0||index>targets.length||at<0)return false;
   const block={...snapshot,key:crypto.randomUUID()};
   change(()=>s.blocks.splice(at,0,block),s,true);
   const section=root.querySelectorAll(':scope > .editor-section, :scope > .studio-editor-section > .editor-section')[sections.indexOf(s)];
   const heading=section?.querySelectorAll('.editor-section-body > .editor-block')[at]?.querySelector('.block-actions > strong');
   if(heading){heading.tabIndex=-1;requestAnimationFrame(()=>{if(heading.isConnected&&!document.querySelector('dialog[open]'))heading.focus();});}
   if(name)note('«'+name+'» графыг ноорогт хууллаа. Нийтлэгдээгүй.');
   else if(block.type==='image'&&block.path)note('Зураг upload хийгдлээ. Alt text болон caption-аа бөглөөрэй.');
   return true;
  };
  activeVisualSection=s;
  closeGraphLibrary=options.openGraphLibrary(opener,sectionLabel,insert,{
   stage:record,initialPosition:initial,destinationValid:valid,
   blockLabels:targets.map((b,i)=>(i+1)+'. '+(names[b.type]||b.type)),
   imageBlock:options.uploadImage?()=>createBlock('image'):null,
   uploadOriginal:options.uploadImage?((file,current)=>options.uploadImage(file,()=>valid()&&current())):null,
   onPosition(index){const current=after&&index===afterIndex?s.blocks.indexOf(after)+1:index===targets.length?s.blocks.length:s.blocks.indexOf(targets[index]);if(current>=0){record.origin=visualDestination(s,current,after);remember(record);}},
   onStage:remember,
   onClose(reason){
    activeVisualSection=null;closeGraphLibrary=null;
    if(reason==='inserted'||reason==='cancel')stagedVisuals.delete(record.id);else remember(record);
    if(!destroyed)renderPendingVisuals();
   }
  });
  if(!closeGraphLibrary){activeVisualSection=null;renderPendingVisuals();}
 }
 function openVisualSlot(s,b,opener,{file,record,edit=false}={}){
  if(destroyed||options.locked?.()||!sections.includes(s)||!s.blocks.includes(b)||!opener?.isConnected)return;
  closeGraphLibrary?.();closeGraphLibrary=null;
  const detail=opener.closest('.editor-section');
  const valid=()=>!destroyed&&!options.locked?.()&&opener.isConnected&&detail?.open&&sections.includes(s)&&s.blocks.includes(b);
  record??={id:crypto.randomUUID(),targetKey:b.key,origin:visualDestination(s,s.blocks.indexOf(b)),...(file?{file,autoSlot:true}:{}),...(edit?{document:structuredClone(b)}:{})};
  const remember=stage=>{if(stage.file||stage.document)stagedVisuals.set(stage.id,stage);};
  // Do not mark the unmodified source snapshot as an unsaved staged edit
  // until Graph Studio actually reports a draft; the source block survives.
  if(file)remember(record);
  activeVisualSection=s;
  closeGraphLibrary=options.openGraphLibrary(opener,(sections.indexOf(s)+1)+'. '+(s.title?.trim()||t('Шинэ хэсэг','New section')),(snapshot,name)=>{
   if(!valid()||!['diagram','image'].includes(snapshot?.type))return false;
   const replacement={...snapshot,key:b.key,studioVisual:true};
   // Captions belong to the lesson slot, not the private source document.
   for(const key of ['captionAbove','caption'])if(Object.hasOwn(b,key))replacement[key]=b[key];
   change(()=>s.blocks.splice(s.blocks.indexOf(b),1,replacement),b,true);
   requestAnimationFrame(()=>{if(!document.querySelector('dialog[open]'))visualControl(b.key)?.focus({preventScroll:true});});
   if(name)note(t('«'+name+'» графыг ноорогт хууллаа. Нийтлэгдээгүй.','Copied “'+name+'” into the draft. Not published.'));
   return true;
  },{
   fixedPosition:true,stage:record,destinationValid:valid,
   imageBlock:options.uploadImage?()=>createBlock('image'):null,
   uploadOriginal:options.uploadImage?((source,current)=>options.uploadImage(source,()=>valid()&&current())):null,
   onStage:remember,
   onClose(reason){
    activeVisualSection=null;closeGraphLibrary=null;
    if(reason==='inserted'||reason==='cancel')stagedVisuals.delete(record.id);
    if(reason==='cancel'&&record.autoSlot&&b.type===visualSlot&&valid())
     change(()=>s.blocks.splice(s.blocks.indexOf(b),1),b,true);
    if(!destroyed)renderPendingVisuals();
   }
  });
  if(!closeGraphLibrary){activeVisualSection=null;renderPendingVisuals();}
 }
 function clearVisualMath(){const nodes=[...root.querySelectorAll('.editor-visual-preview')];if(nodes.length)window.MathJax?.typesetClear?.(nodes);}
 function visualControl(key){return root.querySelector('[data-visual-key="'+CSS.escape(key)+'"] [data-insert-graph]');}
 function visualFields(card,s,b){
  card.classList.add('editor-visual-block');card.dataset.visualKey=b.key;
  const empty=b.type===visualSlot,host=make('div',undefined,'editor-visual-content');
  const caption=(key,mn,en)=>{
   const input=field(card,t(mn,en),b[key],value=>{b[key]=value;},{rows:2});
   input.maxLength=2000;input.dataset.visualCaption=key;input.parentElement.classList.add('editor-visual-caption');input.parentElement.dataset.siteNoTranslate='';
  };
  caption('captionAbove','Дүрсний дээрх тайлбар','Explanation above visual');card.append(host);
  caption('caption','Дүрсний доорх тайлбар','Explanation below visual');
  const label=empty?t('Graph Studio-оос оруулах','Insert from Graph Studio'):t('Дүрс солих','Replace visual');
  const control=button(empty?label:'',()=>openVisualSlot(s,b,control),empty?'tutorial-editor-graph-action primary':'tutorial-editor-action');
  control.dataset.insertGraph='';control.title=label;control.setAttribute('aria-label',label);
  control.setAttribute('aria-haspopup','dialog');control.dataset.siteNoTranslate='';control.prepend(editorIcon(empty?'graph':'redo'));
  if(empty){host.append(control);return;}
  const preview=make('div',undefined,'editor-visual-preview');preview.inert=true;preview.setAttribute('aria-hidden','true');host.append(preview);
  if(b.type==='image'){
   const img=make('img');img.alt='';img.loading='lazy';preview.append(img);
   if(validTutorialAsset(b.assetPath))img.src=new URL('./'+b.assetPath,import.meta.url).href;
   else if(b.path&&options.imageUrl)void options.imageUrl(b.path).then(url=>{if(img.isConnected&&url)img.src=url;}).catch(()=>{if(img.isConnected)preview.replaceChildren(editorIcon('graph'));});
   else preview.replaceChildren(editorIcon('graph'));
  }else{
   try{
    renderExtendedBlock({...b,caption:'',captionAbove:''},preview,document.documentElement.lang==='en'?'en':'mn',{draftPreview:true});
    if(options.typeset)queueMicrotask(()=>{if(preview.isConnected)void options.typeset([preview],undefined,()=>preview.isConnected).catch(()=>{});});
   }catch{preview.replaceChildren(editorIcon('graph'));}
  }
  const visualActions=make('div',undefined,'editor-visual-actions');visualActions.append(control);
  const togglePreview=action('',()=>{const expanded=preview.classList.toggle('is-expanded');zoom.setAttribute('aria-pressed',String(expanded));},'focus',t('Дүрсийг томруулж харах','Enlarge visual preview'));
  const zoom=togglePreview;zoom.setAttribute('aria-pressed','false');zoom.dataset.siteNoTranslate='';visualActions.append(zoom);host.append(visualActions);
  if(b.type==='diagram'){
   const editLabel=t('Graph Studio-д засах','Edit in Graph Studio');
   const tutorial=root.id==='tutorial-admin-sections';
   if(tutorial){
    card.classList.add('ts-graph-properties');
    if(b.kind==='array'&&!b.artboard&&b.rows?.length===1&&b.rows[0].length<=7&&!b.gridPresentation){
     preview.classList.add('ts-plain-array-thumbnail');
    }
    for(const [index,name] of ['up','down','duplicate','remove'].entries()){
     const button=card.firstElementChild.children[index+1];
     button.querySelector('svg')?.replaceWith(graphBlockIcon(name));
    }
    if(!empty)control.querySelector('svg')?.replaceWith(graphBlockIcon('replace'));
    zoom.replaceChildren(graphBlockIcon('focus'));
   }
   const edit=button(tutorial?editLabel:'',()=>openVisualSlot(s,b,edit,{edit:true}),tutorial?'tutorial-editor-action ts-graph-properties-edit':'tutorial-editor-action');
   edit.title=editLabel;edit.setAttribute('aria-label',editLabel);edit.dataset.siteNoTranslate='';
   edit.setAttribute('aria-haspopup','dialog');if(!tutorial)edit.prepend(editorIcon('graph'));visualActions.prepend(edit);
   if(tutorial)card.insertBefore(visualActions,card.querySelector('[data-visual-caption=caption]').parentElement);
  }else{
   const settings=make('details',undefined,'editor-visual-image-settings');
   const summary=make('summary',undefined,'tutorial-editor-action');
   const settingsLabel=t('Зургийн тохиргоо','Image settings');
   summary.title=settingsLabel;summary.setAttribute('aria-label',settingsLabel);summary.dataset.siteNoTranslate='';
   summary.append(editorIcon('settings'));settings.append(summary);
   field(settings,t('Зургийн тайлбар (alt)','Image alt text'),b.alt,v=>b.alt=v,{rows:2});
   visualActions.append(settings);
  }
 }
 function stageRichImage(b,si,file,editable){
  if(destroyed||options.locked?.())return;
  const section=sections[si],index=section?.blocks.indexOf(b);if(index==null||index<0)return;
  if(slotMode){
   if(section.blocks.length>=100){note(t('Энэ хэсэг 100 блоктой байна.','This section already has 100 blocks.'));return;}
   const slot=emptyVisual();change(()=>section.blocks.splice(index+1,0,slot),section,true);
   openVisualSlot(section,slot,visualControl(slot.key),{file});
  }else openVisualEntry(section,editable.closest('.editor-section'),editable,{file,after:b});
 }
 function downloadVisual(data,name,type){
  const url=URL.createObjectURL(type?new Blob([data],{type}):data),a=make('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function renderPendingVisuals(){
  const host=root.querySelector(':scope > [data-pending-visuals]');if(!host)return;
  host.replaceChildren();host.hidden=!stagedVisuals.size;
  if(!stagedVisuals.size)return;
  host.append(make('h4','Дуусаагүй Graph Studio ажил'),make('p','Оруулаагүй ажил зөвхөн энэ табд үлдэнэ. Табыг хаахаас өмнө татаж хадгална уу. Байршлаа шалгаад үргэлжлүүлнэ үү.','muted'));
  for(const record of stagedVisuals.values()){
   const row=make('div',undefined,'editor-pending-visual');row.dataset.visualStage=record.id;
   row.append(make('strong',record.file?.name||'Graph Studio'),make('small',record.document?'Graph Studio-ийн засвар хадгалагдсан':'Эх зураг бэлэн байна','muted'));
   const original=restoreVisualDestination(sections,record.origin),sectionLabel=make('label','Оруулах хэсэг'),select=make('select');
   select.setAttribute('aria-label','Оруулах хэсэг');select.add(new Option('Хэсэг сонгоно уу',''));
   const destination=(s)=>record.targetKey&&s.blocks.find(b=>b.key===record.targetKey&&isVisual(b));
   sections.forEach((s,i)=>{if(s.blocks.length<100||destination(s))select.add(new Option((i+1)+'. '+(s.title?.trim()||'Шинэ хэсэг'),String(i)));});
   select.value=original&&[...select.options].some(o=>o.value===String(original.section))?String(original.section):'';
   sectionLabel.append(select);row.append(sectionLabel);
   const resume=button('Үргэлжлүүлэх',()=>{
    const index=select.value===''?-1:Number(select.value),section=sections[index],detail=root.querySelectorAll(':scope > .editor-section, :scope > .studio-editor-section > .editor-section')[index];
    if(!section||!detail||destroyed||options.locked?.())return;
    detail.open=true;
    const restore=original?.section===index?original:null;
    if(slotMode){
     let slot=destination(section);
     if(!slot){
      if(section.blocks.length>=100)return;
      slot=emptyVisual();const at=restore?.index??section.blocks.length;
      change(()=>section.blocks.splice(at,0,slot),section,true);
     }else if(!visualControl(slot.key))detail.dispatchEvent(new Event('toggle'));
     record.targetKey=slot.key;
     openVisualSlot(section,slot,visualControl(slot.key),{record});
     return;
    }
    openVisualEntry(section,detail,resume,{record,initialPosition:restore?.index??null,...(restore?.side==='after'&&restore.index!==null?{after:section.blocks[restore.index-1]}:{})});
   },'primary');
   const toggle=()=>boundary(resume,select.value==='');select.onchange=toggle;toggle();
   row.append(resume);
   if(record.file)row.append(button('Эх зураг татах',()=>downloadVisual(record.file,record.file.name)));
   if(record.document)row.append(button('Graph Studio JSON татах',()=>downloadVisual(JSON.stringify(record.document,null,2),'graph-studio-visual.json','application/json')));
   row.append(button('Орхих',()=>{
    stagedVisuals.delete(record.id);
    if(slotMode&&record.autoSlot){
     const section=sections.find(s=>s.blocks.some(b=>b.type===visualSlot&&b.key===record.targetKey));
     if(section){change(()=>section.blocks.splice(section.blocks.findIndex(b=>b.key===record.targetKey),1),section,true);return;}
    }
    renderPendingVisuals();
   }));host.append(row);
  }
 }
 function graphEntry(s,detail){
  const group=make('div',undefined,'editor-graph-entry');
  const library=button('Graph Studio-оос оруулах',()=>openVisualEntry(s,detail,library),'primary');
  if(compact){library.classList.add('tutorial-editor-graph-action');library.setAttribute('aria-label','Graph Studio-оос оруулах');library.title='Graph Studio-оос оруулах';library.prepend(editorIcon('graph'));}
  library.dataset.insertGraph='';library.setAttribute('aria-haspopup','dialog');boundary(library,s.blocks.length>=100);
  const help=make('span',s.blocks.length>=100?'Энэ хэсэг дүүрсэн. Өөр хэсэг сонгох эсвэл шинээр нэмээрэй.':'');
  group.append(library,help);return group;
 }
 function availableTypes(){return BLOCK_TYPES.filter(kind=>kind!=='p'&&(!options.openGraphLibrary||!['table','image','diagram'].includes(kind))&&(kind!=='image'||options.uploadImage)&&(kind!=='quiz'||globalThis.THINK_CP_CONFIG?.nativeQuizVersion===1));}
 function focusBlock(key){
  const block=root.querySelector('[data-editor-block-key="'+CSS.escape(key)+'"]');
  (block?.querySelector('[data-insert-graph]')||block?.querySelector('.block-rich-input,input:not([type=hidden]),textarea,select')||block)?.focus({preventScroll:true});
  block?.scrollIntoView({block:'nearest'});
 }
 function blockPicker(section,opener){
  if(destroyed||options.locked?.()||section.blocks.length>=100||!root.contains(opener)||openPicker)return;
  const dialog=make('dialog',undefined,'studio-block-picker'),header=make('header'),heading=make('h2',t('Блок нэмэх','Add block')),list=make('div',undefined,'studio-block-picker-body');
  heading.id='studio-block-picker-'+(++pickerId);dialog.setAttribute('aria-labelledby',heading.id);dialog.dataset.siteNoTranslate='';
  const close=action('',()=>dialog.close(),'close',t('Хаах','Close'));
  header.append(heading,close);dialog.append(header,list);root.append(dialog);openPicker=dialog;
  const choose=(type,preset)=>{
   if(destroyed||options.locked?.()||section.blocks.length>=100||!sections.includes(section))return;
   const block=type===visualSlot?emptyVisual():createBlock(type);block.key ||= crypto.randomUUID();
   if(preset){block.tone=preset[0];block.title=t(preset[1],preset[2]);}
   dialog.close('selected');openPicker=null;dialog.remove();
   change(()=>section.blocks.push(block),section,true);focusBlock(block.key);
  };
  const available=availableTypes().filter(kind=>kind!=='diagram'||!slotMode);
  const visualTypes=['rich','code','table','image','math',visualSlot];
  const labels={rich:['Текст','Text'],code:['Код','Code'],table:['Хүснэгт','Table'],image:['Зураг','Image'],math:['Томьёо','Formula'],[visualSlot]:['Graph Studio','Graph Studio']};
  const icons={rich:'text',code:'code',table:'table',image:'image',math:'formula',[visualSlot]:'graph'};
  function row(parent,label,kind,fn,icon='info'){const b=button(label,fn,'studio-block-option');b.dataset.blockOption=kind;b.prepend(editorIcon(icon));parent.append(b);return b;}
  for(const kind of visualTypes){
   const supported=kind===visualSlot?slotMode:kind==='image'&&slotMode?!!options.uploadImage:kind==='table'&&slotMode?true:available.includes(kind);
   if(supported)row(list,t(...labels[kind]),kind,()=>choose(kind),icons[kind]);
  }
  const separation=make('hr');list.append(separation);
  row(list,t('Ажиглалт','Observation'),'callout:observation',()=>choose('callout',boxPresets[0]),'bulb');
  row(list,t('Тайлбар','Note'),'note',()=>choose('note'),'info');
  row(list,t('Анхааруулга','Warning'),'callout:warning',()=>choose('callout',['warning','Анхааруулга','Warning']),'warning');
  const extras=make('details',undefined,'studio-block-extra');
  extras.append(make('summary',t('Бусад блок','More blocks')));
  for(const kind of available)if(!visualTypes.includes(kind)&&kind!=='note')row(extras,t(names[kind],englishTypes[kind]||names[kind]),kind,()=>choose(kind));
  for(const preset of boxPresets.slice(1))row(extras,t(preset[1],preset[2]),'callout:'+preset[0],()=>choose('callout',preset));
  list.append(extras);
  dialog.addEventListener('click',event=>{if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();}});
  dialog.addEventListener('keydown',event=>{
   if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
   event.preventDefault();const rows=[...list.querySelectorAll('button,summary')].filter(node=>node.getClientRects().length),index=rows.indexOf(document.activeElement);
   const next=event.key==='Home'?0:event.key==='End'?rows.length-1:event.key==='ArrowDown'?(index+1)%rows.length:(index<=0?rows.length-1:index-1);
   rows[next]?.focus();
  });
  dialog.addEventListener('close',()=>{if(openPicker===dialog)openPicker=null;dialog.remove();if(dialog.returnValue!=='selected'&&opener.isConnected)opener.focus({preventScroll:true});},{once:true});
  dialog.showModal();list.querySelector('button')?.focus({preventScroll:true});
 }
 function boundary(button,disabled){button.dataset.boundaryDisabled=String(disabled);button.disabled=disabled||!!options.locked?.();}
 function refreshControls(){const isLocked=destroyed||!!options.locked?.();for(const el of root.querySelectorAll('input,textarea,select,button,[contenteditable]')){if(el.hasAttribute('contenteditable'))el.contentEditable=String(!isLocked);else el.disabled=isLocked;}for(const button of root.querySelectorAll('[data-boundary-disabled]'))button.disabled=destroyed||!!options.locked?.()||button.dataset.boundaryDisabled==='true';const locked=destroyed||options.locked?.();root.querySelector('[data-undo]')?.toggleAttribute('disabled',locked||!undo.length);root.querySelector('[data-redo]')?.toggleAttribute('disabled',locked||!redo.length);}
 function render(){if(openPicker){openPicker.close();openPicker.remove();openPicker=null;}closeGraphLibrary?.();closeGraphLibrary=null;richCaptures=[];selectedRange=null;clearGridMath(root);clearVisualMath();root.replaceChildren();const actions=make('div',undefined,'block-editor-actions');const back=button('↶ Undo',()=>{if(destroyed||options.locked?.()||!undo.length)return;redo.push(structuredClone(sections));sections.splice(0,sections.length,...undo.pop());render();changed();}),forward=button('↷ Redo',()=>{if(destroyed||options.locked?.()||!redo.length)return;undo.push(structuredClone(sections));sections.splice(0,sections.length,...redo.pop());render();changed();});if(compact){for(const [control,key,mn,en] of [[back,'undo','Буцаах','Undo'],[forward,'redo','Дахин хийх','Redo']]){control.classList.add('tutorial-editor-action');control.dataset.editorIcon=key;control.replaceChildren(editorIcon(key));control.dataset.siteNoTranslate='';const label=document.documentElement.lang==='en'?en:mn;control.title=label;control.setAttribute('aria-label',label);}}back.dataset.undo='true';forward.dataset.redo='true';back.disabled=!undo.length;forward.disabled=!redo.length;const addSection=button('+ Шинэ хэсэг',()=>{if(sections.length>=80)return;const section={key:crypto.randomUUID(),title:'',blocks:[]};change(()=>{sections.push(section);opened.add(section.key);},sections,true);root.querySelector('[data-editor-section-key="'+CSS.escape(section.key)+'"] .editor-section-body > label input')?.focus();});addSection.dataset.addEditorSection='';boundary(addSection,sections.length>=80);actions.append(back,forward,addSection);options.attachPreview?.(actions);root.append(actions);if(options.openGraphLibrary){const pending=make('section',undefined,'editor-pending-visuals');pending.dataset.pendingVisuals='';root.append(pending);renderPendingVisuals();}const count=make('span',sections.length+' / 80 хэсэг','editor-section-count');actions.append(count);if(!sections.length)root.append(make('p','Хичээл хоосон байна. «Шинэ хэсэг» нэмээд текст, зураг эсвэл код оруулаарай.','editor-empty-state'));
  sections.forEach((s,si)=>{const detail=make('details',undefined,'editor-section'),sectionKey=s.key||String(si);detail.open=opened.has(sectionKey);detail.dataset.editorSectionKey=sectionKey;const title=make('span',(si+1)+'. '+(s.title||'Шинэ хэсэг')),summary=make('summary'),body=make('div',undefined,'editor-section-body');
  const wrapper=compact?make('section',undefined,'studio-editor-section'):detail;
  const focusSection=(key,what)=>{const next=root.querySelector('[data-editor-section-key="'+CSS.escape(key)+'"]');(next?.parentElement.querySelector('[data-editor-icon="'+what+'"]:not(:disabled)')||next?.querySelector('summary')||addSection).focus({preventScroll:true});};
  summary.append(title);detail.append(summary,body);if(compact)wrapper.append(detail);
  const bar=make('div',undefined,'block-actions');if(compact)bar.classList.add('tutorial-editor-section-actions');bar.append(action('↑ Хэсэг',()=>{if(si>0){change(()=>[sections[si-1],sections[si]]=[sections[si],sections[si-1]],s,true);if(compact)focusSection(sectionKey,'up');}},'up'),action('↓ Хэсэг',()=>{if(si<sections.length-1){change(()=>[sections[si+1],sections[si]]=[sections[si],sections[si+1]],s,true);if(compact)focusSection(sectionKey,'down');}},'down'),action('Хэсэг хувилах',()=>{if(sections.length>=80)return;const key=crypto.randomUUID();change(()=>{const copy={...structuredClone(s),key};for(const block of copy.blocks){if(block.key)block.key=crypto.randomUUID();if(block.type==='quiz')block.quizId='q-'+crypto.randomUUID();}sections.splice(si+1,0,copy);opened.add(copy.key);},s,true);if(compact)focusSection(key,'summary');},'duplicate'),action('Хэсэг хасах',()=>{const next=sections[si+1]?.key||sections[si-1]?.key;change(()=>sections.splice(si,1),s,true);if(compact)focusSection(next||'','summary');},'remove'));boundary(bar.children[0],si===0);boundary(bar.children[1],si===sections.length-1);boundary(bar.children[2],sections.length>=80);if(compact){
    if(root.id==='tutorial-admin-sections'&&s.blocks.some(b=>b.type==='diagram')){
     for(const [index,name] of ['up','down','duplicate','remove'].entries()){
      bar.children[index].querySelector('svg')?.replaceWith(graphBlockIcon(name));
     }
    }
    wrapper.append(bar);
   }
   let mounted=false,titleInput;function mount(){if(mounted)return;mounted=true;if(!compact)body.append(bar);titleInput=field(body,'Хэсгийн гарчиг',s.title,v=>{s.title=v;title.textContent=(si+1)+'. '+(v||'Шинэ хэсэг');options.outlineChanged?.(sections,si);},{rows:0});
   if(compact){titleInput.parentNode.hidden=!!s.title;titleInput.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key==='Escape'){event.preventDefault();if(s.title)titleInput.parentNode.hidden=true;summary.focus({preventScroll:true});}});}
   if(options.openGraphLibrary&&!slotMode)body.append(graphEntry(s,detail));
   s.blocks.forEach((b,bi)=>{const card=make('article',undefined,'editor-block'),bar=make('div',undefined,'block-actions');if(b.key)card.dataset.editorBlockKey=b.key;card.tabIndex=-1;if(compact)bar.classList.add('tutorial-editor-block-actions');const heading=slotMode&&isVisual(b)?'Graph Studio':root.id==='tutorial-admin-sections'&&['p','rich'].includes(b.type)?t('Текст','Text'):t(names[b.type]||b.type,englishTypes[b.type]||b.type);
   const blockTitle=make('strong',root.id==='tutorial-admin-sections'?heading:(bi+1)+'. '+heading);if(root.id==='tutorial-admin-sections')blockTitle.dataset.siteNoTranslate='';
   bar.append(blockTitle,action('↑',()=>{if(bi>0)change(()=>[s.blocks[bi-1],s.blocks[bi]]=[s.blocks[bi],s.blocks[bi-1]],b,true);},'up','Block дээш зөөх'),action('↓',()=>{if(bi<s.blocks.length-1)change(()=>[s.blocks[bi+1],s.blocks[bi]]=[s.blocks[bi],s.blocks[bi+1]],b,true);},'down','Block доош зөөх'),action('Хувилах',()=>{if(s.blocks.length<100)change(()=>s.blocks.splice(bi+1,0,{...structuredClone(b),key:crypto.randomUUID(),...(b.type==='quiz'?{quizId:'q-'+crypto.randomUUID()}: {})}),b,true);},'duplicate'),action('Хасах',()=>{change(()=>s.blocks.splice(bi,1),b,true);},'remove'));boundary(bar.children[1],bi===0);boundary(bar.children[2],bi===s.blocks.length-1);boundary(bar.children[3],s.blocks.length>=100);bar.children[1].setAttribute('aria-label','Block дээш зөөх');bar.children[2].setAttribute('aria-label','Block доош зөөх');card.append(bar);blockFields(card,b,si,bi);body.append(card);});
   if(compact){const insert=make('div',undefined,'editor-insert studio-editor-insert'),add=button(t('+ Блок нэмэх ▾','+ Add block ▾'),()=>blockPicker(s,add));add.setAttribute('aria-haspopup','dialog');add.dataset.openBlockPicker='';add.dataset.siteNoTranslate='';boundary(add,s.blocks.length>=100);insert.append(add);body.append(insert);refreshControls();return;}
   const insert=make('div',undefined,'editor-insert'),type=make('select');type.setAttribute('aria-label','Нэмэх block төрөл');for(const kind of availableTypes()){const o=make('option',kind==='diagram'?'Шинэ зураглал (Diagram)':names[kind]);o.value=kind;type.append(o);}if(slotMode)type.append(new Option('Graph Studio',visualSlot));insert.append(type,button('+ Block нэмэх',()=>{
    if(s.blocks.length>=100)return;
    const b=type.value===visualSlot?emptyVisual():createBlock(type.value);
    change(()=>s.blocks.push(b),s,true);
    if(type.value===visualSlot)visualControl(b.key)?.focus({preventScroll:true});
   }));
   const reusable=make('select');reusable.setAttribute('aria-label','Сургалтын block');for(const [value,label]of [['observation','Ажиглалт'],['proof','Баталгаа'],['complexity','Complexity'],['example','Жишээ'],['mistake','Түгээмэл алдаа'],['important','Implementation тайлбар']]){const o=make('option',label);o.value=value;reusable.append(o);}insert.append(reusable,button('+ Сургалтын хайрцаг',()=>{if(s.blocks.length<100)change(()=>s.blocks.push({...createBlock('callout'),tone:reusable.value,title:reusable.selectedOptions[0].textContent}),s,true);}));boundary(insert.children[1],s.blocks.length>=100);boundary(insert.children[3],s.blocks.length>=100);body.append(insert);refreshControls();}
   if(compact){
    const rename=()=>{detail.open=true;mount();titleInput.parentNode.hidden=false;titleInput.focus({preventScroll:true});titleInput.select();};
    summary.ondblclick=rename;summary.setAttribute('aria-keyshortcuts','F2');summary.title=t('Хэсгийн нэр солих: F2 эсвэл давхар дарна','Rename section: F2 or double-click');
    summary.addEventListener('keydown',event=>{if(event.key==='F2'){event.preventDefault();rename();}});
   }
   detail.ontoggle=()=>{if(detail.open){opened.add(sectionKey);mount();}else{opened.delete(sectionKey);if(activeVisualSection===s)closeGraphLibrary?.();}};if(detail.open)mount();root.append(wrapper);
  });refreshControls();options.outlineChanged?.(sections);
 }
 render();return {destroy(){destroyed=true;if(openPicker){openPicker.close();openPicker.remove();openPicker=null;}closeGraphLibrary?.();document.removeEventListener('selectionchange',selectionChanged);richCaptures=[];clearGridMath(root);clearVisualMath();root.replaceChildren();},refresh:render,refreshControls,sections};
}
