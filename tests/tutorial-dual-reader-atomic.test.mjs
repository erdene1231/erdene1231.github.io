import test from 'node:test';
import assert from 'node:assert/strict';
import {dualReaderBaselineDatabase,dualSql,fixtureActor} from './tutorial-dual-reader-database.mjs';
import {buildDualReaderRelease,dualReaderProposalSql} from '../tools/build-tutorial-dual-reader-v154.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';

const interim=()=>dualSql('proposals/tutorial-publication-reader-gate-v153.sql');
const read=()=>dualSql('proposals/tutorial-dual-reader-v154.sql');
const publication=()=>dualSql('proposals/tutorial-reader-publication-v154.sql');
const lesson=(id,block)=>({id,title:'Synthetic reader atomic fixture',summary:'',category:'Test',levelKey:'beginner',level:'Анхан шат',order:1,
 related:[],prerequisiteIds:[],sections:[{title:'Figure',blocks:[block]}]});
const table={type:'table',headers:['A'],rows:[['$x$']]};
const signatures=['public.get_tutorials()','public.get_published_tutorial(text)','public.check_tutorial_publication()',
 'public.validate_tutorial_extended_block(jsonb)','public.validate_tutorial_publication(text,jsonb)'];
const metadata=async(db)=>(await db.query(
 `select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) hash,p.proowner,p.proacl::text acl,p.proconfig,p.provolatile,p.prosecdef
   from pg_proc p where p.oid in (select unnest($1::regprocedure[])) order by signature`,[signatures])).rows;
const rows=async db=>{
 const result={};
 for(const table of ['public.tutorial_catalog','public.tutorial_drafts','public.tutorial_changes','study_private.graph_studio_documents']){
  result[table]=(await db.query('select to_jsonb(t) value from '+table+' t order by to_jsonb(t)::text')).rows.map(r=>r.value);
 }
 return result;
};
const privateRoutines=['tutorial_reader_is_canonical()','tutorial_reader_cache_headers()','tutorial_reader_legacy_body(text,jsonb)',
 'tutorial_reader_conversion_matches(jsonb,jsonb)','stage_tutorial_reader_legacy_block(text,text[],integer,jsonb,jsonb)'];
const absence=async db=>{
 assert.equal((await db.query("select to_regclass('study_private.tutorial_reader_legacy_blocks')::text name")).rows[0].name,null);
 for(const signature of privateRoutines)
  assert.equal((await db.query('select to_regprocedure($1)::text name',['study_private.'+signature])).rows[0].name,null);
};
const security=async db=>(await db.query(`select p.oid::regprocedure::text signature,p.proowner,p.proacl::text,p.prosecdef,p.proconfig,p.provolatile
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('auth','public','study_private') order by 1`)).rows;
const tableSecurity=async db=>(await db.query(`select n.nspname,c.relname,c.relowner,c.relacl::text,c.relrowsecurity,c.relforcerowsecurity,
 array(select pg_get_triggerdef(t.oid) from pg_trigger t where t.tgrelid=c.oid and not t.tgisinternal order by t.tgname) as triggers,
 array(select row(polname,polcmd,polpermissive,polroles,polqual,polwithcheck)::text from pg_policy p where p.polrelid=c.oid order by polname) as policies
 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('auth','public','study_private') and c.relkind='r' order by 1,2`)).rows;

test('dual-reader release generator contains one guarded ordered transaction',()=>{
 const sql=dualReaderProposalSql();
 assert.equal(sql.match(/^begin;$/gmi)?.length,1);
 assert.equal(sql.match(/^commit;$/gmi)?.length,1);
 const stages=['72bab7959d632cf4ae60227d7d532ebe','c40ae4109d80e12950ec2f1e70c8fbb8',
  'create table study_private.tutorial_reader_legacy_blocks','create function study_private.stage_tutorial_reader_legacy_block',
  'ae1d08d6c756913a0409d153dbe7a394'].map(marker=>sql.indexOf(marker));
 assert(stages[0]>=0);
 assert(stages.slice(1).every((offset,index)=>offset>stages[index]));
 assert.equal(sql,buildDualReaderRelease(interim(),read(),publication()));
 assert.throws(()=>buildDualReaderRelease(read(),publication()),/Missing release component/);
 assert.throws(()=>buildDualReaderRelease('begin;\ncommit;\nbegin;\ncommit;',read(),publication()),/Unexpected outer transaction/);
});

