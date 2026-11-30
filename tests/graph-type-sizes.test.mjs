import test from 'node:test';
import assert from 'node:assert/strict';
import {splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
import {vertexLabelSize} from '../graph-node-geometry.js';

function fixture(){
  return {type:'diagram',kind:'graph',key:'lesson',nodes:[
    {id:'1',label:'$x^2$',annotation:'$n$'},{id:'2',label:'A'}],
    edges:[['1','2']],edgeStyles:[{label:'$w$',direction:'none'}],
    shapes:[{type:'rect',x:5,y:5,w:18,h:9,text:'$r$'},{type:'text',x:70,y:60,text:'$s$'}],
    connectors:[{from:0,to:1,label:'$c$'}]};
}
const fields=[['nodes',0,'labelSize'],['nodes',0,'annotationSize'],['edgeStyles',0,'labelSize'],
  ['shapes',0,'labelSize'],['shapes',1,'size'],['connectors',0,'labelSize']];
test('font fields are bounded finite design pixels and private/public documents roundtrip unchanged',()=>{
  for(const value of [undefined,8,23.5,96]){
    const g=fixture();
    for(const [array,i,key] of fields)if(value!==undefined)g[array][i][key]=value;
    const {document,tutorialFields}=splitGraphForLibrary(g);
    assert.deepEqual(restoreTutorialGraph(document,tutorialFields),g);
  }
  for(const [array,i,key] of fields)for(const value of [7.99,96.001,'20',null,false,NaN,Infinity]){
    const g=fixture();g[array][i][key]=value;assert.throws(()=>splitGraphForLibrary(g),array+'.'+key);
  }
});
test('manual font wins across resize; deleting it resumes geometry-driven sizing (including TeX)',()=>{
  const n={form:'circle',label:'$\\frac{a}{b}$',size:36,labelSize:23.5};
  assert.equal(vertexLabelSize(n,16),23.5);n.size=72;assert.equal(vertexLabelSize(n,16),23.5);
  delete n.labelSize;assert.equal(vertexLabelSize(n,16),32);
  delete n.size;n.labelSize=96;assert.equal(vertexLabelSize(n,14),96);
});
