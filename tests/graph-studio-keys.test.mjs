import test from 'node:test';
import assert from 'node:assert/strict';
import {canvasHistoryDirection,panelKeyStep,primaryModifier,primaryPointer,secondaryPointer,studioCommand,isMacStudio} from '../graph-studio-keys.js';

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

test('Mac swaps editor pointer modifiers and accepts Option with physical keyboard keys',()=>{
 assert.equal(isMacStudio('MacIntel'),true);
 assert.equal(isMacStudio('Windows'),false);
 assert.equal(studioCommand({altKey:true},true),true);
 assert.equal(studioCommand({altKey:true},false),false);
 assert.equal(studioCommand({altKey:true,metaKey:true},true),false);
 assert.equal(canvasHistoryDirection({altKey:true,code:'KeyZ',key:'Ω'},true),'undo');
 assert.equal(canvasHistoryDirection({altKey:true,shiftKey:true,code:'KeyZ',key:'¸'},true),'redo');
 assert.equal(canvasHistoryDirection({altKey:true,code:'KeyY',key:'¥'},true),'redo');
 assert.equal(canvasHistoryDirection({altKey:true,code:'KeyZ',target:{isContentEditable:true}},true),null);
 assert.equal(primaryPointer({altKey:true},true),true);
 assert.equal(secondaryPointer({altKey:true},true),false);
 assert.equal(primaryPointer({metaKey:true},true),false);
 assert.equal(secondaryPointer({metaKey:true},true),true);
 assert.equal(primaryPointer({altKey:true,metaKey:true},true),true);
 assert.equal(secondaryPointer({altKey:true,metaKey:true},true),true);
 assert.equal(primaryPointer({ctrlKey:true},false),true);
 assert.equal(secondaryPointer({altKey:true},false),true);
});
