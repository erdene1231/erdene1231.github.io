// Both lesson review formats use one guarded transaction compiler.
// This module has no CLI or connection to a database.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {nativeSchemaExactPredicate,nativePublishPatchSha256,nativeSchemaProfile as nativeTablePublishProfile} from './tutorial-lossless-native-schema.mjs';
import {planGraphHeight} from '../graph-height.js';
import {classifyVisualConversion,protectedIds} from './tutorial-visual-batch.mjs';

const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?
 Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
export const dualReaderHash=v=>createHash('sha256').update(JSON.stringify(sorted(v))).digest('hex');
export const hashBytes=v=>createHash('sha256').update(v).digest('hex');
export const hashValid=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
export const slugValid=v=>typeof v==='string'&&/^[-a-z0-9]{1,80}$/.test(v)&&!protectedIds.has(v);
export const validRevision=v=>Number.isSafeInteger(v)&&v>=1&&v<=2147483645;
export function positionPath(path){
 if(!(Array.isArray(path)&&(path.length===4||path.length===6&&path[0]==='translations'&&path[1]==='en')&&
   path.at(-4)==='sections'&&path.at(-2)==='blocks'&&Number.isInteger(path.at(-3))&&path.at(-3)>=0&&path.at(-3)<80&&
   Number.isInteger(path.at(-1))&&path.at(-1)>=0&&path.at(-1)<100))
   throw Error('Invalid visual position path.');
 return path.join('/');
}
export function checkedPosition(pos){
 const key=positionPath(pos.path);
 if(!hashValid(pos.beforeSha256)||!hashValid(pos.afterSha256)||
    dualReaderHash(pos.before)!==pos.beforeSha256||dualReaderHash(pos.after)!==pos.afterSha256)
  throw Error('Visual block hash differs: '+key);
 const classification=classifyVisualConversion(pos.before,pos.after);
 if(classification.status==='invalid')throw Error('Invalid visual conversion: '+classification.reasonCode+' at '+key);
 const kind=pos.before.type==='table'?'semantic-table':'artboard';
 return {...pos,kind,classification};
}

