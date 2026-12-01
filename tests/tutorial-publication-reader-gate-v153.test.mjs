import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {nativeGraphDatabase} from './native-graph-database.mjs';
import {buildGraphWriterRelease} from '../tools/build-graph-writer-v152.mjs';
import {lessonBatch,pgBodyHash} from '../tools/tutorial-visual-batch.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';

const actor='00000000-0000-0000-0000-000000000097';
const sql=file=>fs.readFileSync('supabase/'+file,'utf8');
const legacyGraph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:20,y:25}],edges:[],edgeStyles:[],artboard:{width:800,height:480}};
const compat100={...legacyGraph,artboard:{...legacyGraph.artboard,heightUnits:100}};
const managed={...legacyGraph,shapes:[{type:'text',x:50,y:65,text:'Hidden overlay',size:18}],layers:[{name:'Hidden layer',hidden:true,members:[['shape',0]]}]};
const ordinaryTable={type:'table',headers:['A','B'],rows:[['$x$','2']]};
const semantic=asSemanticTable(ordinaryTable);
const base=(id,title,blocks,english)=>({id,title,summary:'Fixture',category:'Test',levelKey:'beginner',level:'Анхан шат',order:1,related:[],prerequisiteIds:[],sections:[{title:'Example',blocks}],
 ...(english?{translations:{en:{title:'English fixture',summary:'Fixture',sections:[{title:'English example',blocks:english}]}}}:{})});
const marked=body=>({...body,__erdeneGraphWriter:152});
const denied=promise=>assert.rejects(promise,{code:'22023',message:'PUBLIC_READER_COMPATIBILITY_REQUIRED'});
const functions=['admin_save_tutorial_draft(text,jsonb,integer,integer,uuid)','admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)',
 'admin_rebase_tutorial_draft(text,jsonb,integer,integer,uuid)','admin_save_tutorial(text,jsonb,integer)','admin_store_learning_tutorial(jsonb,integer)','admin_set_tutorial_publication(text,integer,boolean,uuid)'];
async function prepare(db){
 const prior=JSON.parse(sql('audit/production-before-032.json'));
 for(const name of ['admin_rebase_tutorial_draft','admin_set_tutorial_publication'])await db.exec(prior.functions.find(f=>f.name===name).definition);
 for(const f of functions)await db.exec(`revoke all on function public.${f} from public,anon,authenticated,service_role;grant execute on function public.${f} to authenticated;grant execute on function public.${f} to service_role;`);
 await db.exec(`revoke all on function public.get_my_studio_graph(uuid) from public,anon,authenticated,service_role;grant execute on function public.get_my_studio_graph(uuid) to service_role;grant execute on function public.get_my_studio_graph(uuid) to authenticated;
  revoke all on function public.validate_tutorial_publication(text,jsonb) from public,anon,authenticated,service_role;grant execute on function public.validate_tutorial_publication(text,jsonb) to service_role;
  revoke all on function public.check_tutorial_publication() from public,anon,authenticated,service_role;grant execute on function public.check_tutorial_publication() to service_role;
  alter trigger publication_check on public.tutorial_catalog rename to tutorial_publication_check;
  alter table public.tutorial_catalog enable row level security;
  alter table public.tutorial_catalog alter column published set default true;
  revoke all on public.tutorial_catalog from public,anon,authenticated;grant all on public.tutorial_catalog to service_role;`);
 for(const f of ['178-graph-edge-curves.sql','proposals/graph-studio-layers.sql','proposals/semantic-table-projection.sql','proposals/graph-canvas-height-force.sql'])await db.exec(sql(f));
 await db.exec(buildGraphWriterRelease(sql('proposals/graph-library-writer-v152.sql'),sql('proposals/tutorial-graph-writer-v152.sql')));
 await db.query('insert into auth.users values($1)',[actor]);await db.query('insert into admin_accounts values($1)',[actor]);
}

