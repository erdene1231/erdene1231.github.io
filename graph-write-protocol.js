// The capability is a read-only response from the guarded backend. Never attach
// its transport marker to a local document, an export, or a recovery record.
const version=152;
const marker='__erdeneGraphWriter';
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const texts={
 backend:['Онлайн сан энэ графын форматыг аюулгүй хадгалах шинэчлэл хүлээж байна. Одоогийн засвараа JSON хуулбараар хадгалаад дараа нь дахин оролдоно уу.',
          'The online library needs an update to save this graph format safely. Download a JSON copy of your edits and try again after the update.'],
 client:['Граф засварлагчийн шинэ хувилбар шаардлагатай. Одоогийн засвараа JSON хуулбараар хадгалаад хуудсыг дахин ачаална уу.',
         'A newer editor is required. Download a JSON copy of your edits, then reload the page.'],
};
function incompatible(kind){
 const english=globalThis.document?.documentElement?.lang==='en';
 return Object.assign(Error(texts[kind][english?1:0]),{code:'GRAPH_WRITER_COMPATIBILITY'});
}
// These JSON features have no representation in the current account schema.
// Check the whole payload, including translated tutorials and problem statements.
export function localGraphFeature(block){
 if(block?.type!=='diagram'||!['graph','tree'].includes(block.kind))return '';
 if(Array.isArray(block.edgeStyles)&&block.edgeStyles.some(e=>object(e)&&Object.hasOwn(e,'hideLabel')))return 'hideLabel';
 if(Array.isArray(block.connectors)&&block.connectors.some(c=>object(c)&&Object.hasOwn(c,'route')))return 'route';
 for(const shape of Array.isArray(block.shapes)?block.shapes:[]){
  if(shape?.type==='image'&&Object.hasOwn(shape,'fit'))return 'fit';
  if(shape?.type==='path'){
   if(Object.hasOwn(shape,'join'))return 'join';
   if(Object.hasOwn(shape,'cap'))return 'cap';
  }
  if(shape?.type==='pie'&&Array.isArray(shape.series)&&!shape.series.some(item=>item?.value>0))return 'pie';
 }
 return '';
}
export function assertGraphAccountSupport(body){
 const pending=[body];
 while(pending.length){
  const value=pending.pop();
  if(!value||typeof value!=='object')continue;
  const feature=localGraphFeature(value);
  if(feature){
   const error=incompatible('backend');
   error.message+=' ('+feature+')';
   throw error;
  }
  for(const child of Object.values(value))if(child&&typeof child==='object')pending.push(child);
 }
}
function protectedGraph(block){
 if(block?.type!=='diagram'||!['graph','tree'].includes(block.kind))return false;
 const height=block.artboard?.heightUnits;
 return Object.hasOwn(block,'layers')||block.nodes?.length===0||block.artboard?.contentScale!==undefined||(Array.isArray(block.shapes)&&block.shapes.some(s=>object(s)&&(Object.hasOwn(s,'visualScale')||s.type==='table'&&(Object.hasOwn(s,'rowHeights')||Object.hasOwn(s,'columnWidths')))))||block.lessonGrid?.kind==='table'||
  (typeof height==='number'&&(height<100||!Number.isInteger(height)))||
  (Array.isArray(block.nodes)&&block.nodes.some(n=>object(n)&&Object.hasOwn(n,'fixed')));
}
export function needsGraphWriter(body){
 const inSections=part=>Array.isArray(part?.sections)&&part.sections.some(s=>
  Array.isArray(s?.blocks)&&s.blocks.some(protectedGraph));
 return protectedGraph(body)||inSections(body)||Object.values(body?.translations??{}).some(inSections);
}

const missingCapability=new Set(['P0002','PGRST202','42883']);
async function checkLegacyTarget(client,graph,id,upgrade){
 if(graph&&id===null)return; // New graph; there is no stored representation to lose.
 const {data,error}=await client.rpc(graph?'get_my_studio_graph':'admin_tutorial_document',{p_id:id});
 if(error)return error;
 if(graph){
  if(data?.id!==id||!object(data.document)||needsGraphWriter(data.document))throw incompatible(upgrade);
 }else{
  if(!object(data)||!Object.hasOwn(data,'current')||!Object.hasOwn(data,'draft'))throw incompatible(upgrade);
  for(const row of [data.current,data.draft]){
   if(row!==null&&(!object(row?.body)||row.body.id!==id||needsGraphWriter(row.body)))throw incompatible(upgrade);
  }
 }
}
// A fresh transport may be loaded by an older cached editor. Only a caller
// that understands the graph format may claim the protocol on its behalf.
export async function writeGraphPayload(client,name,args,{graphWriterProtocol,current=()=>true}={}){
 const graph=name==='save_my_studio_graph',key=graph?'p_document':'p_body',body=args[key];
 if(!object(body)||Object.hasOwn(body,marker))throw incompatible('client');
 assertGraphAccountSupport(body);
 const probe=await client.rpc('get_my_studio_graph',{p_id:null});
 if(!current())throw Error('Хэрэглэгч эсвэл засварлаж буй баримт өөрчлөгдсөн байна.');
 const backendReady=!probe.error&&probe.data?.graphWriterProtocol===version;
 if(!backendReady&&!probe.error)throw incompatible('client');
 // An authorization, network or unexpected protocol error must not downgrade.
 if(probe.error&&!missingCapability.has(probe.error.code))return probe;
 let payload=body;
 if(graphWriterProtocol===version&&backendReady){
  payload={...body,[marker]:version};
 }else{
  const upgrade=graphWriterProtocol===version?'backend':'client';
  if(needsGraphWriter(body))throw incompatible(upgrade);
  const error=await checkLegacyTarget(client,graph,graph?args.p_id:body.id,upgrade);
  if(error)return {error};
  if(!current())throw Error('Хэрэглэгч эсвэл засварлаж буй баримт өөрчлөгдсөн байна.');
 }
 const result=await client.rpc(name,{...args,[key]:payload});
 if(['GRAPH_WRITER_UPGRADE_REQUIRED','INVALID_GRAPH_WRITER_PROTOCOL'].includes(result.error?.message))throw incompatible('client');
 return result;
}
