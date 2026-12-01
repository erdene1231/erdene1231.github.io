import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeTablePublishDatabase,fixtureActor} from './tutorial-native-table-publish-database.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {compactNativeLessonGrid} from '../tutorial-native-grid.js';

// All lessons/actors/tables in this file are disposable synthetic fixtures.
// Nothing is copied from a public String Hashing lesson or private draft.
const actorA=fixtureActor,actorB='00000000-0000-0000-0000-000000000098';
const copy=structuredClone;
const mn=['sections','0','blocks','0'],en=['translations','en','sections','0','blocks','0'];
const graphPath=['sections','0','blocks','2'];
const at=(body,path)=>path.reduce((value,key)=>value[key],body);
const put=(body,path,block)=>{at(body,path.slice(0,-1))[path.at(-1)]=copy(block);};
const marked=body=>({...copy(body),__erdeneGraphWriter:152});
const baselineTable=language=>({type:'table',headers:[language==='mn'?'Индекс':'Index','Hash'],
 rows:[['$0$','$h_0$'],['$1$','$h_1$']]});
const native=legacy=>{const result=asSemanticTable(legacy);assert(result);assert.deepEqual(compactNativeLessonGrid(result),legacy);return result;};
const legacyGraph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:20,y:40},{id:'b',label:'B',x:80,y:60}],
 edges:[['a','b']],edgeStyles:[{direction:'forward'}],artboard:{width:800,height:480}};
const canonicalGraph={...copy(legacyGraph),artboard:{...legacyGraph.artboard,heightUnits:60}};
const paragraph=(text)=>({type:'p',text});
const sourceBody=(id,mixed=false)=>({id,title:'Synthetic String Hashing fixture',summary:'Original synthetic summary',
 category:'Synthetic',levelKey:'beginner',level:'Анхан шат',order:1,related:[],prerequisiteIds:[],
 sections:[{title:'MN synthetic section',blocks:[baselineTable('mn'),paragraph('Synthetic Mongolian example'),...(mixed?[copy(legacyGraph)]:[])]}],
 translations:{en:{title:'Synthetic String Hashing EN',summary:'Original synthetic EN summary',
  sections:[{title:'EN synthetic section',blocks:[baselineTable('en'),paragraph('Synthetic English example')]}]}}});

