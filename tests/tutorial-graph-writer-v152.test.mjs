import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {nativeGraphDatabase} from './native-graph-database.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {lessonBatch,pgBodyHash} from '../tools/tutorial-visual-batch.mjs';

const actor='00000000-0000-0000-0000-000000000097',other='00000000-0000-0000-0000-000000000098';
const signatures={saveDraft:'admin_save_tutorial_draft(text,jsonb,integer,integer,uuid)',publish:'admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)',
 rebase:'admin_rebase_tutorial_draft(text,jsonb,integer,integer,uuid)',direct:'admin_save_tutorial(text,jsonb,integer)',store:'admin_store_learning_tutorial(jsonb,integer)',get:'get_my_studio_graph(uuid)'};
const sql=file=>fs.readFileSync('supabase/'+file,'utf8');
const legacyGraph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:20,y:25}],edges:[],edgeStyles:[],artboard:{width:800,height:480}};
const shapes=['First visible','Hidden second','Third visible'].map((text,i)=>({type:'text',x:25+i*20,y:55,text,size:18}));
const layered={...legacyGraph,shapes,layers:[{name:'Hidden and locked',members:[['shape',1]],hidden:true,locked:true}]};
// The exact shape deletion reproduced with the old v150 modal: its legacy
// array edit does not remap the authored layer member. shape:1 remains in range
// but now refers to the originally visible third object, not the hidden second.
const staleReassociated={...layered,shapes:shapes.slice(1)};
const legacyBody=(id,title='Legacy fixture',blocks=[legacyGraph])=>({id,title,summary:'Fixture',category:'Test',levelKey:'beginner',level:'Анхан шат',order:1,related:[],prerequisiteIds:[],sections:[{title:'Figure',blocks}]});
const marked=body=>({...body,__erdeneGraphWriter:152});
const deniedUpgrade=promise=>assert.rejects(promise,{code:'22023',message:'GRAPH_WRITER_UPGRADE_REQUIRED'});
const deniedProtocol=promise=>assert.rejects(promise,{code:'22023',message:'INVALID_GRAPH_WRITER_PROTOCOL'});

async function prepareV151(db){
 const baseline=JSON.parse(sql('audit/production-before-032.json'));
  await db.exec(baseline.functions.find(f=>f.name==='admin_rebase_tutorial_draft').definition);
  // The synthetic foundation installs schema definitions; reproduce their
  // exact observed grants here so the review-only proposal tests real ACLs.
  for(const f of [signatures.saveDraft,signatures.publish,signatures.rebase,signatures.direct,signatures.store]){
   await db.exec(`revoke all on function public.${f} from public,anon,authenticated,service_role;grant execute on function public.${f} to authenticated;grant execute on function public.${f} to service_role;`);
  }
  await db.exec(`revoke all on function public.${signatures.get} from public,anon,authenticated,service_role;grant execute on function public.${signatures.get} to service_role;grant execute on function public.${signatures.get} to authenticated;
   revoke all on function public.validate_tutorial_publication(text,jsonb) from public,anon,authenticated,service_role;grant execute on function public.validate_tutorial_publication(text,jsonb) to service_role;`);
  for(const f of ['178-graph-edge-curves.sql','proposals/graph-studio-layers.sql','proposals/semantic-table-projection.sql','proposals/graph-canvas-height-force.sql'])await db.exec(sql(f));
  await db.query('insert into auth.users values($1),($2)',[actor,other]);await db.query('insert into admin_accounts values($1),($2)',[actor,other]);
  return baseline;
}

