import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
import {validateExtendedBlock} from '../tutorial-blocks.js';
import {splitGraphForLibrary} from '../graph-format.js';
const sql=name=>fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const schema=sql('156-graph-vector-toolkit.sql');
const owner='00000000-0000-0000-0000-000000000001',other='00000000-0000-0000-0000-000000000002';
const old={type:'diagram',kind:'graph',nodes:[{id:'1',label:'A',x:20,y:20},{id:'2',label:'B',x:70,y:80}],edges:[['1','2']]};
const sample=()=>({...structuredClone(old),nodes:[{...old.nodes[0],form:'rect',size:60,height:33,radius:11},old.nodes[1]],
 edgeStyles:[{direction:'forward',width:4,arrowhead:'open',arrowSize:24}],
 shapes:[
  {type:'path',points:[{x:2,y:10,ox:12,oy:17},{x:19,y:38,ix:12,iy:28},{x:8,y:49}],closed:true,fill:'none',stroke:'none'},
  {type:'pie',x:40,y:3,w:30,h:25,series:[{label:'А',value:2.5,color:'#ffffff'}]},
  {type:'bar',x:70,y:15,w:29,h:25,series:[{label:'Б',value:-1e9,color:'#012abc'}]},
  {type:'table',x:45,y:50,w:40,h:40,rows:[['a','b'],['c','d']],merges:[[0,0,1,2]]},
  {type:'rect',x:10,y:40,w:16,h:19,fill:'none',stroke:'#008aff'},
 ],
 connectors:[{from:0,to:1,width:5,arrowSize:32,arrowhead:'open',direction:'both',dash:'dot',label:'🙂'},
  {from:'2',to:3,direction:'forward'}],
 groups:[[['node','2'],['shape',3],['connector',1]],[['shape',2],['edge',0]]]});

test('156 agrees with native models; older data, anonymous ACL and owner CAS stay intact',async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec('create schema study_private; create role service_role;');
  await db.exec(sql('042-graph-studio-library.sql'));
  // Only reconstruct the two reviewed existing functions, not the historical content migrations.
  const defs=sql('069-graph-studio-artboards.sql').match(/CREATE OR REPLACE FUNCTION public\.(?:validate_tutorial_extended_block|save_my_studio_graph)[\s\S]*?\$function\$;/g);
  assert.equal(defs.length,2);await db.exec(defs.join('\n'));
  await db.exec(`
    revoke all on function public.validate_tutorial_extended_block(jsonb) from public,anon,authenticated;
    grant execute on function public.validate_tutorial_extended_block(jsonb) to service_role;
    revoke all on function public.save_my_studio_graph(uuid,text,jsonb,integer) from authenticated;
    grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to service_role;
    grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to authenticated;
  `);
  await db.exec(sql('074-large-authored-artboards.sql'));
  await db.exec(sql('077-graph-studio-frame-vertices.sql'));
  await db.query('insert into auth.users(id) values($1),($2)',[owner,other]);
  const user=async(id,role)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);if(role)await db.exec('set role '+role);};
  const save=(d,id=null,rev=0)=>db.query("select public.save_my_studio_graph($1,'fixture',$2,$3) doc",[id,d,rev]).then(r=>r.rows[0].doc);
  const get=id=>db.query('select public.get_my_studio_graph($1) doc',[id]).then(r=>r.rows[0].doc);
  const native=d=>db.query('select public.validate_tutorial_extended_block($1)',[d]);
  const identity=()=>db.query("select oid,proowner,proacl,proconfig,provolatile,prosecdef from pg_proc where oid in ('public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure) order by oid").then(r=>r.rows);
  await user(owner,'authenticated');const original=await save(old);await user('');
  const before=await identity(),published=await db.query('select * from tutorial_catalog order by id');
  await db.exec(schema);
  assert.deepEqual(await identity(),before);assert.deepEqual(await db.query('select * from tutorial_catalog order by id'),published);
  const valid=sample(),document=splitGraphForLibrary(valid).document;
  await native(valid);await native({...valid,artboard:{width:800,height:480}});await native(old);
  // The historical 156 validator predates both pasteboard handles and
  // local empty pies. Keep its rejection cases separate from shared limits.
  const outside=sample(),empty=sample();
  outside.shapes[0].points[0].ox=101;
  empty.shapes[1].series[0].value=0;
  for(const doc of [outside,empty]){
   validateExtendedBlock(doc);
   await assert.rejects(native(doc),{code:'22023'});
  }
  const invalid=[
   d=>d.shapes[0].points[0].ox=501,d=>delete d.shapes[0].points[0].oy,d=>d.shapes[0].points[0].html='<b>',
   d=>d.shapes[0].stroke='url(#bad)',d=>d.shapes[0].points=Array(129).fill({x:0,y:0}),
   d=>d.shapes[1].series[0].value=-1,d=>d.shapes[1].series[0].label=' \t\u00a0',d=>d.shapes[2].series[0].value=-1e9-1,
   d=>delete d.shapes[3].merges,d=>d.shapes[3].merges.push([0,1,2,1]),d=>d.shapes[3].rows[0].pop(),
   d=>d.shapes[3].w=80,d=>d.connectors[0].to=99,d=>d.connectors[0].to=0,d=>d.connectors[0].from='0',
   d=>d.connectors[0].width=13,d=>d.connectors[0].label='🙂'.repeat(51),d=>d.edgeStyles[0].arrowSize=37,
   d=>d.nodes[0].radius=-1,d=>d.nodes[0].form='circle',
   d=>d.connectors[1].from='missing',d=>d.connectors[1].to='1',
   d=>d.groups.push([['shape',0],['node','2']]),d=>d.groups[0][1]=['shape',99],
   d=>d.groups[0][0]=['node',2],d=>d.groups[0][2]=['connector',1.2],d=>d.groups[0].splice(1),
  ].map(mutate=>{const doc=sample();mutate(doc);return doc;});
  for(const d of invalid){assert.throws(()=>validateExtendedBlock(d));await assert.rejects(native(d),{code:'22023'});}
  await user(owner,'authenticated');
  assert.deepEqual(await get(original.id),original);
  for(const d of [...invalid,outside,empty])await assert.rejects(save(d),{code:'22023'});
  const edited=await save(document,original.id,1);assert.deepEqual(edited.document,document);assert.equal(edited.revision,2);
  await assert.rejects(save(document,original.id,1),{code:'40001'});
  await user(other,'authenticated');await assert.rejects(get(original.id),{code:'P0002'});await assert.rejects(save(document,original.id,2),{code:'P0002'});
  await user('','anon');await assert.rejects(save(document),{code:'42501'});
  await user('');await assert.rejects(db.exec(schema),/guarded procedure mismatch/);await db.exec('rollback');
 }finally{await db.close();}
});

