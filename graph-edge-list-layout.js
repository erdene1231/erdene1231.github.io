// Initial placements for a competitive-programming input. Classify only
// simple acyclic components; other inputs retain their established layout.
export function arrangeInputForest(nodes, edges, directed=false) {
  if(nodes.length<2||!edges.length)return false;
  const index=new Map(nodes.map((n,i)=>[n.id,i]));
  const adjacency=nodes.map(()=>[]),parents=nodes.map((_,i)=>i),incoming=nodes.map(()=>0);
  function find(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  for(const [u,v] of edges){
    const a=index.get(u),b=index.get(v),p=find(a),q=find(b);
    if(p===q)return false; // Cycles, repeated edges and self-loops are valid, but not forest layouts.
    parents[p]=q;adjacency[a].push(b);adjacency[b].push(a);incoming[b]++;
  }
  const components=new Map();
  for(const [i] of nodes.entries()){const k=find(i);if(!components.has(k))components.set(k,[]);components.get(k).push(i);}
  const boxes=[...components.values()].map(component=>{
    const roots=directed?component.filter(i=>incoming[i]===0):[];
    const endpoints=component.filter(i=>adjacency[i].length<=1);
    const root=roots.length===1?roots[0]:component[0];
    if(endpoints.length<=2&&(!directed||endpoints.includes(root))){
      const from=directed?root:endpoints[0],positions=new Map(),w=Math.min(8,component.length);
      function visit(i,parent) {
        const k=positions.size,y=Math.floor(k/w),slot=k%w;
        positions.set(i,{x:y%2===0?slot:w-1-slot,y});
        for(const j of adjacency[i])if(j!==parent)visit(j,i);
      }
      visit(from,-1);
      return {positions,w,h:Math.ceil(component.length/w)};
    }
    let leaf=0,depth=0;
    const positions=new Map();
    function visit(i,parent,level){
      depth=Math.max(depth,level);
      const children=adjacency[i].filter(j=>j!==parent).sort((a,b)=>a-b);
      const x=children.length?
        children.map(j=>visit(j,i,level+1)).reduce((sum,v)=>sum+v,0)/children.length:leaf++;
      positions.set(i,{x,y:level});return x;
    }
    visit(root,-1,0);
    return {positions,w:leaf,h:depth+1};
  });
  // Pack fixed, ordered component blocks on separate horizontal shelves.
  // Leave a whole empty slot between components; even isolated vertices keep
  // a visible position outside the component they don't belong to.
  const shelves=[],maxCols=Math.max(8,Math.ceil(Math.sqrt(nodes.length)*2));
  let shelf=null;
  for(const box of boxes){
    if(!shelf||shelf.w+box.w+1>maxCols){shelf={w:0,h:0,boxes:[]};shelves.push(shelf);}
    const x=shelf.w?shelf.w+1:0;
    shelf.boxes.push({...box,x});shelf.w=x+box.w;shelf.h=Math.max(shelf.h,box.h);
  }
  const width=Math.max(...shelves.map(s=>s.w));
  const height=shelves.reduce((h,s)=>h+s.h,0)+shelves.length-1;
  const place=(v,span,start,end)=>span===1?50:Math.round((start+(end-start)*v/(span-1))*100)/100;
  let y=0;
  for(const row of shelves){
    for(const box of row.boxes)for(const [i,pt] of box.positions){
      nodes[i].x=place(pt.x+box.x+(width-row.w)/2,width,12,88);
      nodes[i].y=place(pt.y+y,height,12,88);
    }
    y+=row.h+1;
  }
  return true;
}
