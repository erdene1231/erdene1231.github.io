import assert from 'node:assert/strict';
import test from 'node:test';
import {TABLE_DESIGNS,TABLE_THEME_PAIRS,applyTableDesign,matchingTableDesign,tableDesignFill,tableThemePair,lessonTableShape} from '../graph-table-presets.js';
import {gridTextColor} from '../tutorial-grid.js';

test('21 existing presets pair visibly distinct light and dark fills with readable foregrounds',()=>{
 for(const {id} of TABLE_DESIGNS)for(const row of [-1,0,1,2]){
  const pair=tableThemePair(id,row,true);
  assert.notEqual(...pair);
  const luminance=hex=>[1,3,5].map(p=>parseInt(hex.slice(p,p+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  for(const color of pair){
   const a=luminance(color)+.05,b=luminance(gridTextColor(color))+.05;
   assert.ok(Math.max(a,b)/Math.min(a,b)>=4.5);
  }
 }
 assert.equal(Object.keys(TABLE_THEME_PAIRS).length,21);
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
