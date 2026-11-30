import test from 'node:test';
import assert from 'node:assert/strict';
import {rasterHeader,rasterSourceInfo,validateRasterShape,fitImageBox,resizeImageNumeric,imageBudget} from '../graph-raster-image.js';
import {validateGraphShapes,shapeElement} from '../graph-shapes.js';
import {canonicalGraphDiagram,splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
const png='iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGNkYq1mYGBgYmBgQFAACYEAiHxem4UAAAAASUVORK5CYII=';
const webp='UklGRjgAAABXRUJQVlA4ICwAAABwAQCdASoCAAMAAUAmJaACdAFAAAD+/FHt/6tD//lof/8tD9z7ri5shvAAAA==';
const src='data:image/png;base64,'+png;
const base={type:'image',x:25,y:36,w:25,h:30,src,lockAspect:true};
test('raster fields and data URL are fail-closed, preserve actual pixel sizes',()=>{
 assert.deepEqual(rasterSourceInfo(src),{mime:'png',width:2,height:3});
 assert.deepEqual(rasterSourceInfo('data:image/webp;base64,'+webp),{mime:'webp',width:2,height:3});
 for(const bad of ['https://example.org/x.png','data:image/svg+xml;base64,'+png,'data:image/webp;base64,'+png,'data:image/png;base64,'+png.slice(1),src+'\n',src.replace('base64,','BASE64,'),src+'===',src.slice(0,-1),src.slice(0,-2)+'J='])assert.equal(rasterSourceInfo(bad),null);
 const b=Buffer.from(png,'base64');b.writeUInt32BE(50000,16);
 assert.equal(rasterHeader(b).width,50000);assert.equal(rasterSourceInfo('data:image/png;base64,'+b.toString('base64')),null);
 for(const changes of [{src:'https://example.org'},{kind:'image'},{lockAspect:'true'},{lockAspect:undefined},{alt:'😀'.repeat(101)},{w:.99},{h:.99},{x:80}]){
   assert(!validateRasterShape({...base,...changes}));
 }
 assert(validateRasterShape({...base,alt:'😀'.repeat(100)}));
 assert(validateRasterShape({...base,h:.1},.1));
 assert(!validateRasterShape({...base,h:.09},.1));
});
test('central bounded fitting preserves intrinsic ratio; locked numeric changes clamp both axes',()=>{
 const shape=fitImageBox({width:500,height:900},{w:700,h:1300},{x:99,y:0},
   {minHeight:.25,viewport:{w:500,h:420},zoom:1.5});
 assert(shape.x+shape.w<=100&&shape.y===0);
 assert(Math.abs((shape.w*700)/(shape.h*1300)-5/9)<1e-6);
 const a=resizeImageNumeric(base,'w',40),b=resizeImageNumeric(a,'h',90);
 assert.equal(a.w,40);assert.equal(a.h,48);
 assert.equal(b.h,64);assert(Math.abs(b.w-(64/1.2))<1e-6);
 assert(validateRasterShape(b));
});
test('board budgets are enforced and valid image JSON survives client library codec',()=>{
 assert.equal(imageBudget(Array(13).fill(base)).valid,false);
 assert.equal(imageBudget(Array(12).fill(base)).valid,true);
 assert.equal(imageBudget([{...base,src:'x'.repeat(47000)},{...base,src:'x'.repeat(25001)}]).valid,false);
 const graph={type:'diagram',kind:'graph',nodes:[{id:'A',label:'A'}],edges:[],shapes:[{...base,alt:'Image <sample>'}]};
 assert(validateGraphShapes(graph));
 const {document,tutorialFields}=splitGraphForLibrary(graph);
 assert.deepEqual(restoreTutorialGraph(document,tutorialFields),canonicalGraphDiagram(graph));
 assert.throws(()=>validateGraphShapes({...graph,shapes:Array(13).fill(base)}));
});
test('direct renderer never installs untrusted SVG, external or invalid data URL href',()=>{
 const old=globalThis.document;
 globalThis.document={createElementNS(_,tag){return {tag,attrs:{},children:[],
   setAttribute(k,v){this.attrs[k]=v;},append(el){this.children.push(el);}};}};
 try{
   const frame={x:4,y:3,w:600,h:500};
   const a=shapeElement({...base,alt:'<svg onload="x">”'},frame);
   assert.deepEqual(a.children.map(e=>e.tag),['rect','image']);
   assert.equal(a.children[1].attrs.href,src);
   assert.equal(a.children[1].attrs['aria-label'],'<svg onload="x">”');
   for(const src of ['https://example.org/track.png','data:image/svg+xml;base64,'+png,'data:image/png;base64,'+webp])
      assert.deepEqual(shapeElement({...base,src},frame).children.map(e=>e.tag),['rect']);
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});
