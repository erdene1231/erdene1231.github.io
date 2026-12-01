import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeTablePublishDatabase,fixtureActor} from './tutorial-native-table-publish-database.mjs';
import {dualReaderHash,losslessLessonBatch} from '../tools/tutorial-jsonb-lossless-batch.mjs';
import {prepareLosslessLessonPlan,pgJsonbText} from '../tools/tutorial-jsonb-reconciliation.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {compactNativeLessonGrid} from '../tutorial-native-grid.js';

// Only the reviewed shortlist dimensions/index shapes are mirrored. Every
// synthetic paragraph, title, cell string, actor, and lesson identity is
// invented locally; no actual published lesson body is placed in this DB.
const fixtures=[{slug:'difference-array',base:8,section:5,block:16,columns:2,rows:1},
 {slug:'gcd',base:7,section:1,block:2,columns:3,rows:4},
 {slug:'invariant',base:6,section:1,block:3,columns:3,rows:4}];
const clone=structuredClone;
const get=(doc,path)=>path.reduce((value,key)=>value[key],doc);
const put=(doc,path,value)=>{get(doc,path.slice(0,-1))[path.at(-1)]=clone(value);};
const semanticPaths=f=>[['sections',f.section,'blocks',f.block],['translations','en','sections',f.section,'blocks',f.block]];
const marked=doc=>({...clone(doc),__erdeneGraphWriter:152});
function inventedTable(f,language){return {type:'table',headers:Array.from({length:f.columns},(_,c)=>`Synthetic ${language} header ${c}`),
 rows:Array.from({length:f.rows},(_,r)=>Array.from({length:f.columns},(_,c)=>`Synthetic ${language} $${r}+${c}$`))};}
function inventedSections(f,language){return Array.from({length:f.section+1},(_,section)=>({title:`Synthetic ${language} section ${section}`,
 blocks:section===f.section?[...Array.from({length:f.block},(_,i)=>({type:'p',text:`Synthetic prior ${language} paragraph ${i}`})),
 inventedTable(f,language),{type:'p',text:`Synthetic following ${language} paragraph`}]:[{type:'p',text:`Synthetic ${language} section ${section} paragraph` }]}));}
function sourceBody(f){return {id:'synthetic-lossless-rebind-'+f.slug,title:'Synthetic mapped table test',summary:'Synthetic unchanged summary',
 category:'Synthetic',levelKey:'beginner',level:'Анхан шат',order:992,related:[],prerequisiteIds:[],sections:inventedSections(f,'mn'),
 translations:{en:{title:'Synthetic mapped EN table test',summary:'Synthetic unchanged EN summary',sections:inventedSections(f,'en')}}};}
function mappings(f,source){return semanticPaths(f).map(path=>{const before=get(source,path),after=asSemanticTable(before);assert(after);
 assert.deepEqual(compactNativeLessonGrid(after),before);return {path,kind:'semantic-table',before,after,
  beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after)};});}

