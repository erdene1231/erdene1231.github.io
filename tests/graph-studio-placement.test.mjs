import test from 'node:test';
import assert from 'node:assert/strict';
import {objectBox,freePlacement} from '../graph-studio-placement.js';

test('a preset keeps its centered spot on an empty area',()=>{
  const want={x:30,y:30,w:40,h:40};
  assert.deepEqual(freePlacement([{x:0,y:0,w:10,h:10}],want),want);
});
test('a preset moves to the nearest free spot instead of covering an object',()=>{
  const taken={x:40,y:40,w:20,h:20},want={x:35,y:35,w:30,h:30};
  const placed=freePlacement([taken],want);
  assert.notDeepEqual(placed,want);
  assert.ok(placed.x+placed.w<=100&&placed.y+placed.h<=100&&placed.x>=0&&placed.y>=0);
  const b=placed,o=taken;
  assert.ok(!(b.x<o.x+o.w&&o.x<b.x+b.w&&b.y<o.y+o.h&&o.y<b.y+b.h));
});
test('a full board keeps the original spot',()=>{
  const want={x:20,y:20,w:60,h:60};
  assert.deepEqual(freePlacement([{x:0,y:0,w:100,h:100}],want),want);
});
test('object boxes cover boxes, endpoints, paths and text points',()=>{
  assert.deepEqual(objectBox({type:'rect',x:1,y:2,w:3,h:4}),{x:1,y:2,w:3,h:4});
  assert.deepEqual(objectBox({type:'line',x1:9,y1:1,x2:3,y2:5}),{x:3,y:1,w:6,h:4});
  assert.deepEqual(objectBox({type:'path',points:[{x:1,y:9},{x:5,y:2}]}),{x:1,y:2,w:4,h:7});
  assert.deepEqual(objectBox({type:'text',x:5,y:6}),{x:5,y:6,w:4,h:4});
  assert.equal(objectBox({}),null);
});
test('a preset that fits nowhere takes the spot covering the least',()=>{
  const taken={x:26,y:27,w:48,h:46},want={x:22.5,y:21,w:55,h:58};
  const placed=freePlacement([taken],want);
  const area=b=>Math.max(0,Math.min(b.x+b.w,taken.x+taken.w)-Math.max(b.x,taken.x))*Math.max(0,Math.min(b.y+b.h,taken.y+taken.h)-Math.max(b.y,taken.y));
  assert.ok(area(placed)<area(want)/2);
  assert.ok(placed.x>=0&&placed.y>=0&&placed.x+placed.w<=100&&placed.y+placed.h<=100);
});

test('places a full-height preset in the only legal gap, between old grid ticks',()=>{
  const boxes=[{x:0,y:0,w:30,h:100},{x:42,y:0,w:58,h:100}];
  const want={x:29,y:0,w:10,h:100};
  assert.deepEqual(freePlacement(boxes,want,{margin:1}),{...want,x:31});
});

test('handles fractional x and y boundaries without expanding the board',()=>{
  const want={x:3.875,y:3.875,w:2,h:2,kind:'preset'};
  const boxes=[
    {x:0,y:0,w:4,h:10}, {x:6.5,y:0,w:3.5,h:10},
    {x:0,y:0,w:10,h:4}, {x:0,y:6.5,w:10,h:3.5},
  ];
  assert.deepEqual(freePlacement(boxes,want,{maxX:10,maxY:10,margin:.25}),{...want,x:4.25,y:4.25});
  assert.deepEqual(freePlacement([], {...want,x:-1,y:9},{maxX:10,maxY:10}),{...want,x:0,y:8});
});

test('breaks equal-distance ties by y then x, independent of obstacle order',()=>{
  const want={x:4,y:4,w:2,h:2},box={x:4,y:4,w:2,h:2};
  const offscreen={x:-3,y:-3,w:1,h:1};
  const opts={maxX:10,maxY:10,margin:0};
  for(const boxes of [[box,offscreen],[offscreen,box]])
    assert.deepEqual(freePlacement(boxes,want,opts),{...want,y:2});
});

test('matches exhaustive search on seeded integer and fractional boards',()=>{
  // For integer geometry all critical coordinates are integers, so brute
  // force can enumerate the entire candidate lattice on these small boards.
  let state=123456789;
  const random=n=>(state=(Math.imul(1664525,state)+1013904223)>>>0)%n;
  const span=(a,al,b,bl)=>Math.max(0,Math.min(a+al,b+bl)-Math.max(a,b));
  let clear=0, covered=0;
  for(let k=0;k<1500;k++){
    const maxX=10,maxY=9,margin=random(3);
    const want={x:random(14)-2,y:random(13)-2,w:1+random(9),h:1+random(8)};
    const boxes=Array.from({length:random(11)},()=>({
      x:random(15)-2,y:random(14)-2,w:random(10),h:random(10)
    }));
    let best=null;
    for(let y=0;y<=maxY-want.h;y++)for(let x=0;x<=maxX-want.w;x++){
      const valid=boxes.every(b=>x>=b.x+b.w+margin||b.x>=x+want.w+margin||y>=b.y+b.h+margin||b.y>=y+want.h+margin);
      const cost=valid?-1:boxes.reduce((sum,b)=>sum+span(x,want.w,b.x,b.w)*span(y,want.h,b.y,b.h),0);
      const d=(x-want.x)**2+(y-want.y)**2;
      if(!best||cost<best.cost||(cost===best.cost&&d<best.d))best={x,y,cost,d};
    }
    if(best.cost===-1)clear++;else covered++;
    const scale=k%2?1:.125;
    const scaled=b=>({x:b.x*scale,y:b.y*scale,w:b.w*scale,h:b.h*scale});
    const actual=freePlacement(boxes.map(scaled),scaled(want),{maxX:maxX*scale,maxY:maxY*scale,margin:margin*scale});
    assert.deepEqual([actual.x,actual.y],[best.x*scale,best.y*scale],JSON.stringify({boxes,want,margin,best}));
  }
  assert.ok(clear>100&&covered>100,{clear,covered});
});
