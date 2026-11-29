import test from 'node:test';
import assert from 'node:assert/strict';
import {validateExtendedBlock} from '../tutorial-blocks.js';
import {artboardFrame,artboardNodePoint,artboardRoutes,artboardArrowPath,validateArtboardStyle,
  artboardColor,artboardTextColor,artboardShapePresentation,renderGraphArtboard} from '../graph-artboard.js';
import {splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';

const artboard={width:400,height:200,font:'serif',fontSize:26};
const fixture=()=>({type:'diagram',kind:'graph',artboard,nodes:[
  {id:'parent',label:'<root>',size:40,x:25,y:25,annotation:'total'},
  {id:'left',label:'4',form:'square',size:80,x:25,y:75,color:'#bdbdbd'},
  {id:'right',label:'6',form:'square',size:80,x:45,y:75}],
  edges:[['parent','left'],['parent','right']],
  edgeStyles:[{direction:'both',width:4.8,arrowhead:'open',color:'#e31111',label:'sum'},{direction:'none'}],
  shapes:[{type:'brace',x1:10,y1:96,x2:50,y2:96,depth:2},{type:'text',x:10,y:98,text:'a',italic:true,size:10}]});
const near=(actual,target)=>assert(Math.abs(actual-target)<1e-9,`${actual} != ${target}`);
test('design-space frame fits without stretching at any viewport, including translated content frames',()=>{
  for(const [w,h] of [[390,300],[1320,680],[800,150],[200,100]]){
    const frame=artboardFrame(artboard,{x:10,y:20,w,h});
    near(frame.w/frame.h,2);near(frame.x+frame.w/2,10+w/2);near(frame.y+frame.h/2,20+h/2);
    assert(frame.w<=w&&frame.h<=h);near(frame.w,Math.min(w,h*2));near(frame.scale,frame.w/400);
  }
});
test('touching native squares and circle-to-cell branches meet their exact authored boundaries',()=>{
  const g=fixture(),p=g.nodes.map((_,i)=>artboardNodePoint(g,i));
  assert.equal(p[0].form,'circle');assert.equal(p[1].form,'square');
  assert.equal(p[1].x+p[1].rx,p[2].x-p[2].rx);
  assert.deepEqual(artboardNodePoint(g,0,{x:50,y:80}),{x:200,y:160,rx:20,ry:20,boxed:false,form:'circle',size:40});
  const routes=artboardRoutes(g);
  assert.deepEqual(routes[0].startTip,{x:100,y:70});assert.deepEqual(routes[0].tip,{x:100,y:110});
  near(Math.hypot(p[0].x-routes[1].startTip.x,p[0].y-routes[1].startTip.y),20);
  near(routes[1].tip.y,p[2].y-40);
  g.edges.push(['left','parent'],['parent','parent'],['parent','parent']);
  const routed=artboardRoutes(g);
  assert.notEqual(routed[0].d,routed[2].d);assert.notEqual(routed[3].d,routed[4].d);
  near(Math.hypot(p[0].x-routed[3].tip.x,p[0].y-routed[3].tip.y),20);
  assert.match(artboardArrowPath(routes[0].tip,0,2,'open'),/^M .*Q /);
  assert.ok(!artboardArrowPath(routes[0].tip,0,2,'open').includes('Z'));assert.match(artboardArrowPath(routes[0].tip,0),/ Z$/);
});
test('color mapping preserves RGB, supplies readable text on colored cells, and never mutates authored tokens',()=>{
  assert.equal(artboardColor('#CC3058'),'#CC3058');assert.match(artboardColor('#ffffff'),/graph-art-paper/);
  assert.match(artboardColor('#000000'),/graph-art-ink/);assert.equal(artboardColor(null,'currentColor'),'currentColor');
  assert.equal(artboardTextColor('#bdbdbd'),'#101010');assert.equal(artboardTextColor('#1b1b1b'),'#ffffff');
  assert.equal(artboardTextColor('#bdbdbd','#030405'),'#030405');
  const rect={type:'rect',fill:'#000000',stroke:'#ff2222',text:'A'};
  const mapped=artboardShapePresentation(rect);assert.match(mapped.fill,/graph-art-ink/);
  assert.match(mapped.textColor,/graph-art-paper/);assert.equal(mapped.stroke,rect.stroke);assert.equal(rect.fill,'#000000');
});
test('opt-in bounds, enums, strict field types and unknown artboard keys are enforced',()=>{
  const g=fixture();assert.equal(validateArtboardStyle({}),true);assert.equal(validateArtboardStyle(g),true);
  for(const obj of [null,[],{},'800×600',{width:240,height:159},{width:1601,height:160},{width:500.5,height:200},
    {...artboard,font:'url(bad)'},{...artboard,fontSize:.8},{...artboard,fontSize:'16'},{...artboard,html:'bad'}])
    assert.throws(()=>validateArtboardStyle({...g,artboard:obj}));
  for(const attrs of [{form:'rect'},{size:7.9},{size:201},{size:'36'}])assert.throws(()=>validateArtboardStyle({...g,nodes:[attrs]}));
  for(const attrs of [{arrowhead:'<>bad'},{width:12.1},{width:'2'},{width:Infinity}])assert.throws(()=>validateArtboardStyle({...g,edgeStyles:[attrs]}));
  for(const [width,height] of [[240,160],[1600,1200]])assert.equal(validateArtboardStyle({artboard:{width,height}}),true);
});
test('artboard graphs are ordinary lossless Graph Library / tutorial documents, not special reader data',()=>{
  const g=fixture();g.key='stable';const original=structuredClone(g);
  const {document,tutorialFields}=splitGraphForLibrary(g);
  assert.deepEqual(tutorialFields,{key:'stable'});assert.deepEqual(restoreTutorialGraph(document,tutorialFields),g);
  assert.deepEqual(g,original);
});
// Tiny namespace-aware SVG sink: only attribute/text/stock SVG operations.
// No HTML parser, layout engine, controls, or lesson-specific data are needed.
function mockDocument(){
  class El{
    constructor(ns,tag){this.ns=ns;this.tag=tag;this.attrs={};this.children=[];this.style={};}
    setAttribute(k,v){this.attrs[k]=String(v);}
    get id(){return this.attrs.id;}
    append(...items){this.children.push(...items);}
    *walk(){yield this;for(const el of this.children)yield*el.walk();}
  }
  return {documentElement:{lang:'mn'},createElementNS:(ns,tag)=>new El(ns,tag)};
}
test('reader emits one aspect-correct, noninteractive accessible SVG with full editable topology and no dashboard chrome',()=>{
  const previous=globalThis.document;globalThis.document=mockDocument();
  try{
    const g=fixture(),r=renderGraphArtboard(g,{lang:'en'}),all=[...r.walk()];
    assert.equal(r.attrs.viewBox,'0 0 400 200');assert.equal(r.attrs.preserveAspectRatio,'xMidYMid meet');assert.equal(r.attrs.role,'img');
    assert.ok(all.every(e=>e.ns==='http://www.w3.org/2000/svg'&&!['button','image','foreignObject','script'].includes(e.tag)));
    assert.equal(all.find(e=>e.tag==='title').id,r.attrs['aria-labelledby']);
    const description=all.find(e=>e.tag==='desc');assert.equal(description.id,r.attrs['aria-describedby']);
    assert.match(description.textContent,/parent: <root> \(total\)/);assert.match(description.textContent,/parent ↔ left: sum/);
    assert.equal(all.filter(e=>Object.hasOwn(e.attrs,'data-node-id')).length,3);
    assert.equal(all.filter(e=>e.attrs.class==='artboard-edge').length,2);
    assert.deepEqual(all.filter(e=>e.attrs.class==='artboard-arrow').map(e=>e.attrs['data-arrow-end']),['start','end']);
    assert.ok(all.some(e=>e.tag==='text'&&e.textContent==='<root>'));
    assert.ok(all.some(e=>e.tag==='text'&&e.textContent==='a'&&e.attrs['font-style']==='italic'));
    assert.ok(all.some(e=>e.attrs['data-shape-type']==='brace'));
    const shapesOnly=renderGraphArtboard({...g,shapesOnly:true});assert.ok(![...shapesOnly.walk()].some(e=>e.attrs['data-node-id']));
  }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});

test('intentional artboards round-trip 64 nodes and 100 edges without expanding the standard cap',()=>{
 const nodes=Array.from({length:64},(_,i)=>({id:String(i),label:String(i),x:8+12*(i%8),y:8+12*Math.floor(i/8)}));
 const edges=Array.from({length:100},(_,i)=>[String(i%64),String((i+1)%64)]);
 const graph={type:'diagram',kind:'graph',artboard:{width:1200,height:800,fontSize:18},nodes,edges};
 assert(validateExtendedBlock(graph));
 const document=splitGraphForLibrary(graph).document;
 assert.equal(document.nodes.length,64);
 assert.equal(document.edges.length,100);
 assert.deepEqual(document.nodes,nodes);
 assert.deepEqual(document.edges,edges);
 assert.deepEqual(document.artboard,graph.artboard);
 const {artboard,...standard}=graph;
 assert.throws(()=>validateExtendedBlock(standard));
 assert(validateExtendedBlock({...standard,nodes:nodes.slice(0,32),edges:[]}));
 assert.throws(()=>validateExtendedBlock({...standard,nodes:nodes.slice(0,33),edges:[]}));
 assert.throws(()=>validateExtendedBlock({...graph,nodes:[...nodes,{id:'extra',label:'extra'}]}));
 assert.throws(()=>validateExtendedBlock({...graph,edges:[...edges,['0','1']]}));
 assert.throws(()=>validateExtendedBlock({...graph,artboard:{width:0,height:800}}));
});