test('all three synthetic shortlist-shaped migrations support exact inverse and post-release native author publish; stale inverse is refused',async t=>{
 const db=await nativeTablePublishDatabase({actors:[fixtureActor]});
 const role=async(actor,headers={})=>{
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.headers',$2,false)",
   [actor==='owner'||actor==='anon'?'':actor,JSON.stringify(headers)]);
  if(actor!=='owner')await db.exec('set role '+(actor==='anon'?'anon':'authenticated'));
 };
 const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.value;
 const rpc=(name,...args)=>one('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as value',args);
 const state=async id=>{await role('owner');return {
  catalog:(await db.query('select body::text body,revision,published,updated_at,updated_by from tutorial_catalog where id=$1',[id])).rows,
  maps:(await db.query('select path,source_block::text source,canonical_block::text canonical,source_revision from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id])).rows,
  history:(await db.query('select previous_body::text previous,new_body::text next,revision,actor_id from tutorial_changes where tutorial_id=$1 order by revision,change_id',[id])).rows,
  drafts:(await db.query('select body::text body,base_revision,revision,editor_id,updated_at from tutorial_drafts where tutorial_id=$1 order by editor_id',[id])).rows};};
 const verifyViews=async(id,legacy,canonical,revision)=>{
  for(const [headers,body] of [[{},legacy],[{'x-erdene-tutorial-reader':'canonical-v1'},canonical]]){
   await role('anon',headers);const detail=await rpc('get_published_tutorial',id),row=(await rpc('get_tutorials')).find(r=>r.body.id===id);
   assert.deepEqual(detail.body,body);assert.equal(detail.revision,revision);assert.deepEqual(row,{body,revision});
  }await role('owner');
 };
 const compile=(plan,direction)=>losslessLessonBatch(plan,direction,{schemaProfile:'native-table-publish'});
 const run=async(plan,direction)=>{await role('owner');await db.exec(compile(plan,direction));};
 try{
  for(const f of fixtures)await t.test(f.slug+' two-position synthetic workflow',async()=>{
   const source=sourceBody(f),id=source.id,positions=mappings(f,source),raw=await pgJsonbText(db,JSON.stringify(source));
   await role('owner');await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,$3,true)',[id,source,f.base]);
   const first=await prepareLosslessLessonPlan(db,raw,{id,revision:f.base,positions});
   await run(first,'apply');let s=await state(id);
   assert.equal(s.catalog[0].body,first.afterBodyText);assert.equal(s.catalog[0].revision,f.base+1);assert.equal(s.maps.length,2);
   assert.equal(s.history.length,1);assert.equal(s.history[0].actor_id,null);assert.equal(s.history[0].previous,raw);assert.equal(s.history[0].next,first.afterBodyText);
   const migrated=JSON.parse(first.afterBodyText);
   await verifyViews(id,source,migrated,f.base+1);
   await run(first,'rollback');s=await state(id);
   assert.equal(s.catalog[0].body,raw);assert.equal(s.catalog[0].revision,f.base+2);assert.equal(s.maps.length,0);
   assert.equal(s.history.length,2);assert.equal(s.history[1].actor_id,null);assert.equal(s.history[1].previous,first.afterBodyText);assert.equal(s.history[1].next,raw);
   await verifyViews(id,source,source,f.base+2);
   // Re-review the exact new synthetic source revision; never replay the
   // original already consumed plan. Then author a real same-path edit.
   const next=await prepareLosslessLessonPlan(db,raw,{id,revision:f.base+2,positions});
   await run(next,'apply');const beforeAuthor=await state(id);
   assert.equal(beforeAuthor.catalog[0].body,next.afterBodyText);assert.equal(beforeAuthor.catalog[0].revision,f.base+3);assert.equal(beforeAuthor.maps.length,2);
   assert.equal(beforeAuthor.history.length,3);
   const authored=JSON.parse(next.afterBodyText),legacyAuthored=clone(source);
   for(const [i,path] of semanticPaths(f).entries()){
    const graph=get(authored,path);graph.shapes[0].rows[0][0]=i?'$q_1$':'$z^2$';
    const projected=compactNativeLessonGrid(graph);assert(projected);
    assert.deepEqual(graph.lessonGrid.frame,get(migrated,path).lessonGrid.frame);
    put(legacyAuthored,path,projected);
   }
   await role(fixtureActor);const document=await rpc('admin_tutorial_document',id);assert.deepEqual(document.current.body,migrated);assert.equal(document.draft,null);
   const draft=await rpc('admin_save_tutorial_draft',id,marked(authored),f.base+3,0,fixtureActor);
   assert.equal(draft.base_revision,f.base+3);assert.equal(draft.revision,1);assert.deepEqual(draft.body,authored);
   const privateSave=await state(id);assert.deepEqual(privateSave.catalog,beforeAuthor.catalog);assert.deepEqual(privateSave.maps,beforeAuthor.maps);assert.deepEqual(privateSave.history,beforeAuthor.history);assert.equal(privateSave.drafts.length,1);
   await verifyViews(id,source,migrated,f.base+3);
   await role(fixtureActor);const publication=await rpc('admin_publish_tutorial_draft',id,marked(authored),f.base+3,draft.revision,fixtureActor);
   assert.equal(publication.revision,f.base+4);assert.equal(publication.draft,null);assert.deepEqual(publication.body,authored);
   const after=await state(id);assert.equal(after.catalog[0].revision,f.base+4);assert.equal(after.drafts.length,0);assert.equal(after.maps.length,2);assert.equal(after.history.length,4);
   for(const row of after.maps){assert.equal(row.source_revision,f.base+3);assert.deepEqual(JSON.parse(row.source),get(legacyAuthored,row.path));assert.deepEqual(JSON.parse(row.canonical),get(authored,row.path));}
   assert.equal(after.history[3].actor_id,fixtureActor);assert.equal(after.history[3].previous,next.afterBodyText);assert.deepEqual(JSON.parse(after.history[3].next),authored);
   await verifyViews(id,legacyAuthored,authored,f.base+4);
   // The old owner inverse must not overwrite the author's new revision
   // or refreshed maps. It fails the locked CAS and leaves all state exact.
   await role('owner');await assert.rejects(db.exec(compile(next,'rollback')),/Published lesson or revision differs/);await db.exec('rollback');
   assert.deepEqual(await state(id),after);await verifyViews(id,legacyAuthored,authored,f.base+4);
  });
  await t.test('ordinary classic unmarked draft remains reopenable/publishable; owner batch holds active draft exactly',async()=>{
   const f=fixtures[0],source=sourceBody(f);source.id='synthetic-lossless-rebind-classic-draft';const id=source.id;
   const raw=await pgJsonbText(db,JSON.stringify(source));
   await role('owner');await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,7,true)',[id,source]);
   const plan=await prepareLosslessLessonPlan(db,raw,{id,revision:7,positions:mappings(f,source)});
   const classic=clone(source);classic.summary='Synthetic classic old-editor draft';
   await role(fixtureActor);
   // Deliberately omit the modern writer marker: the source has no native
   // incompatible fields and must preserve the archived classic workflow.
   const draft=await rpc('admin_save_tutorial_draft',id,classic,7,0,fixtureActor);
   assert.equal(draft.base_revision,7);assert.equal(draft.revision,1);assert.deepEqual(draft.body,classic);
   const doc=await rpc('admin_tutorial_document',id);assert.deepEqual(doc.current.body,source);assert.deepEqual(doc.draft,draft);
   const before=await state(id);assert.equal(before.maps.length,0);assert.equal(before.history.length,0);assert.equal(before.drafts.length,1);
   await role('owner');await assert.rejects(db.exec(compile(plan,'apply')),/Lesson has an active draft/);await db.exec('rollback');
   assert.deepEqual(await state(id),before);
   await verifyViews(id,source,source,7);
   await role(fixtureActor);const reopened=await rpc('admin_tutorial_document',id);assert.deepEqual(reopened.draft,draft);
   const published=await rpc('admin_publish_tutorial_draft',id,classic,7,draft.revision,fixtureActor);
   assert.equal(published.revision,8);assert.equal(published.draft,null);assert.deepEqual(published.body,classic);
   const after=await state(id);assert.equal(after.maps.length,0);assert.equal(after.drafts.length,0);assert.equal(after.history.length,1);
   assert.equal(after.history[0].actor_id,fixtureActor);assert.equal(after.history[0].previous,raw);assert.deepEqual(JSON.parse(after.history[0].next),classic);
   await verifyViews(id,classic,classic,8);
  });
 }finally{await db.close();}
});
