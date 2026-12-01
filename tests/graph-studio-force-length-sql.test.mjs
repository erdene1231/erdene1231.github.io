import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeGraphDatabase} from './native-graph-database.mjs';
import {splitGraphForLibrary} from '../graph-format.js';

test('per-layer Force length round trips through the private library',async()=>{
 const db=await nativeGraphDatabase();
 try{
  for(const name of ['178-graph-edge-curves','proposals/graph-studio-layers','proposals/semantic-table-projection',
   'proposals/graph-canvas-height-force','proposals/graph-library-writer-v152','proposals/graph-studio-layer-folders-and-fit',
   'proposals/graph-studio-vertex-paint-index','proposals/graph-studio-layer-folder-names','proposals/graph-studio-force-length'])await db.exec(readFileSync('supabase/'+name+'.sql','utf8'));
  const actor='00000000-0000-0000-0000-000000000158';
  await db.query('insert into auth.users values($1)',[actor]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
  await db.exec('set role authenticated');
  const document=splitGraphForLibrary({type:'diagram',kind:'graph',nodes:[
    {id:'a',label:'0',fill:'none',stroke:'#abefcd',strokeWidth:2.5,annotation:'root'}
  ],edges:[],layers:[{name:'Graph',members:[['node','a']],indexBase:0,folder:1,folderName:'DFS мод',forceLength:28.5}]}).document;
  const created=(await db.query('select public.save_my_studio_graph(null,$1,$2,0) doc',['Force length', {...document,__erdeneGraphWriter:152}])).rows[0].doc;
  assert.deepEqual(created.document,document);
  const fetch=(await db.query('select public.get_my_studio_graph($1) doc',[created.id])).rows[0].doc;
  assert.deepEqual(fetch.document,document);
 }finally{await db.close();}
});
