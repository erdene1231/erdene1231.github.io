import assert from 'node:assert/strict';
import test from 'node:test';
import {TABLE_DESIGNS,TABLE_THEME_PAIRS,applyTableDesign,matchingTableDesign,tableDesignFill,tableThemePair,lessonTableShape} from '../graph-table-presets.js';
import {gridTextColor} from '../tutorial-grid.js';

test('22 presets pair visibly distinct light and dark fills with readable foregrounds',()=>{
 for(const {id} of TABLE_DESIGNS)for(const row of [-1,0,1,2]){
  const pair=tableThemePair(id,row,true);
  assert.notEqual(...pair);
  const luminance=hex=>[1,3,5].map(p=>parseInt(hex.slice(p,p+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  for(const color of pair){
   const a=luminance(color)+.05,b=luminance(gridTextColor(color))+.05;
   assert.ok(Math.max(a,b)/Math.min(a,b)>=4.5);
  }
 }
 assert.equal(Object.keys(TABLE_THEME_PAIRS).length,22);
});
test('matches stored presets without treating sparse colors or custom overrides as a theme',()=>{
 const plain={type:'table',rows:[['a','b'],['c','d'],['e','f']],colLabels:['x','y'],merges:[]};
 for(const {id} of TABLE_DESIGNS){
  const saved=applyTableDesign(plain,id);
  assert.equal(matchingTableDesign(saved),id);
  const custom=structuredClone(saved);
  custom.cellColors['1,1']='#c123e0';
  assert.equal(matchingTableDesign(custom),id);
  assert.equal(lessonTableShape(custom).cellColors['1,1'],'#c123e0');
  assert.equal(saved.cellColors['2,1'],tableDesignFill(id,2,true));
  assert.equal(matchingTableDesign({...plain,cellColors:{'0,0':saved.cellColors['0,0']}}),null);
 }
 assert.equal(matchingTableDesign(plain),null);
});

test('inverse monochrome paints all bands solid while leaving literal custom black unthemed',()=>{
 const plain={type:'table',rows:[['a','b'],['c','d'],['e','f']],colLabels:['x','y'],merges:[]};
 const inverse=applyTableDesign(plain,'inverse-mono');
 assert.equal(matchingTableDesign(inverse),'inverse-mono');
 for(const row of [-1,0,1,2])assert.deepEqual(tableThemePair('inverse-mono',row,true),['#000000','#ffffff']);
 const custom={...inverse,cellColors:{...inverse.cellColors,'0,0':'#000000'}};
 assert.equal(matchingTableDesign(custom),'inverse-mono');
 assert.equal(lessonTableShape(custom).cellColors['0,0'],'#000000');
 const literal={...inverse,cellColors:Object.fromEntries(Object.keys(inverse.cellColors).map(key=>[key,'#000000']))};
 assert.equal(matchingTableDesign(literal),null);
});

test('tutorial visual tables keep unpainted cells unpainted and derive dark fills without editing saved colors',async()=>{
 const {tutorialReaderTableShape,hasTutorialAuthoredCells,authoredTableColorPair}=await import('../graph-table-presets.js');
 const saved={type:'table', rows:[['a','b']],cellColors:{'0,1':'#ef7a3c'}};
 const view=tutorialReaderTableShape(saved);
 assert.equal(hasTutorialAuthoredCells(saved),false);
 assert.equal(hasTutorialAuthoredCells(view),true);
 assert.deepEqual(JSON.parse(JSON.stringify(view)),saved);
 assert.equal(Object.hasOwn(view.cellColors,'0,0'),false);
 assert.equal(authoredTableColorPair(undefined),null);
 for(const color of ['#ef7a3c','#aa3344','#000000','#ffffff','#888888']) {
  const [light,dark]=authoredTableColorPair(color);
  assert.equal(light,color);
  assert.notEqual(light,dark);
  assert.match(dark,/^#[0-9a-f]{6}$/);
 }
});
