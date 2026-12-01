import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {nativeGraphDatabase} from './native-graph-database.mjs';
import {splitGraphForLibrary} from '../graph-format.js';
import {composeGraphInsertion} from '../graph-object-insert.js';

test('reviewed layer proposal preserves library, bilingual publication and guest readback',async()=>{
 const db=await nativeGraphDatabase();
 try{
  const read=file=>fs.readFileSync('supabase/'+file,'utf8');
  await db.exec(read('178-graph-edge-curves.sql'));
  const proposal=read('proposals/graph-studio-layers.sql');
  const owner='00000000-0000-0000-0000-000000000097';
  const slug='mixed-figure-roundtrip';
  const graph={type:'diagram',kind:'graph',artboard:{width:840,height:460},
   nodes:[{id:'a',label:'$v_1$',x:20,y:30},{id:'b',label:'B',x:71,y:26}],
   edges:[['a','b']],edgeStyles:[{direction:'forward'}],
   shapes:[{type:'table',x:12,y:55,w:42,h:32,rows:[['A','$x$'],['2','3']],merges:[]},
    {type:'text',x:72,y:66,text:'Төлөв $x^2$',size:23}],
   layers:[{name:'Grid',members:[['shape',0]],locked:true},
    {name:'Diagram',members:[['edge',0],['node','a'],['node','b']]},
    {name:'Label',members:[['shape',1]],hidden:true},{name:'Empty',members:[]}]};
  const {layers,...plain}=graph;
  const call=async (name,...args)=>(await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') result',args)).rows[0].result;
  const login=async(role,id='')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role '+role);};
  await db.query('insert into auth.users values($1)',[owner]);
  await db.query('insert into admin_accounts values($1)',[owner]);
  await db.exec(JSON.parse(read('audit/production-before-032.json')).functions.find(f=>f.name==='get_published_tutorial').definition);
  await login('authenticated',owner);
  await assert.rejects(call('save_my_studio_graph',null,'Layered scene',graph,0),{code:'22023'});
  const original=await call('save_my_studio_graph',null,'Old scene',plain,0);
  await login('postgres');
  await db.exec(proposal);
  const check=doc=>call('validate_tutorial_extended_block',doc);
  await check(graph);assert.deepEqual(splitGraphForLibrary(graph).document,graph);
  for(const bad of [[],[{}],[{name:' ',members:[]}],[{name:'A',members:[],locked:null}],
    [{name:'A',members:[['shape',1],['shape',1]]}],[{name:'A',members:[['edge',2]]}],
    [{name:'A',members:[['node','missing']]}],[{name:'A',members:null}],
    [{name:'A',members:[],typo:true}],Array.from({length:257},()=>({name:'A',members:[]}))]){
   await assert.rejects(check({...graph,layers:bad}),{code:'22023'});
   assert.throws(()=>splitGraphForLibrary({...graph,layers:bad}));
  }
  await assert.rejects(check({...graph,layerOrder:[]}),{code:'22023'});
  assert.throws(()=>composeGraphInsertion(plain,graph),/давхаргатай/);
  await login('authenticated',owner);
  assert.deepEqual((await call('get_my_studio_graph',original.id)).document,plain);
  const saved=await call('save_my_studio_graph',null,'Layered scene',graph,0);
  const block={...(await call('get_my_studio_graph',saved.id)).document,key:'figure'};
  const sections=[{title:'Figure',blocks:[block]}];
  const body={id:slug,title:'Холимог зураг',summary:'Жишээ',category:'Граф',levelKey:'beginner',
   level:'Анхан шат',order:1,related:[],prerequisiteIds:[],sections,translations:{en:{title:'Mixed scene',summary:'Example',sections}}};
  const draft=await call('admin_save_tutorial_draft',slug,body,0,0,owner);
  const published=await call('admin_publish_tutorial_draft',slug,body,0,draft.revision,owner);
  assert.deepEqual(published.body,body);
  await login('anon');
  assert.deepEqual((await call('get_published_tutorial',slug)).body,body);
  await assert.rejects(call('get_my_studio_graph',saved.id),{code:'42501'});
  await login('postgres');
  await assert.rejects(db.exec(proposal),/baseline or authority differs/);
 }finally{await db.close();}
});
