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
 for(const example of ['33 0','0 0','2 101','2 1','2 1\n1 0','2 1\n1 3','2 1\n2 1 4 1','2 0\n1 2','2 1\n1.5 2','2 1\n1 2 '+'S'.repeat(101),'x'.repeat(16001)])
  assert.throws(()=>parseWeightedEdgeList(example),Error);
});
test('accepts all three contest examples and keeps IDs independent from custom annotations',()=>{
 const tree=parseWeightedEdgeList('5\n1 2\n2 3\n2 4\n1 5');
 assert.equal(tree.nodes.length,5);assert.deepEqual(tree.edges,[['1','2'],['2','3'],['2','4'],['1','5']]);
 const graph=parseWeightedEdgeList('5 3\n1 2\n2 3\n1 3');
 assert.deepEqual(graph.nodes.map(n=>n.id),['1','2','3','4','5']);
 assert.deepEqual(graph.edges,[['1','2'],['2','3'],['1','3']]);
 const withValues=parseWeightedEdgeList('5 3\n5 9 10 //custom утгууд\n1 2\n2 3\n3 5');
 assert.deepEqual(withValues.nodes.map(n=>[n.id,n.label,n.annotation]),[
  ['1','1','5'],['2','2','9'],['3','3','10'],['4','4',undefined],['5','5',undefined]]);
 assert.deepEqual(withValues.edges,[['1','2'],['2','3'],['3','5']]);
 assert.deepEqual(parseWeightedEdgeList('5 3\n5 9 10\n1 2\n2 3\n3 5'),withValues);
 assert.ok([tree,graph,withValues].every(validateExtendedBlock));
});
test('does not drop an extra valid-looking edge unless interpretation was explicit',()=>{
 const input='5 3\n1 2 3\n1 2\n2 3\n3 5';
 assert.throws(()=>parseWeightedEdgeList(input),/m-тэй.*\/\/ custom/);
 const marked=parseWeightedEdgeList(input.replace('1 2 3','1 2 3 // custom: a'));
 const explicit=parseWeightedEdgeList(input,{custom:'vertices'});
 assert.deepEqual(marked,explicit);
 assert.deepEqual(marked.nodes.slice(0,3).map(n=>n.annotation),['1','2','3']);
 for(const input of ['5 3\n1 2 //custom\n1 2\n2 3','5 2\n1 2 //custom\n1 2\n2 3\n3 4','5\n1 2 // custom\n2 3'])
  assert.throws(()=>parseWeightedEdgeList(input),/утгын мөр|Утгын мөр/);
});
test('can instead apply one weight per edge or ignore the custom row',()=>{
 const text='5 3\n-5 9 0 // custom\n0 1\n1 2\n2 4';
 const weighted=parseWeightedEdgeList(text,{base:0,custom:'weights'});
 assert.deepEqual(weighted.edgeStyles,[{label:'-5'},{label:'9'},{label:'0'}]);
 assert.ok(weighted.nodes.every(n=>n.annotation===undefined));
 const mixed=text.replace('0 1','0 1 14');
 assert.throws(()=>parseWeightedEdgeList(mixed,{base:0,custom:'weights'}),/хоёуланд/);
 assert.throws(()=>parseWeightedEdgeList(text.replace('-5 9 0','-5 9'),{base:0,custom:'weights'}),/жингийн тоо/);
 const ignored=parseWeightedEdgeList(mixed,{base:0,custom:'ignore'});
 assert.deepEqual(ignored.edgeStyles,[{label:'14'},{},{}]);
 assert.ok(ignored.nodes.every(n=>n.annotation===undefined));
 const annotated=parseWeightedEdgeList(mixed,{base:0});
 assert.equal(annotated.nodes[0].id,'0');assert.equal(annotated.nodes[0].annotation,'-5');
 assert.deepEqual(annotated.edgeStyles,ignored.edgeStyles);
});
test('comments and blank lines do not change counts; errors identify source lines',()=>{
 const input='// tree\r\n\r\n3 // 3 vertices\r\n1 2 -9 // weight\r\n// skip\r\n2 3// compact comment';
 assert.deepEqual(parseWeightedEdgeList(input).edges,[['1','2'],['2','3']]);
 assert.deepEqual(parseWeightedEdgeList(input).edgeStyles,[{label:'-9'},{}]);
 assert.deepEqual(parseWeightedEdgeList('3 // isolates only').edges,[]);
 assert.throws(()=>parseWeightedEdgeList('5\n'+'1 2\n'.repeat(101)),/100 хүртэл/);
 assert.throws(()=>parseWeightedEdgeList(input.replace('2 3//','2 8//')),/6-р мөр/);
 assert.throws(()=>parseWeightedEdgeList('1 0\n3 4 // custom'),/n-ээс олон/);
 assert.throws(()=>parseWeightedEdgeList('1 0\n'+'a'.repeat(101)+' // custom'),/100 тэмдэгт/);
});

