// Emit one reviewed lesson transaction (or its inverse). This command has no
// database connection and never submits the resulting SQL.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {planGraphHeight} from '../graph-height.js';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {classifyArtboardReaderCompatibility} from './tutorial-artboard-compatibility.mjs';

export const protectedIds=new Set(['sorting','segment-tree','complexity','binary-search','monotonic-stack']);
export async function pgBodyHash(db,body){
 const {rows}=await db.query("select encode(sha256(convert_to($1::jsonb::text,'UTF8')),'hex') as hash",[body]);
 return rows[0].hash;
}

// v150 remains a supported *already-loaded* reader. A writer capability is not
// a reader capability. Unknown transformations and new incompatible visuals
// cannot be automatically published; inverse scripts remain available.
export function classifyVisualConversion(before,after){
 if(before?.type==='table'&&after?.lessonGrid?.kind==='table'){
  if(!isDeepStrictEqual(asSemanticTable(before),after))return {status:'invalid',reasonCode:'table-source-or-projection-mismatch'};
  return {status:'deferred',reasonCode:'legacy-reader-semantic-table'};
 }
 if(before?.type==='diagram'&&after?.type==='diagram'){
  const mapped=planGraphHeight(before);
  if(!['exact','padded'].includes(mapped.kind)||!isDeepStrictEqual(mapped.document,after))
   return {status:'invalid',reasonCode:'artboard-source-or-mapping-mismatch'};
  return classifyArtboardReaderCompatibility(before,after);
 }
 return {status:'invalid',reasonCode:'unknown-visual-conversion'};
}

