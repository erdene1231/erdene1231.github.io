import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {nativeGraphDatabase} from './native-graph-database.mjs';
const sql=name=>fs.readFileSync('supabase/'+name,'utf8');

test('table alignment validation preserves permissions, checks axes, and survives cloud saves',async()=>{
 const db=await nativeGraphDatabase();
 try{
  await db.exec(sql('178-graph-edge-curves.sql'));
  const permissions=async()=>(await db.query(`select oid,proacl::text,proowner,proconfig,prosecdef,provolatile from pg_proc where oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure) order by oid`)).rows;
  const before=await permissions();
  const legacy={type:'diagram',kind:'graph',nodes:[{id:'v',label:'1'}],edges:[],shapes:[
   {type:'table',x:0,y:0,w:50,h:50,rows:[['a','b','c'],['d','e','f']],merges:[[0,0,1,2]]}
  ]};
  const graph=(props={})=>({...legacy,shapes:[{...legacy.shapes[0],...props}]});
  const custom=graph({rowHeights:[.5,1.5],columnWidths:[1,.8,1.2]});
  const validate=doc=>db.query('select public.validate_tutorial_extended_block($1)',[doc]);
  await validate(legacy);await assert.rejects(validate(custom),{code:'22023'});
  await db.exec(sql('208-graph-table-tracks.sql'));
  assert.deepEqual(await permissions(),before);
  await validate(legacy);await validate(custom);
  for(const bad of [null,{},[],[1],[1,2,3],[1,'2'],[1,0],[1,-.2],[1,1e8]])
   await assert.rejects(validate(graph({rowHeights:bad})),{code:'22023'});
  for(const bad of [[1,2],[1,2,null],[1,-2,3]])
   await assert.rejects(validate(graph({columnWidths:bad})),{code:'22023'});
  const format={cellAlignments:{'0,0':['left','bottom'],'1,2':['right','middle']},rowHeights:[.5,1.5],columnWidths:[1,.8,1.2]};
  const aligned=graph(format);
  await assert.rejects(validate(aligned),{code:'22023'});
  await db.exec(sql('213-studio-table-cell-alignments.sql'));
  assert.deepEqual(await permissions(),before);
  await validate(legacy);await validate(aligned);
  for(const bad of [[],null,{'0,1':['top','left']},{'2,0':['left','middle']},{'00,1':['left','middle']},
                    {'0,3':['right','middle']},{'0,0':['right']},{'0,0':[null,'top']},{'0,0':['left','middle','right']}])
   await assert.rejects(validate(graph({cellAlignments:bad})),{code:'22023'});
  const owner='00000000-0000-0000-0000-000000000001';
  await db.query('insert into auth.users values($1)',[owner]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);await db.exec('set role authenticated');
  const save=doc=>db.query("select public.save_my_studio_graph(null,'Sized table',$1,0) as d",[doc]);
  const saved=(await save(aligned)).rows[0].d;
  assert.deepEqual((await db.query('select public.get_my_studio_graph($1) as d',[saved.id])).rows[0].d.document,aligned);
  await assert.rejects(save(graph({rowHeights:[0,2]})),{code:'22023'});
 }finally{await db.close();}
});
