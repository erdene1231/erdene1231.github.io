import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prerequisiteGraph,eulerTourSection} from '../tutorial-prerequisite-map.js';

const read=id=>JSON.parse(fs.readFileSync(new URL('../audit/conventional-names/'+id+'.json',import.meta.url))).body;
const chain=['dfs','tree-basics','lca','heavy-light-decomposition'];
const example=chain.map(read);
test('uses deduplicated direct prerequisiteIds, never related links, missing endpoints or drafts',()=>{
 const graph=prerequisiteGraph([
  {id:'a',related:['b'],prerequisiteIds:['unavailable']},
  {id:'b',prerequisiteIds:['a','a','unpublished']},
  {id:'c',prerequisiteIds:['b']},
  {id:'unpublished',published:false,prerequisiteIds:['a']},
 ]);
 assert.deepEqual([...graph.nodes.keys()],['a','b','c']);
 assert.deepEqual([...graph.before],[['a',[]],['b',['a']],['c',['b']]]);
 assert.deepEqual([...graph.after],[['a',['b']],['b',['c']],['c',[]]]);
 assert.equal(graph.edgeCount,2);assert.equal(graph.acyclic,true);
 assert.deepEqual(graph.treeExample,[]);
});
test('shows the known tree chain only if each canonical edge exists; Euler tour links to a real section',()=>{
 const graph=prerequisiteGraph(example);
 assert.deepEqual(graph.treeExample,chain);
 assert.equal(graph.edgeCount,3);
 assert.deepEqual(eulerTourSection(graph,'en'),{id:'lca',part:4,title:'Repeated traversal, RMQ and distances',lang:'en'});
 assert.deepEqual(eulerTourSection(graph,'mn'),{id:'lca',part:4,title:'Давтан тойролт, RMQ ба зай',lang:'mn'});
 assert.equal(eulerTourSection(prerequisiteGraph([...example,{id:'tree-euler-tour',title:'Euler tour'}]),'en'),null);
 const missingEdge=example.map(t=>t.id==='lca'?{...t,prerequisiteIds:t.prerequisiteIds.filter(id=>id!=='tree-basics')}:t);
 assert.deepEqual(prerequisiteGraph(missingEdge).treeExample,[]);
});
test('reports cyclic data as such without inventing or removing any of its links',()=>{
 const graph=prerequisiteGraph([{id:'a',prerequisiteIds:['b']},{id:'b',prerequisiteIds:['a']}]);
 assert.equal(graph.edgeCount,2);assert.equal(graph.acyclic,false);
 assert.deepEqual([...graph.after],[['a',['b']],['b',['a']]]);
});
