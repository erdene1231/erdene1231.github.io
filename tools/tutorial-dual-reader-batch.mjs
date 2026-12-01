// Review-only CLI. Prepare exact 404 known deferred visual conversions from
// recorded public data, or EMIT one synthetic/owner-reviewed transaction.
// There is no production connection and this tool never executes its SQL.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {validateTutorial} from '../tutorial-model.js';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {planGraphHeight} from '../graph-height.js';
import {classifyVisualConversion,protectedIds,pgBodyHash} from './tutorial-visual-batch.mjs';

const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?
 Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
export const dualReaderHash=v=>createHash('sha256').update(JSON.stringify(sorted(v))).digest('hex');
const hashBytes=v=>createHash('sha256').update(v).digest('hex');
const hashValid=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const slugValid=v=>typeof v==='string'&&/^[-a-z0-9]{1,80}$/.test(v)&&!protectedIds.has(v);
const validRevision=v=>Number.isSafeInteger(v)&&v>=1&&v<=2147483645;
const valueAt=(body,path)=>path.reduce((o,k)=>o?.[k],body);
export const knownDualReaderCounts=Object.freeze({semantic:376,artboard:28,excludedSafe:2,lessons:66});
const safeReviewedPathKeys=new Set(['kmp/sections/2/blocks/1','kmp/translations/en/sections/2/blocks/1']);

function positionPath(path){
 if(!(Array.isArray(path)&&(path.length===4||path.length===6&&path[0]==='translations'&&path[1]==='en')&&
   path.at(-4)==='sections'&&path.at(-2)==='blocks'&&Number.isInteger(path.at(-3))&&path.at(-3)>=0&&path.at(-3)<80&&
   Number.isInteger(path.at(-1))&&path.at(-1)>=0&&path.at(-1)<100))
   throw Error('Invalid visual position path.');
 return path.join('/');
}
function checkedPosition(pos){
 const key=positionPath(pos.path);
 if(!hashValid(pos.beforeSha256)||!hashValid(pos.afterSha256)||
    dualReaderHash(pos.before)!==pos.beforeSha256||dualReaderHash(pos.after)!==pos.afterSha256)
  throw Error('Visual block hash differs: '+key);
 const classification=classifyVisualConversion(pos.before,pos.after);
 if(classification.status==='invalid')throw Error('Invalid visual conversion: '+classification.reasonCode+' at '+key);
 const kind=pos.before.type==='table'?'semantic-table':'artboard';
 return {...pos,kind,classification};
}
function place(body,{path,before,after},reverse=false){
 const expected=reverse?after:before,next=reverse?before:after;
 if(!isDeepStrictEqual(valueAt(body,path),expected))throw Error('Visual path source differs: '+positionPath(path));
 const parent=valueAt(body,path.slice(0,-1));
 parent[path.at(-1)]=structuredClone(next);
}
function snapshotRows(snapshot){
 if(!Array.isArray(snapshot))throw Error('Recorded public snapshot required.');
 const rows=new Map();
 for(const row of snapshot){
  if(!row?.body?.id||rows.has(row.body.id)||!validRevision(row.revision))
   throw Error('Invalid or duplicate public source row.');
  rows.set(row.body.id,row);
 }
 return rows;
}
function safeSignatures(safeReview){
 if(!Array.isArray(safeReview?.plans))throw Error('Reviewed exact-safe exclusion artifact required.');
 const map=new Map();
 for(const plan of safeReview.plans){
  if(!slugValid(plan.id)||!validRevision(plan.revision)||!hashValid(plan.beforeSha256)||!hashValid(plan.beforePgSha256)||
     !Array.isArray(plan.positions)||!plan.positions.length)throw Error('Invalid exact-safe exclusion plan.');
  for(const item of plan.positions){
   const p=checkedPosition(item),id=plan.id+'/'+positionPath(p.path);
   if(p.classification.status!=='legacy-safe-candidate'||p.kind!=='artboard'||map.has(id))throw Error('Invalid duplicate or unsafe exclusion.');
   map.set(id,{plan,item:p});
  }
 }
 return map;
}
const assertHash=(value,expected,message)=>{
 if(!hashValid(expected)||dualReaderHash(value)!==expected)throw Error(message);
};

