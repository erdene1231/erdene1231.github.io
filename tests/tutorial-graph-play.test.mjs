import test from 'node:test';
import assert from 'node:assert/strict';
import {appendTutorialGraphAction,asSemanticTable} from '../tutorial-graph-studio.js';

test('all editable reader visuals show the same localized, accessible play icon',t=>{
 const el=tag=>({tag,children:[],attrs:{},append(...child){this.children.push(...child);},
  setAttribute(key,value){this.attrs[key]=value;},addEventListener(){}});
 t.mock.method(globalThis,'fetch',()=>{throw Error('No network expected');});
 const before=globalThis.document;globalThis.document={createElement:el};
 t.after(()=>{if(before===undefined)delete globalThis.document;else globalThis.document=before;});
 const table={type:'table',headers:['Points'],rows:[['31']]};
 const blocks=[
  table,
  {type:'diagram',kind:'array',rows:[['1','2']]},
  asSemanticTable(table),
  {type:'diagram',kind:'graph',nodes:[{id:'1',label:'1',x:50,y:50}],edges:[]}
 ];
 for(const block of blocks)for(const [lang,label] of [['mn','Graph Studio-д харах'],['en','View in Graph Studio']]){
  const host=el('article');appendTutorialGraphAction(host,block,lang);
  const [button]=host.children[0].children;
  assert.equal(button.className,'tutorial-graph-play');
  assert.equal(button.attrs['aria-label'],label);
  assert.equal(button.title,label);
  assert.notEqual(button.attrs['aria-description'],label);
  assert.equal(button.children[0].textContent,'▶');
  assert.equal(button.children[0].attrs['aria-hidden'],'true');
 }
 const invalid=el('article');appendTutorialGraphAction(invalid,{type:'table',headers:['h'],rows:[['a $x']]},'en');
 assert.equal(invalid.children.length,0);
});
