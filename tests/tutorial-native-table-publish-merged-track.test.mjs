import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeTablePublishDatabase,fixtureActor} from './tutorial-native-table-publish-database.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {compactNativeLessonGrid} from '../tutorial-native-grid.js';
import {editTableTrack,unmergeTableRange} from '../graph-table-structure.js';

// Synthetic local-only fixture; no actual lesson or private draft is used.
const id='synthetic-native-vertical-track',mn=['sections','0','blocks','0'];
const clone=structuredClone;
const legacy={type:'table',key:'vertical-merge',headers:['Монгол','$n$'],rows:[['$x$','A'],['$x$','B'],['End','C']],
 gridPresentation:{merges:[{row:0,col:0,rowSpan:2,colSpan:1}],fontSizes:[{row:0,col:0,size:14},{row:1,col:0,size:14}]}};
const body=block=>({id,title:'Synthetic vertical track',summary:'No unrelated edits',category:'Synthetic',
 levelKey:'beginner',level:'Анхан шат',order:995,related:[],prerequisiteIds:[],
 sections:[{title:'MN',blocks:[clone(block),{type:'p',text:'Keep surrounding content'}]}],
 translations:{en:{title:'Synthetic EN',summary:'Unchanged',sections:[{title:'EN',blocks:[{type:'p',text:'Keep the other edition'}]}]}}});
const marked=b=>({...clone(b),__erdeneGraphWriter:152});
const blocked={code:'22023',message:'PUBLIC_READER_COMPATIBILITY_REQUIRED'};

