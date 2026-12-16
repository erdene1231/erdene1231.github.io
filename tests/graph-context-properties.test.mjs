import {writeGraphPayload,assertGraphAccountSupport} from '../graph-write-protocol.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeGraphDatabase} from './native-graph-database.mjs';

test('current account validator and writer compatibility',async()=>{
 const db=await nativeGraphDatabase();
 try{
  for(const file of ['178-graph-edge-curves','208-graph-table-tracks','213-studio-table-cell-alignments'])
    await db.exec(readFileSync('supabase/'+file+'.sql','utf8'));
  const graph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A'},{id:'b',label:'B'}],
    edges:[['a','b']],edgeStyles:[{direction:'forward',label:'0',hideLabel:true}],
    shapes:[{type:'pie',x:10,y:10,w:20,h:20,series:[{label:'A',value:0,color:'#112233'}]}]};
  const validate=doc=>db.query('select public.validate_tutorial_extended_block($1)',[doc]);
  const image={type:'image',x:1,y:1,w:10,h:10,fit:'contain',lockAspect:true,
    src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='};

  const path={type:'path',points:[{x:10,y:12},{x:45,y:55}],closed:false,join:'bevel',cap:'square'};
  const basic={...graph,edgeStyles:[{direction:'forward',label:'0'}],shapes:[]};
  const line={type:'path',points:path.points,closed:false};
  const raster={...image};delete raster.fit;
  const pie={...graph.shapes[0],series:[...graph.shapes[0].series,{label:'B',value:1,color:'#115599'}]};
  const ordinary={...basic,nodes:basic.nodes.map(n=>({...n,labelSize:20})),
   shapes:[line,raster,pie],connectors:[{from:0,to:'b'}]};
  const cases={
   ordinary,
   weight:basic, hidden:{...basic,edgeStyles:graph.edgeStyles},pie:{...basic,shapes:graph.shapes},
   image:{...basic,shapes:[image]},join:{...basic,shapes:[{...line,join:'bevel'}]},
   cap:{...basic,shapes:[{...line,cap:'square'}]},
   route:{...basic,shapes:[line],connectors:[{from:0,to:'b',route:'elbow'}]},
  };
  for(const [key,doc] of Object.entries(cases)){
   if(['ordinary','weight','hidden'].includes(key))await validate(doc);
   else await assert.rejects(validate(doc),{code:'22023'});
  }
  const owner='00000000-0000-4000-8000-000000000001';
  await db.query('insert into auth.users values($1)',[owner]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  await db.exec('set role authenticated');
  for(const [key,doc] of Object.entries(cases)){
   const save=()=>db.query("select public.save_my_studio_graph(null,$1,$2,0) as d",[key,doc]);
   if(key==='weight'||key==='ordinary'){
    assertGraphAccountSupport(doc);
    const result=await save();
    const saved=await db.query('select public.get_my_studio_graph($1) as d',[result.rows[0].d.id]);
    assert.deepEqual(saved.rows[0].d.document,doc);
    continue;
   }
   await assert.rejects(save(),{code:'22023'});
   const tutorial={translations:{en:{sections:[{blocks:[doc]}]}}};
   const error={code:'GRAPH_WRITER_COMPATIBILITY',message:/JSON/};
   assert.throws(()=>assertGraphAccountSupport({statement:tutorial}),error);
   const client={rpc(){assert.fail('Unsupported payload must stay local')}};
   await assert.rejects(writeGraphPayload(client,'save_my_studio_graph',{p_document:doc}),error);
   await assert.rejects(writeGraphPayload(client,'admin_save_tutorial_draft',{p_body:tutorial}),error);
  }
 }finally{await db.close();}
});
