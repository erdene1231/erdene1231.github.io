import {graphLayerPlan,layerKey} from './graph-layer-order.js?v=165';

const propertyList=['form','size','height','radius','color','fill','stroke','strokeWidth','textColor','labelSize','annotationColor','annotationSize','annotationDx','annotationDy'];
export const inheritedVertexStyle=n=>n?Object.fromEntries(propertyList.filter(key=>Object.hasOwn(n,key)).map(k=>[k,n[k]])):{};
export const numericVertexLabel=v=>/^(0|[1-9][0-9]*)$/.test(v);
// Compare display labels only within the owning topology. IDs and authored
// spellings are never normalized in the document itself.
const labelKey=value=>value.trim().normalize('NFC');
export function hasVertexLabel(nodes,value,exceptId){
 const key=labelKey(value);
 return !!key&&nodes.some(n=>n.id!==exceptId&&labelKey(n.label)===key);
}
export function nextVertexLabel(nodes,first){
 while(hasVertexLabel(nodes,String(first)))first++;
 return String(first);
}
export function conflictingVertexLabel(graph,id,value){
 const ref=graphLayerPlan(graph,{all:true}).resolve('node',id);
 return hasVertexLabel(graphLayerTopology(graph,ref).nodes,value,id);
}
export function graphLayerTopology(g,ref){
 if(!ref)return null;
 const {resolve}=graphLayerPlan(g,{all:true}),key=layerKey(ref);
 const nodes=g.nodes.filter(n=>layerKey(resolve('node',n.id))===key);
 if(!nodes.length)return null;
 const ids=new Set(nodes.map(n=>n.id));
 const base=(ref[0]==='layer'?g.layers[ref[1]]?.indexBase:undefined)??(nodes[0].label==='0'?0:1);
 const edges=g.edges.flatMap(([u,v],i)=>ids.has(u)&&ids.has(v)?[{u,v,i,label:g.edgeStyles?.[i]?.label}]:[]);
 const numbers=new Map(nodes.map((n,i)=>[n.id,String(base+i)]));
 const words=(n,label)=>n.annotation??(numericVertexLabel(n.label)?undefined:n.label);
 return {ref,nodes,ids,base,edges,numbers,forceLength:ref[0]==='layer'?g.layers[ref[1]]?.forceLength:undefined,
  nodeText:nodes.map(n=>[numbers.get(n.id),words(n)].filter(x=>x!==undefined&&x!=='').join(' ')).join('\n'),
  edgeText:edges.map(({u,v,label})=>[numbers.get(u),numbers.get(v),label].filter(x=>x!==undefined&&x!=='').join(' ')).join('\n')};
}
export function setGraphLayerIndex(g,layer,base){
 if(base!==0&&base!==1)return false;
 const ref=['layer',layer],top=graphLayerTopology(g,ref);
 if(!top)return false;
 g.layers[layer].indexBase=base;
 // Keep custom node text and every internal ID; the scoped numerical labels
 // and plain-text export are independent of IDs used by edges/connectors.
 // A custom spelling such as " 2 " reserves its display label, too.
 const reserved=top.nodes.filter(n=>!numericVertexLabel(n.label));
 for(const [i,node] of top.nodes.entries())if(numericVertexLabel(node.label)){
  node.label=nextVertexLabel(reserved,base+i);
  reserved.push(node);
 }
 return true;
}

// A short or partially typed list must not delete links or overwrite another
// graph. Each stable row accepts whatever text follows its one/two indices.
export function readGraphLayerWeights(scope,value,kind){
 if(!scope||!['vertices','edges'].includes(kind))return null;
 const rows=String(value).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const entries=kind==='vertices'?scope.nodes.map(n=>[scope.numbers.get(n.id)]):
   scope.edges.map(e=>[scope.numbers.get(e.u),scope.numbers.get(e.v)]);
 if(rows.length!==entries.length)return null;
 const result=[];
 for(const [i,ids] of entries.entries()){
   const regex=ids.length===1?/^(\d+)(?:\s+(.+))?$/u:/^(\d+)\s+(\d+)(?:\s+(.+))?$/u;
   const match=regex.exec(rows[i]);if(!match||ids.some((id,j)=>match[j+1]!==id))return null;
   const weight=match[ids.length+1]??'';
   if(weight.length>100)return null;
   result.push(weight);
 }
 return result;
}

