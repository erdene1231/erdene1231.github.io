import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dualReaderDatabase,fixtureActor} from './tutorial-dual-reader-database.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {dualReaderHash,losslessLessonBatch} from '../tools/tutorial-jsonb-lossless-batch.mjs';
import {prepareLosslessLessonPlan} from '../tools/tutorial-jsonb-reconciliation.mjs';
import {nativeTablePublishProposalSql,nativeTablePublishRollbackSql,beforeFingerprints,afterFingerprints,newSignatures} from '../tools/build-tutorial-native-table-publish.mjs';

const id='synthetic-native-table-release',revision=6,copy=structuredClone,
 paths=[['sections',0,'blocks',0],['translations','en','sections',0,'blocks',0]];
const at=(x,p)=>p.reduce((v,k)=>v[k],x);
const table={type:'table',headers:['Index','$h_i$'],rows:[['1','$x$'],['2','$y$']]};
const body={id,title:'Synthetic String Hashing release rollback',summary:'Synthetic public prose',levelKey:'beginner',order:900,
 sections:[{title:'MN',blocks:[table]}],translations:{en:{title:'Synthetic EN',sections:[{title:'EN',blocks:[copy(table)]}]}}};
const positions=paths.map(path=>{const before=at(body,path),after=asSemanticTable(before);
 return {path,before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after)};});
const marked=doc=>({...doc,__erdeneGraphWriter:152});
const artifact=name=>readFileSync(new URL('../audit/tutorial-native-table-publish/'+name,import.meta.url),'utf8');

async function snapshotAuthority(db){
 return (await db.query(`select n.nspname,c.relname,c.relowner::regrole::text owner,c.relacl::text acl,
 c.relrowsecurity,c.relforcerowsecurity,coalesce((select jsonb_agg(pg_get_expr(p.polqual,p.polrelid) order by p.polname)
 from pg_policy p where p.polrelid=c.oid),'[]'::jsonb) policies
 from pg_class c join pg_namespace n on n.oid=c.relnamespace where (n.nspname,c.relname) in
 (('public','tutorial_catalog'),('public','tutorial_drafts'),('public','tutorial_changes'),('study_private','tutorial_reader_legacy_blocks'))
 order by n.nspname,c.relname`)).rows;
}
async function routines(db,rows){
 return (await db.query(`select s.name,md5(pg_get_functiondef(p.oid)) digest,p.proacl::text acl,p.provolatile::text vol,p.prosecdef def
 from unnest($1::text[]) with ordinality s(name,n) left join pg_proc p on p.oid=to_regprocedure(s.name) order by s.n`,[rows.map(r=>r[0])])).rows;
}
const expected=rows=>rows.map(([name,digest,acl,vol,def])=>({name,digest,acl,vol,def}));
async function state(db){
 const one=async(q)=>(await db.query(q,[id])).rows;
 return {catalog:await one('select body::text body,revision,published,updated_at,updated_by from public.tutorial_catalog where id=$1'),
  maps:await one('select path,source_revision,source_block::text source,canonical_block::text canonical from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path'),
  history:await one('select revision,actor_id,previous_body::text previous,new_body::text next from public.tutorial_changes where tutorial_id=$1 order by revision'),
  draft:await one('select editor_id,body::text body,revision,base_revision from public.tutorial_drafts where tutorial_id=$1 order by editor_id')};
}
const role=async(db,r,subject='')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[subject]);await db.exec('set role '+r);};
async function rpc(db,name,args=[]){return (await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') v',args)).rows[0].v;}
async function reads(db){
 const result=[];
 for(const mode of [{},{'x-erdene-tutorial-reader':'canonical-v1'}]){
  await role(db,'anon');await db.query("select set_config('request.headers',$1,false)",[JSON.stringify(mode)]);
  const detail=await rpc(db,'get_published_tutorial',[id]),listed=(await rpc(db,'get_tutorials')).find(x=>x.body.id===id);
  assert.deepEqual(listed,{body:detail.body,revision:detail.revision});result.push({body:detail.body,revision:detail.revision});
 }
 await role(db,'postgres');return result;
}

