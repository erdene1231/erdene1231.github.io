import {writerFixture} from './graph-writer-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {deleteGraph,graphFileName,renameGraph,saveGraph} from '../graph-library.js';

const id='443594ae-1e00-4153-af8c-2bed23059857';
const other='bc64db92-65cf-42aa-96a1-edb67d5f47b2';

test('delete RPC only targets the open graph and exact revision',async()=>{
 const calls=[];
 const client={rpc:async(...args)=>{calls.push(args);return {data:{id}};}};
 await deleteGraph(client,{id,revision:4});
 assert.deepEqual(calls,[['delete_my_studio_graph',{p_id:id,p_revision:4}]]);
 for(const target of [{id:'invalid',revision:4},{id,revision:0},{id,revision:2.5},{id}])
  await assert.rejects(deleteGraph(client,target));
 assert.equal(calls.length,1);
});

test('delete RPC does not accept an unconfirmed result or suppress server errors',async()=>{
 const target={id,revision:1};
 await assert.rejects(deleteGraph({rpc:async()=>({data:{id:other}})},target),/Өөр графын мэдээлэл/);
 for(const [code,message] of [['40001',/шинэчлэгдсэн тул устгаагүй/],['P0002',/граф олдсонгүй/],['42501',/хандах эрхгүй/]])
  await assert.rejects(deleteGraph({rpc:async()=>({error:{code}})},target),message);
});

test('an old directed diagram saves in the same explicit format as tutorial graphs',async()=>{
 const calls=[];
 const client={rpc:writerFixture(async(name,args)=>{calls.push(args);return {data:{id,name:args.p_name,revision:1,document:args.p_document}};})};
 const document={type:'diagram',kind:'graph',key:'lesson-only',directed:true,
  nodes:[{id:'x',label:'X',x:0,y:100},{id:'y',label:'Y',x:100,y:0}],
  edges:[['x','y'],['y','x']],edgeStyles:[{label:'5'},{direction:'both',color:'#123456'}]};
 const result=await saveGraph(client,{graphWriterProtocol:152,name:'Compatible',document});
 assert.deepEqual(result.document.edgeStyles,[{label:'5',direction:'forward'},{direction:'both',color:'#123456'}]);
 assert.deepEqual(result.document.nodes,document.nodes);
 assert.equal(document.directed,true);
 assert.ok(!('directed' in calls[0].p_document)&&!('key' in calls[0].p_document));
});

const doc={type:'diagram',kind:'graph',nodes:[{id:'1',label:'1',x:0,y:0}],edges:[]};
test('metadata-only rename targets the exact graph revision, not a serialized canvas',async()=>{
 const calls=[],result={id,name:'Шинэ',revision:3,document:doc};
 const client={rpc:async(...args)=>{calls.push(args);return {data:result};}};
 const row=await renameGraph(client,{id,name:'  Шинэ ',revision:2,document:{shouldNotBeSent:true}});
 assert.equal(row.id,id);assert.equal(row.revision,3);
 assert.deepEqual(calls,[['rename_my_studio_graph',{p_id:id,p_name:'Шинэ',p_revision:2}]]);
 for(const spec of [{id,name:'  ',revision:2},{id:'not-a-uuid',name:'ok',revision:2},{id,name:'ok',revision:0}])
  await assert.rejects(renameGraph(client,spec));
 assert.equal(calls.length,1);
 for(const patch of [{id:other},{revision:2},{revision:4},{name:'wrong'}])
  await assert.rejects(renameGraph({rpc:async()=>({data:{...result,...patch}})},{id,name:'Шинэ',revision:2}),/баталгаажуулж чадсангүй/);
});
test('both save & rename report account name collisions; unrelated unique errors are not mislabeled',async()=>{
 const client={rpc:writerFixture(async()=>({error:{code:'23505',message:'GRAPH_NAME_TAKEN'}}))};
 for(const fn of [saveGraph,renameGraph])await assert.rejects(fn(client,{id,document:doc,name:'Тест',revision:3,graphWriterProtocol:152}),e=>e.code==='GRAPH_NAME_TAKEN'&&e.message.includes('өөр нэр'));
 await assert.rejects(renameGraph({rpc:async()=>({error:{code:'23505',message:'other constraint'}})},{id,name:'ok',revision:2}),/other constraint/);
});
test('downloads keep the saved title without invalid paths or an oversized basename',()=>{
 assert.equal(graphFileName(null),'graph.json');assert.equal(graphFileName('Гүн хайлт'),'Гүн хайлт.json');
 assert.equal(graphFileName('CON'),'_CON.json');assert.equal(graphFileName('a/b:c? d'),'a_b_c_ d.json');
 assert.ok(Buffer.byteLength(graphFileName('🟢'.repeat(100)))<256);
});