test('v152 tutorial guards are atomic, preserve every RPC/ACL/actor and reject stale-format writes, including re-associated hidden members',async()=>{
 const db=await nativeGraphDatabase();
 const login=async(role,id='')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role '+role);};
 const call=async(name,...args)=>(await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') data',args)).rows[0].data;
 const save=(body,base,revision,id=actor)=>call('admin_save_tutorial_draft',body.id,body,base,revision,id);
 const publish=(body,base,revision,id=actor)=>call('admin_publish_tutorial_draft',body.id,body,base,revision,id);
 const rebase=(body,current,revision,id=actor)=>call('admin_rebase_tutorial_draft',body.id,body,current,revision,id);
 const direct=(body,revision)=>call('admin_save_tutorial',body.id,body,revision);
 const store=(body,revision)=>call('admin_store_learning_tutorial',body,revision);
 const metadata=async()=>(await db.query(`select p.oid::regprocedure::text signature,p.proacl::text acl,p.proowner::regrole::text own,
   p.provolatile::text volatility,p.prosecdef,p.proconfig,pg_catalog.pg_get_function_arguments(p.oid) args
   from pg_proc p where p.oid::regprocedure::text=any($1) order by signature`,[Object.values(signatures)])).rows;
 const snapshot=async id=>{
  await login('postgres');
  const catalog=(await db.query('select body,revision,published from tutorial_catalog where id=$1',[id])).rows;
  const drafts=(await db.query('select editor_id,body,revision,base_revision from tutorial_drafts where tutorial_id=$1 order by editor_id',[id])).rows;
  const history=(await db.query('select previous_body,new_body,revision from tutorial_changes where tutorial_id=$1 order by revision',[id])).rows;
  await login('authenticated',actor);return {catalog,drafts,history};
 };
 try{
  const baseline=await prepareV151(db);
  const before=await metadata();
  const proposal=sql('proposals/tutorial-graph-writer-v152.sql');
  // No capability until the graph-library writer and private predicate are
  // installed. Even a failed final-stage proposal must not expose the signal.
  await login('authenticated',actor);await assert.rejects(call('get_my_studio_graph',null),{code:'P0002'});
  await login('postgres');await assert.rejects(db.exec(proposal),/v152 tutorial writer baseline differs: public.save_my_studio_graph/);await db.exec('rollback');
  assert.deepEqual(await metadata(),before);
  await db.exec(sql('proposals/graph-library-writer-v152.sql'));
  await login('authenticated',actor);await assert.rejects(call('get_my_studio_graph',null),{code:'P0002'});await login('postgres');
  // Actual stored baseline drift fails the entire transaction before any
  // RPC is modified or the capability is emitted, even with the graph stage.
  const original=baseline.functions.find(f=>f.name==='admin_save_tutorial_draft').definition;
  await db.exec(original.replace('begin\n','begin\n -- synthetic drift\n'));
  await assert.rejects(db.exec(proposal),/v152 tutorial writer baseline differs: public.admin_save_tutorial_draft/);await db.exec('rollback');
  await login('authenticated',actor);await assert.rejects(call('get_my_studio_graph',null),{code:'P0002'});await login('postgres');
  await db.exec(original);await db.exec(proposal);assert.deepEqual(await metadata(),before);
  await login('anon');await assert.rejects(call('get_my_studio_graph',null),{code:'42501'});
  await login('authenticated',actor);assert.deepEqual(await call('get_my_studio_graph',null),{graphWriterProtocol:152});
  await assert.rejects(db.query('select study_private.graph_v152_fields($1)',[layered]),{code:'42501'});
  const normalGraph=await call('save_my_studio_graph',null,'Protocol compatible owned graph',marked(layered),0);
  assert.deepEqual((await call('get_my_studio_graph',normalGraph.id)).document,layered);
  assert(!Object.hasOwn(await call('get_my_studio_graph',normalGraph.id),'graphWriterProtocol'));
  await login('authenticated',other);await assert.rejects(call('get_my_studio_graph',normalGraph.id),{code:'P0002'});await login('authenticated',actor);
  // Old-client ordinary data and exact established write contracts survive.
  const old=legacyBody('writer-legacy-fixture');const d0=await save(old,0,0);assert.deepEqual(d0.body,old);
  const p0=await publish(old,0,d0.revision);assert.equal(p0.draft,null);assert.deepEqual(p0.body,old);
  const edit={...old,title:'Legacy direct'};assert.deepEqual((await direct(edit,p0.revision)).body,edit);
  assert.deepEqual((await store({...edit,title:'Legacy store existing'},2)).body.title,'Legacy store existing');
  const newLegacy=legacyBody('writer-legacy-import');assert.deepEqual((await store(newLegacy,0)).body,newLegacy);
  // Each v151 field is detected in English blocks, without interpreting strings
  // with similar field names in unrelated prose or storage metadata.
  for(const [i,graph] of [layered,{...legacyGraph,nodes:[{...legacyGraph.nodes[0],fixed:false}]},
   {...legacyGraph,artboard:{width:800,height:480,heightUnits:60}},
   {...legacyGraph,artboard:{width:800,height:480,heightUnits:100.5}},
   asSemanticTable({type:'table',headers:['A'],rows:[['B']]})].entries()){
   const b={...legacyBody('writer-incoming-'+i),translations:{en:{title:'Fixture',summary:'Fixture',sections:[{title:'New format',blocks:[graph]}]}}};
   await deniedUpgrade(save(b,0,0));await deniedUpgrade(rebase(b,0,0));await deniedUpgrade(store(b,0));
   await deniedProtocol(save({...b,__erdeneGraphWriter:'152'},0,0));
   const d=await save(marked(b),0,0);assert.deepEqual(d.body,b);
   await deniedUpgrade(publish(b,0,d.revision));
   const p=await publish(marked(b),0,d.revision);assert.deepEqual(p.body,b);assert.equal(p.draft,null);
   const unchanged=await snapshot(b.id);
   assert(!JSON.stringify(unchanged).includes('__erdeneGraphWriter'));
   await deniedUpgrade(save(legacyBody(b.id),p.revision,0));
   await deniedUpgrade(rebase(legacyBody(b.id),p.revision,0));
   await deniedUpgrade(direct(legacyBody(b.id),p.revision));
   await deniedUpgrade(store(legacyBody(b.id),p.revision));
   assert.deepEqual(await snapshot(b.id),unchanged);
  }
  // v150 modal mutation with now-in-range but reassociated hidden reference:
  // old and new validators can accept it structurally; the old writer is denied.
  const id='writer-stale-layer-members';const initial=legacyBody(id,'Managed layer fixture',[layered]);
  const d=await save(marked(initial),0,0);const p=await publish(marked(initial),0,d.revision);
  const stale=legacyBody(id,'Stale reassociation',[staleReassociated]);
  await login('postgres');await db.query('select validate_tutorial_extended_block($1)',[staleReassociated]);await login('authenticated',actor);
  const beforeStale=await snapshot(id);
  await deniedUpgrade(save(stale,p.revision,0));await deniedUpgrade(rebase(stale,p.revision,0));await deniedUpgrade(direct(stale,p.revision));await deniedUpgrade(store(stale,p.revision));
  assert.deepEqual(await snapshot(id),beforeStale);
  // Valid actor/revision checks still run first and cannot be bypassed by a marker.
  await assert.rejects(save(marked(initial),p.revision,0,other),{code:'42501'});
  const d1=await save(marked(initial),p.revision,0);await assert.rejects(save(marked(initial),p.revision,d1.revision-1),{code:'40001'});
  const beforePublish=await snapshot(id);
  await deniedUpgrade(publish(stale,p.revision,d1.revision));await deniedProtocol(publish({...initial,__erdeneGraphWriter:null},p.revision,d1.revision));
  assert.deepEqual(await snapshot(id),beforePublish);
  // A v152 author can explicitly revert to an ordinary representation.
  // Once current publication and own draft no longer contain the new fields,
  // legacy writers can continue; immutable prior history is not overwritten.
  const reverted=legacyBody(id,'Intentional legacy reversion');const modern=await rebase(marked(reverted),p.revision,d1.revision);
  const revertedResult=await publish(marked(reverted),p.revision,modern.revision);assert.equal(revertedResult.draft,null);
  const ordinary=await save({...reverted,title:'Legacy after reversion'},revertedResult.revision,0);assert.equal(ordinary.body.title,'Legacy after reversion');
  const history=(await snapshot(id)).history;assert(history.some(h=>h.new_body?.sections[0].blocks[0].layers));assert(!JSON.stringify(history).includes('__erdeneGraphWriter'));
  // No cross-owner draft reads/blocks: separate admin's private new-format
  // work must not affect a legacy caller on a legacy current publication.
  const privateId='writer-owner-private-fixture',plain=legacyBody(privateId),pubDraft=await save(plain,0,0),pub=await publish(plain,0,pubDraft.revision);
  await login('authenticated',other);const otherBody=legacyBody(privateId,'Other private managed',[layered]);const otherD=await save(marked(otherBody),pub.revision,0,other);
  await login('authenticated',actor);const mine=await save({...plain,title:'My legacy private'},pub.revision,0);
  assert.equal(mine.body.title,'My legacy private');const isolated=await snapshot(privateId);
  assert.deepEqual(isolated.drafts.find(row=>row.editor_id===other).body,otherBody);assert.equal(isolated.drafts.find(row=>row.editor_id===other).revision,otherD.revision);
  // Own new-format private draft is protected, even before publication.
  const ownId='writer-unpublished-protection',own=legacyBody(ownId,'Private new format',[layered]);const ownD=await save(marked(own),0,0);
  const ownBefore=await snapshot(ownId);await deniedUpgrade(save(legacyBody(ownId),0,ownD.revision));await deniedUpgrade(rebase(legacyBody(ownId),0,ownD.revision));
  await deniedUpgrade(store(legacyBody(ownId),0));assert.deepEqual(await snapshot(ownId),ownBefore);
  // Both direct and seed-store modern calls strip the marker before storing
  // and preserve the full advanced document, including an existing-row delegate.
  const directId='writer-direct-modern',created=legacyBody(directId,'New through seed',[layered]);
  const s=await store(marked(created),0);assert.deepEqual(s.body,created);
  const changed={...created,title:'Updated modern direct'};assert.deepEqual((await direct(marked(changed),1)).body,changed);
  const changed2={...changed,title:'Updated modern store'};assert.deepEqual((await store(marked(changed2),2)).body,changed2);
  assert(!JSON.stringify(await snapshot(directId)).includes('__erdeneGraphWriter'));
  await login('postgres');await assert.rejects(db.exec(proposal),/v152 tutorial writer baseline differs/);await db.exec('rollback');
 }finally{await db.close();}
});