export async function prepareDualReaderPlans(snapshot,tableReview,artboardReview,safeReview,db,
 {counts=knownDualReaderCounts,strictKnown=true}={}){
 const rows=snapshotRows(snapshot);
 const excluded=safeSignatures(safeReview),observedExcluded=new Set(),merged=new Map();
 if(strictKnown&&(!isDeepStrictEqual(new Set(excluded.keys()),safeReviewedPathKeys)||excluded.size!==knownDualReaderCounts.excludedSafe))
  throw Error('The reviewed KMP exclusion paths differ.');
 let semantic=0,artboard=0;
 for(const [review,type] of [[tableReview,'semantic-table'],[artboardReview,'artboard']]){
  if(!Array.isArray(review?.plans))throw Error('Recorded visual review plans required.');
  const seen=new Set();
  for(const plan of review.plans){
   if(!slugValid(plan.id)||!validRevision(plan.revision)||seen.has(plan.id)||!Array.isArray(plan.positions)||!plan.positions.length)
    throw Error('Protected, duplicate, or invalid visual review lesson.');
   seen.add(plan.id);
   const source=rows.get(plan.id);
   if(!source||source.revision!==plan.revision)throw Error('Reviewed source revision differs: '+plan.id);
   const original=source.body;
   assertHash(original,plan.beforeSha256,'Reviewed complete source hash differs: '+plan.id);
   validateTutorial(original);
   if(needsGraphWriter(original))throw Error('Legacy source already requires a new reader: '+plan.id);
   if(type==='semantic-table'&&(!hashValid(plan.beforePgSha256)||!hashValid(plan.afterPgSha256)))
    throw Error('Missing reviewed semantic PostgreSQL hashes: '+plan.id);
   const sourcePg=await pgBodyHash(db,original);
   if(plan.beforePgSha256!==undefined&&sourcePg!==plan.beforePgSha256)
    throw Error('Reviewed complete source PostgreSQL hash differs: '+plan.id);
   const reconstructed=structuredClone(original),joint=merged.get(plan.id)??{
    id:plan.id,revision:plan.revision,before:original,beforeSha256:plan.beforeSha256,beforePgSha256:sourcePg,positions:[],paths:new Set()
   };
   if(joint.revision!==plan.revision||joint.beforeSha256!==plan.beforeSha256||joint.beforePgSha256!==sourcePg)
    throw Error('Overlapping reviews have different source revision or hash: '+plan.id);
   const inReview=new Set();
   for(const item of plan.positions){
    const p=checkedPosition(item),key=positionPath(p.path),identified=plan.id+'/'+key;
    if(p.kind!==type||inReview.has(key)||joint.paths.has(key))throw Error('Overlapping or incorrectly typed visual path: '+identified);
    inReview.add(key);joint.paths.add(key);
    place(reconstructed,p);
    if(p.classification.status==='legacy-safe-candidate'){
     const skip=excluded.get(identified);
     if(!skip||skip.plan.revision!==plan.revision||skip.plan.beforeSha256!==plan.beforeSha256||
       skip.plan.beforePgSha256!==sourcePg||!isDeepStrictEqual(skip.item.before,p.before)||!isDeepStrictEqual(skip.item.after,p.after))
      throw Error('Unexpected exact-safe artboard outside reviewed exclusions: '+identified);
     observedExcluded.add(identified);continue;
    }
    if(p.classification.status!=='deferred'||!needsGraphWriter(p.after))
     throw Error('Not a deferred incompatible visual: '+identified);
    if(type==='semantic-table')semantic++;else artboard++;
    joint.positions.push(p);
   }
   validateTutorial(reconstructed);
   assertHash(reconstructed,plan.afterSha256,'Reviewed complete target hash differs: '+plan.id);
   if(plan.afterPgSha256!==undefined&&(await pgBodyHash(db,reconstructed))!==plan.afterPgSha256)
    throw Error('Reviewed complete target PostgreSQL hash differs: '+plan.id);
   // Prove the exact historical operation, not just the new merged result.
   for(const item of [...plan.positions].reverse())place(reconstructed,item,true);
   if(!isDeepStrictEqual(reconstructed,original))throw Error('Historical review rollback differs: '+plan.id);
   merged.set(plan.id,joint);
  }
 }
 if(!isDeepStrictEqual(observedExcluded,new Set(excluded.keys())))throw Error('Reviewed exact-safe exclusion set differs.');
 // Verify each old-compatible excluded lesson target independently as recorded.
 for(const plan of safeReview.plans){
  const source=rows.get(plan.id);
  if(!source||source.revision!==plan.revision)throw Error('Excluded exact-safe lesson revision differs.');
  const target=structuredClone(source.body);
  for(const item of plan.positions)place(target,item);
  validateTutorial(target);
  assertHash(target,plan.afterSha256,'Excluded exact-safe complete target hash differs.');
  if(!hashValid(plan.afterPgSha256)||(await pgBodyHash(db,target))!==plan.afterPgSha256)
   throw Error('Excluded exact-safe target PostgreSQL hash differs.');
 }
 const plans=[];
 for(const {before,paths,...plan} of merged.values()){
  if(!plan.positions.length)continue;
  const after=structuredClone(before);
  for(const p of plan.positions)place(after,p);
  validateTutorial(after);
  const afterSha256=dualReaderHash(after),afterPgSha256=await pgBodyHash(db,after);
  const rolled=structuredClone(after);
  for(const p of [...plan.positions].reverse())place(rolled,p,true);
  if(!isDeepStrictEqual(rolled,before))throw Error('Combined lesson rollback differs: '+plan.id);
  plans.push({...plan,afterSha256,afterPgSha256});
 }
 const actual={semantic,artboard,excludedSafe:observedExcluded.size,lessons:plans.length};
 if(!isDeepStrictEqual(actual,counts))throw Error('Unexpected dual-reader review counts: '+JSON.stringify(actual));
 return {format:1,mode:'dual-reader-review-only',counts:actual,
   activeDraftStatus:'NOT QUERIED; owner must recheck under lock before any proposed publication',
   plans};
}

