import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWeightedEdgeList} from '../graph-edge-list.js';
import {validateExtendedBlock} from '../tutorial-blocks.js';

test('one-based weighted input preserves node order, isolates, loops, and parallel edges',()=>{
 const d=parseWeightedEdgeList('5 4\n1 2 7\n2 3 -42\n1 2 A\n3 3', {directed:true});
 assert.equal(d.nodes.length,5);
 assert.deepEqual(d.edges,[['1','2'],['2','3'],['1','2'],['3','3']]);
 assert.deepEqual(d.edgeStyles,[{label:'7'},{label:'-42'},{label:'A'},{}]);
 assert.equal(d.directed,true);assert.equal(validateExtendedBlock(d),true);
});
test('zero-based and empty graphs build editable positions without forcing directed mode',()=>{
 const d=parseWeightedEdgeList('2 1\r\n0 1',{base:0});
 assert.deepEqual(d.nodes.map(n=>n.id),['0','1']);assert.deepEqual(d.edges,[['0','1']]);
 assert.equal(d.directed,undefined);assert.equal(validateExtendedBlock(d),true);
 const single=parseWeightedEdgeList('1 0');assert.deepEqual(single.nodes[0],{id:'1',label:'1',x:50,y:50});
});
test('rejects counts, invalid endpoints, extra columns and oversized input without partial output',()=>{
 for(const example of ['31 0','0 0','2 101','2 1','2 1\n1 0','2 1\n1 3','2 1\n2 1 4 1','2 0\n1 2','2 1\n1.5 2','2 1\n1 2 '+'S'.repeat(101),'x'.repeat(16001)])
  assert.throws(()=>parseWeightedEdgeList(example),Error);
});
