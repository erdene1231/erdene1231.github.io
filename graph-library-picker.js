import {listGraphs,getGraph,graphOptions} from './graph-library.js?v=168';
import {prepareRasterImage,fitImageBox} from './graph-raster-image.js?v=156';
import {defaultCanvasBoard,artboardDimensions,normalizedHeightMinimum} from './graph-height.js?v=164';

function el(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e;}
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
 const destination=el('p','Оруулах хэсэг: '+sectionLabel);
 const label=el('label','Хадгалсан граф'),select=el('select');select.dataset.savedGraphList='';label.append(select);
 const info=el('p');info.setAttribute('role','status');
 const tools=el('div');tools.className='graph-library-picker-actions';
 const choose=el('button','Хичээлд хуулж оруулах');choose.type='button';choose.disabled=true;
 const refresh=el('button','Дахин ачаалах');refresh.type='button';
 const cancel=el('button','Болих');cancel.type='button';cancel.autofocus=true;
 const create=el('button','Graph Studio-д шинэ дүрс үүсгэх');create.type='button';
 const image=el('button','Хичээлийн зураг байршуулах');image.type='button';
 tools.append(choose,create);
 if(imageBlock)tools.append(image);
 tools.append(refresh,cancel);dialog.append(caption,destination);if(!fixedPosition)dialog.append(positionLabel);
 const stagedImage=el('div');dialog.append(stagedImage);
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
 if(fixedPosition&&imageBlock)dialog.append(fileInput);
 dialog.append(label,info,tools);
 let closed=false,turn=0,studio=null,committing=false,busy=false,listing=false,hasRows=false;
 const lifecycle=new AbortController();
 const remember=()=>{if(stage.file||stage.document)onStage?.(stage);};
 const selectedPosition=()=>fixedPosition?0:position.value===''?null:Number(position.value);
 const destinationCurrent=()=>!closed&&valid()&&opener.isConnected;
 const current=t=>destinationCurrent()&&t===turn;
 function controls(){
  if(closed)return;
  const staged=!!(stage.file||stage.document),ready=selectedPosition()!==null;
  label.hidden=choose.hidden=refresh.hidden=staged;
  image.hidden=!!stage.document&&!stage.file;
  create.textContent=stage.document?'Graph Studio-ийн засварыг үргэлжлүүлэх':stage.file?'Graph Studio-д зураг засах':'Graph Studio-д шинэ дүрс үүсгэх';
  image.textContent=stage.file?'Эх зургийг хичээлд байршуулах':'Хичээлийн зураг байршуулах';
  position.disabled=busy;select.disabled=busy||listing||!hasRows;
  choose.disabled=busy||listing||!hasRows||!ready;
  refresh.disabled=busy||listing;
  create.disabled=(busy&&!studio)||!ready;image.disabled=busy||!ready;
 }
 function close(reason='context'){
  if(closed||committing&&reason==='context')return;
  closed=true;lifecycle.abort();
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
   const {openTutorialGraph}=await import('./graph-studio.js?v=180');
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
  const t=++turn;listing=true;controls();info.textContent='Графуудыг ачаалж байна…';
  try{
   const rows=await listGraphs(client);if(!current(t)){if(t===turn)close();return;}
   const options=graphOptions(rows);for(const option of options)if(option.value)option.dataset.savedGraphName='';
   select.replaceChildren(...options);hasRows=rows.length>0;
   if(!busy)info.textContent=rows.length?'':'Хадгалсан граф байхгүй байна. Graph Studio дээр эхлээд графаа хадгалаарай.';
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
 refresh.onclick=load;cancel.onclick=()=>close('cancel');
 dialog.addEventListener('cancel',e=>{e.preventDefault();close('cancel');});
 window.addEventListener('hashchange',()=>{if(!valid())close();},{signal:lifecycle.signal});
 document.body.append(dialog);dialog.showModal();controls();
 if(!stage.file&&!stage.document)void load();
 return close;
}