test('combined release rolls back the graph guard on tutorial baseline drift and activates only on atomic success',async()=>{
 const {buildGraphWriterRelease}=await import('../tools/build-graph-writer-v152.mjs');
 const db=await nativeGraphDatabase();
 const login=async(role,id='')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role '+role);};
 const call=async(name,...args)=>(await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') data',args)).rows[0].data;
 const hashes=async()=>(await db.query(`select
  md5(pg_get_functiondef('public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure)) graph,
  md5(pg_get_functiondef('public.get_my_studio_graph(uuid)'::regprocedure)) getter,
  md5(pg_get_functiondef('public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid)'::regprocedure)) tutorial,
  to_regprocedure('study_private.graph_v152_fields(jsonb)')::text helper`)).rows[0];
 try{
  const baseline=await prepareV151(db);
  const original=baseline.functions.find(f=>f.name==='admin_save_tutorial_draft').definition;
  const validatorFingerprints=async()=> (await db.query(`select
   md5(pg_get_functiondef('public.validate_tutorial_extended_block(jsonb)'::regprocedure)) extended,
   md5(pg_get_functiondef('public.validate_tutorial_body(text,jsonb)'::regprocedure)) body,
   md5(pg_get_functiondef('public.validate_tutorial_publication(text,jsonb)'::regprocedure)) publication`)).rows[0];
  const validatorsBefore=await validatorFingerprints();
  assert.deepEqual(validatorsBefore,{extended:'d722b002ca3f3778487239124208bf72',body:'ace0c5da540dc4d21c34718ddbaa766e',publication:'75ad9bcd99bfdb63a0fb533b5e9468f7'});
  const publishedState=async id=>{
   await login('postgres');
   const catalog=(await db.query('select body,revision,published from tutorial_catalog where id=$1',[id])).rows;
   const drafts=(await db.query('select editor_id,body,revision,base_revision from tutorial_drafts where tutorial_id=$1 order by editor_id',[id])).rows;
   const history=(await db.query('select previous_body,new_body,revision from tutorial_changes where tutorial_id=$1 order by revision',[id])).rows;
   await login('authenticated',actor);return {catalog,drafts,history};
  };
  const combined=buildGraphWriterRelease(sql('proposals/graph-library-writer-v152.sql'),sql('proposals/tutorial-graph-writer-v152.sql'));
  // Preserve a synthetic account's existing data across the combined schema release.
  await login('authenticated',actor);
  const storedGraph=await call('save_my_studio_graph',null,'Old graph before combined release',legacyGraph,0);
  const body=legacyBody('combined-release-fixture'),draft=await call('admin_save_tutorial_draft',body.id,body,0,0,actor);
  // Reproduce an already-open v150 publication review. It captures a stripped
  // publicationBody BEFORE activation; the old client may have flushed that
  // body before the guard or still have its previous private draft. Both have
  // the current publication/draft revision and would otherwise pass CAS.
  const oldConfirmations=[];
  const {layers:ignoredLayers,...stripped}=layered;
  for(const flushed of [false,true]){
   const id='pre-guard-publication-'+(flushed?'flushed':'unflushed');
   const current=legacyBody(id,'Existing protected publication',[layered]);
   const initial=await call('admin_save_tutorial_draft',id,current,0,0,actor);
   const published=await call('admin_publish_tutorial_draft',id,current,0,initial.revision,actor);
   const prepared=legacyBody(id,'Captured in old publication review',[stripped]);
   const priorDraft=flushed?prepared:legacyBody(id,'Earlier protected private draft',[layered]);
   const existingDraft=await call('admin_save_tutorial_draft',id,priorDraft,published.revision,0,actor);
   oldConfirmations.push({id,flushed,prepared,priorDraft,published,existingDraft,before:await publishedState(id)});
  }
  await assert.rejects(call('get_my_studio_graph',null),{code:'P0002'});await login('postgres');
  await db.exec(original.replace('begin\n','begin\n -- synthetic tutorial post-graph drift\n'));
  const before=await hashes();assert.equal(before.helper,null);assert.equal(before.graph,'87e6d72942d5aa8d5d8b7a2ad9a6c7f7');
  await assert.rejects(db.exec(combined),/v152 tutorial writer baseline differs: public.admin_save_tutorial_draft/);await db.exec('rollback');
  assert.deepEqual(await hashes(),before); // even first-stage helper/saver rolled back
  await login('authenticated',actor);await assert.rejects(call('get_my_studio_graph',null),{code:'P0002'});await login('postgres');
  await db.exec(original);await db.exec(combined);
  assert.deepEqual(await validatorFingerprints(),validatorsBefore);
  assert.deepEqual(await hashes(),{graph:'dc816516c9c6864f152c411571661ca8',getter:'c63ab7af9a227f352110010cda8ca03d',tutorial:'a1ac6af63dea7bd7ad4395b6d9052604',helper:'study_private.graph_v152_fields(jsonb)'});
  assert.deepEqual((await db.query('select body,revision from tutorial_drafts where tutorial_id=$1 and editor_id=$2',[body.id,actor])).rows[0],{body,revision:draft.revision});
  await login('authenticated',actor);assert.deepEqual(await call('get_my_studio_graph',null),{graphWriterProtocol:152});
  assert.deepEqual((await call('get_my_studio_graph',storedGraph.id)).document,legacyGraph);
  for(const {id,flushed,prepared,priorDraft,published,existingDraft,before} of oldConfirmations){
   assert.deepEqual(await publishedState(id),before); // activation preserves exact existing state
   // A late flush and a direct confirm are independently protected, even
   // where all existing revision values match and the stripped body is valid.
   await deniedUpgrade(call('admin_save_tutorial_draft',id,prepared,published.revision,existingDraft.revision,actor));
   await deniedUpgrade(call('admin_publish_tutorial_draft',id,prepared,published.revision,existingDraft.revision,actor));
   assert.deepEqual(await publishedState(id),before);
   // The v152 author may explicitly publish the intended ordinary body using
   // exactly the same expected revisions. Existing protected private changes
   // survive if the previously saved draft differs from the publication.
   const accepted=await call('admin_publish_tutorial_draft',id,marked(prepared),published.revision,existingDraft.revision,actor);
   assert.deepEqual(accepted.body,prepared);assert.equal(accepted.revision,published.revision+1);
   if(flushed)assert.equal(accepted.draft,null);
   else{assert.deepEqual(accepted.draft.body,priorDraft);assert.equal(accepted.draft.base_revision,accepted.revision);}
   const after=await publishedState(id);assert.deepEqual(after.catalog,[{body:prepared,revision:accepted.revision,published:true}]);
   assert.deepEqual(after.history.slice(0,-1),before.history);
   assert.deepEqual(after.history.at(-1),{previous_body:published.body,new_body:prepared,revision:accepted.revision});
   assert(!JSON.stringify(after).includes('__erdeneGraphWriter'));
  }
  await deniedUpgrade(call('save_my_studio_graph',null,'Old unsupported',layered,0));
  await deniedUpgrade(call('admin_save_tutorial_draft',body.id,legacyBody(body.id,'Unsupported',[layered]),0,draft.revision,actor));
  const saved=await call('admin_save_tutorial_draft',body.id,marked(legacyBody(body.id,'New supported',[layered])),0,draft.revision,actor);
  assert.equal(saved.body.sections[0].blocks[0].layers[0].hidden,true);
  assert(!Object.hasOwn(saved.body,'__erdeneGraphWriter'));
  // Writer compatibility is not reader compatibility. The new offline gate
  // defers semantic-table forward migration while v150 readers remain;
  // a synthetic already-converted row must still support exact rollback.
  await login('postgres');
  const table={type:'table',headers:['A'],rows:[['B']]},native=asSemanticTable(table);
  const beforeBatch=legacyBody('writer-visual-batch-fixture','Synthetic visual batch',[table]);
  const afterBatch=legacyBody(beforeBatch.id,beforeBatch.title,[native]);
  const plan={id:beforeBatch.id,revision:7,positions:[{path:['sections',0,'blocks',0],before:table,after:native}],
   beforePgSha256:await pgBodyHash(db,beforeBatch),afterPgSha256:await pgBodyHash(db,afterBatch)};
  assert.throws(()=>lessonBatch(plan,'apply'),/READER_COMPATIBILITY_DEFERRED/);
  await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,8,true)',[plan.id,afterBatch]);
  const readBatch=async()=>(await db.query('select body,revision from tutorial_catalog where id=$1',[plan.id])).rows[0];
  assert.deepEqual(await readBatch(),{body:afterBatch,revision:8});
  await db.exec(lessonBatch(plan,'rollback'));assert.deepEqual(await readBatch(),{body:beforeBatch,revision:9});
  assert.deepEqual(await validatorFingerprints(),validatorsBefore);
 }finally{await db.close();}
});
