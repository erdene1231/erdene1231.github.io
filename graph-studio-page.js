import {parseWeightedEdgeList} from './graph-edge-list.js?v=109';
import {mountGraphStudio,sampleGraph} from './graph-studio.js?v=111';
import {graphName,getGraph,listGraphs,graphOptions,saveGraph} from './graph-library.js?v=111';

const $=id=>document.getElementById(id);
const key='erdene.graph-studio.v1';
const storage=$('gs-storage'),status=$('gs-account-status'),select=$('gs-saved-graphs'),name=$('gs-graph-name');
const open=$('gs-open-graph'),refresh=$('gs-refresh-graphs'),create=$('gs-new-graph'),home=$('gs-local-graph'),save=$('gs-save-graph'),copy=$('gs-copy-graph');
const file=$('gs-file');
const msg=s=>{status.textContent=s;};
let studio,client,actor=null,epoch=0,version=0,job=null,listTurn=0,listing=false;
let mode='local',record=null,savedVersion=0;
const dirty=()=>mode==='account'&&(!record||version!==savedVersion||name.value.trim()!==record.name);
const mayLeave=()=>{studio?.finishMotion();return !dirty()||window.confirm('Энэ графын хадгалаагүй өөрчлөлтийг орхих уу?');};
function readLocal(){
 try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):sampleGraph();}
 catch{return sampleGraph();}
}
function updateStorage(){
 if(mode==='account')storage.textContent=record?(dirty()?'Санд хараахан хадгалаагүй өөрчлөлт байна.':'Граф таны хувийн санд хадгалагдсан.'):
  'Энэ графыг нэр өгч санд хадгалаарай. Хөтчийн ноорог өөрчлөгдөхгүй.';
}
function updateControls(){
 $('gs-account-controls').hidden=!actor;$('gs-login').hidden=!!actor;
 home.hidden=mode==='local';copy.hidden=!record;
 select.disabled=!select.options.length||listing||!!job;
 open.disabled=select.disabled;refresh.disabled=listing||!!job;
 for(const input of [create,home,save,copy])input.disabled=!!job;
 $('gs-import').disabled=!!job;
}
function localSave(){
 try{localStorage.setItem(key,JSON.stringify(studio.value({finishMotion:false})));storage.textContent='Ноорог энэ хөтөч дээр хадгалагдлаа.';}
 catch{storage.textContent='Энэ өөрчлөлт хадгалагдаагүй. Оройн текст хоосон эсэх, хөтчийн хадгалах эрхийг шалгана уу.';}
}
function mount(doc){
 // Separate instances also isolate Undo history across documents and accounts.
 const next=mountGraphStudio($('gs-app'),doc,{onChange(){version++;if(mode==='local')localSave();else updateStorage();}});
 studio?.destroy();studio=next;version=0;savedVersion=0;
}
function openLocal(){
 try{mount(readLocal());storage.textContent='Энэ хөтөч дээр нооргийг автоматаар хадгална.';}
 catch{mount(sampleGraph());storage.textContent='Хадгалсан нооргийг уншиж чадсангүй. Жишээ граф нээлээ.';}
 mode='local';record=null;name.value='';updateControls();
}
function openAccount(doc,row){
 mount(doc);mode='account';record=row;name.value=row?.name??'';updateStorage();updateControls();
}
async function loadList(preferred,quiet=false){
 if(!actor)return;
 const turn=++listTurn,uid=actor,generation=epoch;
 listing=true;if(!quiet)msg('Хадгалсан графуудыг ачаалж байна…');updateControls();
 const current=()=>turn===listTurn&&uid===actor&&generation===epoch;
 try{
  const rows=await listGraphs(client);if(!current())return;
  const old=preferred||select.value;select.replaceChildren(...graphOptions(rows));
  if(rows.some(r=>r.id===old))select.value=old;
  if(!quiet)msg(rows.length?'Графууд зөвхөн таны бүртгэлд харагдана.':'Таны санд граф алга. Нэр өгөөд одоо зурж буй графаа хадгалах боломжтой.');
 }catch(e){if(current())msg(e.message);}
 finally{if(current()){listing=false;updateControls();}}
}
function begin(){if(job||!actor)return null;const turn={epoch,actor};job=turn;updateControls();return turn;}
const current=turn=>job===turn&&turn.epoch===epoch&&turn.actor===actor;
function finish(turn){if(current(turn)){job=null;updateControls();}}
refresh.onclick=()=>void loadList();
open.onclick=async()=>{
 const id=select.value;if(!id)return;
 const turn=begin();if(!turn)return;msg('Графыг ачаалж байна…');
 try{
  const row=await getGraph(client,id);if(!current(turn))return;
  if(!mayLeave()){msg('Одоогийн графыг хэвээр үлдээлээ.');return;}
  openAccount(row.document,row);msg('«'+row.name+'» графыг нээлээ.');
 }catch(e){if(current(turn))msg(e.message);}
 finally{finish(turn);}
};
create.onclick=()=>{
 if(!actor||job||!mayLeave())return;
 openAccount({type:'diagram',kind:'graph',nodes:[{id:'0',label:'0',x:50,y:45}],edges:[]},null);
 msg('Шинэ граф нээлээ. Хөтчийн ноорог өөрчлөгдөөгүй.');name.focus();
};
home.onclick=()=>{
 if(!actor||job||!mayLeave())return;openLocal();msg('Энэ хөтчийн ноорог нээгдлээ.');
};
name.addEventListener('input',updateStorage);
async function store(asCopy=false){
 const turn=begin();if(!turn)return;
 try{
  const providedName=graphName(name.value),document=studio.value(),edited=version,ref=asCopy?null:record;
  msg('Графыг санд хадгалж байна…');
  const row=await saveGraph(client,{id:ref?.id,name:providedName,document,revision:ref?.revision});
  if(!current(turn))return;
  // Edits made while the RPC was pending are still unsaved; never rewind the canvas.
  mode='account';record=row;savedVersion=edited;
  if(name.value.trim()===providedName)name.value=row.name;
  updateStorage();msg('«'+row.name+'» граф хадгалагдлаа.');void loadList(row.id,true);
 }catch(e){if(current(turn))msg(e.message);}
 finally{finish(turn);}
}
save.onclick=()=>void store();
copy.onclick=()=>void store(true);
name.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();void store();}});
const edgeDialog=$('gs-edge-list-dialog'),edgeText=$('gs-edge-list-text'),edgeNote=$('gs-edge-list-feedback');
const edgeBase=$('gs-edge-list-base'),edgeDirected=$('gs-edge-list-directed'),edgeCustom=$('gs-edge-list-custom');
const readEdgeList=()=>parseWeightedEdgeList(edgeText.value,{base:Number(edgeBase.value),directed:edgeDirected.checked,custom:edgeCustom.value});
let edgeSummaryTimer;
function updateEdgeSummary(){
 clearTimeout(edgeSummaryTimer);
 if(!edgeDialog.open)return;
 if(!edgeText.value.trim()){edgeNote.textContent='Графыг нээхээс өмнө оролтыг шалгана.';return;}
 try{
  const doc=readEdgeList();
  const notes=doc.nodes.filter(n=>n.annotation).length,weights=doc.edgeStyles?.filter(s=>s.label).length??0;
  edgeNote.textContent=doc.nodes.length+' орой, '+doc.edges.length+' ирмэг'+(notes?' · '+notes+' оройн утга':'')+(weights?' · '+weights+' ирмэгийн жин/шошго':'')+'.';
 }catch(e){edgeNote.textContent=e.message;}
}
edgeText.addEventListener('input',()=>{clearTimeout(edgeSummaryTimer);edgeSummaryTimer=setTimeout(updateEdgeSummary,180);});
for(const option of [edgeBase,edgeDirected,edgeCustom])option.addEventListener('change',updateEdgeSummary);
$('gs-edge-list').onclick=()=>{edgeCustom.value='auto';edgeDialog.showModal();edgeText.focus();updateEdgeSummary();};
$('gs-edge-list-close').onclick=()=>edgeDialog.close();
$('gs-edge-list-open').onclick=()=>{
 try{
  clearTimeout(edgeSummaryTimer);
  if(job)throw Error('Өмнөх үйлдэл дуусахыг хүлээнэ үү.');
  const doc=readEdgeList();
  if(mode==='local'){
   if(!window.confirm('Шинэ графыг нээвэл энэ хөтчийн одоогийн ноорог солигдоно. Үргэлжлүүлэх үү?'))return;
   studio.replace(doc);
  }else {
   if(!mayLeave())return;
   openAccount(doc,null);
  }
  edgeDialog.close();studio.message(doc.nodes.length+' орой, '+doc.edges.length+' ирмэгтэй граф үүсгэлээ.');
 }catch(e){edgeNote.textContent=e.message;}
};
$('gs-import').onclick=()=>file.click();
file.onchange=async()=>{
 const generation=epoch,snapshot=studio;
 try{
  const f=file.files?.[0];if(!f||job)return;
  if(f.size>100000)throw Error('Графын JSON файл 100KB-ээс ихгүй байна.');
  const doc=JSON.parse(await f.text());
  if(generation!==epoch||snapshot!==studio||job)return;
  if(mode==='local')studio.replace(doc);
  else if(mayLeave()){
   openAccount(doc,null);msg('JSON-ийг шинэ граф болгож нээлээ. Сан дахь өмнөх граф өөрчлөгдөөгүй.');
  }
 }catch(e){if(generation===epoch&&snapshot===studio)studio.message(e instanceof SyntaxError?'JSON файлын бүтэц буруу.':e.message);}
 finally{file.value='';}
};
$('gs-export').onclick=()=>{
 try{
  const doc=studio.value(),blob=new Blob([JSON.stringify(doc,null,2)],{type:'application/json'});
  if(blob.size>100000)throw Error('Графын JSON файл 100KB-ээс ихгүй байна.');
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='graph.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  studio.message('Графыг JSON хэлбэрээр татлаа.');
 }catch(e){studio.message(e.message);}
};
window.addEventListener('beforeunload',event=>{studio?.finishMotion();if(dirty()){event.preventDefault();event.returnValue='';}});
let authKnown=false;
function authChanged(session){
 const uid=session?.user?.id??null;
 if(authKnown&&uid===actor)return;
 authKnown=true;const previousDirty=dirty();
 actor=uid;epoch++;job=null;listTurn++;listing=false;select.replaceChildren();
 if(mode==='account')openLocal();else name.value='';
 updateControls();
 if(uid){void loadList(undefined,previousDirty);if(previousDirty)msg('Бүртгэл солигдсон тул өмнөх графын хадгалаагүй засварыг хаалаа.');}
 else msg(previousDirty?'Бүртгэлээс гарсан тул онлайн графын хадгалаагүй засварыг хаалаа.':'Санд хадгалахын тулд нэвтэрнэ үү. Зурах, JSON болон хөтчийн ноорог нэвтрэхгүйгээр ажиллана.');
}
async function connect(){
 const cfg=window.THINK_CP_CONFIG;
 if(!cfg?.supabaseUrl||!cfg.supabaseKey){authChanged(null);return;}
 try{
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  client=createClient(cfg.supabaseUrl,cfg.supabaseKey);
  let authEvents=0;
  client.auth.onAuthStateChange((_event,session)=>{authEvents++;setTimeout(()=>authChanged(session),0);});
  const seq=authEvents,{data,error}=await client.auth.getSession();
  if(seq!==authEvents)return;if(error)throw error;authChanged(data.session);
 }catch{authChanged(null);msg('Нэвтрэлтийг шалгаж чадсангүй. Хөтчийн ноорог болон JSON ашиглаж болно.');}
}
openLocal();$('gs-login').hidden=true;void connect();
