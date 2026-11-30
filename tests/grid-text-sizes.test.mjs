import test from 'node:test';
import assert from 'node:assert/strict';
import {sizeGridText,validateGridDocument,mergeGridCells,unmergeGridCells,colorGridCells} from '../tutorial-grid.js';

const table=()=>({type:'table',headers:['$x$','Weight'],rows:[['$x$','same'],['other','same']]});
test('independent native table header, data and merged text, plus sparse reset',()=>{
 const b=table(),rows=structuredClone(b.rows);
 b.gridPresentation=colorGridCells(b,[[0,1]],'#ffffff');
 b.gridPresentation=mergeGridCells(b,[[0,1],[1,1]]);
 b.gridPresentation=sizeGridText(b,[[-1,0],[0,1]],17.25);
 b.gridPresentation=sizeGridText(b,[[1,1]],96);
 b.gridPresentation=sizeGridText(b,[[0,1]],undefined);
 assert.deepEqual(b.gridPresentation.fontSizes,[{row:-1,col:0,size:17.25},{row:1,col:1,size:96}]);
 b.gridPresentation=unmergeGridCells(b,[[0,1]]);
 assert.deepEqual(b.rows,rows);assert.equal(b.gridPresentation.colors.length,1);
 assert.ok(validateGridDocument(JSON.parse(JSON.stringify(b))));
 const plain=table();plain.gridPresentation=sizeGridText(plain,[[-1,1]],8);
 assert.equal(sizeGridText(plain,[[-1,1]],undefined),undefined);
 assert.throws(()=>mergeGridCells(b,[[-1,0],[0,0]]));assert.throws(()=>colorGridCells(b,[[-1,1]],'#000000'));
});
test('coordinates, types, duplicates, fractions, and bounds',()=>{
 const tableBlock=table(),array={type:'diagram',kind:'array',rows:tableBlock.rows};
 const entry={row:0,col:0,size:8},check=(block,items)=>validateGridDocument({...block,gridPresentation:{fontSizes:items}});
 for(const bad of [null,'',{},[null],[entry,entry], [{...entry,nope:true}], ...['12',false,8-0.01,96.001,Infinity,NaN,null].map(size=>[{...entry,size}]),
  ...[[-2,0],[2,0],[-1,2],[0,-1],[0,0.1],['0',0]].map(([row,col])=>[{...entry,row,col}])])assert.throws(()=>check(tableBlock,bad));
 assert.throws(()=>check(array,[{...entry,row:-1}]));
 for(const kind of ['array','dp'])assert.ok(check({...array,kind},[{...entry,size:95.875}]));
});
