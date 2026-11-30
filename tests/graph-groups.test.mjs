import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateGraphGroups,remapDeletedGraphGroups,remapGraphGroups} from '../graph-groups.js';
import {splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
const doc={type:'diagram',kind:'graph',
 nodes:[{id:'a',label:'A'},{id:'b',label:'B'},{id:'c',label:'C'}],
 edges:[['a','b'],['b','c'],['c','c']],
 shapes:[{type:'rect',x:4,y:4,w:4,h:4},{type:'text',x:10,y:10,text:'label'},{type:'brace',x1:0,y1:0,x2:100,y2:100}],
 connectors:[{from:0,to:1},{from:1,to:2}],
 groups:[[['node','a'],['shape',0],['connector',0],['edge',0]],[['node','c'],['connector',1],['edge',2]]]
};
test('accepts legacy and explicit groups, rejects invalid or duplicated exact refs',()=>{
 assert.equal(validateGraphGroups(doc),true);
 const old={...doc};delete old.groups;assert.equal(validateGraphGroups(old),true);
 for(const groups of [null,[[]],[[['node','absent'],['shape',1]]],[[['shape','1'],['edge',1]]],
  [[['shape',1],['edge',2.1]]],[[['edge',0],['edge',0]]],[[['group',0],['edge',1]]],
  [[['shape',1],['edge',0]],[['shape',1],['edge',2]]],
  [[['node','a',0],['edge',0]]], [[['shape',-1],['edge',0]]],[[['constructor',0],['edge',1]]],
  Array(61).fill([['shape',0],['shape',1]]), [Array(121).fill(['shape',0])]]){
  assert.throws(()=>validateGraphGroups({...doc,groups}),/Объектын бүлгийн тохиргоо буруу/);
 }
});
test('library metadata, own strict namespace, tutorial fields, JSON preserve identity',()=>{
 const {document,tutorialFields}=splitGraphForLibrary({...doc,key:'k'});
 assert.deepEqual(document.groups,doc.groups);assert.deepEqual(tutorialFields,{key:'k'});
 assert.deepEqual(restoreTutorialGraph(document,tutorialFields).groups,doc.groups);
 assert.throws(()=>restoreTutorialGraph(document,{groups:[]}));
});
test('remap implicit removals and numeric vertex renumbering against the old document',()=>{
 const before={...doc,connectors:[{from:0,to:'b'},{from:1,to:'c'}]};
 const after={...before,nodes:[{id:'1',label:'B'},{id:'2',label:'C'}],edges:[['1','2'],['2','2']],
  shapes:before.shapes.slice(1),connectors:[{from:0,to:'2'}]};
 remapDeletedGraphGroups(before,after,{nodes:new Set(['a']),edges:new Set(),shapes:new Set([0]),connectors:new Set()});
 assert.deepEqual(after.groups,[[['node','2'],['connector',0],['edge',1]]]);
 assert.deepEqual(before.groups,doc.groups);
 remapGraphGroups(after,{connector:()=>undefined});
 assert.deepEqual(after.groups,[[['node','2'],['edge',1]]]);
 remapGraphGroups(after,{edge:()=>undefined});
 assert.equal(Object.hasOwn(after,'groups'),false);
});
