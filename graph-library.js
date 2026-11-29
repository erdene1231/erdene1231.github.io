import {validateExtendedBlock} from './tutorial-blocks.js?v=112';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const graphFields=['type','kind','caption','directed','highlights'];
const nodeFields=['id','label','x','y','color','textColor','annotation','annotationColor','annotationDx','annotationDy'];
const edgeFields=['label','color','labelDx','labelDy','direction'];
const copyFields=(obj,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(obj,k)).map(k=>[k,obj[k]]));
export function graphSnapshot(document){
 if(document?.type!=='diagram'||!['graph','tree'].includes(document.kind))throw Error('Граф эсвэл модны зураглал сонгоно уу.');
 const doc={...copyFields(document,graphFields),
  nodes:document.nodes?.map(n=>copyFields(n,nodeFields)),edges:document.edges?.map(e=>Array.isArray(e)?[...e]:e)};
 if(document.edgeStyles!==undefined){
  if(!Array.isArray(document.edgeStyles))throw Error('Ирмэгийн тохиргоо буруу.');
  doc.edgeStyles=Array.from(document.edgeStyles,e=>{
   if(e!=null&&(typeof e!=='object'||Array.isArray(e)))throw Error('Ирмэгийн тохиргоо буруу.');
   const style=copyFields(e??{},edgeFields);
   if(style.direction!==undefined&&!['forward','reverse','both','none'].includes(style.direction))throw Error('Ирмэгийн чиглэл буруу.');
   return style;
  });
 }
 validateExtendedBlock(doc);
 const snapshot=structuredClone(doc);
 if(new TextEncoder().encode(JSON.stringify(snapshot)).length>100000)throw Error('Графын хэмжээ 100KB-ээс ихгүй байна.');
 return snapshot;
}
export function graphName(value){
 if(typeof value!=='string'||![...value.trim()].length||[...value.trim()].length>100)throw Error('Графын нэр 1–100 тэмдэгттэй байна.');
 return value.trim();
}
async function rpc(client,name,args){
 if(!client)throw Error('Эхлээд Erdene Club дээр нэвтэрнэ үү.');
 const {data,error}=await (args===undefined?client.rpc(name):client.rpc(name,args));
 if(error){
  if(error.code==='PGRST202'||error.code==='42883')throw Error('Графын онлайн сан хараахан идэвхжээгүй. Хөтчийн ноорог болон JSON ашиглаж болно.');
  if(['40001','PT409'].includes(error.code)||/revision_conflict/i.test(error.message??''))throw Error(name==='delete_my_studio_graph'
    ?'Энэ граф өөр газраас шинэчлэгдсэн тул устгаагүй. Дахин нээгээд устгана уу.'
    :'Энэ граф өөр газраас шинэчлэгдсэн. Дахин нээх эсвэл өөр нэрээр шинээр хадгалаарай.');
  if(['42501','PGRST301'].includes(error.code))throw Error('Графын санд хандах эрхгүй байна. Дахин нэвтэрч оролдоорой.');
  if(error.code==='P0002')throw Error('Хадгалсан граф олдсонгүй. Жагсаалтаа шинэчилнэ үү.');
  throw Error(error.message||'Графын сантай холбогдож чадсангүй.');
 }
 return data;
}
const graphId=id=>{if(typeof id!=='string'||!uuid.test(id))throw Error('Графын ID буруу байна.');return id;};
function metadata(row){return {id:graphId(row?.id),name:graphName(row?.name)};}
export function graphOptions(rows){
 const counts=new Map();
 for(const {name} of rows)counts.set(name,(counts.get(name)??0)+1);
 return rows.map(({name,id})=>new Option(counts.get(name)>1?name+' · '+id.slice(0,8):name,id));
}
function documentRow(row){
 if(!Number.isSafeInteger(row?.revision)||row.revision<1)throw Error('Серверийн графын хувилбар буруу байна.');
 return {...metadata(row),revision:row.revision,document:graphSnapshot(row.document)};
}
export async function listGraphs(client){
 const rows=await rpc(client,'list_my_studio_graphs');
 if(!Array.isArray(rows)||rows.length>100)throw Error('Графын сангийн хариу буруу байна.');
 return rows.map(metadata);
}
export async function getGraph(client,id){
 const row=documentRow(await rpc(client,'get_my_studio_graph',{p_id:graphId(id)}));
 if(row.id!==id)throw Error('Өөр графын мэдээлэл ирлээ. Дахин оролдоорой.');
 return row;
}
export async function saveGraph(client,{id=null,name,document,revision=0}){
 const row=documentRow(await rpc(client,'save_my_studio_graph',{
  p_id:id===null?null:graphId(id),p_name:graphName(name),p_document:graphSnapshot(document),p_revision:revision
 }));
 if(id!==null&&row.id!==id)throw Error('Өөр графын мэдээлэл ирлээ. Дахин оролдоорой.');
 return row;
}
export async function deleteGraph(client,{id,revision}){
 const target=graphId(id);
 if(!Number.isSafeInteger(revision)||revision<1)throw Error('Графын хувилбар буруу байна.');
 const row=await rpc(client,'delete_my_studio_graph',{p_id:target,p_revision:revision});
 if(row?.id!==target)throw Error('Өөр графын мэдээлэл ирлээ. Жагсаалтаа шинэчилнэ үү.');
}
