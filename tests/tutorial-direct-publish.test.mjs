import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {nativeTablePublishDatabase,fixtureActor} from './tutorial-native-table-publish-database.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';

const marker=b=>({...b,__erdeneGraphWriter:152});
const draw={type:'diagram',kind:'graph',shapesOnly:true,nodes:[{id:'a',label:'1',x:50,y:50}],edges:[],artboard:{width:300,height:300,heightUnits:80},
 shapes:[{type:'table',x:5,y:5,w:90,h:90,rows:[['A','B'],['1','2']],merges:[]}],
 captionAbove:'Above the table',caption:'Below the table'};
const text={type:'p',text:'This paragraph must survive.'};
const lesson=(id,block=draw)=>({id,title:'Fixture Tutorial',summary:'Test',category:'Test',levelKey:'beginner',level:'Анхан шат',
 order:900,related:[],prerequisiteIds:[],sections:[{title:'Table',blocks:[text,block]}],
 translations:{en:{title:'Fixture Tutorial',summary:'Test',sections:[{title:'Table',blocks:[text,block]}]}}});
const secondActor='00000000-0000-0000-0000-000000000098';
const path=['sections','0','blocks','1'];

test('new and edited native visual lessons publish from verified drafts without exposing unsupported blocks to legacy readers', async()=>{
 const db=await nativeTablePublishDatabase({actors:[fixtureActor]});
 const current=await db.query("select oid,proacl,proowner,proconfig,prosecdef from pg_proc where oid in ('public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)'::regprocedure,'public.check_tutorial_publication()'::regprocedure,'public.get_tutorials()'::regprocedure,'public.get_published_tutorial(text)'::regprocedure) order by oid");
 const role=async (name,id='',headers={})=>{
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.headers',$2,false)",[id,JSON.stringify(headers)]);
  if(name!=='postgres')await db.exec('set role '+name);
 };
 const rpc=(name,...args)=>db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') v',args).then(r=>r.rows[0].v);
 const publish=(b,base,rev)=>rpc('admin_publish_tutorial_draft',b.id,marker(b),base,rev,fixtureActor);
 const save=(b,base,rev)=>rpc('admin_save_tutorial_draft',b.id,marker(b),base,rev,fixtureActor);
 try{
  const doc=lesson('modern-fixture');
  await role('authenticated',fixtureActor);
  const draft=await save(doc,0,0);
  await assert.rejects(publish(doc,0,draft.revision),{code:'22023',message:'PUBLIC_READER_COMPATIBILITY_REQUIRED'});
  await role('postgres');
  let check=await db.query("select count(*)::int as n from tutorial_drafts where tutorial_id=$1",[doc.id]);assert.equal(check.rows[0].n,1);
  await db.query('insert into auth.users values($1)',[secondActor]);
  await db.exec(fs.readFileSync(new URL('../supabase/216-direct-tutorial-graph-publication.sql',import.meta.url),'utf8'));
  assert.deepEqual((await db.query("select oid,proacl,proowner,proconfig,prosecdef from pg_proc where oid in ('public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)'::regprocedure,'public.check_tutorial_publication()'::regprocedure,'public.get_tutorials()'::regprocedure,'public.get_published_tutorial(text)'::regprocedure) order by oid")).rows,current.rows);

  await role('anon');
  assert.equal(await rpc('get_published_tutorial',doc.id),null);
  await assert.rejects(publish(doc,0,draft.revision),{code:'42501'});
  await role('authenticated',secondActor);
  await assert.rejects(publish(doc,0,draft.revision),{code:'42501'});
  await role('authenticated',fixtureActor);
  await assert.rejects(publish(doc,0,draft.revision+1),{code:'40001'});
  await assert.rejects(rpc('admin_publish_tutorial_draft',doc.id,doc,0,draft.revision,fixtureActor),{code:'22023',message:'GRAPH_WRITER_UPGRADE_REQUIRED'});
  const invalid=structuredClone(doc);invalid.sections[0].blocks[1].artboard.width=-35;
  await assert.rejects(publish(invalid,0,draft.revision),{code:'22023'});
  const first=await publish(doc,0,draft.revision);assert.equal(first.revision,1);assert.deepEqual(first.body,doc);
  assert.notEqual((await db.query("select current_setting('erdene.tutorial_modern_publish',true) state")).rows[0].state,'1');

  const revisions=async(expected,rev)=>{
   await role('anon', '',{'x-erdene-tutorial-reader':'canonical-v1'});
   const canonical=await rpc('get_published_tutorial',doc.id);
   assert.equal(canonical.revision,rev);assert.deepEqual(canonical.body,expected);
   await role('anon');
   const legacy=await rpc('get_published_tutorial',doc.id),list=await rpc('get_tutorials');
   assert.deepEqual(list.find(x=>x.body.id===doc.id).body,legacy.body);
   assert.deepEqual(legacy.body.sections[0].blocks[0],text);
   assert.match(legacy.body.sections[0].blocks[1].text,/шинэчил/);
   assert.match(legacy.body.translations.en.sections[0].blocks[1].text,/Refresh/);
  };
  await revisions(doc,1);

  // The author can edit a document once it has already acquired an unmapped visual.
  await role('authenticated',fixtureActor);
  const updated=structuredClone(doc);updated.sections[0].blocks[1].caption='Revised caption';
  const nextDraft=await save(updated,1,0);
  assert.deepEqual((await publish(updated,1,nextDraft.revision)).body,updated);
  await revisions(updated,2);
  await role('authenticated',fixtureActor);
  const hidden=await rpc('admin_set_tutorial_publication',doc.id,2,false,fixtureActor);
  assert.equal(hidden.published,false);
  await role('anon');
  assert.equal(await rpc('get_published_tutorial',doc.id),null);
  await role('authenticated',fixtureActor);
  const restored=await rpc('admin_set_tutorial_publication',doc.id,3,true,fixtureActor);
  assert.equal(restored.published,true);
  await revisions(updated,4);

  // Existing exact staged legacy projections are still preferred.
  await role('postgres');
  const oldTable={type:'table',headers:['Name','Value'],rows:[['Test','2']]},id='previous-mapped';
  const oldLesson=lesson(id,oldTable),modernLesson=lesson(id,asSemanticTable(oldTable));
  await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,1,true)',[id,oldLesson]);
  await db.exec('begin');
  for(const p of [path,['translations','en',...path]])await db.query(
   'select study_private.stage_tutorial_reader_legacy_block($1,$2::text[],1,$3,$4)',[id,p,oldTable,asSemanticTable(oldTable)]);
  await db.query('update tutorial_catalog set body=$2,revision=2 where id=$1',[id,modernLesson]);
  await db.exec('commit');
  await role('anon');
  assert.deepEqual((await rpc('get_published_tutorial',id)).body,oldLesson);

  // Moving a previously proven block cannot place old content at the wrong position.
  await role('authenticated',fixtureActor);
  const moved=structuredClone(modernLesson);moved.sections[0].blocks.unshift({type:'p',text:'New intro.'});
  const moveDraft=await save(moved,2,0);assert.deepEqual((await publish(moved,2,moveDraft.revision)).body,moved);
  await role('anon');
  const movedLegacy=(await rpc('get_published_tutorial',id)).body;
  assert.deepEqual(movedLegacy.sections[0].blocks.slice(0,2),moved.sections[0].blocks.slice(0,2));
  assert.deepEqual(movedLegacy.translations.en,oldLesson.translations.en);
  assert.equal(movedLegacy.sections[0].blocks[2].type,'table');
 }finally{await db.close();}
});
