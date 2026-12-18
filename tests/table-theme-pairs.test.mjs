import assert from 'node:assert/strict';
import test from 'node:test';
import {LESSON_TABLE_DESIGN,LESSON_GRID_DESIGN,TABLE_DESIGNS,TABLE_THEME_PAIRS,applyTableDesign,matchingTableDesign,tableDesignFill,tableThemePair,tableThemeBorder,displayTableDesign,lessonTableShape} from '../graph-table-presets.js';
import {gridTextColor} from '../tutorial-grid.js';

test('24 presets pair visibly distinct light and dark fills with readable foregrounds',()=>{
 for(const {id} of TABLE_DESIGNS)for(const row of [-1,0,1,2]){
  const pair=tableThemePair(id,row,true);
  assert.notEqual(...pair);
  const luminance=hex=>[1,3,5].map(p=>parseInt(hex.slice(p,p+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  for(const color of pair){
   const a=luminance(color)+.05,b=luminance(gridTextColor(color))+.05;
   assert.ok(Math.max(a,b)/Math.min(a,b)>=4.5);
  }
 }
 assert.equal(Object.keys(TABLE_THEME_PAIRS).length,24);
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

test('reader tables and diagrams use distinct shared studio palettes without changing the authored document',()=>{
 const table={type:'table',rows:[['1','50'],['2','50'],['3','50']],colLabels:['Subtask','Score'],merges:[]};
 const saved=applyTableDesign(table,'medium-slate');
 saved.cellColors['1,1']='#ee7f3b';
 const before=JSON.stringify(saved);
 const info=lessonTableShape(saved,LESSON_TABLE_DESIGN);
 const grid=lessonTableShape(saved,LESSON_GRID_DESIGN);
 assert.equal(displayTableDesign(info),LESSON_TABLE_DESIGN);
 assert.equal(displayTableDesign(grid),LESSON_GRID_DESIGN);
 assert.equal(matchingTableDesign(JSON.parse(JSON.stringify(info))),LESSON_TABLE_DESIGN);
 assert.equal(info.cellColors['1,1'],'#ee7f3b');
 assert.equal(grid.cellColors['1,1'],'#ee7f3b');
 assert.equal(JSON.stringify(saved),before);
 assert.deepEqual(info.rows,table.rows);
 const [light,dark]=tableThemePair(LESSON_TABLE_DESIGN,-1,true);
 assert.equal(light,'#f1f4f7');
 assert.equal(dark,'#202c3a');
 assert.equal(info.cellColors['0,0'],'#f5f5f7','stored preset colors unchanged');
 assert.deepEqual(tableThemePair(LESSON_TABLE_DESIGN,0,true),tableThemePair(LESSON_TABLE_DESIGN,1,true));
 assert.notDeepEqual(tableThemeBorder(LESSON_TABLE_DESIGN),tableThemeBorder(LESSON_GRID_DESIGN));
 assert.notEqual(tableDesignFill(LESSON_GRID_DESIGN,0),tableDesignFill(LESSON_GRID_DESIGN,-1));
});
