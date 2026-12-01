import test from 'node:test';
import assert from 'node:assert/strict';
import {dualReaderDatabase,fixtureActor} from './tutorial-dual-reader-database.mjs';
import {installNativeTablePublish} from './tutorial-native-table-publish-database.mjs';
import {afterFingerprints,nativeTablePublishRollbackSql} from '../tools/build-tutorial-native-table-publish.mjs';
import {nativePublishPatchSha256,nativeSchemaProfile,nativeSchemaReceiptQuery,nativeSchemaExactPredicate,validateNativeSchemaReceipt,assertLocalNativeSchema} from '../tools/tutorial-lossless-native-schema.mjs';

const schemaError=/Installed native publication schema differs/;
async function receipt(db){return (await db.query(nativeSchemaReceiptQuery())).rows[0].receipt;}
async function exact(db){return (await db.query('select '+nativeSchemaExactPredicate()+' as exact')).rows[0].exact;}
const mutate=(value,fn)=>{const copy=structuredClone(value);fn(copy);return copy;};

test('native schema receipt binds exact native patch, installed metadata, authority, chronology, and no body reads',async()=>{
 const db=await dualReaderDatabase({actors:[fixtureActor]});
 try{
  const sql=nativeSchemaReceiptQuery(),predicate=nativeSchemaExactPredicate();
  for(const statement of [sql,predicate])assert(!/\bfrom\s+(?:public\.tutorial_(?:catalog|drafts|changes)|study_private\.tutorial_reader_legacy_blocks)\b/i.test(statement));
  assert.equal(nativePublishPatchSha256,'3b978c8524d6cfcba70267a72632b0c306967263c550700027a8045d70fbd0d0');
  assert.equal(nativeSchemaProfile,'native-table-publish');
  // An earlier valid v154 dual-reader release is insufficient; receipt of
  // metadata from the old schema must not authorize a new lossless batch.
  assert.equal(await exact(db),false);const old=await receipt(db);assert.throws(()=>validateNativeSchemaReceipt(old),schemaError);
  await assert.rejects(assertLocalNativeSchema(db),schemaError);
  await installNativeTablePublish(db);
  await db.exec('begin read only');const installed=await assertLocalNativeSchema(db);
  assert.equal(await exact(db),true);await db.exec('commit');
  // The native compiler embeds this expression in a DO guard with an empty
  // search_path; prove the same syntax/metadata from that exact context.
  await db.exec("begin;set local search_path='';do $schema$begin if ("+predicate+") is not true then raise exception 'native schema mismatch';end if;end;$schema$;commit;");
  assert.equal(installed.routines.length,afterFingerprints().length);
  assert.deepEqual(installed.routines.map(r=>r.definitionMd5),afterFingerprints().map(r=>r[1]));
  assert.equal(installed.relations.length,2);assert.equal(installed.triggers.length,1);
  assert.equal(installed.foreignKeys.length,1);assert.equal(installed.foreignKeys[0].triggers.length,4);
  const documentRoutine='public.admin_tutorial_document(text)';
  const historicalAcl='{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}';
  const installedAcl='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}';
  const actualAcl=r=>r.routines.find(x=>x.signature===documentRoutine).acl;
  assert.equal(actualAcl(installed),historicalAcl);
  // Model the explicitly reviewed live order by actual local DDL, not a
  // fabricated or normalized receipt. The exact raw ACL stays in the receipt.
  await db.exec('begin');try{
   await db.exec('revoke execute on function '+documentRoutine+' from authenticated;grant execute on function '+documentRoutine+' to authenticated;');
   assert.equal(await exact(db),true);
   const reordered=await assertLocalNativeSchema(db);assert.equal(actualAcl(reordered),installedAcl);
   assert.strictEqual(validateNativeSchemaReceipt(reordered),reordered);assert.equal(actualAcl(reordered),installedAcl);
   // A third precise ordering, with the same privilege entries, must fail.
   await db.exec('revoke execute on function '+documentRoutine+' from postgres;grant execute on function '+documentRoutine+' to postgres;');
   const third=await receipt(db);assert.equal(actualAcl(third),'{service_role=X/postgres,authenticated=X/postgres,postgres=X/postgres}');
   assert.equal(await exact(db),false);assert.throws(()=>validateNativeSchemaReceipt(third),schemaError);
  }finally{await db.exec('rollback');}
  assert.equal(await exact(db),true);
  // Receipt validation must reject both a third order and an additional grant.
  for(const acl of ['{authenticated=X/postgres,postgres=X/postgres,service_role=X/postgres}',
   '{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres,anon=X/postgres}']){
   assert.throws(()=>validateNativeSchemaReceipt(mutate(installed,r=>r.routines.find(x=>x.signature===documentRoutine).acl=acl)),schemaError);
  }
  const now=Date.parse(installed.checkedAt);assert(Number.isFinite(now));
  assert.strictEqual(validateNativeSchemaReceipt(installed,{now,notAfter:now}),installed);
  assert.strictEqual(validateNativeSchemaReceipt(installed,{now,notAfter:installed.checkedAt}),installed);
  assert.throws(()=>validateNativeSchemaReceipt(installed,{now,notAfter:now-1}),/precede/);
  assert.throws(()=>validateNativeSchemaReceipt(installed,{now,notAfter:'not-a-time'}),/precede/);
  assert.throws(()=>validateNativeSchemaReceipt(installed,{now:now+86400001}),/stale/);
  assert.throws(()=>validateNativeSchemaReceipt(installed,{now:now-300001}),/future-dated/);
  for(const change of [r=>r.checkedAt='2026-02-30T01:02:03.000Z',r=>r.checkedAt='2026-12-01T01:02:03',r=>r.checkedAt=42])
   assert.throws(()=>validateNativeSchemaReceipt(mutate(installed,change),{now}),/timestamp/);
  for(const change of [r=>r.patchSha256='0'.repeat(64),r=>r.unimpersonatedOwner=false,r=>r.unimpersonatedOwner='true',r=>r.extra=true,r=>delete r.checkedAt])
   assert.throws(()=>validateNativeSchemaReceipt(mutate(installed,change),{now}),/Exact owner/);
  for(const change of [r=>r.routines.push(r.routines[0]),r=>r.routines[0].definitionMd5='0'.repeat(32),r=>r.routines[0].owner='authenticated',
    r=>r.routines[0].config=['search_path=public'],r=>r.routines[0].extra=true,r=>r.relations[0].rls=false,r=>r.relations[1].policyCount=1,r=>r.relations[1].columnAclCount=1,
    r=>r.relations.push(r.relations[0]),r=>r.triggers.push(r.triggers[0]),r=>r.foreignKeys[0].columns=['path'],r=>r.foreignKeys[0].triggers[0].enabled='D'])
   assert.throws(()=>validateNativeSchemaReceipt(mutate(installed,change),{now}),schemaError);
  // Actual metadata drift, not a fabricated receipt: each local DDL change
  // invalidates receipt and the embeddable SQL predicate, then rolls back.
  const internal=(await db.query(`select tgname from pg_trigger where tgrelid='study_private.tutorial_reader_legacy_blocks'::regclass and tgisinternal order by tgname limit 1`)).rows[0].tgname;
  const changes=[
   "alter function public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid) set search_path='public'",
   'grant execute on function study_private.project_tutorial_native_semantic_table(jsonb) to authenticated',
   'grant execute on function public.admin_tutorial_document(text) to anon',
   // The allowed ACL permutation is scoped to the document signature only.
   'revoke execute on function public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid) from authenticated;grant execute on function public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid) to authenticated',
   'grant select on table study_private.tutorial_reader_legacy_blocks to anon',
   'grant select(path) on table study_private.tutorial_reader_legacy_blocks to authenticated',
   'alter table public.tutorial_catalog disable row level security',
   'create policy synthetic_schema_drift on study_private.tutorial_reader_legacy_blocks to service_role using(true)',
   'alter table public.tutorial_catalog disable trigger tutorial_publication_check',
   'alter table study_private.tutorial_reader_legacy_blocks alter constraint tutorial_reader_legacy_blocks_tutorial_id_fkey deferrable initially deferred',
   'alter table study_private.tutorial_reader_legacy_blocks disable trigger "'+internal.replaceAll('"','""')+'"',
  ];
  for(const change of changes){
   await db.exec('begin');try{
    await db.exec(change);assert.equal(await exact(db),false,change);await assert.rejects(assertLocalNativeSchema(db),schemaError);
   }finally{await db.exec('rollback');}
   assert.equal(await exact(db),true,change);
  }
  // Impersonation while running as owner cannot produce a valid receipt.
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[fixtureActor]);
  assert.equal(await exact(db),false);const impersonated=await receipt(db);assert.equal(impersonated.unimpersonatedOwner,false);
  assert.throws(()=>validateNativeSchemaReceipt(impersonated),/Exact owner/);
  await db.query("select set_config('request.jwt.claim.sub','',false)");assert.equal(await exact(db),true);
  // Schema rollback restores the old release; old receipt or a new receipt
  // from that old release cannot pass the live-system predicate.
  await db.exec(nativeTablePublishRollbackSql());assert.equal(await exact(db),false);
  await assert.rejects(assertLocalNativeSchema(db),schemaError);
 }finally{await db.close();}
});
