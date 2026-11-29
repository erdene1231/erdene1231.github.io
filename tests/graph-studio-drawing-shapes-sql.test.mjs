import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';

const read=name=>fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const prior=read('041-native-tutorial-quiz-assets.sql').match(/CREATE OR REPLACE FUNCTION public.validate_tutorial_extended_block[\s\S]*?\$function\$;/)[0];
const expected=read('049-graph-studio-drawing-shapes.sql');
const owner='00000000-0000-0000-0000-000000000001', stranger='00000000-0000-0000-0000-000000000002';
const old={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:50,y:50}],edges:[]};
const shapes=[{type:'line',x1:0,y1:0,x2:100,y2:100,width:12,dash:'dot',arrow:'both'}, {type:'rect',x:80,y:80,w:20,h:20,radius:50,stroke:'#203040',fill:'#acB0ff',text:'Сайн',textColor:'#112233'},{type:'text',x:4,y:9,text:'A🙂',size:36}];
const drawing={...old,shapesOnly:true,shapes};
const testDoc=(shape)=>({...old,shapes:[shape]});

test('drawing overlays round-trip in both signed-in Studio and tutorial validators with unchanged authority', async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec(`create schema study_private; create role service_role;${prior}
     revoke all on function public.validate_tutorial_extended_block(jsonb) from public,anon,authenticated;
     grant execute on function public.validate_tutorial_extended_block(jsonb) to service_role;`);
  await db.exec(read('042-graph-studio-library.sql'));
  await db.exec('revoke all on function public.save_my_studio_graph(uuid,text,jsonb,integer) from authenticated; grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to service_role; grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to authenticated;');
  await db.exec(read('043-graph-studio-coordinate-domain.sql'));
  await db.query('insert into auth.users values($1),($2)',[owner,stranger]);
  const info=async()=> (await db.query(`select oid::regprocedure::text name,md5(pg_get_functiondef(oid)) hash,proacl::text acl,prosecdef,provolatile,proconfig from pg_proc where oid in
    ('public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure,'public.validate_tutorial_extended_block(jsonb)'::regprocedure) order by name`)).rows;
  const as=async(user,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user??'']);if(role!=='postgres')await db.exec('set role '+role);};
  const save=(doc,id=null,revision=0)=>db.query("select public.save_my_studio_graph($1,'Fixture',$2,$3) doc",[id,doc,revision]).then(r=>r.rows[0].doc);
  const readSaved=id=>db.query('select public.get_my_studio_graph($1) as row',[id]).then(r=>r.rows[0].row);
  const validate=d=>db.query('select public.validate_tutorial_extended_block($1)',[d]);
  await as(owner);const original=await save(old);await as(null,'postgres');
  const before=await info();
  const tutorials=(await db.query('select * from public.tutorial_catalog order by id')).rows;
  await db.exec(expected);
  const after=await info();assert.notDeepEqual(after.map(p=>p.hash),before.map(p=>p.hash));
  assert.deepEqual(after.map(({hash,...r})=>r),before.map(({hash,...r})=>r));
  assert.deepEqual((await db.query('select * from public.tutorial_catalog order by id')).rows,tutorials);
  await validate(drawing);await validate({...drawing,kind:'tree'});await validate({...old,shapes:[]});
  await validate(testDoc({type:'text',x:0,y:100,text:'🙂'.repeat(50),size:8}));
  const invalid=[
   {...old,shapesOnly:'true'}, {...old,shapes:null}, {...old,shapes:Array(61).fill(shapes[0])},
   testDoc({...shapes[0],x1:-.1}),testDoc({...shapes[0],x1:'0'}),testDoc({...shapes[0],dash:'url(x)'}),testDoc({...shapes[0],arrow:'start'}),
   testDoc({...shapes[1],x:81}),testDoc({...shapes[1],radius:51}),testDoc({...shapes[1],w:0}),testDoc({...shapes[1],fill:'red'}),
   testDoc({...shapes[1],text:'🙂'.repeat(51)}),testDoc({...shapes[2],text:' \t\n'}),testDoc({...shapes[2],size:7}),
   testDoc({...shapes[2],stroke:'#000000'}),{type:'diagram',kind:'array',rows:[['1']],shapes:[shapes[0]]},
   {...drawing,nodes:[]},
  ];
  for(const item of invalid)await assert.rejects(validate(item),{code:'22023'});
  await as(owner);assert.deepEqual(await readSaved(original.id),original);
  for(const item of invalid)await assert.rejects(save(item),{code:'22023'});
  const next=await save(drawing,original.id,original.revision);
  assert.equal(next.revision,2);assert.deepEqual(next.document,drawing);assert.deepEqual(await readSaved(original.id),next);
  await assert.rejects(save(drawing,original.id,1),{code:'40001'});
  await as(stranger);await assert.rejects(readSaved(original.id),{code:'P0002'});await assert.rejects(save(drawing,original.id,2),{code:'P0002'});
  await as(null,'anon');await assert.rejects(save(drawing),{code:'42501'});
  await as(null,'postgres');await assert.rejects(db.exec(expected),/guarded procedure mismatch/);await db.exec('rollback');
 }finally{await db.close();}
});
