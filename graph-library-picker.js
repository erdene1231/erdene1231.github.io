import {listGraphs,getGraph,graphOptions} from './graph-library.js?v=149';

function el(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e;}
export function openGraphLibraryPicker({client,opener,sectionLabel,valid,onChoose}){
 const dialog=el('dialog');dialog.className='graph-library-picker';
 const caption=el('h2','Graph Studio-гийн граф оруулах');caption.id='graph-library-picker-title';dialog.setAttribute('aria-labelledby',caption.id);
 const note=el('p','Сонгосон графыг ноорогт хуулна. Graph Studio дахь эх граф өөрчлөгдөхгүй.');
 const destination=el('p','Оруулах хэсэг: '+sectionLabel);
 const label=el('label','Хадгалсан граф'),select=el('select');label.append(select);
 const info=el('p');info.setAttribute('role','status');
 const tools=el('div');tools.className='graph-library-picker-actions';
 const choose=el('button','Хичээлд хуулж оруулах');choose.type='button';choose.disabled=true;
 const refresh=el('button','Дахин ачаалах');refresh.type='button';
 const cancel=el('button','Болих');cancel.type='button';cancel.autofocus=true;
 const create=el('a','Graph Studio нээх ↗');create.href='graph-studio.html';create.target='_blank';create.rel='noopener noreferrer';
 tools.append(choose,refresh,cancel,create);dialog.append(caption,destination,note,label,info,tools);
 let closed=false,turn=0;const lifecycle=new AbortController();
 function close(){if(closed)return;closed=true;lifecycle.abort();dialog.close();dialog.remove();if(valid()&&opener.isConnected&&!opener.disabled)opener.focus({preventScroll:true});}
 const current=t=>!closed&&t===turn&&valid()&&opener.isConnected;
 async function load(){
  const t=++turn;refresh.disabled=choose.disabled=select.disabled=true;info.textContent='Графуудыг ачаалж байна…';
  try{
   const rows=await listGraphs(client);if(!current(t)){if(t===turn)close();return;}
   const options=graphOptions(rows);for(const option of options)if(option.value)option.dataset.savedGraphName='';
   select.replaceChildren(...options);select.disabled=choose.disabled=!rows.length;
   info.textContent=rows.length?'':'Хадгалсан граф байхгүй байна. Graph Studio дээр эхлээд графаа хадгалаарай.';
  }catch(e){if(current(t))info.textContent=e.message;else if(t===turn)close();}
  finally{if(current(t))refresh.disabled=false;}
 }
 choose.onclick=async()=>{
  const id=select.value;if(!id||!valid())return;const t=++turn;
  select.disabled=refresh.disabled=choose.disabled=true;info.textContent='Графыг ачаалж байна…';
  try{
   const row=await getGraph(client,id);if(!current(t)){if(t===turn)close();return;}
   close();onChoose(row.document,row.name);
  }catch(e){if(current(t)){info.textContent=e.message;select.disabled=refresh.disabled=choose.disabled=false;}else if(t===turn)close();}
 };
 refresh.onclick=load;cancel.onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 window.addEventListener('hashchange',()=>{if(!valid())close();},{signal:lifecycle.signal});
 document.body.append(dialog);dialog.showModal();void load();
 return close;
}