async function role(db,who,headers={}){
 await db.exec('reset role');
 await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.headers',$2,false)",
  [who==='owner'||who==='anon'?'':who,JSON.stringify(headers)]);
 if(who!=='owner')await db.exec('set role '+(who==='anon'?'anon':'authenticated'));
}
const owner=db=>role(db,'owner');
async function rpc(db,name,...args){return (await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') result',args)).rows[0].result;}
const readDoc=(db,id)=>rpc(db,'admin_tutorial_document',id);
const save=(db,id,body,base,draft,actor,useMarker=true)=>rpc(db,'admin_save_tutorial_draft',id,useMarker?marked(body):body,base,draft,actor);
const publish=(db,id,body,base,draft,actor,useMarker=true)=>rpc(db,'admin_publish_tutorial_draft',id,useMarker?marked(body):body,base,draft,actor);
const rebase=(db,id,body,current,draft,actor)=>rpc(db,'admin_rebase_tutorial_draft',id,marked(body),current,draft,actor);
async function state(db,id){
 await owner(db);
 return {catalog:(await db.query('select to_jsonb(t) as value from tutorial_catalog t where id=$1',[id])).rows[0]?.value??null,
  catalogRaw:(await db.query('select body::text as value from tutorial_catalog where id=$1',[id])).rows[0]?.value??null,
  overlay:(await db.query('select * from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id])).rows,
  overlayRaw:(await db.query('select source_block::text source,canonical_block::text canonical from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id])).rows,
  history:(await db.query('select * from tutorial_changes where tutorial_id=$1 order by revision,change_id',[id])).rows,
  historyRaw:(await db.query('select previous_body::text previous,new_body::text next from tutorial_changes where tutorial_id=$1 order by revision,change_id',[id])).rows,
  drafts:(await db.query('select * from tutorial_drafts where tutorial_id=$1 order by editor_id',[id])).rows,
  draftsRaw:(await db.query('select editor_id,body::text body from tutorial_drafts where tutorial_id=$1 order by editor_id',[id])).rows};
}
const overlayAt=(snapshot,path)=>snapshot.overlay.find(row=>isSamePath(row.path,path));
const isSamePath=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function assertReaders(db,id,legacy,canonical,revision){
 for(const [body,headers] of [[legacy,{}],[canonical,{'x-erdene-tutorial-reader':'canonical-v1'}]]){
  await role(db,'anon',headers);
  const row=await rpc(db,'get_published_tutorial',id),listed=(await rpc(db,'get_tutorials')).find(x=>x.body.id===id);
  assert.deepEqual(row?.body,body);assert.equal(row?.revision,revision);
  assert.deepEqual(listed?.body,body);assert.equal(listed?.revision,revision);
 }
 await owner(db);
}
async function blocked(db,id,actor,fn,expected){
 const before=await state(db,id);await role(db,actor);
 await assert.rejects(fn,expected);
 assert.deepEqual(await state(db,id),before,'Denied attempt altered catalog/draft/overlay/history');
 return before;
}
async function seed(db,id,{mixed=false,extra=false,legacyUnmapped=false}={}){
 assert(Number(mixed)+Number(extra)+Number(legacyUnmapped)<=1);
 const legacy=sourceBody(id,mixed||legacyUnmapped),canonical=copy(legacy);
 if(extra){const table=baselineTable('mn');table.headers[1]='Extra synthetic column';
  legacy.sections[0].blocks.push(table);canonical.sections[0].blocks.push(native(table));}
 for(const path of [mn,en])put(canonical,path,native(at(legacy,path)));
 if(mixed)put(canonical,graphPath,canonicalGraph);
 await owner(db);
 await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,6,true)',[id,legacy]);
 // Existing exact owner-staged mapping from the original v154 contract.
 // No actor drafts exist here; no real publication or data is used.
 await db.exec('begin');
 try{
  for(const path of [...[mn,en],...(mixed||extra?[graphPath]:[])])await db.query(
   'select study_private.stage_tutorial_reader_legacy_block($1,$2::text[],6,$3,$4)',
   [id,path,at(legacy,path),at(canonical,path)]);
  await db.query('update tutorial_catalog set body=$1,revision=7 where id=$2',[canonical,id]);
  await db.exec('commit');
 }catch(error){await db.exec('rollback');throw error;}
 await assertReaders(db,id,legacy,canonical,7);
 assert.equal((await state(db,id)).overlay.length,mixed||extra?3:2);
 return {id,legacy,canonical};
}
function editBilingual(f,{text='first'}={}){
 const legacy=copy(f.legacy),canonical=copy(f.canonical);
 for(const path of [mn,en]){
  const original=at(legacy,path);original.rows[1][1]='$h_2$';original.rows.push(['$2$','$h_3$']);
  if(path===mn)original.headers[1]='Synthetic MN '+text;
  else original.headers[1]='Synthetic EN '+text;
  const table=at(canonical,path);table.shapes[0].rows=copy(original.rows);table.shapes[0].colLabels=copy(original.headers);
  if(path===mn){table.shapes[0].cellColors={'1,0':'#abc123'};table.shapes[0].colLabelFontSizes={'1':18};
   table.lessonGrid.presentation={colors:['1,0'],fontSizes:['-1,1']};
   original.gridPresentation={colors:[{row:1,col:0,color:'#abc123'}],fontSizes:[{row:-1,col:1,size:18}]};}
  assert.deepEqual(compactNativeLessonGrid(table),original);
 }
 // The first release permits the mapped table edit only, not simultaneous
 // prose/metadata edits or unrelated raw numeric normalization.
 return {legacy,canonical};
}

test('native semantic publication through authenticated editor: same-lesson two-admin CAS, old writer and direct writer guards',async()=>{
 const db=await nativeTablePublishDatabase({actors:[actorA,actorB]});
 try{
  const f=await seed(db,'synthetic-native-publish-string-hashing'),{id}=f,a=editBilingual(f),b=copy(f.canonical);
  b.sections[0].blocks[1].text='Second admin private edit';
  b.translations.en.sections[0].blocks[1].text='Second admin English private edit';
  await blocked(db,id,actorA,()=>save(db,id,a.canonical,7,0,actorA,false),/GRAPH_WRITER_UPGRADE_REQUIRED/);
  await blocked(db,id,actorA,()=>rpc(db,'admin_save_tutorial',id,marked(a.canonical),7),/PUBLIC_READER_COMPATIBILITY_REQUIRED/);
  await role(db,actorA);
  const aDoc=await readDoc(db,id);assert.deepEqual(aDoc.current.body,f.canonical);assert.equal(aDoc.draft,null);
  const draftA=await save(db,id,a.canonical,7,0,actorA);
  assert.equal(draftA.revision,1);assert.equal(draftA.base_revision,7);assert.deepEqual(draftA.body,a.canonical);
  await blocked(db,id,actorB,()=>save(db,id,b,7,0,actorA),{code:'42501'});
  await role(db,actorB);
  assert.equal((await readDoc(db,id)).draft,null,'Other editor cannot read actor A draft');
  const draftB=await save(db,id,b,7,0,actorB);
  assert.equal(draftB.revision,1);assert.equal(draftB.base_revision,7);assert.deepEqual(draftB.body,b);
  const savedState=await state(db,id),savedB=savedState.drafts.find(x=>x.editor_id===actorB);
  await blocked(db,id,actorA,()=>publish(db,id,a.canonical,7,draftA.revision,actorA,false),/GRAPH_WRITER_UPGRADE_REQUIRED/);
  await role(db,actorA);
  const first=await publish(db,id,a.canonical,7,draftA.revision,actorA);
  assert.equal(first.revision,8);assert.deepEqual(first.body,a.canonical);assert.equal(first.draft,null);
  const firstState=await state(db,id);
  assert.equal(firstState.catalog.revision,8);assert.deepEqual(firstState.catalog.body,a.canonical);
  assert.equal(firstState.drafts.length,1);assert.deepEqual(firstState.drafts[0],savedB,'Actor B draft must remain untouched');
  assert.deepEqual(firstState.draftsRaw,savedState.draftsRaw.filter(r=>r.editor_id===actorB),'Actor B draft raw bytes must remain untouched');
  assert.equal(firstState.overlay.length,2);
  for(const path of [mn,en]){
   assert.deepEqual(overlayAt(firstState,path).source_block,at(a.legacy,path));
   assert.deepEqual(overlayAt(firstState,path).canonical_block,at(a.canonical,path));
  }
  assert.equal(firstState.history.length,1);assert.equal(firstState.history[0].actor_id,actorA);
  assert.equal(firstState.history[0].revision,8);assert.deepEqual(firstState.history[0].previous_body,f.canonical);
  assert.deepEqual(firstState.history[0].new_body,a.canonical);
  await assertReaders(db,id,a.legacy,a.canonical,8);
  await blocked(db,id,actorB,()=>publish(db,id,b,7,draftB.revision,actorB),{code:'40001'});
  await role(db,actorB);const recovered=await readDoc(db,id);
  assert.deepEqual(recovered.current.body,a.canonical);assert.deepEqual(recovered.draft,draftB);
  const merged=copy(a.canonical),legacyMerged=copy(a.legacy);
  for(const path of [['sections','0','blocks','1'],['translations','en','sections','0','blocks','1']]){
   put(merged,path,at(b,path));put(legacyMerged,path,at(b,path));
  }
  const rebased=await rebase(db,id,merged,8,draftB.revision,actorB);
  assert.equal(rebased.base_revision,8);assert.equal(rebased.revision,2);assert.deepEqual(rebased.body,merged);
  const published=await publish(db,id,merged,8,rebased.revision,actorB);
  assert.equal(published.revision,9);assert.equal(published.draft,null);assert.deepEqual(published.body,merged);
  const final=await state(db,id);assert.equal(final.drafts.length,0);assert.equal(final.overlay.length,2);assert.equal(final.history.length,2);
  assert.deepEqual(final.history.map(h=>[h.actor_id,h.revision]),[[actorA,8],[actorB,9]]);
  assert.deepEqual(final.history[1].previous_body,a.canonical);assert.deepEqual(final.history[1].new_body,merged);
  await assertReaders(db,id,legacyMerged,merged,9);
 }finally{await db.close();}
});

const compatibility=/PUBLIC_READER_COMPATIBILITY_REQUIRED|TUTORIAL_READER_LEGACY_PROJECTION_REQUIRED|TUTORIAL_READER_COMPATIBILITY_REQUIRED/;
async function savedCandidate(db,id,body,base=7){
 await role(db,actorA);const document=await readDoc(db,id);
 return save(db,id,body,base,document.draft?.revision??0,actorA);
}
async function deniedCandidate(db,id,body,base=7){
 const draft=await savedCandidate(db,id,body,base);
 await blocked(db,id,actorA,()=>publish(db,id,body,base,draft.revision,actorA),compatibility);
 await role(db,actorA);const recovered=await readDoc(db,id);
 assert.deepEqual(recovered.draft,draft,'Denied native publication must preserve own draft');
 return draft;
}

test('publication rejects altered mappings, path movement/removal/duplication, unsupported/oversized edits; mixed graph mapping and atomic recovery',async()=>{
 const db=await nativeTablePublishDatabase({actors:[actorA,actorB]});
 try{
  const f=await seed(db,'synthetic-native-mapping-recovery'),{id}=f,edited=editBilingual(f);
  // Deliberate local-only damage to a previously published mapping. An
  // authenticated publication must fail closed, not silently repair proof.
  const originalMapping=overlayAt(await state(db,id),mn);
  await db.query('delete from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 and path=$2::text[]',[id,mn]);
  await deniedCandidate(db,id,edited.canonical);
  await owner(db);
  await db.query(`insert into study_private.tutorial_reader_legacy_blocks(tutorial_id,path,source_revision,source_block,canonical_block)
   values($1,$2::text[],$3,$4,$5)`,[id,mn,originalMapping.source_revision,originalMapping.source_block,originalMapping.canonical_block]);
  const wrongSource=copy(originalMapping.source_block);wrongSource.rows[0][1]='Synthetic stale fallback';
  await db.query('update study_private.tutorial_reader_legacy_blocks set source_block=$3 where tutorial_id=$1 and path=$2::text[]',[id,mn,wrongSource]);
  await deniedCandidate(db,id,edited.canonical);
  const siblingOnly=copy(f.canonical);put(siblingOnly,en,at(edited.canonical,en));
  await deniedCandidate(db,id,siblingOnly);
  await owner(db);
  await db.query('update study_private.tutorial_reader_legacy_blocks set source_block=$3 where tutorial_id=$1 and path=$2::text[]',[id,mn,originalMapping.source_block]);
  await assertReaders(db,id,f.legacy,f.canonical,7);

  // Keep a legitimate same-path semantic edit in EN while disturbing the
  // other mapping. No mixed move/removal/repetition may be auto-projected.
  const variants=[];
  const removed=copy(edited.canonical);removed.sections[0].blocks.splice(0,1);variants.push(removed);
  const moved=copy(edited.canonical);moved.sections[0].blocks.reverse();variants.push(moved);
  const repeated=copy(edited.canonical);repeated.sections[0].blocks.push(copy(at(f.canonical,mn)));variants.push(repeated);
  const keyChange=copy(edited.canonical);at(keyChange,mn).key='different-identity';variants.push(keyChange);
  const sectionChange=copy(edited.canonical);sectionChange.sections[0].title='Changed table section identity';variants.push(sectionChange);
  const proseChange=copy(edited.canonical);proseChange.sections[0].blocks[1].text='Simultaneous unrelated prose edit';variants.push(proseChange);
  const metaChange=copy(edited.canonical);metaChange.summary='Simultaneous unrelated summary edit';variants.push(metaChange);
  const frameChange=copy(edited.canonical);const graph=at(frameChange,mn);
  graph.shapes[0].w-=1;graph.lessonGrid.frame[4]-=1;variants.push(frameChange);
  const unsupported=copy(edited.canonical);at(unsupported,mn).shapes[0].rows[0][0]='\\(unsupported\\)';variants.push(unsupported);
  const unsupportedColumns=copy(edited.canonical),nine=at(unsupportedColumns,mn).shapes[0];
  nine.colLabels=Array.from({length:9},(_,i)=>'Col '+i);nine.rows=nine.rows.map((_,r)=>Array.from({length:9},(_,c)=>String(r*9+c)));
  // Remove the valid presentation to ensure the rejection is the unsupported
  // legacy column count, not stale style coordinates.
  delete nine.cellColors;delete nine.colLabelFontSizes;delete at(unsupportedColumns,mn).lessonGrid.presentation;
  variants.push(unsupportedColumns);
  for(const candidate of variants)await deniedCandidate(db,id,candidate);
  await assertReaders(db,id,f.legacy,f.canonical,7);

  // A valid saved body must never authorize a different native visual in
  // the publication payload, even when both individually project losslessly.
  const draft=await savedCandidate(db,id,edited.canonical),unsaved=copy(edited.canonical);
  at(unsaved,mn).shapes[0].rows[0][1]='$h_{unsaved}$';
  await blocked(db,id,actorA,()=>publish(db,id,unsaved,7,draft.revision,actorA),compatibility);
  const oversized=copy(edited.canonical);
  for(let i=0;i<52;i++)oversized.sections[0].blocks.push(paragraph(String(i).padStart(2,'0')+'x'.repeat(39000)));
  await blocked(db,id,actorA,()=>save(db,id,oversized,7,draft.revision,actorA),{code:'22023'});
  await blocked(db,id,actorA,()=>publish(db,id,oversized,7,draft.revision,actorA),{code:'22023'});

  // Fail after the catalog/legacy overlays would have changed, by injecting
  // a local synthetic history failure. Entire publish statement must roll
  // back, including its previous saved draft; then retry the same CAS.
  await owner(db);await db.exec(`create function public.synthetic_abort_native_history() returns trigger language plpgsql as $$
    begin raise exception 'SYNTHETIC_HISTORY_FAILURE' using errcode='P0001'; end; $$;
   create trigger synthetic_abort_native_history before insert on public.tutorial_changes
   for each row execute function public.synthetic_abort_native_history();`);
  await blocked(db,id,actorA,()=>publish(db,id,edited.canonical,7,draft.revision,actorA),/SYNTHETIC_HISTORY_FAILURE/);
  await owner(db);await db.exec('drop trigger synthetic_abort_native_history on public.tutorial_changes;drop function public.synthetic_abort_native_history()');
  await role(db,actorA);const retry=await readDoc(db,id);assert.deepEqual(retry.draft,draft);
  const success=await publish(db,id,edited.canonical,7,draft.revision,actorA);
  assert.equal(success.revision,8);assert.equal(success.draft,null);
  let after=await state(db,id);assert.equal(after.history.length,1);assert.equal(after.overlay.length,2);
  await assertReaders(db,id,edited.legacy,edited.canonical,8);

  // Mixed lesson: the first narrow authoring release does not refresh a
  // mapped semantic table if any separately mapped nonsemantic visual
  // exists, even if that visual is unchanged. Prose-only remains allowed.
  const mixed=await seed(db,'synthetic-native-mixed-graph',{mixed:true}),m=editBilingual(mixed),mid=mixed.id;
  const graphOverlay=overlayAt(await state(db,mid),graphPath);
  await deniedCandidate(db,mid,m.canonical);
  const changedGraph=copy(m.canonical);at(changedGraph,graphPath).nodes[0].label='Changed graph outside semantic scope';
  await deniedCandidate(db,mid,changedGraph);
  const movedGraph=copy(m.canonical);[movedGraph.sections[0].blocks[1],movedGraph.sections[0].blocks[2]]=[movedGraph.sections[0].blocks[2],movedGraph.sections[0].blocks[1]];
  await deniedCandidate(db,mid,movedGraph);
  const mixedProse=copy(mixed.canonical),mixedLegacy=copy(mixed.legacy);
  mixedProse.summary=mixedLegacy.summary='Synthetic prose-only revision';
  const d=await savedCandidate(db,mid,mixedProse);await role(db,actorA);
  const good=await publish(db,mid,mixedProse,7,d.revision,actorA);assert.equal(good.revision,8);
  after=await state(db,mid);assert.equal(after.overlay.length,3);
  assert.deepEqual(overlayAt(after,graphPath),graphOverlay,'Nonsemantic proven overlay must not be regenerated');
  await assertReaders(db,mid,mixedLegacy,mixedProse,8);

  // Two same-edition unkeyed visual identities cannot be swapped or edited
  // simultaneously. A legitimate single semantic edit remains possible.
  const pair=await seed(db,'synthetic-native-pair',{extra:true}),pid=pair.id;
  const swap=copy(pair.canonical);[swap.sections[0].blocks[0],swap.sections[0].blocks[2]]=[swap.sections[0].blocks[2],swap.sections[0].blocks[0]];
  await deniedCandidate(db,pid,swap);
  const ambiguous=copy(pair.canonical);at(ambiguous,mn).shapes[0].rows[0][1]='First changed';at(ambiguous,graphPath).shapes[0].rows[0][1]='Second changed';
  await deniedCandidate(db,pid,ambiguous);
  await assertReaders(db,pid,pair.legacy,pair.canonical,7);

  // Decimal tokens outside the visual are not allowed to be silently
  // normalized by the caller's JavaScript roundtrip when changing tables.
  // This is synthetic raw JSONB only: 20.0 is numerically equal to 20, but
  // the whole masked body must retain exact text and the saved draft.
  const decimal=await seed(db,'synthetic-native-raw-decimal',{legacyUnmapped:true}),did=decimal.id,de=editBilingual(decimal);
  await owner(db);await db.query("update tutorial_catalog set body=jsonb_set(body,'{sections,0,blocks,2,nodes,0,x}','20.0'::jsonb) where id=$1",[did]);
  const scaled=await state(db,did);assert.match(scaled.catalogRaw,/"x": 20\.0/);
  await assertReaders(db,did,decimal.legacy,decimal.canonical,7);
  const rawMarked=body=>JSON.stringify(marked(body)).replace('"x":20,','"x":20.0,');
  await role(db,actorA);
  const scaledDraft=await rpc(db,'admin_save_tutorial_draft',did,rawMarked(de.canonical),7,0,actorA);
  const persisted=await state(db,did);assert.match(persisted.draftsRaw[0].body,/"x": 20\.0/);
  await blocked(db,did,actorA,()=>publish(db,did,de.canonical,7,scaledDraft.revision,actorA),compatibility);
  await role(db,actorA);
  const recoveredScale=await readDoc(db,did);assert.deepEqual(recoveredScale.draft,scaledDraft);
  const scaledPublish=await rpc(db,'admin_publish_tutorial_draft',did,rawMarked(de.canonical),7,scaledDraft.revision,actorA);
  assert.equal(scaledPublish.revision,8);assert.equal(scaledPublish.draft,null);
  const decimalFinal=await state(db,did);assert.match(decimalFinal.catalogRaw,/"x": 20\.0/);
  assert.match(decimalFinal.historyRaw[0].previous,/"x": 20\.0/);assert.match(decimalFinal.historyRaw[0].next,/"x": 20\.0/);
  await assertReaders(db,did,de.legacy,de.canonical,8);
 }finally{await db.close();}
});
