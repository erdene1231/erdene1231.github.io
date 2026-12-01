import assert from 'node:assert/strict';
import test from 'node:test';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {nativeTablePublishDatabase,fixtureActor} from './tutorial-native-table-publish-database.mjs';

const oldTable={type:'table',headers:['$x$','Value'],rows:[['1','old']],
 gridPresentation:{colors:[{row:0,col:1,color:'#123456'}],fontSizes:[{row:-1,col:0,size:18}]}};
const diagram=asSemanticTable(oldTable);
const id='native-table-authority-fixture',otherActor='00000000-0000-0000-0000-000000000099';
const body=(block=oldTable)=>({id,title:'Synthetic',summary:'Fixture',category:'Synthetic',levelKey:'beginner',level:'Анхан шат',order:995,
 related:[],prerequisiteIds:[],sections:[{title:'MN',blocks:[structuredClone(block),{type:'p',text:'Adjacent'}]}],
 translations:{en:{title:'Synthetic EN',summary:'Fixture',sections:[{title:'EN',blocks:[structuredClone(block)]}]}}});
const mark=doc=>({...doc,__erdeneGraphWriter:152});
const mn=['sections','0','blocks','0'],en=['translations','en',...mn];
const denied={code:'22023',message:'PUBLIC_READER_COMPATIBILITY_REQUIRED'};

