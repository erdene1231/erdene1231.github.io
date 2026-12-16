import {writeGraphPayload} from './graph-write-protocol.js?v=157';
import {splitGraphForLibrary} from './graph-format.js?v=168';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function graphSnapshot(document){
 return splitGraphForLibrary(document).document;
}
export function graphName(value){
 if(typeof value!=='string'||![...value.trim()].length||[...value.trim()].length>100)throw Error('Графын нэр 1–100 тэмдэгттэй байна.');
 return value.trim();
}
export function graphFileName(name){
 // The library title stays verbatim. Only the exported basename must be safe
 // for Windows/macOS/Linux, including long multibyte titles.
 let title=String(name??'').replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g,'_').trim();
 title=title.replace(/[. ]+$/,'')||'graph';
 if(/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(title))title='_'+title;
 const utf8=new TextEncoder();let stem='',bytes=0;
 for(const ch of title){bytes+=utf8.encode(ch).length;if(bytes>240)break;stem+=ch;}
 return (stem.replace(/[. ]+$/,'')||'graph')+'.json';
}
async function rpc(client,name,args,writer){
 if(!client)throw Error('Эхлээд Erdene Club дээр нэвтэрнэ үү.');
 const {data,error}=name==='save_my_studio_graph'?await writeGraphPayload(client,name,args,writer):
  await (args===undefined?client.rpc(name):client.rpc(name,args));
 if(error){
  if(error.code==='23505'&&[error.message,error.details,error.hint].some(v=>/GRAPH_NAME_TAKEN/i.test(v??'')))
   throw Object.assign(Error('Таны санд ийм нэртэй граф байна. Графтаа өөр нэр өгнө үү.'),{code:'GRAPH_NAME_TAKEN'});
  if(error.code==='PGRST202'||error.code==='42883')throw Error('Графын онлайн сан хараахан идэвхжээгүй. Хөтчийн ноорог болон JSON ашиглаж болно.');
  if(['40001','PT409'].includes(error.code)||/revision_conflict/i.test(error.message??''))throw Error(name==='delete_my_studio_graph'
    ?'Энэ граф өөр газраас шинэчлэгдсэн тул устгаагүй. Дахин нээгээд устгана уу.'
    :name==='rename_my_studio_graph'?'Энэ граф өөр газраас шинэчлэгдсэн тул нэрийг өөрчлөөгүй. Графаа дахин нээж оролдоно уу.'
    :'Энэ граф өөр газраас шинэчлэгдсэн. Дахин нээх эсвэл өөр нэрээр шинээр хадгалаарай.');
  if(['42501','PGRST301'].includes(error.code))throw Error('Графын санд хандах эрхгүй байна. Дахин нэвтэрч оролдоорой.');
  if(error.code==='P0002')throw Error('Хадгалсан граф олдсонгүй. Жагсаалтаа шинэчилнэ үү.');
  throw Error(error.message||'Графын сантай холбогдож чадсангүй.');
 }
 return data;
}
const graphId=id=>{if(typeof id!=='string'||!uuid.test(id))throw Error('Графын ID буруу байна.');return id;};
function metadata(row){
 const result={id:graphId(row?.id),name:graphName(row?.name)};
 // Preserve the server's timestamp/revision as presentation and cache metadata.
 if(typeof row.updated_at==='string'&&Number.isFinite(Date.parse(row.updated_at)))result.updatedAt=row.updated_at;
 if(Number.isSafeInteger(row.revision)&&row.revision>0)result.revision=row.revision;
 return result;
}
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
export async function saveGraph(client,{id=null,name,document,revision=0,graphWriterProtocol},current){
 const row=documentRow(await rpc(client,'save_my_studio_graph',{
  p_id:id===null?null:graphId(id),p_name:graphName(name),p_document:graphSnapshot(document),p_revision:revision
 },{graphWriterProtocol,current}));
 if(id!==null&&row.id!==id)throw Error('Өөр графын мэдээлэл ирлээ. Дахин оролдоорой.');
 return row;
}
// This operation must never serialize the editor: the selected item may not be the open graph.
export async function renameGraph(client,{id,name,revision}){
 const target=graphId(id),title=graphName(name);
 if(!Number.isSafeInteger(revision)||revision<1)throw Error('Графын хувилбар буруу байна.');
 const row=documentRow(await rpc(client,'rename_my_studio_graph',{p_id:target,p_name:title,p_revision:revision}));
 if(row.id!==target||row.name!==title||row.revision!==revision+1)
  throw Error('Сангийн өөрчлөлтийг баталгаажуулж чадсангүй. Жагсаалтаа шинэчилнэ үү.');
 return row;
}
export async function deleteGraph(client,{id,revision}){
 const target=graphId(id);
 if(!Number.isSafeInteger(revision)||revision<1)throw Error('Графын хувилбар буруу байна.');
 const row=await rpc(client,'delete_my_studio_graph',{p_id:target,p_revision:revision});
 if(row?.id!==target)throw Error('Өөр графын мэдээлэл ирлээ. Жагсаалтаа шинэчилнэ үү.');
}
