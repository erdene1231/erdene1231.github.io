// A paint stack, independent of topology and selection groups. Stored refs
// are bottom-to-top. Legacy documents use their original category ordering.
const typed=row=>row?.kind==='graph'&&!Array.isArray(row);
export const layerKey=([kind,ref])=>kind+':'+ref;
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
export const topologyLayer=['graph',0];
const groupRefs=row=>typed(row)?row.members:[];
const visibleConnector=(g,c)=>!g.shapesOnly||(typeof c.from==='number'&&typeof c.to==='number');

function legacyLayerPlan(g,all){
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
// The drawing-only template needs one placeholder to satisfy the old node
// contract. Preserve genuinely authored references, but never promote this
// invisible sentinel to an editable layer when a shape is renamed or locked.
export function hasNeutralDrawingPlaceholder(g){
  const node=g.nodes[0],namesCanvas=([kind,id])=>kind==='node'&&id==='canvas';
  return g.shapesOnly&&g.nodes.length===1&&g.edges.length===0&&
    node.id==='canvas'&&node.label==='·'&&node.x===50&&node.y===50&&Object.keys(node).length===4&&
    !g.highlights?.length&&!(g.connectors??[]).some(c=>c.from==='canvas'||c.to==='canvas')&&
    !(g.groups??[]).some(row=>(typed(row)?row.members:row).some(namesCanvas))&&
    !(g.layers??[]).some(row=>row.members.some(namesCanvas));
}
export const MAX_DRAWING_LAYERS=256;
export function drawableRefs(g){
  return [...g.nodes.map(n=>['node',n.id]),...g.edges.map((_,i)=>['edge',i]),
    ...(g.shapes??[]).map((_,i)=>['shape',i]),...(g.connectors??[]).map((_,i)=>['connector',i])];
}
export function isLayerEditable(g,ref){
  if(!ref)return false;
  if(ref[0]!=='layer')return true;
  const row=g.layers?.[ref[1]];
  return !!row&&!row.hidden&&!row.locked;
}
export function graphLayerPlan(g,{all=false,includeHidden=false}={}){
  const legacy=legacyLayerPlan(g,all);
  if(!g.layers)return legacy;
  const owner=new Map();
  g.layers.forEach((row,i)=>row.members.forEach(ref=>owner.set(layerKey(ref),['layer',i])));
  const resolve=(k,id)=>owner.get(layerKey([k,id]))??legacy.resolve(k,id);
  const remaining=new Set(drawableRefs(g).filter(ref=>!owner.has(layerKey(ref))).map(ref=>layerKey(legacy.resolve(...ref))));
  const stack=g.layers.flatMap((row,i)=>row.hidden&&!all&&!includeHidden?[]:[['layer',i]]);
  stack.push(...legacy.stack.filter(ref=>remaining.has(layerKey(ref))));
  return {stack,resolve};
}
// Capture the existing paint stack only when a layer is authored. All references
// point to the original geometry, including topology hidden in shapes-only mode.
export function materializeGraphLayers(g,name){
  const {stack,resolve}=graphLayerPlan(g,{all:true}),members=new Map();
  const skipPlaceholder=hasNeutralDrawingPlaceholder(g);
  for(const ref of drawableRefs(g)){
    if(skipPlaceholder&&ref[0]==='node')continue;
    const key=layerKey(resolve(...ref));
    if(!members.has(key))members.set(key,[]);
    members.get(key).push(ref);
  }
  const mapping=new Map();
  const rows=stack.filter(ref=>ref[0]==='layer'||members.has(layerKey(ref))).map((ref,i)=>{
    mapping.set(layerKey(ref),i);
    return ref[0]==='layer'?g.layers[ref[1]]:{name:[...name(ref)].slice(0,100).join(''),members:members.get(layerKey(ref))??[]};
  });
  if(rows.length>MAX_DRAWING_LAYERS)throw Error('Давхаргын тоо хэтэрсэн.');
  g.layers=rows;delete g.layerOrder;
  return mapping;
}

export const layerFolderIndices=(g,folder)=>(g.layers??[]).flatMap((row,i)=>row.folder===folder?[i]:[]);
export function groupGraphLayers(g,indices){
  const rows=g.layers,selected=new Set(indices);
  if(!rows||selected.size<2||[...selected].some(i=>!rows[i]))return null;
  const folders=new Set([...selected].map(i=>rows[i].folder).filter(Boolean));
  rows.forEach((row,i)=>{if(folders.has(row.folder))selected.add(i);});
  const taken=new Set(rows.map(row=>row.folder));
  const folder=Array.from({length:MAX_DRAWING_LAYERS},(_,i)=>i+1).find(id=>!taken.has(id));
  if(!folder)return null;
  const highest=Math.max(...selected);
  const name=[...rows].reverse().find(row=>folders.has(row.folder)&&row.folderName)?.folderName;
  const gathered=rows.flatMap((row,i)=>{
    if(!selected.has(i))return [];
    const {folderName,...rest}=row;
    return [{...rest,folder,...(name?{folderName:name}:{})}];
  });
  g.layers=rows.flatMap((row,i)=>i===highest?gathered:selected.has(i)?[]:[row]);
  return folder;
}
// Keep the upper topology layer's place in the paint stack. Decorations of
// older mixed layers remain in their original paint slots.
export function mergeTopologyLayers(g,a,b){
  const rows=g.layers;
  if(!rows?.[a]||!rows?.[b])return null;
  if(a===b)return a;
  const topology=([kind])=>kind==='node'||kind==='edge';
  const upper=Math.max(a,b),lower=Math.min(a,b);
  const refs=[...rows[lower].members.filter(topology),...rows[upper].members.filter(topology)];
  if(!rows[a].members.some(([k])=>k==='node')||!rows[b].members.some(([k])=>k==='node'))return null;
  const old=rows[upper],merged={...old,members:refs};
  const restA=rows[lower].members.filter(ref=>!topology(ref)),restB=old.members.filter(ref=>!topology(ref));
  let index=-1;
  g.layers=rows.flatMap((row,i)=>{
    if(i===lower)return restA.length?[{...row,members:restA}]:[];
    if(i===upper){index=i-(restA.length?0:1)+(restB.length?1:0);return restB.length?[{...row,members:restB},merged]:[merged];}
    return [row];
  });
  return index;
}

// Remapping members during deletion does not change the layer indices. Remove
// any layer that lost its last object; preserve deliberate unused blank layers.
export function pruneVacantGraphLayers(before,after,removeIndex){
  if(!after.layers)return;
  after.layers=after.layers.filter((row,i)=>i!==removeIndex&&(row.members.length||!before.layers?.[i]?.members.length));
  if(!after.layers.length)delete after.layers;
}

export function ungroupGraphLayers(g,folder){
  for(const row of g.layers??[])if(row.folder===folder){delete row.folder;delete row.folderName;}
}

export const layerFolderName=(g,id)=>g.layers?.find(row=>row.folder===id&&row.folderName)?.folderName;
export function renameLayerFolder(g,id,value){
  const name=value.trim(),rows=layerFolderIndices(g,id);
  if(!name||[...name].length>100||!rows.length||layerFolderName(g,id)===name)return false;
  for(const i of rows)g.layers[i]={...g.layers[i],folderName:name};
  return true;
}

// Source and target are explicit layer indices or folder IDs. The stored
// stack is bottom to top, the panel is shown front to back.
export function moveGraphLayerRows(g,source,target,where){
  const rows=g.layers??[],block=([kind,i])=>kind==='folder'?layerFolderIndices(g,i):
    kind==='layer'&&rows[i]?[i]:[];
  if(!['above','below','inside'].includes(where))return null;
  const moving=block(source);
  if(!moving.length||where==='inside'&&(target[0]!=='folder'||source[0]==='folder'))return null;
  const at=target[0]==='root'?[]:block(target);
  if(target[0]!=='root'&&!at.length)return null;
  if(at.some(i=>moving.includes(i))&&!(source[0]==='layer'&&target[0]==='folder'))return null;
  const inFolder=target[0]==='folder'&&where==='inside'?target[1]:
    target[0]==='layer'?rows[at[0]].folder:null;
  if(source[0]==='folder'&&inFolder)return null; // no nested folder schema
  const placed=rows.map((_,i)=>i).filter(i=>!moving.includes(i));
  const remainingAnchor=at.filter(i=>!moving.includes(i));
  const anchor=where==='below'?Math.min(...remainingAnchor):Math.max(...remainingAnchor);
  const position=target[0]==='root'?(where==='above'?placed.length:0):
    !remainingAnchor.length?placed.filter(i=>i<at[0]).length:
    placed.indexOf(anchor)+(where==='below'?0:1);
  placed.splice(position,0,...moving);
  const structureChanged=source[0]==='layer'&&(rows[moving[0]].folder??null)!==(inFolder??null);
  if(!structureChanged&&placed.every((i,j)=>i===j))return null;
  const name=inFolder?layerFolderName(g,inFolder):null;
  g.layers=placed.map(i=>{
    const row=rows[i];
    if(!structureChanged||i!==moving[0])return row;
    const {folder,folderName,...rest}=row;
    return inFolder?{...rest,folder:inFolder,...(name?{folderName:name}:{})}:rest;
  });
  return source[0]==='folder'?source:['layer',placed.indexOf(moving[0])];
}

export function validateGraphLayers(g){
  if(Object.hasOwn(g,'layers')){
    if(Object.hasOwn(g,'layerOrder')||!Array.isArray(g.layers)||!g.layers.length||g.layers.length>MAX_DRAWING_LAYERS)throw Error('Давхаргын тохиргоо буруу.');
    const available=new Set(drawableRefs(g).map(layerKey));
    for(const row of g.layers){
      if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!['name','members','hidden','locked','folder','indexBase','folderName','forceLength'].includes(k))||
        typeof row.name!=='string'||!row.name.trim()||[...row.name].length>100||
        (Object.hasOwn(row,'indexBase')&&row.indexBase!==0&&row.indexBase!==1)||
        (Object.hasOwn(row,'folder')&&(!Number.isInteger(row.folder)||row.folder<1||row.folder>MAX_DRAWING_LAYERS))||
        (Object.hasOwn(row,'folderName')&&(!row.folder||typeof row.folderName!=='string'||!row.folderName.trim()||[...row.folderName].length>100))||
        (Object.hasOwn(row,'forceLength')&&(!Number.isFinite(row.forceLength)||row.forceLength<1||row.forceLength>100))||
        !Array.isArray(row.members)||row.members.length>324||['hidden','locked'].some(k=>Object.hasOwn(row,k)&&typeof row[k]!=='boolean'))
        throw Error('Давхаргын тохиргоо буруу.');
      for(const ref of row.members){
        if(!Array.isArray(ref)||ref.length!==2||!['node','shape','edge','connector'].includes(ref[0])||
          (ref[0]==='node'?typeof ref[1]!=='string':!Number.isInteger(ref[1]))||!available.delete(layerKey(ref)))throw Error('Давхаргын объект буруу.');
      }
    }
  }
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
  if(g.layers)g.layers=g.layers.map(row=>({...row,members:row.members.flatMap(([kind,ref])=>{
    const next=maps[kind]?maps[kind](ref):ref;
    return next===undefined?[]:[[kind,next]];
  })}));
  if(!g.layerOrder)return;
  const rest=g.layerOrder.flatMap(([kind,ref])=>{
    const value=maps[kind]?maps[kind](ref):ref;
    return value===undefined?[]:[[kind,value]];
  });
  if(rest.length)g.layerOrder=rest;else delete g.layerOrder;
}
export const usesLayerPaint=g=>!!g.layers?.length||!!g.layerOrder?.length||(g.groups??[]).some(typed);
export function paintGraphLayers(g,items){
  const {stack,resolve}=graphLayerPlan(g),buckets=new Map(stack.map(ref=>[layerKey(ref),[]]));
  for(const [kind,ref,element] of items)buckets.get(layerKey(resolve(kind,ref)))?.push(element);
  return stack.flatMap(ref=>{
    const key=layerKey(ref),contents=buckets.get(key);
    if(!contents?.length)return [];
    const layer=document.createElementNS('http://www.w3.org/2000/svg','g');
    if(ref[0]==='layer'&&g.layers[ref[1]].locked)layer.dataset.layerLocked='';
    layer.setAttribute('data-scene-layer',key);layer.append(...contents);
    return [layer];
  });
}