test('live-baseline release rolls back middle and final failures and preserves existing grants, RLS, data and signatures',async()=>{
 const db=await dualReaderBaselineDatabase({actors:[fixtureActor]});
 try{
  const body=lesson('atomic-reader-fixture',table);await db.query('insert into public.tutorial_catalog(id,body,revision,published) values($1,$2,9,true)',[body.id,body]);
  await db.query('insert into tutorial_drafts(tutorial_id,editor_id,revision,base_revision,body) values($1,$2,2,9,$3)',[body.id,fixtureActor,{...body,title:'Synthetic private draft'}]);
  const before=await metadata(db),beforeRows=await rows(db);
  const originalRoutineSecurity=await security(db),originalTableSecurity=await tableSecurity(db);
  const originalHashes=Object.fromEntries(before.map(r=>[r.signature,r.hash]));
  assert.equal(originalHashes['check_tutorial_publication()'],'72bab7959d632cf4ae60227d7d532ebe');
  assert.equal(originalHashes['get_tutorials()'],'02ec6f7e5cdebf27bab9565819a3b918');
  assert.equal(originalHashes['get_published_tutorial(text)'],'c88840f0cb1793892af5218ef7297112');
  await absence(db);
  await assert.rejects(db.exec(read()),/v154 reader baseline differs: public.check_tutorial_publication/);
  await db.exec('rollback');
  const abort=component=>component.replace(/^commit;$/mi,`do $inject$begin raise exception 'SYNTHETIC_INSTALL_ABORT';end;$inject$;\ncommit;`);
  for(const artifact of [buildDualReaderRelease(interim(),abort(read()),publication()),
    buildDualReaderRelease(interim(),read(),abort(publication()))]){
   await assert.rejects(db.exec(artifact),/SYNTHETIC_INSTALL_ABORT/);
   await db.exec('rollback');await absence(db);
   assert.deepEqual(await metadata(db),before);
   assert.deepEqual(await tableSecurity(db),originalTableSecurity);
   assert.deepEqual(await security(db),originalRoutineSecurity);
   assert.deepEqual(await rows(db),beforeRows);
  }
  await db.exec(dualReaderProposalSql());
  assert.deepEqual(await rows(db),beforeRows);
  const installedSecurity=await security(db),installedTables=await tableSecurity(db);
  assert.deepEqual(installedSecurity.filter(r=>!r.signature.startsWith('study_private.tutorial_reader_')&&
    !r.signature.startsWith('study_private.stage_tutorial_reader_')),originalRoutineSecurity);
  assert.deepEqual(installedTables.filter(r=>r.relname!=='tutorial_reader_legacy_blocks'),originalTableSecurity);
  assert.equal(installedSecurity.length,originalRoutineSecurity.length+privateRoutines.length);
  assert.equal(installedTables.length,originalTableSecurity.length+1);
  for(const signature of privateRoutines){
   const meta=installedSecurity.find(r=>r.signature==='study_private.'+signature);
   assert.equal(meta.proacl,'{postgres=X/postgres}');
   assert.equal(meta.prosecdef,false);
  }
  const overlay=installedTables.find(r=>r.relname==='tutorial_reader_legacy_blocks');
  assert.equal(overlay.relacl,'{postgres=arwdDxtm/postgres}');assert.equal(overlay.relrowsecurity,true);assert.deepEqual(overlay.policies,[]);
  const finalChecker=(await metadata(db)).find(p=>p.signature==='check_tutorial_publication()');
  assert.equal(finalChecker.hash,'ae1d08d6c756913a0409d153dbe7a394');
  assert.equal((await db.query("select md5(pg_get_functiondef('study_private.tutorial_reader_cache_headers()'::regprocedure)) hash")).rows[0].hash,
   '4b57080af6cba4f759a8dbed1f438b87');
  await assert.rejects(db.exec(dualReaderProposalSql()),/v153 publication baseline differs/);
  await db.exec('rollback');
  const after=await metadata(db),stripHash=x=>Object.fromEntries(Object.entries(x).filter(([k])=>k!=='hash'));
  assert.deepEqual(after.map(stripHash),before.map(stripHash));
  for(const name of ['validate_tutorial_extended_block','validate_tutorial_publication'])
   assert.deepEqual(after.find(x=>x.signature.startsWith(name)),before.find(x=>x.signature.startsWith(name)));
  for(const header of [{},{'x-erdene-tutorial-reader':'canonical-v1'}]){
   await db.exec('begin read only; set local role anon');
   await db.query("select set_config('request.headers',$1,true)",[JSON.stringify(header)]);
   const list=(await db.query('select public.get_tutorials() data')).rows[0].data;
   const one=(await db.query('select public.get_published_tutorial($1) data',[body.id])).rows[0].data;
   assert.deepEqual(list.find(x=>x.body.id===body.id),{body,revision:9});
   assert.deepEqual(one.body,body);assert.equal(one.revision,9);
   await db.exec('commit');
  }
 }finally{await db.close();}
});

test('dual protocol installation fails closed if any already-public incompatible visual has no proven source',async()=>{
 const db=await dualReaderBaselineDatabase();
 try{
  // The original live-baseline trigger admits this synthetic pre-existing
  // row before the candidate deployment. No trigger bypass is needed.
  const body=lesson('existing-incompatible-fixture',asSemanticTable(table));
  await db.query('insert into public.tutorial_catalog(id,body,revision,published) values($1,$2,3,true)',[body.id,body]);
  const before=await metadata(db),beforeRows=await rows(db);
  await assert.rejects(db.exec(dualReaderProposalSql()),/incompatible|projection|legacy/i);
  await db.exec('rollback');await absence(db);
  assert.deepEqual(await metadata(db),before);assert.deepEqual(await rows(db),beforeRows);
 }finally{await db.close();}
});
