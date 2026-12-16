import {listGraphs,getGraph,graphOptions} from './graph-library.js?v=168';
import {prepareRasterImage,fitImageBox} from './graph-raster-image.js?v=156';
import {defaultCanvasBoard,artboardDimensions,normalizedHeightMinimum} from './graph-height.js?v=164';
import {renderGraphArtboard} from './graph-artboard.js?v=176';
import {siteLanguage,siteText} from './site-i18n.js?v=165';

function el(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e;}
const iconPaths={
 close:'m6 6 12 12M6 18 18 6',refresh:'M20 10a8 8 0 1 0-2.2 8.2M20 4v6h-6',
 add:'M12 5v14M5 12h14',image:'M4 4h16v16H4zM4 17l5-5 3 3 3-3 5 5m-4-9h.01'
};
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,value);
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',iconPaths[name]);svg.append(path);return svg;
}
const newBoard=()=>({type:'diagram',kind:'graph',shapesOnly:true,nodes:[{id:'canvas',label:'·',x:50,y:50}],edges:[],artboard:defaultCanvasBoard()});
export function openGraphLibraryPicker({client,opener,sectionLabel,valid,onChoose,blockLabels=[],imageBlock,uploadOriginal,
 stage={},initialPosition=blockLabels.length,fixedPosition=false,onPosition,onStage,onClose}){
 const dialog=el('dialog');dialog.className='graph-library-picker';
 const caption=el('h2','Graph Studio-оос оруулах');caption.id='graph-library-picker-title';dialog.setAttribute('aria-labelledby',caption.id);
 const positionLabel=el('label','Оруулах байрлал'),position=el('select');
 position.dataset.insertPosition='';
 if(initialPosition===null)position.add(new Option('Оруулах байрлал сонгоно уу','',true,true));
 blockLabels.forEach((text,i)=>position.add(new Option('↑ '+text,String(i))));
 position.add(new Option('Хэсгийн төгсгөлд',String(blockLabels.length)));
 position.value=initialPosition===null?'':String(initialPosition);positionLabel.append(position);
 const destination=el('p');
 const header=el('header'),heading=el('div');
 header.className='graph-picker-header';heading.append(caption,destination);
 const cross=el('button');cross.type='button';cross.className='graph-picker-icon';cross.append(icon('close'));
 header.append(heading,cross);
 const body=el('div');body.className='graph-picker-body';
 const label=el('label','Хадгалсан граф'),select=el('select');select.dataset.savedGraphList='';label.append(select);
 const info=el('p');info.setAttribute('role','status');
 const tools=el('footer');tools.className='graph-picker-footer';
 const utilities=el('div');utilities.className='graph-picker-utilities';
 const choose=el('button','Хичээлд хуулж оруулах');choose.type='button';choose.disabled=true;
 const refresh=el('button');refresh.type='button';refresh.className='graph-picker-icon';refresh.append(icon('refresh'));
 const cancel=el('button','Болих');cancel.type='button';cancel.autofocus=true;
 const create=el('button','Graph Studio-д шинэ дүрс үүсгэх');create.type='button';
 const image=el('button','Хичээлийн зураг байршуулах');image.type='button';
 choose.classList.add('graph-picker-primary');
 const record=el('div');record.className='graph-picker-record';
 const preview=el('div');preview.className='graph-picker-art';preview.hidden=true;
 preview.setAttribute('role','region');
 const note=el('p');note.className='graph-picker-copy-note';note.hidden=true;
 record.append(label,refresh);utilities.append(create);
 if(imageBlock)utilities.append(image);
 tools.append(cancel,choose);
 dialog.append(header,body,tools);if(!fixedPosition)body.append(positionLabel);
 const stagedImage=el('div');body.append(stagedImage);
 function showImageMetadata(){
  stagedImage.replaceChildren();
  if(!stage.file)return;
  stagedImage.append(el('p','Зураг: '+stage.file.name));
  const altLabel=el('label','Alt text — зураг юу харуулж байгааг тайлбарла'),alt=el('textarea');alt.rows=2;alt.maxLength=500;alt.value=stage.alt||'';altLabel.append(alt);
  const captionLabel=el('label','Caption'),description=el('textarea');description.rows=2;description.maxLength=2000;description.value=stage.caption||'';captionLabel.append(description);
  alt.oninput=()=>{stage.alt=alt.value;remember();};description.oninput=()=>{stage.caption=description.value;remember();};
  stagedImage.append(altLabel,captionLabel);
 }
 showImageMetadata();
 const fileInput=el('input');fileInput.type='file';fileInput.accept='image/png,image/jpeg,image/webp';fileInput.hidden=true;
 fileInput.setAttribute('aria-label','Tutorial зураг upload');
 if(fixedPosition&&imageBlock)body.append(fileInput);
 body.append(record,preview,note,info,utilities);
 let closed=false,turn=0,previewTurn=0,studio=null,committing=false,busy=false,listing=false,hasRows=false,previewRow=null;
 const lifecycle=new AbortController();
 const remember=()=>{if(stage.file||stage.document)onStage?.(stage);};
 const selectedPosition=()=>fixedPosition?0:position.value===''?null:Number(position.value);
 const destinationCurrent=()=>!closed&&valid()&&opener.isConnected;
 const current=t=>destinationCurrent()&&t===turn;
 function controls(){
  if(closed)return;
  const staged=!!(stage.file||stage.document),ready=selectedPosition()!==null;
  record.hidden=choose.hidden=staged;
  preview.hidden=note.hidden=staged||!hasRows;
  image.hidden=!!stage.document&&!stage.file;
  create.replaceChildren(icon('add'),stage.document?siteText('Graph Studio-ийн засварыг үргэлжлүүлэх','Resume in Graph Studio'):stage.file?siteText('Graph Studio-д зураг засах','Edit image in Graph Studio'):siteText('Graph Studio-д шинэ дүрс үүсгэх','Create in Graph Studio'));
  image.replaceChildren(icon('image'),stage.file?siteText('Эх зургийг хичээлд байршуулах','Upload the original image'):siteText('Хичээлийн зураг байршуулах','Upload lesson image'));
  position.disabled=busy;select.disabled=busy||listing||!hasRows;
  choose.disabled=busy||listing||!hasRows||!ready;
  refresh.disabled=busy||listing;
  create.disabled=(busy&&!studio)||!ready;image.disabled=busy||!ready;
 }
 function refreshNames(){
  caption.textContent=siteText('Graph Studio-оос оруулах','Insert from Graph Studio');
  destination.textContent=siteText('Оруулах хэсэг: ','Insert into section: ')+sectionLabel;destination.dataset.siteNoTranslate='';
  closeLabel(cross,siteText('Хаах','Close'));
  closeLabel(refresh,siteText('Жагсаалт шинэчлэх','Refresh graph list'));
  preview.setAttribute('aria-label',siteText('Графын урьдчилсан харагдац','Graph preview'));
  note.textContent=siteText('Хичээлд бие даасан хуулбар орно. Эх граф хадгалагдана.','An independent copy is inserted. The original stays in the library.');
  choose.textContent=siteText('Хичээлд хуулж оруулах','Copy into lesson');cancel.textContent=siteText('Болих','Cancel');
 }
 function closeLabel(button,label){button.title=label;button.setAttribute('aria-label',label);}
 function paintPreview(row){
  const data=row.document.artboard?row.document:{...row.document,artboard:defaultCanvasBoard()};
  preview.replaceChildren(renderGraphArtboard(data,{lang:siteLanguage(),label:row.name}));
 }
 async function previewSelection(){
  const id=select.value,t=++previewTurn;previewRow=null;preview.replaceChildren();
  if(!id||!destinationCurrent())return;
  preview.setAttribute('aria-busy','true');
  const phase=el('p',siteText('Урьдчилсан харагдац ачаалж байна…','Loading preview…'));preview.append(phase);
  const canPaint=()=>destinationCurrent()&&t===previewTurn&&id===select.value;
  try{const row=await getGraph(client,id);if(canPaint()){paintPreview(row);previewRow=row;}}
  catch{if(canPaint())phase.textContent=siteText('Урьдчилан харах боломжгүй.','Preview unavailable.');}
  finally{if(canPaint())preview.setAttribute('aria-busy','false');}
 }
 function close(reason='context'){
  if(closed||committing&&reason==='context')return;
  closed=true;previewTurn++;previewRow=null;lifecycle.abort();
  if(studio?.open)studio.close();
  dialog.close();dialog.remove();
  if(reason==='context')remember();
  onClose?.(reason);
  if(valid()&&opener.isConnected&&!opener.disabled)opener.focus({preventScroll:true});
 }
 function targetPosition(){const index=selectedPosition();if(index===null)return false;onPosition?.(index);remember();return true;}
 position.onchange=()=>{targetPosition();controls();};
 fileInput.onchange=()=>{
  if(!destinationCurrent()||!fileInput.files?.[0])return;
  stage.file=fileInput.files[0];remember();showImageMetadata();controls();stagedImage.querySelector('textarea')?.focus();
 };
 function insert(doc,name){
  if(!destinationCurrent()||!targetPosition()){close('context');return false;}
  committing=true;
  try{
   if(onChoose(doc,name,selectedPosition())===false){committing=false;close('context');return false;}
   close('inserted');return true;
  }finally{committing=false;}
 }
 create.onclick=async()=>{
  if(busy||!destinationCurrent()||!targetPosition())return;
  busy=true;controls();
  try{
   const {openTutorialGraph}=await import('./graph-studio.js?v=218');
   if(!destinationCurrent()){close('context');return;}
   let document=stage.document;
   if(!document){
    document=newBoard();
    if(stage.file){
     // The author explicitly opts into the bounded Studio raster. Keep the
     // original File untouched for protected upload or later recovery.
     if([...stage.alt||''].length>100)throw Error('Graph Studio-ийн Alt text 100 тэмдэгтээс ихгүй байна.');
     info.textContent='Зургийг бэлтгэж байна…';
     const raster=await prepareRasterImage(stage.file);
     if(!destinationCurrent()){close('context');return;}
     const {width:w,height:h}=artboardDimensions(document.artboard);
     const shape={type:'image',...fitImageBox(raster,{w,h},{x:50,y:50},{minHeight:normalizedHeightMinimum(document.artboard.heightUnits)}),src:raster.src,lockAspect:true};
     if(stage.alt)shape.alt=stage.alt;
     document.shapes=[shape];if(stage.caption)document.caption=stage.caption;
    }
    stage.document=document;remember();
   }
   info.textContent='';
   studio=openTutorialGraph(document,doc=>{stage.document=doc;remember();return insert(doc);},create,{onChange:doc=>{stage.document=doc;remember();},restoreFocus:false});
   studio.addEventListener('close',()=>{studio=null;busy=false;controls();if(!closed)create.focus({preventScroll:true});},{once:true});controls();
  }catch(e){if(!closed)info.textContent=e.message;}
  finally{if(!studio){busy=false;controls();}}
 };
 image.onclick=async()=>{
  if(busy||!imageBlock||!destinationCurrent()||!targetPosition())return;
  if(!stage.file){if(fixedPosition)fileInput.click();else insert(imageBlock());return;}
  if(!uploadOriginal)return;
  // No empty block is added before verified upload. The original File stays
  // staged, so failed decoding/storage or a context change is recoverable.
  if(!stage.alt?.trim()){info.textContent='Зургийн Alt text оруулна уу.';return;}
  busy=true;controls();info.textContent='Зургийг шалгаж upload хийж байна…';
  try{
   const result=await uploadOriginal(stage.file,destinationCurrent);
   if(!destinationCurrent()){close('context');return;}
   insert({...imageBlock(),...result,alt:stage.alt,caption:stage.caption||''});
  }catch(e){if(!destinationCurrent())close('context');else info.textContent=e.message||'Зургийг upload хийж чадсангүй.';}
  finally{busy=false;controls();}
 };
 async function load(){
  const selected=select.value,t=++turn;previewTurn++;previewRow=null;listing=true;preview.replaceChildren();preview.removeAttribute('aria-busy');controls();info.textContent='Графуудыг ачаалж байна…';
  try{
   const rows=await listGraphs(client);if(!current(t)){if(t===turn)close();return;}
   const options=graphOptions(rows);for(const option of options)if(option.value)option.dataset.savedGraphName='';
   select.replaceChildren(...options);hasRows=rows.length>0;
   if(rows.some(row=>row.id===selected))select.value=selected;
   if(!busy)info.textContent=rows.length?'':'Хадгалсан граф байхгүй байна. Graph Studio дээр эхлээд графаа хадгалаарай.';
   if(hasRows)void previewSelection();
  }catch(e){if(current(t)){if(!busy)info.textContent=e.message;}else if(t===turn)close();}
  finally{if(current(t)){listing=false;controls();}}
 }
 choose.onclick=async()=>{
  const id=select.value;if(busy||!id||!destinationCurrent()||!targetPosition())return;
  const t=++turn;busy=true;controls();info.textContent='Графыг ачаалж байна…';
  try{
   const row=await getGraph(client,id);if(!current(t)){if(t===turn)close();return;}
   insert(row.document,row.name);
  }catch(e){if(current(t))info.textContent=e.message;else if(t===turn)close();}
  finally{busy=false;controls();}
 };
 refresh.onclick=load;select.addEventListener('change',previewSelection);
 cancel.onclick=cross.onclick=()=>close('cancel');
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const box=dialog.getBoundingClientRect();
  if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)close('cancel');
 });
 dialog.addEventListener('cancel',e=>{e.preventDefault();close('cancel');});
 window.addEventListener('hashchange',()=>{if(!valid())close();},{signal:lifecycle.signal});
 window.addEventListener('erdene:site-language',()=>{
  if(!destinationCurrent()){close();return;}
  refreshNames();controls();
  if(previewRow)paintPreview(previewRow);
 },{signal:lifecycle.signal});
 refreshNames();document.body.append(dialog);dialog.showModal();controls();
 if(!stage.file&&!stage.document)void load();
 return close;
}