test('v153 catalog reader defer gate preserves exact schemas/data, blocks new public visuals on every path and permits stable-path rollback',async()=>{
 const db=await nativeGraphDatabase();
 const login=async(role,id='')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role '+role);};
 const author=()=>login('authenticated',actor),owner=()=>login('postgres');
 const call=async(name,...args)=>(await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') data',args)).rows[0].data;
 const save=(body,baseRevision,revision)=>call('admin_save_tutorial_draft',body.id,marked(body),baseRevision,revision,actor);
 const publish=(body,baseRevision,revision)=>call('admin_publish_tutorial_draft',body.id,marked(body),baseRevision,revision,actor);
 const direct=(body,revision)=>call('admin_save_tutorial',body.id,marked(body),revision);
 const row=async(body,revision,published)=>db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,$3,$4)',[body.id,body,revision,published]);
 const state=async(id,restore=true)=>{
  await owner();const catalogue=(await db.query('select body,revision,published from tutorial_catalog where id=$1',[id])).rows;
  const drafts=(await db.query('select editor_id,body,revision,base_revision from tutorial_drafts where tutorial_id=$1 order by editor_id',[id])).rows;
  const history=(await db.query('select previous_body,new_body,revision from tutorial_changes where tutorial_id=$1 order by revision',[id])).rows;
  if(restore)await author();return {catalogue,drafts,history};
 };
 const metadata=async()=>(await db.query(`select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) hash,p.proacl::text acl,
   p.proowner::regrole::text owner,p.proconfig,p.prosecdef,p.provolatile::text volatility
   from pg_proc p where p.oid in('public.check_tutorial_publication()'::regprocedure,'public.validate_tutorial_extended_block(jsonb)'::regprocedure,
   'public.validate_tutorial_body(text,jsonb)'::regprocedure,'public.validate_tutorial_publication(text,jsonb)'::regprocedure,'study_private.graph_v152_fields(jsonb)'::regprocedure) order by signature`)).rows;
 const tableMeta=async()=>(await db.query(`select c.relacl::text acl,c.relrowsecurity,c.relforcerowsecurity,pg_get_triggerdef(t.oid) trigger,t.tgenabled
   from pg_class c join pg_trigger t on t.tgrelid=c.oid where c.oid='public.tutorial_catalog'::regclass and t.tgname='tutorial_publication_check'`)).rows[0];
 try{
  await prepare(db);await owner();
  // All pre-existing incompatible documents here are synthetic pre-gate rows.
  const existing=base('reader-gate-existing','Existing protected public',[managed,{type:'p',text:'Legacy prose'}],[{...legacyGraph,artboard:{...legacyGraph.artboard,heightUnits:60}}]);
  const hidden=base('reader-gate-hidden','Hidden protected',[managed]);
  const oldBatch=base('reader-gate-old-batch','Synthetic pre-generated batch',[ordinaryTable]);
  const rollbackBefore=base('reader-gate-rollback','Partially converted fixture',[ordinaryTable,managed],[{...legacyGraph,nodes:[{...legacyGraph.nodes[0],fixed:true}]}]);
  const rollbackAfter=structuredClone(rollbackBefore);rollbackAfter.sections[0].blocks[0]=semantic;
  const ordinary=base('reader-gate-legacy','Unmodified legacy',[legacyGraph]);
  for(const [body,revision,published] of [[existing,3,true],[hidden,5,false],[oldBatch,7,true],[rollbackAfter,8,true],[ordinary,4,true]])await row(body,revision,published);
  const beforeSchema=await metadata(),beforeTable=await tableMeta();
  const beforeExisting=await state(existing.id,false),beforeHidden=await state(hidden.id,false),beforeBatch=await state(oldBatch.id,false),beforeRollback=await state(rollbackAfter.id,false);
  const proposal=sql('proposals/tutorial-publication-reader-gate-v153.sql');
  // Trigger mismatch must reject without installing any replacement.
  await db.exec('alter trigger tutorial_publication_check on public.tutorial_catalog rename to synthetic_wrong_trigger');
  await assert.rejects(db.exec(proposal),/v153 tutorial publication trigger identity differs/);await db.exec('rollback');
  await db.exec('alter trigger synthetic_wrong_trigger on public.tutorial_catalog rename to tutorial_publication_check');
  assert.deepEqual(await metadata(),beforeSchema);assert.deepEqual(await tableMeta(),beforeTable);
  await db.exec(proposal);
  const afterSchema=await metadata();
  assert.deepEqual(afterSchema.filter(x=>x.signature!=='check_tutorial_publication()'),beforeSchema.filter(x=>x.signature!=='check_tutorial_publication()'));
  const stripHash=({hash,...rest})=>rest;
  const oldChecker=beforeSchema.find(x=>x.signature==='check_tutorial_publication()'),newChecker=afterSchema.find(x=>x.signature==='check_tutorial_publication()');
  assert.equal(newChecker.hash,'c40ae4109d80e12950ec2f1e70c8fbb8');assert.deepEqual(stripHash(newChecker),stripHash(oldChecker));
  assert.deepEqual(await tableMeta(),beforeTable);
  assert.deepEqual(await state(existing.id,false),beforeExisting);assert.deepEqual(await state(hidden.id,false),beforeHidden);
  assert.deepEqual(await state(oldBatch.id,false),beforeBatch);assert.deepEqual(await state(rollbackAfter.id,false),beforeRollback);
  await db.query('select public.validate_tutorial_publication($1,$2)',[existing.id,existing]); // shared validator remains usable
  // This is the exact synthetic SQL emitted by the historical cbe1faf tool,
  // before the current generator's forward defer. It bypasses writer RPCs.
  const oldSql=fs.readFileSync('tests/fixtures/reader-gate-old-forward.sql','utf8');
  await denied(db.exec(oldSql));await db.exec('rollback');assert.deepEqual(await state(oldBatch.id,false),beforeBatch);
  // New public insert, marked private publication and direct legacy-style
  // store are gated in BOTH editions, even with all current validators valid.
  const protectedBlocks=[managed,{...legacyGraph,nodes:[{...legacyGraph.nodes[0],fixed:false}]},
   {...legacyGraph,artboard:{...legacyGraph.artboard,heightUnits:60}},
   {...legacyGraph,artboard:{...legacyGraph.artboard,heightUnits:100.5}},semantic];
  for(const [index,block] of protectedBlocks.entries())for(const lang of ['mn','en']){
   const id=`reader-gate-${index}-${lang}`,body=base(id,'Private draft allowed',lang==='mn'?[block]:[legacyGraph],lang==='en'?[block]:undefined);
   await owner();await denied(row(body,1,true));await author();
   const draft=await save(body,0,0),before=await state(id);
   assert.deepEqual(draft.body,body);assert.equal(before.catalogue.length,0);
   await denied(publish(body,0,draft.revision));await denied(call('admin_store_learning_tutorial',marked(body),0));
   assert.deepEqual(await state(id),before);
  }
  // A marked publish against an existing legacy catalogue row may have a
  // valid current private revision, but must not change body/history/draft.
  const advanced={...ordinary,sections:[{title:'Example',blocks:[managed]}]};
  await author();const d=await save(advanced,4,0),prior=await state(ordinary.id);
  await denied(publish(advanced,4,d.revision));await denied(direct(advanced,4));assert.deepEqual(await state(ordinary.id),prior);
  // The canonical, old-compatible 100-unit form is an ordinary public write.
  const canonical=base('reader-gate-canonical-100','Legacy-compatible 100',[compat100],[compat100]);
  const c=await save(canonical,0,0),published=await publish(canonical,0,c.revision);
  assert.deepEqual(published.body,canonical);assert.equal(published.draft,null);
  // Previously exposed incompatible blocks remain intact and can be retained
  // on stable paths while metadata or adjacent ordinary prose is edited.
  const meta={...existing,title:'Safe metadata-only edit'};
  const m=await direct(meta,3);assert.deepEqual(m.body,meta);
  const prose=structuredClone(meta);prose.sections[0].blocks[1].text='Updated ordinary prose';const proseSaved=await direct(prose,m.revision);assert.deepEqual(proseSaved.body,prose);
  const identical=await direct(prose,proseSaved.revision);assert.deepEqual(identical.body,prose);
  const steady=await state(existing.id),modified=structuredClone(prose);modified.sections[0].blocks[0].shapes[0].text='Changed protected object';
  await denied(direct(modified,identical.revision));
  const moved=structuredClone(prose);moved.sections[0].blocks.reverse();await denied(direct(moved,identical.revision));
  const localeMoved=structuredClone(prose);localeMoved.translations.en.sections[0].blocks.push(localeMoved.sections[0].blocks.shift());await denied(direct(localeMoved,identical.revision));
  // The legacy validator permits unrelated locale metadata; a lax JSON-path
  // match under a malformed extra edition must still fail the placement check.
  const malformed=structuredClone(prose);malformed.translations.xx={sections:{blocks:[managed]}};
  await denied(direct(malformed,identical.revision));
  assert.deepEqual(await state(existing.id),steady);
  // Restoring a protected hidden publication is new exposure. Hiding an
  // already-public one is allowed (and subsequent restore is refused).
  const hiddenState=await state(hidden.id);await denied(call('admin_set_tutorial_publication',hidden.id,5,true,actor));assert.deepEqual(await state(hidden.id),hiddenState);
  const hiddenResult=await call('admin_set_tutorial_publication',existing.id,identical.revision,false,actor);assert.equal(hiddenResult.published,false);
  const hiddenAgain=await state(existing.id);await denied(call('admin_set_tutorial_publication',existing.id,hiddenResult.revision,true,actor));assert.deepEqual(await state(existing.id),hiddenAgain);
  // Owner rollback of one incompatible table remains allowed while another
  // protected block and the English protected pin stay identically placed.
  await owner();const plan={id:rollbackBefore.id,revision:7,positions:[{path:['sections',0,'blocks',0],before:ordinaryTable,after:semantic}],
   beforePgSha256:await pgBodyHash(db,rollbackBefore),afterPgSha256:await pgBodyHash(db,rollbackAfter)};
  await db.exec(lessonBatch(plan,'rollback'));
  const rollbackState=await state(plan.id,false);assert.deepEqual(rollbackState.catalogue,[{body:rollbackBefore,revision:9,published:true}]);
  assert.deepEqual(rollbackState.history.at(-1),{previous_body:rollbackAfter,new_body:rollbackBefore,revision:9});
  await assert.rejects(db.exec(proposal),/v153 publication baseline differs/);await db.exec('rollback');
  assert.deepEqual(await metadata(),afterSchema);assert.deepEqual(await tableMeta(),beforeTable);
 }finally{await db.close();}
});
