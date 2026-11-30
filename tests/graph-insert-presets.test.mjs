import test from 'node:test';
import assert from 'node:assert/strict';
import {insertGroups,placeInsertScene,previewScene} from '../graph-insert-presets.js';
import {validateGraphShapes} from '../graph-shapes.js';
import {validateConnectors} from '../graph-connectors.js';
test('every gallery option has unique ID, two language labels, and actual native SVG source geometry',()=>{
 const ids=new Set();
 assert.deepEqual(insertGroups.map(g=>g.id),['shapes','diagrams','charts','text','table','graph','image','icons']);
 for(const group of insertGroups)for(const entry of group.items){
  assert(!ids.has(entry.id));ids.add(entry.id);
  assert(entry.mn&&entry.en);
  for(const en of [true,false]){
    const scene=previewScene(entry,en,{rows:10,cols:10});
    assert(scene.shapes.length>0);assert(validateGraphShapes(scene));assert(validateConnectors(scene));
    if(entry.how==='scene'){
      const doc=placeInsertScene(scene,{x:23,y:43,w:62,h:46});
      assert(validateGraphShapes(doc));assert(validateConnectors(doc));
      assert.deepEqual(doc.connectors,scene.connectors??[]);assert.notDeepEqual(doc.shapes,scene.shapes);
    }
  }
 }
});
test('table/gallery presets start with empty up to 20 rows / 30 columns; diagrams are localized without translating saved data',()=>{
 const item=insertGroups.find(g=>g.id==='table').items[0];
 for(const [rows,cols] of [[1,1],[3,5],[10,10],[20,30]])assert.equal(
   item.value(false,{rows,cols}).shapes[0].rows.flat().filter(x=>x==='').length,rows*cols);
 const item2=insertGroups.find(g=>g.id==='diagrams').items[0];
 assert.equal(item2.value(true).shapes[0].text,'Start');
 assert.equal(item2.value(false).shapes[0].text,'Эхлэл');
 const a=item2.value(false),b=item2.value(false);
 a.shapes[0].text='edit';assert.notEqual(a.shapes[0].text,b.shapes[0].text);
});
