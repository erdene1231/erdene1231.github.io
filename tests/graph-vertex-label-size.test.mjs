import test from 'node:test';
import assert from 'node:assert/strict';
import {vertexLabelSize,resizeExplicitVertexLabel} from '../graph-node-geometry.js';
test('automatic vertices keep existing font and doubling an explicit circle doubles its value size',()=>{
 assert.equal(vertexLabelSize({form:'circle',label:'A'},13),13);
 assert.equal(vertexLabelSize({size:72,label:'A'},13),26);
 assert.equal(vertexLabelSize({size:18,label:'A'},13),6.5);
});
test('short or narrow rectangles and wide values are bounded by usable interior',()=>{
 const label='WWWWWW';
 assert.ok(vertexLabelSize({form:'rect',size:26,height:90,label},16)<4);
 assert.ok(vertexLabelSize({form:'rect',size:90,height:12,label:'5'},16)<=12*.72);
 assert.ok(vertexLabelSize({form:'rect',size:65,height:40,label:'5'},16)>
           vertexLabelSize({form:'rect',size:32,height:40,label:'5'},16));
});

test('explicit vertex values scale proportionally and automatic text stays automatic',()=>{
 const circle={size:60,labelSize:16};
 resizeExplicitVertexLabel(circle,{width:30,height:30,labelSize:16});
 assert.equal(circle.labelSize,32);
 const rect={form:'rect',size:60,height:40,labelSize:12};
 resizeExplicitVertexLabel(rect,{width:60,height:10,labelSize:12});
 assert.equal(rect.labelSize,24);
 const auto={size:90};resizeExplicitVertexLabel(auto,{width:30,height:30});assert(!('labelSize' in auto));
 const small={size:8,labelSize:8};resizeExplicitVertexLabel(small,{width:80,height:80,labelSize:8});assert.equal(small.labelSize,8);
});
