import test from 'node:test';
import assert from 'node:assert/strict';
import {deleteGraph,saveGraph} from '../graph-library.js';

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
 const client={rpc:async(name,args)=>{calls.push(args);return {data:{id,name:args.p_name,revision:1,document:args.p_document}};}};
 const document={type:'diagram',kind:'graph',key:'lesson-only',directed:true,
  nodes:[{id:'x',label:'X',x:0,y:100},{id:'y',label:'Y',x:100,y:0}],
  edges:[['x','y'],['y','x']],edgeStyles:[{label:'5'},{direction:'both',color:'#123456'}]};
 const result=await saveGraph(client,{name:'Compatible',document});
 assert.deepEqual(result.document.edgeStyles,[{label:'5',direction:'forward'},{direction:'both',color:'#123456'}]);
 assert.deepEqual(result.document.nodes,document.nodes);
 assert.equal(document.directed,true);
 assert.ok(!('directed' in calls[0].p_document)&&!('key' in calls[0].p_document));
});
