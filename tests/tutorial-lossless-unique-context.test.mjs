import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {hasUniqueRawVisualContext} from '../tools/tutorial-lossless-unique-context.mjs';
import {rawVisualContext} from '../tools/tutorial-jsonb-reconciliation.mjs';

const graph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:30,y:40}],edges:[],artboard:{width:800,height:480}};
const p=text=>({type:'p',text});
const before={...p('before'),size:'SCALE'};
const after=p('after');
const triplet=()=>[before,graph,after];
const body=blocks=>JSON.stringify({title:'MN',sections:[{title:'same',key:'same',blocks}],
 translations:{en:{title:'EN',sections:[{title:'same',key:'same',blocks:triplet()}]}}}).replaceAll('"SCALE"','2.500');
const mn=['sections',0,'blocks',1],en=['translations','en','sections',0,'blocks',1];

test('drift re-review rejects indistinguishable repeated occurrences within one edition, retaining raw precision',async()=>{
 const db=new PGlite();
 try{
  const single=body(triplet());assert.equal(await hasUniqueRawVisualContext(db,single,mn),true);
  // A second, byte-identical visual with the same raw neighboring context.
  const repeat=body([...triplet(),p('separator'),...triplet()]);
  const second=['sections',0,'blocks',5];
  const {path:_,...context}=await rawVisualContext(db,repeat,mn);
  const {path:__,...context2}=await rawVisualContext(db,repeat,second);
  assert.deepEqual(context,context2);
  // Even an exact historical-to-current context match at the old index is
  // insufficient where another occurrence can be mistaken for that source.
  assert.deepEqual(await rawVisualContext(db,single,mn),await rawVisualContext(db,repeat,mn));
  assert.equal(await hasUniqueRawVisualContext(db,repeat,mn),false);
  assert.equal(await hasUniqueRawVisualContext(db,repeat,second),false);
  assert.equal(await hasUniqueRawVisualContext(db,repeat,en),true);
  const distinct=body([...triplet(),p('separator'),p('different preceding prose'),graph,after]);
  assert.equal(await hasUniqueRawVisualContext(db,distinct,mn),true);
  // Numeric scale alone is part of exact raw neighboring context. The second
  // occurrence has identical JSONB numeric value but different raw SQL text.
  const i=repeat.lastIndexOf('2.500',repeat.indexOf('"translations"'));
  const scaled=repeat.slice(0,i)+'2.50'+repeat.slice(i+5);
  assert.equal(await hasUniqueRawVisualContext(db,scaled,mn),true);
  assert.equal(await hasUniqueRawVisualContext(db,scaled,second),true);
  const differentSection=JSON.stringify({title:'MN',sections:[{title:'same',key:'one',blocks:triplet()},{title:'same',key:'two',blocks:triplet()}]}).replaceAll('"SCALE"','2.500');
  assert.equal(await hasUniqueRawVisualContext(db,differentSection,mn),true);
  const repeatedSection=differentSection.replace('"two"','"one"');assert.equal(await hasUniqueRawVisualContext(db,repeatedSection,mn),false);
  assert.equal(await hasUniqueRawVisualContext(db,single,['sections',0,'blocks',90]),false);
 }finally{await db.close()}
});
