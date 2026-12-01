import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {nativeGraphDatabase} from './native-graph-database.mjs';
import {splitGraphForLibrary} from '../graph-format.js';

const read=name=>readFileSync('supabase/'+name+'.sql','utf8');
const release='proposals/graph-studio-layer-folders-and-fit';
const actor='00000000-0000-0000-0000-000000000156';
const blank={type:'diagram',kind:'graph',nodes:[],edges:[],edgeStyles:[],artboard:{width:320,height:320,heightUnits:30}};
const artwork={...blank,artboard:{...blank.artboard,contentScale:.3},
 shapes:[{type:'rect',x:10,y:20,w:.3,h:1,visualScale:.5}],layers:[
  {name:'Foreground',members:[['shape',0]],folder:2},{name:'Background',members:[],folder:2}
 ]};

test('Graph Studio blank and grouped/scaled drawings round-trip through the actual account RPC',async()=>{
 const db=await nativeGraphDatabase();
 try{
  for(const name of ['178-graph-edge-curves','proposals/graph-studio-layers','proposals/semantic-table-projection',
    'proposals/graph-canvas-height-force','proposals/graph-library-writer-v152'])await db.exec(read(name));
  const permissions=async()=>(await db.query(`select p.oid, p.proowner, p.proacl::text, p.prosecdef, p.provolatile,p.proconfig
     from pg_proc p where p.oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,
       'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure,'study_private.graph_v152_fields(jsonb)'::regprocedure)
     order by oid`)).rows;
  const before=await permissions();
  await assert.rejects(db.query('select public.validate_tutorial_extended_block($1)',[blank]),{code:'22023'});
  await db.exec(read(release));
  assert.deepEqual(await permissions(),before);
  await assert.rejects(db.exec(read(release)),/baseline or permissions changed/);
  await db.exec('rollback');
  await db.query('insert into auth.users values($1)',[actor]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
  await db.exec('set role authenticated');
  let saved;
  for(const doc of [blank,artwork,blank]){
   const clean=splitGraphForLibrary(doc).document;
   assert.deepEqual(clean,doc);
   const param=[saved?.id??null,'Layer test',{...clean,__erdeneGraphWriter:152},saved?.revision??0];
   const result=await db.query('select public.save_my_studio_graph($1,$2,$3,$4) doc',param);
   saved=result.rows[0].doc;
   const got=(await db.query('select public.get_my_studio_graph($1) doc',[saved.id])).rows[0].doc;
   assert.deepEqual(got.document,doc);
   assert.equal(got.revision,saved.revision);
  }
  assert.equal(saved.revision,3);
 }finally{await db.close();}
});
