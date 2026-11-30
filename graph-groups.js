// Editor metadata. A group contains existing drawable objects, not geometry
// of its own. Legacy documents stay byte-for-byte unchanged until grouped.
export const MAX_GRAPH_GROUPS=60;
export const MAX_GROUP_MEMBERS=120;
const fields=Object.freeze({node:'nodes',edge:'edges',shape:'shapes',connector:'connectors'});
const has=(o,k)=>Object.hasOwn(o,k);
export const groupMember=(kind,value)=>kind==='node'?{type:kind,id:value}:{type:kind,i:value};
export const memberValue=o=>o.type==='node'?o.id:o.i;
export function validateGraphGroups(graph){
 if(!has(graph,'groups'))return true;
 const ids=new Set((graph.nodes??[]).map(n=>n.id)),seen=new Set();
 const valid=ref=>{
  if(!Array.isArray(ref)||ref.length!==2||typeof ref[0]!=='string'||!has(fields,ref[0]))return false;
  const [type,value]=ref;
  if(type==='node'?typeof value!=='string'||!ids.has(value):
    !Number.isInteger(value)||value<0||value>=(graph[fields[type]]?.length??0))return false;
  const key=JSON.stringify(ref);if(seen.has(key))return false;seen.add(key);return true;
 };
 if(!Array.isArray(graph.groups)||graph.groups.length>MAX_GRAPH_GROUPS||
   Array.from(graph.groups).some(g=>!Array.isArray(g)||g.length<2||g.length>MAX_GROUP_MEMBERS||!Array.from(g).every(valid)))
   throw Error('Объектын бүлгийн тохиргоо буруу.');
 return true;
}

export function groupIndex(groups,obj){
 const id=memberValue(obj);
 return groups?.findIndex(g=>g.some(([type,ref])=>type===obj.type&&ref===id))??-1;
}

// Remap object references after a full edit. Unmentioned kinds keep their
// identities. A deleted reference maps to undefined and prunes only its member.
export function remapGraphGroups(graph,maps){
 if(!graph.groups)return;
 graph.groups=graph.groups.map(g=>g.flatMap(([type,value])=>{
  const next=maps[type]?maps[type](value):value;
  return next===undefined?[]:[[type,next]];
 })).filter(g=>g.length>=2);
 if(!graph.groups.length)delete graph.groups;
}

const indexMapper=(items,removed)=>{
 let next=0;const to=items.map((item,i)=>removed(item,i)?undefined:next++);
 return i=>to[i];
};
// Survivor arrays preserve order, even when vertex IDs are compacted. Edge
// or connector removals caused by deleted endpoints must be included in maps.
export function remapDeletedGraphGroups(before,after,deleted){
 if(!before.groups)return;
 const {nodes,edges,shapes,connectors}=deleted;
 const didDeleteEndpoint=end=>typeof end==='number'?shapes.has(end):nodes.has(end);
 const node=new Map(before.nodes.filter(n=>!nodes.has(n.id)).map((n,i)=>[n.id,after.nodes[i].id]));
 remapGraphGroups(after,{
  node:id=>node.get(id),
  edge:indexMapper(before.edges,(e,i)=>edges.has(i)||e.some(id=>nodes.has(id))),
  shape:indexMapper(before.shapes??[],(_,i)=>shapes.has(i)),
  connector:indexMapper(before.connectors??[],(c,i)=>connectors.has(i)||didDeleteEndpoint(c.from)||didDeleteEndpoint(c.to))
 });
}
