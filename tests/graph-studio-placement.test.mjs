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
