import test from'node:test';import assert from'node:assert/strict';import{validateExtendedBlock}from'../tutorial-blocks.js';
const old={type:'diagram',kind:'graph',nodes:[{id:'1',label:'1'},{id:'2',label:'2'}],edges:[['1','2']]};
test('legacy graph and optional custom presentation roundtrip safely',()=>{assert(validateExtendedBlock(old));const b=structuredClone(old);Object.assign(b.nodes[0],{color:'#aabbcc',textColor:'#000000',annotation:'d=7',annotationColor:'#123456',annotationDx:30,annotationDy:-35});b.edgeStyles=[{label:'-9',color:'#abcdef',labelDx:10,labelDy:20}];b.directed=true;assert(validateExtendedBlock(b));assert.deepEqual(JSON.parse(JSON.stringify(b)),b);for(const value of['red','url(javascript:1)','#fff',{},null,['#112233']]){const c=structuredClone(b);c.nodes[0].color=value;assert.throws(()=>validateExtendedBlock(c));}const c=structuredClone(b);c.nodes[0].annotationDx=101;assert.throws(()=>validateExtendedBlock(c));});

test('optional edge directions validate and preserve legacy graph semantics',async()=>{
 const {edgeMode}=await import('../graph-edge-routes.js');
 const b=structuredClone(old);b.directed=true;assert.equal(edgeMode(b,0).symbol,'→');
 for(const [direction,symbol] of [['forward','→'],['reverse','←'],['both','↔'],['none','—']]){
  b.edgeStyles=[{direction}];assert(validateExtendedBlock(b));
  assert.equal(edgeMode(JSON.parse(JSON.stringify(b)),0).symbol,symbol);
 }
 for(const direction of ['toString','__proto__','mixed','',null,['none'],{toString:()=> 'both'}]){
  b.edgeStyles=[{direction}];assert.throws(()=>validateExtendedBlock(b));
 }
 b.edgeStyles=[{}];b.directed=false;assert.equal(edgeMode(b,0).symbol,'—');
});