test('existing native-table publication cannot bypass authority, stale CAS, exact saved draft and rollback provenance',async()=>{
 const db=await nativeTablePublishDatabase({actors:[fixtureActor]});
 const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.v;
 const rpc=(name,...args)=>one('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') v',args);
 const role=async(name,subject='')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[subject]);await db.exec('set role '+name);};
 const owner=()=>role('postgres'),author=()=>role('authenticated',fixtureActor);
 const states=async()=>{await owner();return {
  current:(await db.query('select body::text,revision,published,updated_at,updated_by,published_at from tutorial_catalog where id=$1',[id])).rows,
  drafts:(await db.query('select body::text,base_revision,revision,editor_id,updated_at from tutorial_drafts where tutorial_id=$1 order by editor_id',[id])).rows,
  history:(await db.query('select previous_body::text,new_body::text,revision,actor_id from tutorial_changes where tutorial_id=$1 order by change_id',[id])).rows,
  mapping:(await db.query('select path,source_block::text,canonical_block::text,source_revision from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id])).rows};};
 const publicReads=async(canonical)=>{await role('anon');await db.query("select set_config('request.headers',$1,false)",[canonical?'{"x-erdene-tutorial-reader":"canonical-v1"}':'{}']);
  const detail=await rpc('get_published_tutorial',id),all=await rpc('get_tutorials');await owner();return {detail,listed:all.find(x=>x.body.id===id)};};
 try{
  await db.query('insert into auth.users values($1)',[otherActor]);
  // In the synthetic fixture explicitly grant schema USAGE so these checks
  // exercise the private object's own ACL rather than schema access alone.
  await db.exec('grant usage on schema study_private to anon,authenticated,service_role');
  for(const login of ['anon','authenticated','service_role']){
   await role(login,login==='authenticated'?fixtureActor:'');
   await assert.rejects(one('select study_private.project_tutorial_native_semantic_table($1) v',[diagram]),{code:'42501'});
   await assert.rejects(one('select study_private.refresh_tutorial_native_table_overlays($1,8,$2,$2,$2) v',[id,body(diagram)]),{code:'42501'});
   await assert.rejects(db.query('select * from study_private.tutorial_reader_legacy_blocks'),{code:'42501'});
  }
  await owner();
  const original=body(),canonical=body(diagram);
  await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,7,true)',[id,original]);
  await db.exec('begin');
  for(const path of [mn,en])await db.query('select study_private.stage_tutorial_reader_legacy_block($1,$2::text[],7,$3,$4)',[id,path,oldTable,diagram]);
  await db.query('update tutorial_catalog set body=$2,revision=8 where id=$1',[id,canonical]);await db.exec('commit');
  const baseline=await states();
  const edit=structuredClone(canonical);edit.sections[0].blocks[0].shapes[0].rows[0][1]='new';
  const projected=body();projected.sections[0].blocks[0].rows[0][1]='new';
  // Unimpersonated owner content UPDATE and both direct admin write aliases
  // are not the checked, saved-draft publication path; existing owner staging
  // remains the only manual migration route.
  await assert.rejects(db.query('update tutorial_catalog set body=$2,revision=9 where id=$1',[id,edit]),denied);
  await author();await assert.rejects(rpc('admin_save_tutorial',id,mark(edit),8),denied);
  await assert.rejects(rpc('admin_store_learning_tutorial',mark(edit),8),denied);
  assert.deepEqual(await states(),baseline);
  // Draft save succeeds through the real admin route. Stale base, stale draft,
  // impersonation, and an unmarked legacy writer must not change anything.
  await author();const draft=await rpc('admin_save_tutorial_draft',id,mark(edit),8,0,fixtureActor);
  const saved=await states();assert.equal(saved.drafts[0].revision,draft.revision);
  for(const [candidate,base,rev,actor,code] of [[mark(edit),7,draft.revision,fixtureActor,'40001'],
   [mark(edit),8,draft.revision-1,fixtureActor,'40001'],[mark(edit),8,draft.revision,otherActor,'42501'],
   [edit,8,draft.revision,fixtureActor,'22023']]){
   await author();await assert.rejects(rpc('admin_publish_tutorial_draft',id,candidate,base,rev,actor),{code});assert.deepEqual(await states(),saved);
  }
  await role('authenticated',otherActor);await assert.rejects(rpc('admin_publish_tutorial_draft',id,mark(edit),8,draft.revision,otherActor),{code:'42501'});
  assert.deepEqual(await states(),saved);
  // A different visual supplied to the publish RPC is not the exact locked
  // saved draft even though the caller provides its current revision.
  const notSaved=structuredClone(edit);notSaved.sections[0].blocks[0].shapes[0].rows[0][1]='different';
  await author();await assert.rejects(rpc('admin_publish_tutorial_draft',id,mark(notSaved),8,draft.revision,fixtureActor),{code:'22023'});
  assert.deepEqual(await states(),saved);
  // Mixed valid edit plus an unmapped native table must not refresh half the
  // overlay before failure. Verify all catalog/history/draft/mapping bytes.
  const mixed=structuredClone(edit);mixed.sections[0].blocks.push(structuredClone(diagram));
  await author();const mixedDraft=await rpc('admin_save_tutorial_draft',id,mark(mixed),8,draft.revision,fixtureActor);
  const beforeMixed=await states();await author();await assert.rejects(rpc('admin_publish_tutorial_draft',id,mark(mixed),8,mixedDraft.revision,fixtureActor),denied);
  assert.deepEqual(await states(),beforeMixed);
  // Mixed table + unrelated prose changes are not the narrow same-document
  // table-only edit, even if the author's saved draft contains both.
  const mixedProse=structuredClone(edit);mixedProse.sections[0].blocks[1].text='Unrelated edit';
  await author();const proseDraft=await rpc('admin_save_tutorial_draft',id,mark(mixedProse),8,mixedDraft.revision,fixtureActor);
  const beforeProse=await states();await author();
  await assert.rejects(rpc('admin_publish_tutorial_draft',id,mark(mixedProse),8,proseDraft.revision,fixtureActor),denied);
  assert.deepEqual(await states(),beforeProse);
  // A numeric-scale-only difference in the saved changed visual is part of
  // exact raw JSONB provenance. A JS-normalized publish must not discard it.
  const raw=JSON.stringify(mark(edit)).replace('\"colLabelFontSizes\":{\"0\":18}','\"colLabelFontSizes\":{\"0\":18.000}');
  assert(raw.includes('18.000'));
  await author();const rawDraft=await one('select public.admin_save_tutorial_draft($1,$2::text::jsonb,8,$3,$4) v',[id,raw,proseDraft.revision,fixtureActor]);
  const beforeRaw=await states();assert(beforeRaw.drafts[0].body.includes('18.000'));await author();
  await assert.rejects(rpc('admin_publish_tutorial_draft',id,mark(edit),8,rawDraft.revision,fixtureActor),denied);
  assert.deepEqual(await states(),beforeRaw);
  // Valid saved draft publication updates only the changed mapping, retaining
  // original history and the opposite language's byte-exact proof.
  await author();const retry=await rpc('admin_save_tutorial_draft',id,mark(edit),8,rawDraft.revision,fixtureActor);
  const success=await rpc('admin_publish_tutorial_draft',id,mark(edit),8,retry.revision,fixtureActor);
  assert.equal(success.revision,9);assert.equal(success.draft,null);
  const after=await states();assert.equal(after.drafts.length,0);assert.equal(after.history.length,1);
  assert.deepEqual(JSON.parse(after.history[0].previous_body),canonical);assert.deepEqual(JSON.parse(after.history[0].new_body),edit);
  assert.deepEqual(after.mapping.find(m=>m.path[0]==='translations'),baseline.mapping.find(m=>m.path[0]==='translations'));
  const changedMap=after.mapping.find(m=>m.path[0]==='sections');
  assert.equal(changedMap.source_revision,8);assert.deepEqual(JSON.parse(changedMap.source_block),projected.sections[0].blocks[0]);
  assert.deepEqual(JSON.parse(changedMap.canonical_block),edit.sections[0].blocks[0]);
  const oldView=await publicReads(false),newView=await publicReads(true);
  assert.deepEqual(oldView.detail.body,projected);assert.deepEqual(oldView.listed,{body:projected,revision:9});
  assert.deepEqual(newView.detail.body,edit);assert.deepEqual(newView.listed,{body:edit,revision:9});
  // Direct numeric-scale-only mutation is not exactly the existing mapping,
  // even though PostgreSQL numeric JSONB equality regards it as equal.
  await assert.rejects(db.query("update tutorial_catalog set body=jsonb_set(body,'{sections,0,blocks,0,shapes,0,colLabelFontSizes,0}','18.000'::jsonb,false),revision=10 where id=$1",[id]),denied);
  assert.deepEqual(await states(),after);
  // Stale owner restoration cannot silently recover the replaced, no-longer
  // mapped canonical block. A raw compare-and-set guard would also miss now.
  await assert.rejects(db.query('update tutorial_catalog set body=$2,revision=10 where id=$1',[id,canonical]),denied);
  const stale=await db.query('update tutorial_catalog set body=$2,revision=9 where id=$1 and revision=8 and body::text=$3 returning id',[id,original,baseline.current[0].body]);
  assert.deepEqual(stale.rows,[]);assert.deepEqual(await states(),after);
  // Hiding/restoring the exact current canonical publication should retain
  // refreshed proof: legacy readers never receive the hidden document.
  await author();await rpc('admin_set_tutorial_publication',id,9,false,fixtureActor);
  assert.equal((await publicReads(false)).detail,null);assert.equal((await publicReads(true)).detail,null);
  await author();await rpc('admin_set_tutorial_publication',id,10,true,fixtureActor);
  assert.deepEqual((await publicReads(false)).detail.body,projected);assert.deepEqual((await publicReads(true)).detail.body,edit);
  assert.deepEqual((await states()).mapping,after.mapping);
  // Authored deletion of a proven mapping is outside the narrow cell/style
  // edit. An explicit owner restoration can prune its exact map; then a later
  // draft cannot revive a stale source for the former location.
  const removed=structuredClone(edit);removed.sections[0].blocks[0]={type:'p',text:'No table remains at this path.'};
  await author();const removedDraft=await rpc('admin_save_tutorial_draft',id,mark(removed),11,0,fixtureActor);
  const beforeRemove=await states();await author();
  await assert.rejects(rpc('admin_publish_tutorial_draft',id,mark(removed),11,removedDraft.revision,fixtureActor),denied);
  assert.deepEqual(await states(),beforeRemove);
  await db.query('delete from tutorial_drafts where tutorial_id=$1',[id]); // Disposable test fixture only.
  await db.query('update tutorial_catalog set body=$2,revision=12 where id=$1',[id,removed]);
  const removedState=await states();
  assert.deepEqual(removedState.mapping,after.mapping.filter(m=>m.path[0]==='translations'));
  assert.deepEqual((await publicReads(false)).detail.body.sections[0].blocks[0],removed.sections[0].blocks[0]);
  await author();const reintroduced=await rpc('admin_save_tutorial_draft',id,mark(edit),12,0,fixtureActor);
  const beforeRevival=await states();await author();
  await assert.rejects(rpc('admin_publish_tutorial_draft',id,mark(edit),12,reintroduced.revision,fixtureActor),denied);
  assert.deepEqual(await states(),beforeRevival);
 }finally{await db.close();}
});
