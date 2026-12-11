// Inserted presets land in the nearest free spot of the board instead of on
// top of existing objects. Boxes use stored board units (0–100 on both axes).
export function objectBox(s){
  if(!s)return null;
  if(s.type==='path'&&Array.isArray(s.points)&&s.points.length){
    const xs=s.points.map(p=>p.x),ys=s.points.map(p=>p.y);
    return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
  }
  if([s.x1,s.y1,s.x2,s.y2].every(Number.isFinite))
    return {x:Math.min(s.x1,s.x2),y:Math.min(s.y1,s.y2),w:Math.abs(s.x2-s.x1),h:Math.abs(s.y2-s.y1)};
  if(Number.isFinite(s.x)&&Number.isFinite(s.y))return {x:s.x,y:s.y,w:s.w??4,h:s.h??4};
  return null;
}
const inBounds=(value,max)=>value>=0&&value<=max;
const clamp=(value,max)=>Math.max(0,Math.min(value,max));
const intervalOverlap=(a,width,b,length)=>Math.max(0,Math.min(a+width,b+length)-Math.max(a,b));

function sweepPoints(base){
  const rows=new Map();
  const point=y=>{
    if(!rows.has(y))rows.set(y,{y,starts:[],ends:[],slopes:[]});
    return rows.get(y);
  };
  base.forEach(point);
  return {point,sorted:()=>[...rows.values()].sort((a,b)=>a.y-b.y)};
}

const closer=(x,y,d,best)=>!best||d<best.d||(d===best.d&&(y<best.y||y===best.y&&x<best.x));

function nearestClear(blocked,want,px,py,lx,ly){
  const xs=new Set([0,px,lx]), ys=sweepPoints([0,py,ly]);
  for(const [i,{left,right,top,bottom}] of blocked.entries()){
    if(inBounds(left,lx))xs.add(left);
    if(inBounds(right,lx))xs.add(right);
    ys.point(top).starts.push(i);
    ys.point(bottom).ends.push(i);
  }
  const rows=ys.sorted();
  let best=null;
  for(const x of xs){
    const dx=(x-want.x)**2;
    if(best&&dx>best.d)continue;
    const activeX=blocked.map(b=>x>b.left&&x<b.right);
    let count=0;
    for(const {y,starts,ends} of rows){
      // Collision intervals are open. Remove their ends before checking the
      // point, then add their starts: even a zero-width clear gap is usable.
      for(const i of ends)if(activeX[i])count--;
      const d=dx+(y-want.y)**2;
      if(!count&&inBounds(y,ly)&&closer(x,y,d,best))best={x,y,d};
      for(const i of starts)if(activeX[i])count++;
    }
  }
  return best;
}

// The sum of actual overlap areas is linear in either coordinate with the
// other fixed, between these breakpoints. Sweeping y tracks the change in
// area slope; it avoids evaluating every box again at each (x,y) candidate.
function leastCovered(boxes,want,px,py,lx,ly){
  const xs=new Set([0,px,lx]), ys=sweepPoints([0,py,ly]);
  for(const [i,b] of boxes.entries()){
    for(const x of [b.x-want.w,b.x,b.x+b.w-want.w,b.x+b.w])
      if(inBounds(x,lx))xs.add(x);
    for(const [y,delta] of [[b.y-want.h,1],[b.y,-1],[b.y+b.h-want.h,-1],[b.y+b.h,1]])
      ys.point(y).slopes.push([i,delta]);
  }
  const rows=ys.sorted();
  let best=null;
  for(const x of xs){
    const widths=boxes.map(b=>intervalOverlap(x,want.w,b.x,b.w));
    let area=0,slope=0,previous=rows[0].y;
    for(const {y,slopes} of rows){
      area+=slope*(y-previous);
      if(inBounds(y,ly)){
        const cost=Math.max(0,area),d=(x-want.x)**2+(y-want.y)**2;
        if(!best||cost<best.cost-1e-9||(Math.abs(cost-best.cost)<=1e-9&&closer(x,y,d,best)))
          best={x,y,d,cost};
      }
      for(const [i,delta] of slopes)slope+=widths[i]*delta;
      previous=y;
    }
  }
  return best;
}

export function freePlacement(boxes,want,{maxX=100,maxY=100,margin=1}={}){
  const lx=maxX-want.w, ly=maxY-want.h;
  if(!(lx>=0&&ly>=0))return want; // The preset itself is larger than the board.
  const px=clamp(want.x,lx),py=clamp(want.y,ly);
  const live=boxes.filter(Boolean);
  const blocked=live.map(b=>({
    left:b.x-want.w-margin,right:b.x+b.w+margin,
    top:b.y-want.h-margin,bottom:b.y+b.h+margin
  })).filter(b=>b.left<b.right&&b.top<b.bottom);
  if(!blocked.some(b=>px>b.left&&px<b.right&&py>b.top&&py<b.bottom))
    return px===want.x&&py===want.y?want:{...want,x:px,y:py};
  // Obstacle and board edges partition origin space. In each feasible cell
  // the closest point is obtained by clamping the desired origin to that
  // cell. Its coordinates come from the edges or the board-clamped origin.
  // Both sweeps sort O(n) coordinates once and take O(n^2) time / O(n) space.
  const spot=nearestClear(blocked,want,px,py,lx,ly)||
    leastCovered(live,want,px,py,lx,ly);
  return {...want,x:spot.x,y:spot.y};
}
