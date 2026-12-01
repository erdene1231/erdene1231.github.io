import {remapConnectors} from './graph-connectors.js?v=164';
import {graphPoint} from './graph-studio-layout.js?v=165';

const numericId = id => /^[0-9]+$/.test(id) ? BigInt(id) : null;

// JSON and tutorial validators limit IDs to 50 characters. Do not round
// imported identifiers to Number or wrap around when the next one won't fit.
export function nextGraphNodeId(nodes) {
  let highest=0n;
  for(const {id} of nodes){
    const value=numericId(id);
    if(value!==null&&value>highest)highest=value;
  }
  const next=String(highest+1n);
  return next.length<=50?next:null;
}

// Compute the entire transaction against original IDs and edge indices, then
// remap in one pass. A new ID can collide with a *different old* ID.
export function removeGraphItems(graph, nodeIds, edgeIndices, {compactIds=true}={}) {
  const oldNodes=graph.nodes;
  const nodes=oldNodes.filter(node=>!nodeIds.has(node.id));
  const removingNodes=nodes.length!==oldNodes.length;
  if(!removingNodes&&!edgeIndices.size)return graph;
  const next={...graph,nodes,edges:[]};
  if(graph.edgeStyles!==undefined)next.edgeStyles=[];

  let ids;
  if(removingNodes){
    const ranked=nodes.map(({id})=>({id,num:numericId(id)}));
    // Sort only the ranking, not the actual node array. Stable sort keeps
    // input order among nonnumeric IDs and numeric ties like 007 and 7.
    ranked.sort((a,b)=>a.num===b.num?0:a.num===null?1:b.num===null?-1:a.num<b.num?-1:1);
    ids=new Map(ranked.map(({id},i)=>[id,compactIds?String(i+1):id]));
    remapConnectors(next,undefined,id=>ids.get(id));
    next.nodes=nodes.map((node,i)=>{
      const id=ids.get(node.id);
      const updated={...node,id};
      if(node.label===node.id&&numericId(node.id)!==null)updated.label=id;
      // Imported JSON can use an implicit radial layout; materialize only
      // coordinates that would otherwise move when the total/index changes.
      if(node.x===undefined||node.y===undefined){
        const previous=graphPoint(node,oldNodes.indexOf(node),oldNodes.length), compacted=graphPoint(node,i,nodes.length);
        if(previous.x!==compacted.x)updated.x=previous.x;
        if(previous.y!==compacted.y)updated.y=previous.y;
      }
      return updated;
    });
    if(graph.highlights){
      // Skip dangling old references so a recycled ID cannot light up an
      // unrelated vertex. Preserve order of all live highlights.
      next.highlights=graph.highlights.filter(id=>ids.has(id)).map(id=>ids.get(id));
    }
  }

  for(const [i,edge] of graph.edges.entries()){
    if(edgeIndices.has(i)||(removingNodes&&edge.some(id=>!ids.has(id))))continue;
    next.edges.push(removingNodes?edge.map(id=>ids.get(id)):edge);
    if(i<graph.edgeStyles?.length)next.edgeStyles.push(graph.edgeStyles[i]);
  }
  return next;
}
