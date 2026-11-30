// A paint stack, independent of topology and selection groups. Stored refs
// are bottom-to-top. Legacy documents use their original category ordering.
const typed=row=>row?.kind==='graph'&&!Array.isArray(row);
export const layerKey=([kind,ref])=>kind+':'+ref;
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
export const topologyLayer=['graph',0];
const groupRefs=row=>typed(row)?row.members:[];
const visibleConnector=(g,c)=>!g.shapesOnly||(typeof c.from==='number'&&typeof c.to==='number');

export function graphLayerPlan(g,{all=false}={}){
  const owner=new Map(),graphs=[];
  (g.groups??[]).forEach((row,i)=>{
    if(!typed(row))return;
    const key=['group',i];graphs.push(key);
    for(const member of groupRefs(row))owner.set(layerKey(member),key);
  });
  const collect=(values,kind,filter=()=>true)=>values.flatMap((v,i)=>{
    const key=[kind,i];return !owner.has(layerKey(key))&&filter(v)?[key]:[];
  });
  const shape=collect(g.shapes??[],'shape');
  const links=collect(g.connectors??[],'connector',c=>all||visibleConnector(g,c));
  const other=(g.nodes??[]).some(n=>!owner.has(layerKey(['node',n.id])))||
    (g.edges??[]).some((_,i)=>!owner.has(layerKey(['edge',i])));
  const bare=(all||!g.shapesOnly)&&other?[topologyLayer]:[];
  const bundles=all||!g.shapesOnly?graphs:graphs.filter(([,i])=>groupRefs(g.groups[i]).some(([k,v])=>
    k==='shape'||(k==='connector'&&visibleConnector(g,g.connectors[v]))));
  const legacy=[...shape,...links,...bare,...bundles],allowed=new Set(legacy.map(layerKey));
  const authored=(g.layerOrder??[]).filter(ref=>allowed.has(layerKey(ref))),seen=new Set(authored.map(layerKey));
  // A newly added layer stays conveniently on top. Invisible references are
  // preserved by reorder operations and resume their prior slots on reveal.
  const stack=[...authored,...legacy.filter(ref=>!seen.has(layerKey(ref)))];
  const resolve=(kind,ref)=>owner.get(layerKey([kind,ref]))??(kind==='node'||kind==='edge'?topologyLayer:[kind,ref]);
  return {stack,resolve};
}
export function validateGraphLayers(g){
  if(!Object.hasOwn(g,'layerOrder'))return true;
  const rows=g.layerOrder,limit={shape:g.shapes?.length??0,connector:g.connectors?.length??0,group:g.groups?.length??0,graph:1};
  const seen=new Set();
  if(!Array.isArray(rows)||rows.length>221||Array.from(rows).some(r=>{
    if(!Array.isArray(r)||r.length!==2||!Object.hasOwn(limit,r[0])||typeof r[0]!=='string'||
       !Number.isInteger(r[1])||r[1]<0||r[1]>=limit[r[0]]||(r[0]==='group'&&!typed(g.groups[r[1]])))return true;
    const key=layerKey(r);if(seen.has(key))return true;seen.add(key);return false;
  }))throw Error('Давхаргын дараалал буруу.');
  return true;
}
export function shiftedGraphLayers(g,ref,delta){
  const {stack}=graphLayerPlan(g),i=stack.findIndex(x=>same(x,ref)),other=stack[i+delta];
  if(i<0||!other)return null;
  const full=graphLayerPlan(g,{all:true}).stack.slice();
  const a=full.findIndex(x=>same(x,ref)),b=full.findIndex(x=>same(x,other));
  [full[a],full[b]]=[full[b],full[a]];
  return full;
}
export function remapGraphLayers(g,maps){
  if(!g.layerOrder)return;
  const rest=g.layerOrder.flatMap(([kind,ref])=>{
    const value=maps[kind]?maps[kind](ref):ref;
    return value===undefined?[]:[[kind,value]];
  });
  if(rest.length)g.layerOrder=rest;else delete g.layerOrder;
}
export const usesLayerPaint=g=>!!g.layerOrder?.length||(g.groups??[]).some(typed);
export function paintGraphLayers(g,items){
  const {stack,resolve}=graphLayerPlan(g),buckets=new Map(stack.map(ref=>[layerKey(ref),[]]));
  for(const [kind,ref,element] of items)buckets.get(layerKey(resolve(kind,ref)))?.push(element);
  return stack.flatMap(ref=>{
    const key=layerKey(ref),contents=buckets.get(key);
    if(!contents?.length)return [];
    const layer=document.createElementNS('http://www.w3.org/2000/svg','g');
    layer.setAttribute('data-scene-layer',key);layer.append(...contents);
    return [layer];
  });
}
