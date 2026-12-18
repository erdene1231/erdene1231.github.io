import assert from 'node:assert/strict';
import test from 'node:test';
import {TABLE_DESIGNS,applyTableDesign,lessonTableArtboard,recognisableTableDesign,tableDesignHeader} from '../graph-table-presets.js';
import {validDataShape} from '../graph-data-shapes.js';

const grid=()=>({type:'table',x:0,y:0,w:60,h:65,rows:[['a','$x$','c'],['d','e','f'],['g','h','i']],
 merges:[[0,0,1,2]],colLabels:['A','B','C'],rowHeights:[1,2,3],columnWidths:[2,1,1],cellHighlights:['0,1'],
 cellFontSizes:{'1,1':25}});
test('all 24 designs round-trip through the existing graph model without new fields',()=>{
 const original=grid(),serialized=JSON.stringify(original);
 assert.equal(TABLE_DESIGNS.length,24);
 assert.equal(new Set(TABLE_DESIGNS.map(v=>v.id)).size,24);
 for(const {id} of TABLE_DESIGNS){
  const styled=applyTableDesign(original,id),roundTrip=JSON.parse(JSON.stringify(styled));
  assert.ok(validDataShape(roundTrip),id);
  assert.equal(recognisableTableDesign(roundTrip),id);
  assert.match(tableDesignHeader(roundTrip),/^#[0-9a-f]{6}$/);
  assert.equal(styled.cellColors['0,0'],undefined,'merged highlight is preserved');
  assert.equal(styled.cellColors['0,1'],undefined,'custom highlight is preserved');
  assert.deepEqual(applyTableDesign(roundTrip,null),original);
 }
 assert.equal(JSON.stringify(original),serialized);
 assert.equal(applyTableDesign(original,'not-a-style'),null);
});
test('tutorial dressing is detached and preserves authored colors, math, spans and track geometry',()=>{
 const table={...grid(),cellColors:{'1,1':'#de8e35'}},other={type:'text',text:'untouched'};
 const doc={shapes:[table,other]},imp=lessonTableArtboard(doc);
 assert.notEqual(imp,doc);assert.notEqual(imp.shapes[0],table);assert.equal(imp.shapes[1],other);
 assert.equal(imp.shapes[0].rows[0][1],'$x$');
 assert.equal(imp.shapes[0].cellColors['1,1'],'#de8e35');
 assert.ok(imp.shapes[0].cellColors['1,2']);
 assert.equal(imp.shapes[0].cellColors['0,0'],undefined);
 assert.deepEqual(imp.shapes[0].merges,table.merges);
 assert.deepEqual(imp.shapes[0].columnWidths,table.columnWidths);
 assert.deepEqual(Object.keys(table.cellColors),['1,1']);
});
