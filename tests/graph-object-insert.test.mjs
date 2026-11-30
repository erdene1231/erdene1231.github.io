import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateGraphGroups,remapGraphGroups} from '../graph-groups.js';
import {composeGraphInsertion,needsTopologyReveal} from '../graph-object-insert.js';
import {restoreTutorialGraph,splitGraphForLibrary} from '../graph-format.js';
const node=(id,x,y)=>({id,label:id,x,y}),rect=(x,y)=>({type:'rect',x,y,w:10,h:10});
const dest={type:'diagram',kind:'graph',nodes:[node('A',10,10),node('B',50,15)],edges:[['A','B']],directed:true,shapes:[rect(8,8)],caption:'Keep'};
const source={type:'diagram',kind:'graph',nodes:[node('A',20,20),node('C',65,50),node('D',88,84)],edges:[['A','C'],['C','D']],
 edgeStyles:[{direction:'both',label:'9'}],shapes:[rect(20,20),{type:'path',points:[{x:25,y:30,ox:45,oy:35},{x:55,y:75,ix:65,iy:82}]}],
 connectors:[{from:0,to:'A',direction:'forward'}],highlights:['A'],groups:[[['shape',0],['shape',1]]]};
test('non-destructive insertion remaps graph IDs/styles/connectors/groups atomically and serializes',()=>{
 const baseline=structuredClone(dest),raw=structuredClone(source),{document:next,groupIndex}=composeGraphInsertion(dest,source,{name:' Saved graph '});
 assert.deepEqual(dest,baseline);assert.deepEqual(source,raw);
 assert.deepEqual(next.nodes.slice(0,2),dest.nodes);assert.deepEqual(next.edges.slice(0,1),dest.edges);assert.equal(next.caption,'Keep');
 assert.equal(next.directed,true);assert.deepEqual(next.edgeStyles,[{},{direction:'both',label:'9'},{direction:'none'}]);
 const newID=next.nodes[2].id;assert.notEqual(newID,'A');
 assert.equal(next.nodes[2].label,'A');assert.deepEqual(next.edges[1],[newID,'C']);
 assert.deepEqual(next.connectors,[{from:1,to:newID,direction:'forward'}]);
 assert.deepEqual(next.highlights,[newID]);assert.equal(groupIndex,1);
 assert.deepEqual(next.groups[0],[['shape',1],['shape',2]]);
 assert.deepEqual(next.groups[1],{kind:'graph',name:'Saved graph',members:
   [['node',newID],['node','C'],['node','D'],['edge',1],['edge',2],['shape',1],['shape',2],['connector',0]]});
 assert.deepEqual(restoreTutorialGraph(splitGraphForLibrary({...next,key:'k'}).document,{key:'k'}).groups,next.groups);
});
test('graph rows enforce native membership, bounded name and one typed owner per reference',()=>{
 const ok={kind:'graph',members:[['node','A']]};
 assert.equal(validateGraphGroups({...dest,groups:[ok]}),true);
 const invalid=[{kind:'graph',members:[['shape',0]]},{...ok,name:' \n '},{...ok,name:'🙂'.repeat(101)},
  {...ok,members:[['node','A'],['edge',0]]},{...ok,extra:1},{...ok,members:[['node','A'],['node','A']]}];
 for(const row of invalid)assert.throws(()=>validateGraphGroups({...dest,groups:[row]}));
 assert.throws(()=>validateGraphGroups({...dest,groups:[ok,ok]}));
 const scene={...dest,groups:[{name:'Good',kind:'graph',members:[['node','A'],['shape',0]]}]};
 remapGraphGroups(scene,{node:()=>undefined});assert.equal(scene.groups,undefined);assert.equal(scene.shapes.length,1);
});
test('library scenes retain existing graph objects, ordinary groups and loose cross-graph edges',()=>{
 const input={...source,groups:[...source.groups,{kind:'graph',name:'Already typed',members:[['node','A'],['node','C'],['edge',0]]}]};
 const next=composeGraphInsertion(dest,input).document;
 assert.equal(next.groups.length,3);assert.equal(next.groups[1].name,'Already typed');
 assert(!next.groups[2].members.some(([kind,i])=>kind==='edge'&&i===2));
 assert.equal(next.edges.length,3);
});
test('shapes-only neutral placeholders are replaced but hidden actual topology requires consent',()=>{
 const neutral={type:'diagram',kind:'graph',shapesOnly:true,nodes:[{id:'canvas',label:'·',x:50,y:50}],edges:[],shapes:[rect(4,4)]};
 assert.equal(needsTopologyReveal(neutral),false);
 const next=composeGraphInsertion(neutral,source).document;
 assert.equal(next.shapesOnly,undefined);assert.equal(next.nodes.length,source.nodes.length);assert.notEqual(next.nodes[0].id,'canvas');
 assert.deepEqual(next.shapes[0],neutral.shapes[0]);
 const hidden={...dest,shapesOnly:true};assert.equal(needsTopologyReveal(hidden),true);
 assert.throws(()=>composeGraphInsertion(hidden,source),/зөвшөөрнө/);
 assert.deepEqual(composeGraphInsertion(hidden,source,{revealExisting:true}).document.nodes.slice(0,2),dest.nodes);
 assert.throws(()=>composeGraphInsertion({...dest,nodes:Array.from({length:31},(_,i)=>node('n'+i,10,10)),edges:[]},source),/багтаамжаас/);
});

test('inserting a saved graph preserves a locked pen angle on a tall board',()=>{
 const model=structuredClone(source);
 Object.assign(model.shapes[1].points[0],{ix:19,iy:36,linked:true,handleAngle:127.5});
 const taller={...dest,artboard:{width:800,height:480,heightUnits:700}};
 const placed=composeGraphInsertion(taller,model).document;
 const anchor=placed.shapes[2].points[0];
 assert.equal(anchor.linked,true);assert.equal(anchor.handleAngle,127.5);
 assert.deepEqual(splitGraphForLibrary(placed).document.shapes[2].points[0],anchor);
});
