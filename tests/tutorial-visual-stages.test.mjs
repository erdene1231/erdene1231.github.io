import test from 'node:test';
import assert from 'node:assert/strict';
import {visualDestination,restoreVisualDestination} from '../tutorial-visual-stages.js';

test('staged insertion follows exact keyed rich block after section and block reorder',()=>{
 const rich={type:'rich',key:'rich-key',content:[{text:'original'}]},tail={type:'p',key:'tail-key',text:'Text'},s={key:'section-key',title:'Original',blocks:[rich,tail]};
 const origin=visualDestination(s,1,rich);
 const next=structuredClone(s);next.title='Renamed';next.blocks.reverse();next.blocks[1].content=[{text:'edited'}];
 assert.deepEqual(restoreVisualDestination([{key:'other',blocks:[]},next],origin),{section:1,index:2,side:'after'});
 next.blocks.pop();assert.deepEqual(restoreVisualDestination([next],origin),{section:0,index:null,side:'after'});
 assert.equal(restoreVisualDestination([{key:'other',blocks:[]}],origin),null);
});

test('keyless destination falls back only to a unique exact snapshot; duplicate/changed sections never guess',()=>{
 const rich={type:'p',text:'text'},section={title:'Legacy',blocks:[rich,{type:'divider'}]};
 const origin=visualDestination(section,1,rich),copy=structuredClone(section);
 assert.deepEqual(restoreVisualDestination([copy],origin),{section:0,index:1,side:'after'});
 assert.equal(restoreVisualDestination([copy,structuredClone(copy)],origin),null);
 copy.title='New title';assert.equal(restoreVisualDestination([copy],origin),null);
});