export function lessonBatch(plan,direction){
 if(!['apply','rollback'].includes(direction))throw Error('Choose apply or rollback.');
 if(!plan||!/^[-a-z0-9]+$/.test(plan.id)||protectedIds.has(plan.id)||!Number.isSafeInteger(plan.revision)||plan.revision<1||
   ![plan.beforePgSha256,plan.afterPgSha256].every(v=>/^[a-f0-9]{64}$/.test(v))||!plan.positions?.length)
   throw Error('Missing, protected or invalid lesson plan.');
 const undo=direction==='rollback',unique=new Set();
 const ops=plan.positions.map(({path,before,after})=>{
   if(!(path?.length===4||path?.length===6&&path[0]==='translations'&&path[1]==='en')||
      path.at(-4)!=='sections'||path.at(-2)!=='blocks'||![path.at(-3),path.at(-1)].every(v=>Number.isInteger(v)&&v>=0&&v<100)||
      unique.has(path.join('/')))
     throw Error('Invalid or duplicate visual position.');
   unique.add(path.join('/'));
   const classification=classifyVisualConversion(before,after);
   if(classification.status==='invalid')throw Error('Invalid visual conversion: '+classification.reasonCode);
   if(!undo&&classification.status!=='legacy-safe-candidate')
     throw Error('READER_COMPATIBILITY_DEFERRED: '+classification.reasonCode+' at '+plan.id+'/'+path.join('/'));
   return {path,kind:before.type==='table'?'semantic-table':'exact-artboard',old:undo?after:before,new:undo?before:after};
 });
 const literal=JSON.stringify(ops);
 if(literal.includes('$table_ops$')||literal.includes('$batch$'))throw Error('Unsupported SQL literal delimiter in document.');
 const previous=undo?plan.afterPgSha256:plan.beforePgSha256,next=undo?plan.beforePgSha256:plan.afterPgSha256;
 const revision=plan.revision+(undo?1:0),artboard=ops.some(op=>op.kind==='exact-artboard');
 const extendedHashes=artboard?"'d722b002ca3f3778487239124208bf72'":
  "'d5ca83a89e49cbf84187dc2a3ea19ea3','d722b002ca3f3778487239124208bf72'";
 return `-- ${direction} · ${plan.id} · ${ops.length} reviewed visual position(s)
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.tutorial_catalog,public.tutorial_changes in share row exclusive mode;
lock table public.tutorial_drafts in share mode;
do $batch$
declare
 slug constant text := '${plan.id}';
 ops constant jsonb := $table_ops$${literal}$table_ops$::jsonb;
 old public.tutorial_catalog%rowtype;
 target jsonb; op jsonb; path text[];
begin
 if auth.uid() is not null or not pg_has_role(current_user,(select relowner from pg_class where oid='public.tutorial_catalog'::regclass),'USAGE') then
  raise exception 'Run as the unimpersonated catalog owner.';
 end if;
 if slug in ('sorting','segment-tree','complexity','binary-search','monotonic-stack') then
  raise exception 'Protected lesson.';
 end if;
 if md5(pg_get_functiondef('public.validate_tutorial_extended_block(jsonb)'::regprocedure)) not in
    (${extendedHashes}) or
    md5(pg_get_functiondef('public.validate_tutorial_publication(text,jsonb)'::regprocedure))<>'75ad9bcd99bfdb63a0fb533b5e9468f7' then
  raise exception 'Reviewed publication validators required.';
 end if;
 select * into strict old from public.tutorial_catalog where id=slug for update;
 if not old.published or old.revision<>${revision} or
    encode(sha256(convert_to(old.body::text,'UTF8')),'hex')<>'${previous}' then
  raise exception 'Published lesson or revision differs: %',slug;
 end if;
 if exists(select 1 from public.tutorial_drafts where tutorial_id=slug) then
  raise exception 'Lesson has an active draft: %',slug;
 end if;
 target:=old.body;
 for op in select value from jsonb_array_elements(ops) loop
  path:=array(select jsonb_array_elements_text(op->'path'));
  if target#>path is distinct from op->'old' then raise exception 'Source differs at %',path;end if;
  ${undo?'':`-- Defense in depth: the only forward mapping allowed while v150
  -- is served/cached is a byte-equivalent authored frame plus its exact
  -- integer 100..1000 height metadata. No change to objects or styles.
  if op->>'kind' is distinct from 'exact-artboard'
     or op#>>'{old,type}' is distinct from 'diagram'
     or op#>>'{old,kind}' not in ('graph','tree')
     or jsonb_typeof(op#>'{old,artboard}') is distinct from 'object'
     or (op#>'{old,artboard}') ? 'heightUnits'
     or (op->'old') ?| array['layers','lessonGrid','segmentTree','shapes','connectors','groups','layerOrder','shapesOnly']
     or exists(select 1 from jsonb_array_elements(op#>'{old,nodes}') as n(node) where node ? 'fixed')
     or (op->'old')-'artboard' is distinct from (op->'new')-'artboard'
     or op#>'{old,artboard}' is distinct from (op#>'{new,artboard}')-'heightUnits'
     or jsonb_typeof(op#>'{new,artboard,heightUnits}') is distinct from 'number'
     or (op#>>'{new,artboard,heightUnits}')::numeric not between 100 and 1000
     or mod((op#>>'{new,artboard,heightUnits}')::numeric,1)<>0
     or (op#>>'{old,artboard,width}')::numeric*(op#>>'{new,artboard,heightUnits}')::numeric
       is distinct from 100*(op#>>'{old,artboard,height}')::numeric
  then raise exception 'READER_COMPATIBILITY_DEFERRED: unsupported forward visual mapping at %',path;end if;`}
  target:=jsonb_set(target,path,op->'new',false);
 end loop;
 if encode(sha256(convert_to(target::text,'UTF8')),'hex')<>'${next}' then
  raise exception 'Assembled target differs: %',slug;
 end if;
 perform public.validate_tutorial_publication(slug,target);
 update public.tutorial_catalog set body=target,revision=old.revision+1,updated_at=now()
  where id=slug and revision=old.revision and body=old.body and published;
 if not found then raise exception 'Concurrent lesson change.';end if;
 insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body)
 values(slug,null,old.revision+1,old.body,target);
end;
$batch$;
commit;
`;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const review=JSON.parse(gunzipSync(readFileSync(new URL('../audit/tutorial-visual-inventory/public-review.json.gz',import.meta.url))));
 const [id,direction,operation]=process.argv.slice(2);
 if(id==='--list')for(const p of review.plans)console.log(p.id,p.revision,p.positions.length,'DEFERRED: legacy reader semantic table');
 else if(id==='--artboard'||id==='--list-artboard'){
  const safe=JSON.parse(readFileSync(new URL('../audit/tutorial-reader-compatibility/legacy-safe-artboard.json',import.meta.url)));
  if(id==='--list-artboard')for(const p of safe.plans)console.log(p.id,p.revision,p.positions.length,'legacy-safe-review-only');
  else process.stdout.write(lessonBatch(safe.plans.find(p=>p.id===direction),operation));
 }else process.stdout.write(lessonBatch(review.plans.find(p=>p.id===id),direction));
}