test('atomic v154 native publication install and exact schema rollback never alter content or authority',async()=>{
 const db=await dualReaderDatabase({actors:[fixtureActor]});
 try{
  const install=nativeTablePublishProposalSql(),rollback=nativeTablePublishRollbackSql();
  assert.equal(install,artifact('release.sql'));assert.equal(rollback,artifact('rollback.sql'));
  for(const sql of [install,rollback]){assert.equal((sql.match(/^begin;$/gm)||[]).length,1);assert.equal((sql.match(/^commit;$/gm)||[]).length,1);}
  const authority=await snapshotAuthority(db);assert.deepEqual(await routines(db,beforeFingerprints),expected(beforeFingerprints));
  const plan=await prepareLosslessLessonPlan(db,JSON.stringify(body),{id,revision,positions});
  await db.query('insert into public.tutorial_catalog(id,body,revision,published) values($1,$2::jsonb,$3,true)',[id,plan.beforeBodyText,revision]);
  await db.exec(losslessLessonBatch(plan,'apply'));
  const pre=await state(db),preRead=await reads(db);assert.equal(pre.maps.length,2);
  // Deliberate final failure after every function replacement and postcheck:
  // the entire DDL transaction must roll back with original maps and bodies.
  const fail=install.replace(/\n\ncommit;\n$/,()=>"\n\ndo $test_failure$begin raise exception 'SYNTHETIC_FINAL_INSTALL_FAILURE';end$test_failure$;\ncommit;\n");
  assert.notEqual(fail,install);await assert.rejects(db.exec(fail),/SYNTHETIC_FINAL_INSTALL_FAILURE/);await db.exec('rollback');
  assert.deepEqual(await routines(db,beforeFingerprints),expected(beforeFingerprints));
  assert((await routines(db,newSignatures.map(x=>[x]))).every(r=>r.digest===null));
  assert.deepEqual(await state(db),pre);assert.deepEqual(await snapshotAuthority(db),authority);
  // A modified existing routine config blocks the exact preflight before any
  // helper is installed. Restore the synthetic baseline and then install.
  await db.exec("alter function public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid) set search_path='public'");
  await assert.rejects(db.exec(install),/baseline: reviewed routine differs/);await db.exec('rollback');
  await db.exec("alter function public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid) set search_path=''");
  await db.exec(install);assert.deepEqual(await routines(db,afterFingerprints()),expected(afterFingerprints()));
  assert.deepEqual(await state(db),pre);assert.deepEqual(await reads(db),preRead);assert.deepEqual(await snapshotAuthority(db),authority);
  for(const r of ['anon','authenticated','service_role']) for(const s of newSignatures){
   const q=await db.query('select has_function_privilege($1,$2,\'EXECUTE\') ok',[r,s]);assert.equal(q.rows[0].ok,false);
  }
  // Actual authored same-path native edit after install updates only the
  // two existing mappings, catalog and one owner-author history record.
  const edited=JSON.parse(plan.afterBodyText),legacy=JSON.parse(plan.beforeBodyText);
  for(const path of paths){at(edited,path).shapes[0].rows[0][1]='$x^2$';at(legacy,path).rows[0][1]='$x^2$';}
  await role(db,'authenticated',fixtureActor);
  const d=await rpc(db,'admin_save_tutorial_draft',[id,marked(edited),revision+1,0,fixtureActor]);
  const p=await rpc(db,'admin_publish_tutorial_draft',[id,marked(edited),revision+1,d.revision,fixtureActor]);
  assert.equal(p.revision,revision+2);await role(db,'postgres');
  const after=await state(db);assert.equal(after.catalog[0].revision,revision+2);assert.equal(after.maps.length,2);assert.equal(after.history.length,2);assert.deepEqual(after.draft,[]);
  assert.deepEqual(await reads(db),[{body:legacy,revision:revision+2},{body:edited,revision:revision+2}]);
  // Schema rollback is NOT content rollback. Keep the newly reviewed maps
  // and published data exactly; only return to the previously guarded RPCs.
  await db.exec(rollback);assert.deepEqual(await routines(db,beforeFingerprints),expected(beforeFingerprints));
  assert((await routines(db,newSignatures.map(x=>[x]))).every(r=>r.digest===null));
  assert.deepEqual(await state(db),after);assert.deepEqual(await snapshotAuthority(db),authority);
  assert.deepEqual(await reads(db),[{body:legacy,revision:revision+2},{body:edited,revision:revision+2}]);
  const next=copy(edited);at(next,paths[0]).shapes[0].rows[0][1]='$f$';
  await role(db,'authenticated',fixtureActor);
  const nextDraft=await rpc(db,'admin_save_tutorial_draft',[id,marked(next),revision+2,0,fixtureActor]);
  await assert.rejects(rpc(db,'admin_publish_tutorial_draft',[id,marked(next),revision+2,nextDraft.revision,fixtureActor]),/PUBLIC_READER_COMPATIBILITY_REQUIRED/);
  await role(db,'postgres');const held=await state(db);assert.deepEqual(held.catalog,after.catalog);assert.deepEqual(held.maps,after.maps);assert.deepEqual(held.history,after.history);assert.equal(held.draft.length,1);
 }finally{await db.close();}
});


test('existing admin document ACL order may differ but extra or missing privileges still abort install',async()=>{
 const db=await dualReaderDatabase({actors:[fixtureActor]});
 try{
  const sig='public.admin_tutorial_document(text)', f=()=>routines(db,beforeFingerprints.filter(r=>r[0]===sig));
  await db.exec('revoke execute on function '+sig+' from authenticated; grant execute on function '+sig+' to authenticated');
  const live=(await f())[0];
  assert.equal(live.acl,'{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}');
  await db.exec('grant execute on function '+sig+' to anon');
  await assert.rejects(db.exec(nativeTablePublishProposalSql()),/reviewed routine differs: public.admin_tutorial_document/);await db.exec('rollback');
  await db.exec('revoke execute on function '+sig+' from anon');
  await db.exec('revoke execute on function '+sig+' from authenticated');
  await assert.rejects(db.exec(nativeTablePublishProposalSql()),/reviewed routine differs: public.admin_tutorial_document/);await db.exec('rollback');
  await db.exec('grant execute on function '+sig+' to authenticated');
  await db.exec(nativeTablePublishProposalSql());assert.deepEqual(await f(),[live]);
  await db.exec(nativeTablePublishRollbackSql());assert.deepEqual(await f(),[live]);
 }finally{await db.close();}
});
