import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeGraphDatabase} from './native-graph-database.mjs';

test('visibility and empty pie in the tutorial validator and library writer',async()=>{
 const db=await nativeGraphDatabase();
 try{
  for(const file of ['178-graph-edge-curves','208-graph-table-tracks','213-studio-table-cell-alignments','proposals/graph-context-properties'])
    await db.exec(readFileSync('supabase/'+file+'.sql','utf8'));
  const graph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A'},{id:'b',label:'B'}],
    edges:[['a','b']],edgeStyles:[{direction:'forward',label:'0',hideLabel:true}],
    shapes:[{type:'pie',x:10,y:10,w:20,h:20,series:[{label:'A',value:0,color:'#112233'}]}]};
  const validate=doc=>db.query('select public.validate_tutorial_extended_block($1)',[doc]);
  await validate(graph);
  const image={type:'image',x:1,y:1,w:10,h:10,fit:'contain',lockAspect:true,
    src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='};
  await validate({...graph,shapes:[image]});
  const path={type:'path',points:[{x:10,y:12},{x:45,y:55}],closed:false,join:'bevel',cap:'square'};
  const drawing={...graph,shapes:[path],connectors:[{from:0,to:'b',route:'elbow'}]};
  await validate(drawing);
  await assert.rejects(validate({...drawing,shapes:[{...path,join:'bad'}]}),{code:'22023'});
  await assert.rejects(validate({...drawing,connectors:[{from:0,to:'a',route:'bad'}]}),{code:'22023'});
  await assert.rejects(validate({...graph,shapes:[{...image,fit:'bad'}]}),{code:'22023'});
  await assert.rejects(validate({...graph,edgeStyles:[{hideLabel:'false'}]}),{code:'22023'});
  const owner='00000000-0000-4000-8000-000000000001';
  await db.query('insert into auth.users values($1)',[owner]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  await db.exec('set role authenticated');
  const result=await db.query("select public.save_my_studio_graph(null,'Visibility',$1,0) as d",[graph]);
  const saved=await db.query('select public.get_my_studio_graph($1) as d',[result.rows[0].d.id]);
  assert.deepEqual(saved.rows[0].d.document.edgeStyles,graph.edgeStyles);
 }finally{await db.close();}
});
