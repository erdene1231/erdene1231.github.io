import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {nativeGraphDatabase} from './native-graph-database.mjs';
import {splitGraphForLibrary} from '../graph-format.js';

test('height 50–1000 and explicit force pins pass both publication and private library validators',async()=>{
 const db=await nativeGraphDatabase();
 const proposal='proposals/graph-canvas-height-force.sql';
 const install=file=>db.exec(fs.readFileSync('supabase/'+file,'utf8'));
 try{
  for(const file of ['178-graph-edge-curves.sql','proposals/graph-studio-layers.sql','proposals/semantic-table-projection.sql',proposal])await install(file);
  const owner='00000000-0000-0000-0000-000000000097';
  const validate=doc=>db.query('select public.validate_tutorial_extended_block($1)',[doc]);
  const graph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:27,y:30,fixed:true},{id:'b',label:'B',x:40,y:38}],
   edges:[['a','b']],edgeStyles:[{direction:'none'}],artboard:{width:800,height:480}};
  for(const invalid of [49.99,1000.1,'50',null]){
   const bad={...graph,artboard:{...graph.artboard,heightUnits:invalid}};
   await assert.rejects(validate(bad),{code:'22023'});
   if(invalid===49.99)assert.doesNotThrow(()=>splitGraphForLibrary(bad)); // Newer client accepts 30–1000.
   else assert.throws(()=>splitGraphForLibrary(bad));
  }
  for(const fixed of [null,1,'true']){
   const bad={...graph,nodes:[{...graph.nodes[0],fixed},graph.nodes[1]]};
   await assert.rejects(validate(bad),{code:'22023'});
   assert.throws(()=>splitGraphForLibrary(bad));
  }
  await db.query('insert into auth.users values($1)',[owner]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  await db.exec('set role authenticated');
  for(const heightUnits of [50,60,63.75,100,200,1000]){
   const doc={...graph,artboard:{...graph.artboard,heightUnits}};
   assert.deepEqual(splitGraphForLibrary(doc).document,doc);
   const saved=(await db.query('select public.save_my_studio_graph(null,$1,$2,0) doc',['Board '+heightUnits,doc])).rows[0].doc;
   const restored=(await db.query('select public.get_my_studio_graph($1) doc',[saved.id])).rows[0].doc.document;
   assert.deepEqual(restored,doc);
  }
  await db.exec("reset role; select set_config('request.jwt.claim.sub','',false)");
  await assert.rejects(install(proposal),/requires the reviewed validator/);
 }finally{await db.close();}
});
