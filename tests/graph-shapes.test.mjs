import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_SHAPES,validateGraphShapes,newShape,shapeHandles,translateShape,resizeShape,shapeElement} from '../graph-shapes.js';

const rect={type:'rect',x:2,y:4,w:60,h:40,radius:20,fill:'#001155',stroke:'#FfFfFf',width:3,dash:'dot',text:'X',textColor:'#00ff00'};
const line={type:'line',x1:90,y1:20,x2:30,y2:85,dash:'dash',arrow:'both'};
const text={type:'text',x:50,y:30,text:'<a>',textColor:'#aAbBcC',size:19};
const validate=(...shapes)=>validateGraphShapes({shapes});
test('optional shapes are bounded and legacy graph documents remain untouched',()=>{
  const old={type:'diagram',kind:'graph'};assert(validateGraphShapes(old));assert.deepEqual(old,{type:'diagram',kind:'graph'});
  assert(validate(rect,line,text));assert(validate({...line,x2:90,y2:20}));assert(validateGraphShapes({shapesOnly:false,shapes:[]}));
  assert.throws(()=>validateGraphShapes({shapesOnly:'true'}));
  assert(validate(...Array(MAX_SHAPES).fill(rect)));assert.throws(()=>validate(...Array(MAX_SHAPES+1).fill(rect)));
  assert.throws(()=>validateGraphShapes({shapes:{}}));assert.throws(()=>validateGraphShapes({shapes:Array(1)}));
});
test('geometry, colors, enums, label length and per-shape allowlists are enforced',()=>{
  for (const bad of [null,[],new Date(),{...line,type:'circle'},{...line,x1:'90'},{...line,y2:Infinity},
    {...line,arrow:'start'},{...line,fill:'#eeeeee'},{...line,dash:'dashed'},{...line,stroke:'url(#marker)'},{...line,stroke:'#dddddd\n'},
    {...rect,radius:51},{...rect,width:0},{...rect,w:.99},{...rect,y:61},{...rect,h:96.000002},
    {...rect,text:'🙂'.repeat(51)},{...rect,onclick:'no'},{...text,text:'  '},{...text,size:7.99},{...text,size:37},
    {...text,textColor:'red'},{...text,radius:1}]) assert.throws(()=>validate(bad));
  assert(validate({...rect,h:96.0000001}));assert(validate({...rect,text:''},{...text,text:'🙂'.repeat(50)}));
});
test('shape creation works in each direction and at the canvas bounds',()=>{
  for(const type of ['line','rect','text'])for(const [x,y] of [[-10,0],[0,100],[30,40],[103,999],[.6,99.8]]) {
    const s=newShape(type,{x:100,y:100},{x,y});assert(validate(s));
  }
  assert.deepEqual(newShape('rect',{x:30,y:90},{x:10,y:30}),{type:'rect',x:10,y:30,w:20,h:60});
  assert.equal(newShape('line',{x:2,y:3},{x:5,y:8}).dash,'dash');assert.equal(newShape('text',{x:5,y:10}).text,'Текст');
});
test('rigid translation preserves orientation and size, stops at bounds',()=>{
  assert.deepEqual(translateShape(line,999,-999),{...line,x1:100,x2:40,y1:0,y2:65});
  assert.deepEqual(translateShape(rect,200,200),{...rect,x:40,y:60});
  assert.deepEqual(translateShape(text,-200,200),{...text,x:0,y:100});
  assert.equal(rect.x,2);
});
test('resize opposing corners and line endpoints without altering the original',()=>{
  assert.deepEqual(shapeHandles(rect),[{key:'nw',x:2,y:4},{key:'ne',x:62,y:4},{key:'se',x:62,y:44},{key:'sw',x:2,y:44}]);
  assert.deepEqual(shapeHandles(text),[]);
  for(const h of shapeHandles(rect)) assert(validate(resizeShape(rect,h.key,200,-30)));
  assert.deepEqual(resizeShape(rect,'se',0,0),{...rect,w:1,h:1});
  assert.deepEqual(resizeShape(rect,'nw',40,0),{...rect,x:40,y:0,w:22,h:44});
  assert.deepEqual(resizeShape(line,'end',200,130),{...line,x2:100,y2:100});
  assert.deepEqual(shapeHandles(line),[{key:'start',x:90,y:20},{key:'end',x:30,y:85}]);
});
test('responsive geometry, stroke styles, literal labels and arrows use safe SVG primitives',()=>{
  const previous=globalThis.document;
  globalThis.document={createElementNS(_,tag){return{tag,style:{},attrs:{},children:[],
    setAttribute(k,v){this.attrs[k]=v;},append(e){this.children.push(e);}};}};
  try {
    const f={x:4,y:10,w:900,h:200},[body,label]=shapeElement(rect,f).children;
    assert.equal(body.tag,'rect');assert.equal(body.attrs.x,'22');assert.equal(body.attrs.width,'540');
    assert.equal(body.attrs.rx,'16');assert.equal(body.attrs.ry,'16');assert.equal(body.attrs['stroke-linecap'],'round');
    assert.equal(body.attrs['stroke-dasharray'],'0 7.5');assert.equal(label.textContent,'X');assert.equal(label.attrs.fill,rect.textColor);
    const arrows=shapeElement(line,f).children;assert.equal(arrows.length,3);
    assert.deepEqual(arrows.slice(1).map(a=>a.attrs['data-arrow-end']),['end','start']);
    assert.equal(arrows[0].attrs['vector-effect'],'non-scaling-stroke');assert.equal(arrows[0].style.stroke,'currentColor');
    assert.equal(shapeElement(line,{...f,w:1,h:1}).children.length,1);
    assert.equal(shapeElement(text,f).children[0].textContent,'<a>');
  } finally {if(previous===undefined) delete globalThis.document;else globalThis.document=previous;}
});