test('a 32-node graph remains fully editable; the 33rd exceeds the bound',()=>{
 const parsed=parseWeightedEdgeList('32 1\n1 32');
 assert.equal(parsed.nodes.length,32);
 assert.deepEqual(parsed.edges,[['1','32']]);
 assert.throws(()=>parseWeightedEdgeList('33 1\n1 33'));
});

test('the explicit artboard import accepts up to 64 vertices and lays out a grid',()=>{
 const result=parseWeightedEdgeList('64 2\n1 64\n8 57 5',{artboard:true});
 assert.deepEqual(result.artboard,{width:1200,height:800,heightUnits:100*800/1200,fontSize:16});
 assert.equal(result.nodes.length,64);
 assert.deepEqual(result.edges,[['1','64'],['8','57']]);
 assert.equal(result.edgeStyles[1].label,'5');
 assert.deepEqual([result.nodes[0].x,result.nodes[0].y],[8,8]);
 assert.deepEqual([result.nodes[63].x,result.nodes[63].y],[92,92]);
 assert(validateExtendedBlock(result));
 assert.throws(()=>parseWeightedEdgeList('64 0'));
 assert.throws(()=>parseWeightedEdgeList('65 0',{artboard:true}));
});

test('exact contest path and forest get connected readable arrangements without reordering IDs',()=>{
 const t=parseWeightedEdgeList('5\n1 2\n2 3\n3 4\n5 4');
 assert.deepEqual(t.edges,[['1','2'],['2','3'],['3','4'],['5','4']]);
 assert.deepEqual(t.nodes.map(({id,x,y})=>[id,x,y]),[
  ['1',12,50],['2',31,50],['3',50,50],['4',69,50],['5',88,50]]);
 const f=parseWeightedEdgeList('5 3\n1 2\n3 5\n5 4');
 assert.deepEqual(f.edges,[['1','2'],['3','5'],['5','4']]);
 const byId=Object.fromEntries(f.nodes.map(n=>[n.id,n]));
 assert(byId['1'].x<byId['2'].x&&byId['2'].x<byId['3'].x&&byId['3'].x<byId['5'].x&&byId['5'].x<byId['4'].x);
 assert(byId['3'].x-byId['2'].x>byId['5'].x-byId['3'].x);
 assert(f.nodes.every(n=>n.y===50));
 const isolated=parseWeightedEdgeList('7 3\n1 2\n3 5\n5 4');
 assert.deepEqual(isolated.nodes.slice(-2).map(n=>n.id),['6','7']);
 assert(new Set(isolated.nodes.map(n=>[n.x,n.y].join(','))).size===7);
});
test('roots branching trees by direction and packs a long path without overlaps in normalized points',()=>{
 const directed=parseWeightedEdgeList('5 4\n4 5\n4 1\n4 2\n2 3',{directed:true});
 const byId=Object.fromEntries(directed.nodes.map(n=>[n.id,n]));
 assert(byId['4'].y<byId['2'].y&&byId['2'].y<byId['3'].y);
 assert.deepEqual(directed.edges,[['4','5'],['4','1'],['4','2'],['2','3']]);
 const cols=Array.from({length:31},(_,i)=>i+1+' '+(i+2)).join('\n');
 const chain=parseWeightedEdgeList('32\n'+cols);
 assert(new Set(chain.nodes.map(n=>[n.x,n.y].join(','))).size===32);
 assert(new Set(chain.nodes.map(n=>n.y)).size>1);
 const cycle=parseWeightedEdgeList('3 3\n1 2\n2 3\n3 1');
 assert.deepEqual(cycle.nodes[0],{id:'1',label:'1',x:50,y:12});
});