const reviewFile=(path)=>readFileSync(new URL(path,import.meta.url));
export async function prepareTrackedDualReaderPlan(rawSnapshot,db){
 const tables=reviewFile('../audit/tutorial-visual-inventory/public-review.json.gz');
 const boards=reviewFile('../audit/tutorial-visual-inventory/artboard-review.json.gz');
 const safe=reviewFile('../audit/tutorial-reader-compatibility/legacy-safe-artboard.json');
 const inventory=JSON.parse(reviewFile('../audit/tutorial-reader-compatibility/inventory.json'));
 const safeReview=JSON.parse(safe),tableReview=JSON.parse(gunzipSync(tables)),artboardReview=JSON.parse(gunzipSync(boards));
 const snapshot=JSON.parse(rawSnapshot),snapshotSha256=hashBytes(rawSnapshot),semanticSha256=hashBytes(tables),artboardSha256=hashBytes(boards);
 if(snapshotSha256!==inventory.snapshot?.sourceSha256||snapshotSha256!==safeReview.snapshotSha256||
    semanticSha256!==inventory.snapshot?.publicVisualReviewGzipSha256||
    artboardSha256!==inventory.snapshot?.artboardReviewGzipSha256||artboardSha256!==safeReview.artboardReviewSha256||
    snapshot.length!==inventory.snapshot?.publishedLessons||snapshot.length!==tableReview.publicLessons||
    snapshot.length!==artboardReview.publicLessons)
  throw Error('Tracked review artifact or recorded complete public snapshot digest differs.');
 const result=await prepareDualReaderPlans(snapshot,tableReview,artboardReview,safeReview,db);
 return {...result,snapshotSha256,sourceArtifacts:{
  semanticSha256,artboardSha256,excludedExactSafeSha256:hashBytes(safe)
 }};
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
function validateBatchPlan(plan){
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
 const raw=JSON.stringify(ops);
 if(raw.includes('$dual_ops$')||raw.includes('$dual_batch$'))throw Error('Unsupported SQL literal delimiter in document.');
 const previous=undo?plan.afterPgSha256:plan.beforePgSha256,next=undo?plan.beforePgSha256:plan.afterPgSha256;
 const revision=plan.revision+(undo?1:0),sourceRev=plan.revision;
 return `-- REVIEW ONLY, owner execution separately authorized: dual-reader ${direction} · ${plan.id} · ${ops.length} exact position(s)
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
 for expected in select * from (values
  ${fingerprintValues()}
 ) x(signature,definition_md5,acl,volatility,definer) loop
  f:=pg_catalog.to_regprocedure(expected.signature);
  if f is null or not exists(select 1 from pg_catalog.pg_proc p where p.oid=f
      and p.proowner::regrole::text='postgres' and p.proacl::text=expected.acl
      and p.provolatile::text=expected.volatility and p.prosecdef=expected.definer
      and p.proconfig=array['search_path=""'])
     or pg_catalog.md5(pg_catalog.pg_get_functiondef(f)) is distinct from expected.definition_md5
  then raise exception 'Reviewed v154 reader/gate fingerprint required: %',expected.signature;end if;
 end loop;
 select * into strict prior from public.tutorial_catalog where id=slug for update;
 if not prior.published or prior.revision<>${revision} or
    pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(prior.body::text,'UTF8')),'hex')<>'${previous}' then
  raise exception 'Published lesson or revision differs: %',slug;
 end if;
 if exists(select 1 from public.tutorial_drafts where tutorial_id=slug) then
  raise exception 'Lesson has an active draft: %',slug;
 end if;
 if (select pg_catalog.count(*) from study_private.tutorial_reader_legacy_blocks where tutorial_id=slug)<>${undo?ops.length:0}
 then raise exception 'Existing legacy overlay count differs: %',slug;end if;

 -- Assemble and validate the ENTIRE target before staging anything.
 target:=prior.body;
 for op in select value from pg_catalog.jsonb_array_elements(ops) loop
  block_path:=array(select pg_catalog.jsonb_array_elements_text(op->'path'));
  if target#>block_path is distinct from op->'${undo?'canonical':'source'}'
   then raise exception 'Visual source differs at %',block_path;end if;
  ${undo?`if not exists(select 1 from study_private.tutorial_reader_legacy_blocks m
       where m.tutorial_id=slug and m.path=block_path and m.source_revision=${sourceRev}
         and m.source_block=op->'source' and m.canonical_block=op->'canonical')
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
  or study_private.tutorial_reader_legacy_body(slug,target) is distinct from target
 then raise exception 'Rollback did not prune exact legacy overlays: %',slug;end if;`:`if (select pg_catalog.count(*) from study_private.tutorial_reader_legacy_blocks where tutorial_id=slug)<>${ops.length}
    then raise exception 'Staged legacy overlay count differs: %',slug;end if;
 for op in select value from pg_catalog.jsonb_array_elements(ops) loop
  block_path:=array(select pg_catalog.jsonb_array_elements_text(op->'path'));
  if not exists(select 1 from study_private.tutorial_reader_legacy_blocks m
       where m.tutorial_id=slug and m.path=block_path and m.source_revision=${sourceRev}
         and m.source_block=op->'source' and m.canonical_block=op->'canonical')
    then raise exception 'Staged exact legacy overlay differs at %',block_path;end if;
 end loop;
 if study_private.tutorial_reader_legacy_body(slug,target) is distinct from prior.body
 then raise exception 'Legacy projection no longer reproduces complete reviewed source: %',slug;end if;`}
 insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body)
 values(slug,null,prior.revision+1,prior.body,target);
end;
$dual_batch$;
commit;
`;
}

export const recordedDualReaderPlanPath='../audit/tutorial-dual-reader/dual-reader-review.json.gz';
export const recordedDualReaderPlanSha256='99651fb4a480bb9f23b05b8af53a7cf3997482a73d96c0767376cd87208a005a';
export function loadRecordedDualReaderPlan(){
 const compressed=reviewFile(recordedDualReaderPlanPath);
 if(hashBytes(compressed)!==recordedDualReaderPlanSha256)throw Error('Recorded dual-reader plan bytes differ from reviewed artifact.');
 const manifest=JSON.parse(gunzipSync(compressed));
 const inventory=JSON.parse(reviewFile('../audit/tutorial-reader-compatibility/inventory.json'));
 const tables=reviewFile('../audit/tutorial-visual-inventory/public-review.json.gz');
 const boards=reviewFile('../audit/tutorial-visual-inventory/artboard-review.json.gz');
 const safe=reviewFile('../audit/tutorial-reader-compatibility/legacy-safe-artboard.json');
 if(manifest.mode!=='dual-reader-review-only'||manifest.format!==1||!isDeepStrictEqual(manifest.counts,knownDualReaderCounts)||
   manifest.snapshotSha256!==inventory.snapshot?.sourceSha256||
   !isDeepStrictEqual(manifest.sourceArtifacts,{semanticSha256:hashBytes(tables),artboardSha256:hashBytes(boards),excludedExactSafeSha256:hashBytes(safe)})||
   !Array.isArray(manifest.plans)||manifest.plans.length!==knownDualReaderCounts.lessons)
  throw Error('Recorded dual-reader manifest identity differs.');
 const expected=new Map();
 for(const review of [JSON.parse(gunzipSync(tables)),JSON.parse(gunzipSync(boards))])
  for(const plan of review.plans)for(const item of plan.positions){
   const p=checkedPosition(item);
   if(p.classification.status==='legacy-safe-candidate')continue;
   const key=plan.id+'/'+positionPath(p.path);
   if(expected.has(key))throw Error('Tracked review overlap: '+key);
   expected.set(key,{plan,p});
  }
 const seen=new Set();
 for(const plan of manifest.plans){
  validateBatchPlan(plan);
  if(seen.has(plan.id))throw Error('Duplicate recorded dual-reader lesson.');
  seen.add(plan.id);
  for(const item of plan.positions){
   const key=plan.id+'/'+positionPath(item.path),want=expected.get(key);
   if(!want||plan.revision!==want.plan.revision||plan.beforeSha256!==want.plan.beforeSha256||
     (want.plan.beforePgSha256!==undefined&&plan.beforePgSha256!==want.plan.beforePgSha256)||
     !isDeepStrictEqual(checkedPosition(item),want.p))
    throw Error('Recorded dual-reader reviewed position differs: '+key);
   expected.delete(key);
  }
 }
 if(expected.size)throw Error('Recorded dual-reader manifest omits reviewed positions.');
 return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2);
 if(args[0]==='--prepare'&&args.length===2){
  const db=new PGlite();
  try{
   const result=await prepareTrackedDualReaderPlan(readFileSync(args[1]),db);
   process.stdout.write(JSON.stringify(result)+'\n');
  }finally{await db.close();}
 }else if(args[0]==='--list'&&args.length===1){
  for(const plan of loadRecordedDualReaderPlan().plans)
   console.log(plan.id,plan.revision,plan.positions.length,'dual-reader-review-only');
 }else if(args[0]==='--emit'&&args.length===3){
  const [,id,direction]=args;
  if(direction==='apply')throw Error('FRESH_OWNER_RECEIPT_REQUIRED: historical forward CLI is review-only; use tutorial-dual-reader-rollout.mjs.');
  process.stdout.write(dualReaderLessonBatch(loadRecordedDualReaderPlan().plans.find(p=>p.id===id),direction));
 }else throw Error('Choose --prepare <recorded-public-snapshot>, --list, or --emit <lesson-id> <apply|rollback>. This tool never executes SQL.');
}