export function inspectGraphLayerEdgeEdits(scope,raw,limit){
 if(!scope)return {error:{code:'unavailable'}};
 const lines=String(raw).split(/\r?\n/).map((s,i)=>({text:s.trim(),row:i+1})).filter(x=>x.text);
 const weights=[],additions=[];
 for(const [i,{text,row}] of lines.entries()){
   const tokens=text.split(/\s+/u);
   const digits=tokens.slice(0,2).length===2&&tokens.slice(0,2).every(token=>/^\d+$/u.test(token));
   if(!digits)return {error:{code:'indices',row}};
   const m=/^(\d+)\s+(\d+)(?:\s+(.+))?$/u.exec(text);
   if(!m)return {error:{code:'indices',row}};
   const u=Number(m[1]),v=Number(m[2]),label=m[3]??'';
   if(!Number.isSafeInteger(u)||!Number.isSafeInteger(v)||u<scope.base||v<scope.base||
      u>=scope.base+limit||v>=scope.base+limit)return {error:{code:'range',row}};
   if(label.length>100)return {error:{code:'weight',row}};
   const old=scope.edges[i];
   if(old){
     if(m[1]!==scope.numbers.get(old.u)||m[2]!==scope.numbers.get(old.v))return {error:{code:'changed',row}};
     weights.push(label);
   }else additions.push({u,v,label});
 }
 if(lines.length<scope.edges.length)return {error:{code:'missing',row:lines.length?lines.at(-1).row+1:1}};
 return {weights,additions};
}
export function readGraphLayerEdgeEdits(scope,raw,limit){
 const parsed=inspectGraphLayerEdgeEdits(scope,raw,limit);
 return parsed.error?null:parsed;
}

// Direction is already an edge property in every saved and published format.
// Set explicit overrides only in this topology, never the legacy graph-wide flag.
const edgeDirection=(graph,i)=>graph.edgeStyles?.[i]?.direction??(graph.directed?'forward':'none');
export function graphLayerDirection(graph,scope){
 const directed=scope.edges.filter(({i})=>edgeDirection(graph,i)!=='none').length;
 return directed===0?'undirected':directed===scope.edges.length?'directed':'mixed';
}
// Uniform layer direction is authoritative for newly created edges. The
// existing document-wide default remains the fallback for a mixed or empty
// layer, where no earlier uniform layer preference is encoded in the schema.
export function graphLayerEdgeDefault(graph,scope){
 if(!scope?.edges.length)return undefined;
 const mode=graphLayerDirection(graph,scope);
 if(mode==='mixed')return undefined;
 const desired=mode==='directed'?'forward':'none';
 return desired===(graph.directed?'forward':'none')?undefined:desired;
}
export function setGraphLayerDirection(graph,scope,desired){
 if(!['directed','undirected'].includes(desired))return false;
 let changed=false;
 for(const {i} of scope.edges){
  if((edgeDirection(graph,i)!=='none')===(desired==='directed'))continue;
  graph.edgeStyles??=[];while(graph.edgeStyles.length<=i)graph.edgeStyles.push({});
  graph.edgeStyles[i].direction=desired==='directed'?'forward':'none';
  changed=true;
 }
 return changed;
}

// Recognize a true removal of complete rows, not a briefly invalid endpoint
// or weight. The actual deleted span distinguishes identical parallel edges.
export function deletedGraphLayerRows(scope,before,after,start,kind){
 if(!readGraphLayerWeights(scope,before,kind))return null;
 const end=start+before.length-after.length;
 if(end<=start||before.slice(0,start)+before.slice(end)!==after)return null;
 const removed=[],kept=[];
 let cursor=0,index=0;
 for(const line of before.split('\n')){
  const value=line.trim(),from=cursor+line.length-line.trimStart().length;
  cursor+=line.length+1;
  if(!value)continue;
  if(start<=from&&end>=from+value.length)removed.push(index);
  else kept.push(value);
  index++;
 }
 if(!removed.length||kept.join('\n')!==after.split('\n').map(s=>s.trim()).filter(Boolean).join('\n'))return null;
 return kind==='vertices'?removed.map(i=>scope.nodes[i].id):removed.map(i=>scope.edges[i].i);
}