test('157 unique names isolate owners, cover races, and rename changes no drawing content',async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec('create schema study_private; create role service_role;');
  await db.exec(sql('042-graph-studio-library.sql'));
  await db.exec(sql('069-graph-studio-artboards.sql').match(/CREATE OR REPLACE FUNCTION public\.(?:validate_tutorial_extended_block|save_my_studio_graph)[\s\S]*?\$function\$;/g).join('\n'));
  await db.exec(`
    revoke all on function public.validate_tutorial_extended_block(jsonb) from public,anon,authenticated;
    grant execute on function public.validate_tutorial_extended_block(jsonb) to service_role;
    revoke all on function public.save_my_studio_graph(uuid,text,jsonb,integer) from authenticated;
    grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to service_role;
    grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to authenticated;
  `);
  await db.exec(sql('074-large-authored-artboards.sql'));
  await db.exec(sql('077-graph-studio-frame-vertices.sql'));
  await db.exec(schema);
  const migration=sql('157-graph-library-unique-names.sql');
  await db.query('insert into auth.users(id) values($1),($2)',[owner,other]);
  const as=async(id='',role)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);if(role)await db.exec('set role '+role);};
  const save=(name,doc,id=null,rev=0)=>db.query('select public.save_my_studio_graph($1,$2,$3,$4) doc',[id,name,doc,rev]).then(r=>r.rows[0].doc);
  const rename=(id,name,rev)=>db.query('select public.rename_my_studio_graph($1,$2,$3) doc',[id,name,rev]).then(r=>r.rows[0].doc);
  await as(owner,'authenticated');const a=await save('Drawing',old),b=await save('Nested',sample());await as();
  await db.exec(migration);
  await as(owner,'authenticated');
  await assert.rejects(save('  dRAWING  ',old),{code:'23505',message:'GRAPH_NAME_TAKEN'});
  await assert.rejects(rename(b.id,'drawing',1),{code:'23505',message:'GRAPH_NAME_TAKEN'});
  await assert.rejects(save('drawing',sample(),b.id,1),{code:'23505',message:'GRAPH_NAME_TAKEN'});
  const simultaneous=await Promise.allSettled([save('Concurrent name',old),save('concurrent NAME',sample())]);
  assert.equal(simultaneous.filter(r=>r.status==='fulfilled').length,1);
  assert.match(simultaneous.find(r=>r.status==='rejected').reason.message,/GRAPH_NAME_TAKEN/);
  const b2=await rename(b.id,' Improved ',1);assert.equal(b2.name,'Improved');assert.deepEqual(b2.document,b.document);assert.equal(b2.revision,2);
  assert.deepEqual(await rename(b.id,'Improved',2),b2);
  await assert.rejects(rename(b.id,'old',1),{code:'40001'});
  assert.equal((await rename(a.id,'DRAWING',1)).name,'DRAWING');
  await as(other,'authenticated');
  await assert.rejects(rename(b.id,'owned by another',2),{code:'P0002'});
  assert.equal((await save('drawing',old)).name,'drawing');
  await as('','anon');await assert.rejects(rename(a.id,'anonymous',1),{code:'42501'});
  await as();await assert.rejects(db.exec(migration),/Library naming baseline differs/);await db.exec('rollback');
 }finally{await db.close();}
});
