import test from 'node:test';
import assert from 'node:assert/strict';
import {canvasHistoryDirection,panelKeyStep,primaryModifier} from '../graph-studio-keys.js';

test('Mac Command and Windows Control both operate graph history',()=>{
 assert.equal(canvasHistoryDirection({metaKey:true,code:'KeyZ'}),'undo');
 assert.equal(canvasHistoryDirection({metaKey:true,shiftKey:true,key:'Z'}),'redo');
 assert.equal(canvasHistoryDirection({ctrlKey:true,key:'z'}),'undo');
 assert.equal(canvasHistoryDirection({ctrlKey:true,key:'y'}),'redo');
 assert.equal(canvasHistoryDirection({metaKey:true,key:'y'}),null);
 assert.equal(canvasHistoryDirection({metaKey:true,altKey:true,key:'z'}),null);
 assert.equal(canvasHistoryDirection({metaKey:true,key:'z',isComposing:true}),null);
 assert.equal(primaryModifier({metaKey:true}),true);
});

test('Option bracket cycles Mac panels without function keys or overriding text entry',()=>{
 assert.equal(panelKeyStep({altKey:true,code:'BracketLeft',key:'“'}),-1);
 assert.equal(panelKeyStep({altKey:true,code:'BracketRight',key:'‘'}),1);
 assert.equal(panelKeyStep({key:'F6',shiftKey:true}),-1);
 assert.equal(panelKeyStep({altKey:true,metaKey:true,code:'BracketLeft'}),0);
 const target={closest:()=>({})};
 assert.equal(panelKeyStep({altKey:true,code:'BracketLeft',target}),0);
 assert.equal(canvasHistoryDirection({metaKey:true,key:'z',target}),null);
});
