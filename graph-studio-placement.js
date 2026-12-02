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
const overlaps=(a,b,m)=>a.x<b.x+b.w+m&&b.x<a.x+a.w+m&&a.y<b.y+b.h+m&&b.y<a.y+a.h+m;
export function freePlacement(boxes,want,{maxX=100,maxY=100,step=2,margin=1}={}){
  const live=boxes.filter(Boolean);
  if(!live.some(b=>overlaps(want,b,margin)))return want;
  const spots=[];
  for(let y=0;y<=maxY-want.h+1e-9;y+=step)for(let x=0;x<=maxX-want.w+1e-9;x+=step)
    spots.push({x,y,d:Math.hypot(x-want.x,y-want.y)});
  spots.sort((a,b)=>a.d-b.d);
  // With no free spot left, take the nearest one that covers the least.
  const covered=p=>live.reduce((sum,b)=>sum+Math.max(0,Math.min(p.x+want.w,b.x+b.w)-Math.max(p.x,b.x))*Math.max(0,Math.min(p.y+want.h,b.y+b.h)-Math.max(p.y,b.y)),0);
  let spot=spots.find(p=>!live.some(b=>overlaps({...want,x:p.x,y:p.y},b,margin)));
  if(!spot){
    let best=covered(want);
    for(const p of spots){const c=covered(p);if(c<best-1e-9){best=c;spot=p;}}
  }
  return spot?{...want,x:spot.x,y:spot.y}:want;
}