test('actual vertical merge track insertion preserves rejected draft and exact maps; explicit unmerge publishes both reader views',async()=>{
 const db=await nativeTablePublishDatabase({actors:[fixtureActor]});
 const role=async(actor,headers={})=>{
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.headers',$2,false)",
   [actor==='owner'||actor==='anon'?'':actor,JSON.stringify(headers)]);
  if(actor!=='owner')await db.exec('set role '+(actor==='anon'?'anon':'authenticated'));
 };
 const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.value;
 const rpc=(name,...args)=>one('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as value',args);
 const capture=async()=>{
  await role('owner');
  return {catalog:(await db.query('select body::text body,revision,published,updated_at,updated_by,published_at from tutorial_catalog where id=$1',[id])).rows,
   overlays:(await db.query('select path,source_block::text source,canonical_block::text canonical,source_revision from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id])).rows,
   history:(await db.query('select previous_body::text previous,new_body::text next,revision,actor_id from tutorial_changes where tutorial_id=$1 order by change_id',[id])).rows,
   drafts:(await db.query('select body::text body,base_revision,revision,editor_id,updated_at from tutorial_drafts where tutorial_id=$1 order by editor_id',[id])).rows};
 };
 const assertViews=async(oldBody,newBody,revision)=>{
  for(const [headers,expected] of [[{},oldBody],[{'x-erdene-tutorial-reader':'canonical-v1'},newBody]]){
   await role('anon',headers);
   const detail=await rpc('get_published_tutorial',id),listed=(await rpc('get_tutorials')).find(r=>r.body.id===id);
   assert.deepEqual(detail.body,expected);assert.equal(detail.revision,revision);assert.deepEqual(listed,{body:expected,revision});
  }await role('owner');
 };
 const save=async(doc,draftRevision)=>{await role(fixtureActor);return rpc('admin_save_tutorial_draft',id,marked(doc),7,draftRevision,fixtureActor);};
 const deny=async(doc,draft)=>{
  const before=await capture();await role(fixtureActor);
  await assert.rejects(rpc('admin_publish_tutorial_draft',id,marked(doc),7,draft.revision,fixtureActor),blocked);
  assert.deepEqual(await capture(),before,'Denied merged-track publication changed exact state');
  await role(fixtureActor);const reopened=await rpc('admin_tutorial_document',id);
  assert.equal(reopened.current.revision,7);assert.deepEqual(reopened.draft,draft);
 };
 try{
  const original=asSemanticTable(legacy);assert(original);assert.deepEqual(compactNativeLessonGrid(original),legacy);
  const legacyBody=body(legacy),canonicalBody=body(original);
  await role('owner');await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,6,true)',[id,legacyBody]);
  await db.exec('begin');
  try{
   await db.query('select study_private.stage_tutorial_reader_legacy_block($1,$2::text[],6,$3,$4)',[id,mn,legacy,original]);
   await db.query('update tutorial_catalog set body=$1,revision=7 where id=$2',[canonicalBody,id]);await db.exec('commit');
  }catch(e){await db.exec('rollback');throw e;}
  await assertViews(legacyBody,canonicalBody,7);
  const setup=await capture();assert.equal(setup.overlays.length,1);assert.equal(setup.history.length,0);

  const inserted=clone(original);inserted.shapes[0]=editTableTrack(inserted.shapes[0],'row',1,1);
  assert.deepEqual(inserted.shapes[0].merges,[[0,0,3,1]]);
  assert.deepEqual(inserted.shapes[0].rows[1],['','']);
  assert.deepEqual(inserted.shapes[0].cellFontSizes,{'0,0':14,'2,0':14});
  // Deliberately retain an incompatible covered value but make all cells,
  // metadata addresses, and fonts otherwise exactly valid. The rejection
  // demonstrates the covered-cell guard, not just a blank/stale metadata.
  const textMismatch=clone(inserted);textMismatch.shapes[0].rows[1]=['$y$','Inserted'];
  textMismatch.shapes[0].cellFontSizes['1,0']=14;
  textMismatch.lessonGrid.presentation.fontSizes=['0,0','2,0','1,0'];
  assert.equal(compactNativeLessonGrid(textMismatch),null);
  const first=await save(body(textMismatch),0);assert.equal(first.revision,1);assert.deepEqual(first.body,body(textMismatch));
  await deny(body(textMismatch),first);await assertViews(legacyBody,canonicalBody,7);
  // Fix text but leave a distinct covered-cell font. It is independently
  // rejected; the prior catalog/view and the editor's exact draft survive.
  const fontMismatch=clone(textMismatch);fontMismatch.shapes[0].rows[1][0]='$x$';fontMismatch.shapes[0].cellFontSizes['1,0']=15;
  assert.equal(compactNativeLessonGrid(fontMismatch),null);
  const second=await save(body(fontMismatch),first.revision);assert.equal(second.revision,2);
  await deny(body(fontMismatch),second);await assertViews(legacyBody,canonicalBody,7);
  const equalized=clone(fontMismatch);equalized.shapes[0].cellFontSizes['1,0']=14;assert(compactNativeLessonGrid(equalized));

  // Explicitly unmerge to preserve the desired distinct content and font.
  // The current exact metadata addresses remain explicit; no hidden cell
  // value, style, or frame is dropped automatically.
  const repaired=clone(textMismatch);repaired.shapes[0]=unmergeTableRange(repaired.shapes[0],[0,0,3,1]);
  repaired.shapes[0].cellFontSizes['1,0']=15;
  assert.deepEqual(repaired.lessonGrid.frame,original.lessonGrid.frame);
  const repairedLegacy=compactNativeLessonGrid(repaired);
  assert.deepEqual(repairedLegacy.rows,[['$x$','A'],['$y$','Inserted'],['$x$','B'],['End','C']]);
  assert.deepEqual(repairedLegacy.gridPresentation,{merges:[],fontSizes:[{row:0,col:0,size:14},{row:2,col:0,size:14},{row:1,col:0,size:15}]});
  const repairedBody=body(repaired),projected=body(repairedLegacy);
  const finalDraft=await save(repairedBody,second.revision);assert.equal(finalDraft.revision,3);
  await role(fixtureActor);const published=await rpc('admin_publish_tutorial_draft',id,marked(repairedBody),7,finalDraft.revision,fixtureActor);
  assert.equal(published.revision,8);assert.equal(published.draft,null);assert.deepEqual(published.body,repairedBody);
  const final=await capture();assert.equal(final.overlays.length,1);assert.equal(final.overlays[0].source_revision,7);
  assert.deepEqual(JSON.parse(final.overlays[0].source),repairedLegacy);assert.deepEqual(JSON.parse(final.overlays[0].canonical),repaired);
  assert.equal(final.drafts.length,0);assert.equal(final.history.length,1);assert.equal(final.history[0].actor_id,fixtureActor);
  assert.equal(final.history[0].revision,8);assert.deepEqual(JSON.parse(final.history[0].previous),canonicalBody);
  assert.deepEqual(JSON.parse(final.history[0].next),repairedBody);
  await assertViews(projected,repairedBody,8);
 }finally{await db.close();}
});