// Exact function fingerprints are fixed from the locally verified combined
// v154 proposal, never taken from the target at batch generation time. The
// SQL checks both definition and authority, so a partially installed or
// drifted reader/gate cannot make previously deferred material public.
export const DUAL_READER_FINGERPRINTS=[
 // signature, definition MD5, ACL, volatility, SECURITY DEFINER
 ['public.validate_tutorial_extended_block(jsonb)','d722b002ca3f3778487239124208bf72','{postgres=X/postgres,service_role=X/postgres}','i',false],
 ['public.validate_tutorial_body(text,jsonb)','ace0c5da540dc4d21c34718ddbaa766e','{postgres=X/postgres,service_role=X/postgres}','i',false],
 ['public.validate_tutorial_publication(text,jsonb)','75ad9bcd99bfdb63a0fb533b5e9468f7','{postgres=X/postgres,service_role=X/postgres}','v',true],
 ['study_private.graph_v152_fields(jsonb)','056f15f0d649f5d4105f18236422fc83','{postgres=X/postgres}','i',false],
 ['public.check_tutorial_publication()','ae1d08d6c756913a0409d153dbe7a394','{postgres=X/postgres,service_role=X/postgres}','v',true],
 ['study_private.stage_tutorial_reader_legacy_block(text,text[],integer,jsonb,jsonb)','97336a32a6f1c77bc8242fac67c48e3e','{postgres=X/postgres}','v',false],
 ['study_private.tutorial_reader_conversion_matches(jsonb,jsonb)','56d3f0c765bb479f3a7af341ff21cd17','{postgres=X/postgres}','i',false],
 ['public.get_tutorials()','3f4d524cc0cd1f390ee3563eacb0863c','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true],
 ['public.get_published_tutorial(text)','d01e5236cbf483e0a5cda44acdc37c54','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true],
 ['study_private.tutorial_reader_legacy_body(text,jsonb)','5f1166258e3560228b4372b62dda7307','{postgres=X/postgres}','s',false],
 ['study_private.tutorial_reader_is_canonical()','33db1ac7b0f6044084787941e5c55eb1','{postgres=X/postgres}','s',false],
 ['study_private.tutorial_reader_cache_headers()','4b57080af6cba4f759a8dbed1f438b87','{postgres=X/postgres}','v',false]
];
const literal=v=>"'"+v.replace(/'/g,"''")+"'";
function fingerprintValues(){
 if(DUAL_READER_FINGERPRINTS.some(row=>!/^[a-f0-9]{32}$/.test(row[1])))
  throw Error('Reviewed v154 function fingerprints are not finalized.');
 return DUAL_READER_FINGERPRINTS.map(row=>'('+row.map(v=>typeof v==='boolean'?String(v):literal(v)).join(',')+')').join(',\n  ');
}
export function validateBatchPlan(plan){
 if(!plan||!slugValid(plan.id)||!validRevision(plan.revision)||
   ![plan.beforeSha256,plan.afterSha256,plan.beforePgSha256,plan.afterPgSha256].every(hashValid)||
   !Array.isArray(plan.positions)||!plan.positions.length)
  throw Error('Missing, protected or invalid dual-reader lesson plan.');
 const unique=new Set();
 return plan.positions.map(item=>{
  const p=checkedPosition(item),key=positionPath(p.path);
  if(unique.has(key))throw Error('Duplicate dual-reader visual path: '+key);
  unique.add(key);
  if(p.classification.status!=='deferred'||!needsGraphWriter(p.after)||
     (item.kind!==undefined&&item.kind!==p.kind))
   throw Error('Dual-reader batches are only for reviewed deferred incompatible visuals: '+key);
  return {path:p.path,kind:p.kind,source:p.before,canonical:p.after};
 });
}
// Pure synthetic fixtures remain usable in isolated PGlite. Historical public
// forward emission is no longer authorized by the frozen broad review.
export function dualReaderLessonBatch(plan,direction,{authorization}={}){

 if(hasRawPlanFields(plan))throw Error('Raw PostgreSQL plans require losslessLessonBatch.');
 if(!['apply','rollback'].includes(direction))throw Error('Choose apply or rollback.');
 const ops=validateBatchPlan(plan),undo=direction==='rollback';
 if(!undo&&!plan.id.startsWith('synthetic-')){
  if(!authorization||authorization.mode!=='fresh-dual-reader-rollout'||
    authorization.lessonId!==plan.id||authorization.revision!==plan.revision||
    authorization.beforePgSha256!==plan.beforePgSha256||authorization.planSha256!==dualReaderHash(plan)||
    !hashValid(authorization.metadataReceiptSha256)||!hashValid(authorization.hostedAckReceiptSha256))
   throw Error('FRESH_OWNER_RECEIPT_REQUIRED: use the reviewed rollout workflow.');
  if(plan.positions.some(p=>p.before?.type==='diagram'&&planGraphHeight(p.before).kind==='padded'))
   throw Error('PADDED_TUTORIAL_READER_CONVERSION_HELD');
 }
 return guardedTransaction(plan,direction,ops.length,JSON.stringify(ops),false);
}

function hasRawPlanFields(plan){
 return plan&&(Object.hasOwn(plan,'beforeBodyText')||Object.hasOwn(plan,'afterBodyText')||
  Array.isArray(plan.positions)&&plan.positions.some(p=>p&&(Object.hasOwn(p,'sourcePgText')||Object.hasOwn(p,'canonicalPgText'))));
}

function approvedPgValue(text,hash,expected,label){
 if(typeof text!=='string'||!hashValid(hash)||hashBytes(text)!==hash)throw Error('Raw PostgreSQL digest differs: '+label);
 const value=JSON.parse(text);
 // Parsed data verifies the semantic review. The signed texts themselves
 // supply the database values, full hashes and inverse operation.
 if(!value||Array.isArray(value)||typeof value!=='object'||expected&&!isDeepStrictEqual(value,expected))
  throw Error('Reviewed raw PostgreSQL value differs: '+label);
 return value;
}

// The rollout CLI validates real receipts, then binds that authorization to
// the exact plan and direction. Synthetic fixtures stay in their local DB.
export {nativeTablePublishProfile};
const historicalProfile='dual-reader-v154';
export function losslessLessonBatch(plan,direction,{authorization,schemaProfile=historicalProfile}={}){
 if(schemaProfile!==historicalProfile&&schemaProfile!==nativeTablePublishProfile)throw Error('Unknown lossless schema profile.');
 const native=schemaProfile===nativeTablePublishProfile;
 if(!['apply','rollback'].includes(direction))throw Error('Choose apply or rollback.');
 const ops=validateBatchPlan(plan);
 if(native&&ops.some(op=>op.kind!=='semantic-table'))throw Error('Native publication batches require only semantic tables.');
 if(!plan.id.startsWith('synthetic-')&&(!authorization||authorization.mode!==(native?'owner-raw-pg-native-publish':'owner-raw-pg-rollout')||
  (native&&(authorization.schemaProfile!==schemaProfile||authorization.schemaPatchSha256!==nativePublishPatchSha256||
    !hashValid(authorization.schemaReceiptSha256)))||
  authorization.lessonId!==plan.id||authorization.revision!==plan.revision||authorization.direction!==direction||
  authorization.beforePgSha256!==plan.beforePgSha256||authorization.afterPgSha256!==plan.afterPgSha256||
  authorization.planSha256!==dualReaderHash(plan)||
  !['reviewSha256','metadataReceiptSha256','canonicalReceiptSha256','hostedAckReceiptSha256','ownerApprovalSha256']
    .every(k=>hashValid(authorization[k]))))
  throw Error('FRESH_RAW_OWNER_RECEIPT_REQUIRED: use the owner-verified raw rollout workflow.');
 const before=approvedPgValue(plan.beforeBodyText,plan.beforePgSha256,null,'lesson source');
 const after=approvedPgValue(plan.afterBodyText,plan.afterPgSha256,null,'lesson target');
 if(before.id!==plan.id||after.id!==plan.id||dualReaderHash(before)!==plan.beforeSha256||dualReaderHash(after)!==plan.afterSha256)
  throw Error('Whole lesson review differs.');
 const projected=structuredClone(before);
 const fragments=ops.map((op,i)=>{
  const p=plan.positions[i],label=positionPath(op.path);
  if(op.kind==='artboard'&&planGraphHeight(op.source).kind==='padded')throw Error('PADDED_TUTORIAL_READER_CONVERSION_HELD');
  approvedPgValue(p.sourcePgText,p.sourcePgSha256,op.source,label+' source');
  approvedPgValue(p.canonicalPgText,p.canonicalPgSha256,op.canonical,label+' target');
  const parent=op.path.slice(0,-1).reduce((v,k)=>v?.[k],projected);
  if(!Array.isArray(parent)||!isDeepStrictEqual(parent[op.path.at(-1)],op.source))throw Error('Reviewed source position differs: '+label);
  parent[op.path.at(-1)]=op.canonical;
  // Only verified complete JSON objects are inserted as JSON literals.
  // Executable SQL contains the selected blocks and no full lesson body.
  return '{"path":'+JSON.stringify(op.path)+',"kind":'+JSON.stringify(op.kind)+
   ',"source":'+p.sourcePgText+',"canonical":'+p.canonicalPgText+
   ',"sourceHash":'+JSON.stringify(p.sourcePgSha256)+',"canonicalHash":'+JSON.stringify(p.canonicalPgSha256)+'}';
 });
 if(!isDeepStrictEqual(projected,after))throw Error('Reviewed target outside selected positions differs.');
 return guardedTransaction(plan,direction,ops.length,'['+fragments.join(',')+']',true,native);
}

function guardedTransaction(plan,direction,count,raw,exact,native=false){
 const undo=direction==='rollback';
 // PostgreSQL compares JSONB numbers by value. The raw mode also compares
 // their textual representations, including stored trailing zeroes.
 const comparable=sql=>exact?'('+sql+')::text':sql;
 if(raw.includes('$dual_ops$')||raw.includes('$dual_batch$'))throw Error('Unsupported SQL literal delimiter in document.');
 const previous=undo?plan.afterPgSha256:plan.beforePgSha256,next=undo?plan.beforePgSha256:plan.afterPgSha256;
 const revision=plan.revision+(undo?1:0),sourceRev=plan.revision;
 // The native predicate is built from the reviewed release's afterFingerprints()
 // and the exact catalog authority. An old or partially installed schema must
 // fail here, before the statement examines or modifies lesson rows.
 const schemaGuard=native?` if (${nativeSchemaExactPredicate()}) is not true then
  raise exception 'Reviewed native-table publication schema required.';
 end if;`:` for expected in select * from (values
  ${fingerprintValues()}
 ) x(signature,definition_md5,acl,volatility,definer) loop
  f:=pg_catalog.to_regprocedure(expected.signature);
  if f is null or not exists(select 1 from pg_catalog.pg_proc p where p.oid=f
      and p.proowner::regrole::text='postgres' and p.proacl::text=expected.acl
      and p.provolatile::text=expected.volatility and p.prosecdef=expected.definer
      and p.proconfig=array['search_path=""'])
     or pg_catalog.md5(pg_catalog.pg_get_functiondef(f)) is distinct from expected.definition_md5
  then raise exception 'Reviewed v154 reader/gate fingerprint required: %',expected.signature;end if;
 end loop;`;
 return `-- REVIEW ONLY, owner execution separately authorized: dual-reader ${direction} · ${plan.id} · ${count} exact position(s)
begin;
set local lock_timeout='5s';
set local search_path='';
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.tutorial_catalog,public.tutorial_changes in share row exclusive mode;
lock table public.tutorial_drafts in share mode;
lock table study_private.tutorial_reader_legacy_blocks in share row exclusive mode;
do $dual_batch$
declare
 slug constant text := '${plan.id}';
 ops constant jsonb := $dual_ops$${raw}$dual_ops$::jsonb;
 prior public.tutorial_catalog%rowtype;
 target jsonb; op jsonb; block_path text[]; expected record; f oid;
 catalog oid:='public.tutorial_catalog'::regclass;
 overlay oid:='study_private.tutorial_reader_legacy_blocks'::regclass;
 checker oid:='public.check_tutorial_publication()'::regprocedure;
begin
 if auth.uid() is not null or current_user<>'postgres' or
    not exists(select 1 from pg_catalog.pg_class c where c.oid=catalog and c.relkind='r'
      and c.relowner::regrole::text='postgres' and c.relrowsecurity and not c.relforcerowsecurity
      and c.relacl::text='{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}')
   or exists(select 1 from pg_catalog.pg_policy where polrelid=catalog)
 then raise exception 'Run as the unimpersonated reviewed catalog owner.';end if;
 if slug in ('sorting','segment-tree','complexity','binary-search','monotonic-stack') then
  raise exception 'Protected lesson.';
 end if;
 if not exists(select 1 from pg_catalog.pg_class c where c.oid=overlay and c.relkind='r'
      and c.relowner::regrole::text='postgres' and c.relrowsecurity and not c.relforcerowsecurity
      and c.relacl::text='{postgres=arwdDxtm/postgres}')
   or exists(select 1 from pg_catalog.pg_policy where polrelid=overlay)
 then raise exception 'Reviewed owner-only legacy overlay authority required.';end if;
 if not exists(select 1 from pg_catalog.pg_trigger t where t.tgrelid=catalog
      and t.tgname='tutorial_publication_check' and t.tgfoid=checker
      and t.tgtype=23 and t.tgenabled='O' and not t.tgisinternal and t.tgnargs=0
      and t.tgqual is null and t.tgattr::text='')
   or exists(select 1 from pg_catalog.pg_trigger t where t.tgfoid=checker
      and (t.tgrelid<>catalog or t.tgname<>'tutorial_publication_check'))
 then raise exception 'Reviewed v154 publication trigger required.';end if;
${schemaGuard}
 select * into strict prior from public.tutorial_catalog where id=slug for update;
 if not prior.published or prior.revision<>${revision} or
    pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(prior.body::text,'UTF8')),'hex')<>'${previous}' then
  raise exception 'Published lesson or revision differs: %',slug;
 end if;
 if exists(select 1 from public.tutorial_drafts where tutorial_id=slug) then
  raise exception 'Lesson has an active draft: %',slug;
 end if;
 if (select pg_catalog.count(*) from study_private.tutorial_reader_legacy_blocks where tutorial_id=slug)<>${undo?count:0}
 then raise exception 'Existing legacy overlay count differs: %',slug;end if;

 -- Assemble and validate the ENTIRE target before staging anything.
 target:=prior.body;
 for op in select value from pg_catalog.jsonb_array_elements(ops) loop
  block_path:=array(select pg_catalog.jsonb_array_elements_text(op->'path'));
  ${native?`if op->>'kind' is distinct from 'semantic-table' or
    study_private.project_tutorial_native_semantic_table(op->'canonical')::text is distinct from (op->'source')::text then
   raise exception 'Exact native-table inverse required at %',block_path;
  end if;
  `:''}${exact?`if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to((op->'source')::text,'UTF8')),'hex') is distinct from op->>'sourceHash'
    or pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to((op->'canonical')::text,'UTF8')),'hex') is distinct from op->>'canonicalHash'
   then raise exception 'Raw PostgreSQL block digest differs at %',block_path;end if;
  `:''}if ${comparable('target#>block_path')} is distinct from ${comparable("op->'"+(undo?'canonical':'source')+"'")}
   then raise exception 'Visual source differs at %',block_path;end if;
  ${undo?`if not exists(select 1 from study_private.tutorial_reader_legacy_blocks m
       where m.tutorial_id=slug and m.path=block_path and m.source_revision=${sourceRev}
         and ${comparable('m.source_block')}=${comparable("op->'source'")} and ${comparable('m.canonical_block')}=${comparable("op->'canonical'")})
     then raise exception 'Exact legacy overlay mapping differs at %',block_path;end if;`:''}
  target:=pg_catalog.jsonb_set(target,block_path,op->'${undo?'source':'canonical'}',false);
 end loop;
 if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(target::text,'UTF8')),'hex')<>'${next}' then
  raise exception 'Assembled full lesson target differs: %',slug;
 end if;
 perform public.validate_tutorial_publication(slug,target);

 ${undo?'-- Rollback intentionally uses the existing exact mappings; the reviewed gate prunes replacements.':`-- Stage owner-only legacy renderings in this same transaction. The
 -- publication trigger checks the mappings before exposing canonical data.
 for op in select value from pg_catalog.jsonb_array_elements(ops) loop
  block_path:=array(select pg_catalog.jsonb_array_elements_text(op->'path'));
  perform study_private.stage_tutorial_reader_legacy_block(slug,block_path,${sourceRev},op->'source',op->'canonical');
 end loop;`}
 update public.tutorial_catalog set body=target,revision=prior.revision+1,updated_at=pg_catalog.now()
  where id=slug and revision=prior.revision and body=prior.body and published;
 if not found then raise exception 'Concurrent lesson change.';end if;

 ${undo?`if exists(select 1 from study_private.tutorial_reader_legacy_blocks where tutorial_id=slug)
  or ${comparable('study_private.tutorial_reader_legacy_body(slug,target)')} is distinct from ${comparable('target')}
 then raise exception 'Rollback did not prune exact legacy overlays: %',slug;end if;`:`if (select pg_catalog.count(*) from study_private.tutorial_reader_legacy_blocks where tutorial_id=slug)<>${count}
    then raise exception 'Staged legacy overlay count differs: %',slug;end if;
 for op in select value from pg_catalog.jsonb_array_elements(ops) loop
  block_path:=array(select pg_catalog.jsonb_array_elements_text(op->'path'));
  if not exists(select 1 from study_private.tutorial_reader_legacy_blocks m
       where m.tutorial_id=slug and m.path=block_path and m.source_revision=${sourceRev}
         and ${comparable('m.source_block')}=${comparable("op->'source'")} and ${comparable('m.canonical_block')}=${comparable("op->'canonical'")})
    then raise exception 'Staged exact legacy overlay differs at %',block_path;end if;
 end loop;
 if ${comparable('study_private.tutorial_reader_legacy_body(slug,target)')} is distinct from ${comparable('prior.body')}
 then raise exception 'Legacy projection no longer reproduces complete reviewed source: %',slug;end if;`}
 insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body)
 values(slug,null,prior.revision+1,prior.body,target);
end;
$dual_batch$;
commit;
`;
}
