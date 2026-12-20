import test from 'node:test';
import assert from 'node:assert/strict';
import {editorAutosaveEnabled,onEditorAutosaveChange,setEditorAutosave} from '../editor-autosave.js';

test('editor autosave defaults on, persists, and notifies same- and cross-tab listeners',()=>{
 const values=new Map(),target=new EventTarget(),changes=[];
 globalThis.window=target;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:key=>values.get(key),
  setItem:(key,value)=>values.set(key,value)
 }});
 try{
  assert.equal(editorAutosaveEnabled(),true);
  onEditorAutosaveChange(value=>changes.push(value));
  assert.equal(setEditorAutosave(false),true);
  assert.equal(editorAutosaveEnabled(),false);
  values.set('erdene:editor-autosave','on');
  target.dispatchEvent(Object.assign(new Event('storage'),{key:'erdene:editor-autosave'}));
  assert.equal(editorAutosaveEnabled(),true);
  assert.deepEqual(changes,[false,true]);
 }finally{
  delete globalThis.window;
  delete globalThis.localStorage;
 }
});
