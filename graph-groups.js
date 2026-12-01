// Editor metadata. A group contains existing drawable objects, not geometry
// of its own. Legacy documents stay byte-for-byte unchanged until grouped.
import {remapGraphLayers} from './graph-layer-order.js?v=158';
export const MAX_GRAPH_GROUPS=60;
export const MAX_GROUP_MEMBERS=120;
export const MAX_GRAPH_OBJECT_MEMBERS=324;
export const isGraphObject=row=>row?.kind==='graph'&&!Array.isArray(row);
export const groupRefs=row=>isGraphObject(row)?row.members:row;
const fields=Object.freeze({node:'nodes',edge:'edges',shape:'shapes',connector:'connectors'});
const has=(o,k)=>Object.hasOwn(o,k);
export const groupMember=(kind,value)=>kind==='node'?{type:kind,id:value}:{type:kind,i:value};
export const memberValue=o=>o.type==='node'?o.id:o.i;
export function validateGraphGroups(graph){
 if(!has(graph,'groups'))return true;
 const ids=new Set((graph.nodes??[]).map(n=>n.id)),seen=[new Set(),new Set()];
 function valid(ref,domain){
  if(!Array.isArray(ref)||ref.length!==2||typeof ref[0]!=='string'||!has(fields,ref[0]))return false;
  const [type,value]=ref;
  if(type==='node'?typeof value!=='string'||!ids.has(value):
    !Number.isInteger(value)||value<0||value>=(graph[fields[type]]?.length??0))return false;
  const key=JSON.stringify(ref);if(seen[domain].has(key))return false;seen[domain].add(key);return true;
 }
 function graphEdgeClosure(refs){
  const owned=new Set(refs.flatMap(([type,id])=>type==='node'?[id]:[]));
  return owned.size>0&&refs.every(([type,index])=>type!=='edge'||graph.edges[index].every(id=>owned.has(id)));
 }
 const rows=graph.groups;
 if(!Array.isArray(rows)||rows.length>MAX_GRAPH_GROUPS||Array.from(rows).some(row=>{
   const typed=isGraphObject(row),refs=groupRefs(row);
   return !Array.isArray(refs)||refs.length<(typed?1:2)||refs.length>(typed?MAX_GRAPH_OBJECT_MEMBERS:MAX_GROUP_MEMBERS)||
    (typed&&(Object.keys(row).some(k=>!['kind','name','members'].includes(k))||
      (has(row,'name')&&(typeof row.name!=='string'||!row.name.trim()||[...row.name].length>100))||
      !refs.some(r=>r?.[0]==='node')))||
    !Array.from(refs).every(ref=>valid(ref,typed?1:0))||(typed&&!graphEdgeClosure(refs));
 }))throw Error('Объектын бүлгийн тохиргоо буруу.');
 return true;
}

export function groupIndex(groups,obj,{ordinaryOnly=false}={}){
 const id=memberValue(obj),valid=row=>groupRefs(row).some(([type,ref])=>type===obj.type&&ref===id);
 if(!ordinaryOnly){
  const typed=groups?.findIndex(row=>isGraphObject(row)&&valid(row))??-1;
  if(typed!==-1)return typed;
 }
 return groups?.findIndex(row=>!isGraphObject(row)&&valid(row))??-1;
}

// Remap object references after a full edit. Unmentioned kinds keep their
// identities. A deleted reference maps to undefined and prunes only its member.
export function remapGraphGroups(graph,maps){
 const groupIndexMap=new Map();
 let nextGroup=0;
 if(graph.groups)graph.groups=graph.groups.flatMap((row,i)=>{

  const members=groupRefs(row).flatMap(([type,value])=>{
   const next=maps[type]?maps[type](value):value;
   return next===undefined?[]:[[type,next]];
  });
  if(isGraphObject(row)?!members.some(([kind])=>kind==='node'):members.length<2)return [];
  groupIndexMap.set(i,nextGroup++);
  return [isGraphObject(row)?{...row,members}:members];
 });
 if(!graph.groups?.length)delete graph.groups;
 remapGraphLayers(graph,{...maps,group:i=>groupIndexMap.get(i)});
}

const indexMapper=(items,removed)=>{
 let next=0;const to=items.map((item,i)=>removed(item,i)?undefined:next++);
 return i=>to[i];
};
// Survivor arrays preserve order, even when vertex IDs are compacted. Edge
// or connector removals caused by deleted endpoints must be included in maps.
export function remapDeletedGraphGroups(before,after,deleted){
 if(!before.groups&&!before.layerOrder&&!before.layers)return;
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
