// Guard each localized diagram against its exact original block and lesson
// revision. This tool writes SQL to a local file; it never contacts production.
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
export async function buildNativeGridWave(input,validatorSeal){
 if(!Array.isArray(input)||!input.length||input.length>76||!/^[a-f0-9]{32}$/.test(validatorSeal))throw Error('Invalid publication scope');
 const plan=input.map(r=>({id:r.id,revision:r.expected_revision,hash:r.old_body_md5,
  ops:r.ops.map(x=>({path:x.path,old:x.old,new:x.new}))}));
 const targetIds=new Set();
 for(const t of plan){
  if(t.id==='mongolia'||!/^[a-z0-9-]+$/.test(t.id)||targetIds.has(t.id)||!Number.isInteger(t.revision)||t.revision<1||!/^[a-f0-9]{32}$/.test(t.hash)||!t.ops.length)throw Error('Invalid target '+t.id);
  targetIds.add(t.id);const paths=new Set();
  for(const {path,old,new:n} of t.ops){
   const index=path?.length===6?2:0;
   if(!Array.isArray(path)||![4,6].includes(path.length)||(index===2&&(path[0]!=='translations'||path[1]!=='en'))||
      path[index]!=='sections'||path[index+2]!=='blocks'||![path[index+1],path[index+3]].every(k=>/^(0|[1-9]\d?)$/.test(k))||
      paths.has(path.join(','))||old?.type!=='diagram'||!['array','dp'].includes(old.kind)||
      n?.type!=='diagram'||n.kind!=='graph'||n.shapesOnly!==true||n.lessonGrid?.kind!==old.kind||
      n.lessonGrid?.version!==1||n.shapes?.length!==1||n.shapes[0].type!=='table'||
      JSON.stringify(n.shapes[0].rows)!==JSON.stringify(old.rows)||n.caption!==old.caption)throw Error('Incompatible/duplicate diagram '+t.id+':'+path.join('/'));
   paths.add(path.join(','));
  }
 }
 const payload=JSON.stringify(plan);
 if(payload.includes('$grid_wave$'))throw Error('Unsafe document literal');
 const count=plan.reduce((n,t)=>n+t.ops.length,0);
 const db=new PGlite();let seal;
 try{seal=(await db.query('select md5($1::jsonb::text) as seal',[payload])).rows[0].seal;}
 finally{await db.close();}
 return `-- Replace verified, source-identical legacy figure blocks in place. No adjacent copies.
-- A lesson with any active draft is never modified. No private drafts or problem rows change.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.tutorial_catalog,public.tutorial_changes in share row exclusive mode;
lock table public.tutorial_drafts in share mode;
do $migration$
declare
 payload jsonb := $grid_wave$${payload}$grid_wave$::jsonb;
 targets jsonb:='{}'; t jsonb; op jsonb; old public.tutorial_catalog%rowtype; target jsonb;
 p text[]; expected_blocks integer:=0; hid bigint;
 changed text[]:='{}'; added_hist bigint[]:='{}';
 old_rows text; old_history text; drafts text; previousCount bigint; previousHistory bigint;
begin
 if auth.uid() is not null or not pg_has_role(current_user,(select relowner from pg_class where oid='public.tutorial_catalog'::regclass),'USAGE') then
  raise exception 'Native grid wave requires existing unimpersonated owner';
 end if;
 if md5(pg_get_functiondef('public.validate_tutorial_publication(text,jsonb)'::regprocedure)) is distinct from '75ad9bcd99bfdb63a0fb533b5e9468f7'
  or md5(pg_get_functiondef('public.validate_tutorial_extended_block(jsonb)'::regprocedure)) is distinct from '${validatorSeal}'
  or (select array_agg(tgname::text order by tgname) from pg_trigger where tgrelid='public.tutorial_catalog'::regclass and not tgisinternal) is distinct from
  array['tutorial_deleted_catalog_guard','tutorial_media_catalog_refs','tutorial_media_check','tutorial_publication_check']
  or (select array_agg(tgname::text order by tgname) from pg_trigger where tgrelid='public.tutorial_changes'::regclass and not tgisinternal) is distinct from array['tutorial_media_history_refs']
 then raise exception 'Native grid wave publication contract differs';end if;
 if md5(payload::text) is distinct from '${seal}' or jsonb_array_length(payload)<>${plan.length} then raise exception 'Native grid review scope differs';end if;
 select count(*),md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by id),'')) into previousCount,old_rows from public.tutorial_catalog x
   where not exists(select 1 from jsonb_array_elements(payload) item where item->>'id'=x.id);
 select count(*),md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by change_id),'')) into previousHistory,old_history from public.tutorial_changes x;
 select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by tutorial_id,editor_id),'')) into drafts from public.tutorial_drafts x;
 for t in select value from jsonb_array_elements(payload) loop
  select * into strict old from public.tutorial_catalog where id=t->>'id' for update;
  if old.id='mongolia' or not old.published or old.revision<>(t->>'revision')::int
     or md5(old.body::text) is distinct from t->>'hash'
     or exists(select 1 from public.tutorial_drafts d where d.tutorial_id=old.id) then
    raise exception 'Native grid lesson or draft changed: %',old.id;
  end if;
  target:=old.body;
  for op in select value from jsonb_array_elements(t->'ops') loop
   p:=array(select jsonb_array_elements_text(op->'path'));
   if target#>p is distinct from op->'old' then raise exception 'Native grid exact block changed: %/%',old.id,p;end if;
   target:=jsonb_set(target,p,op->'new',false);
   if target#>p is distinct from op->'new' then raise exception 'Native grid block could not be replaced: %/%',old.id,p;end if;
   expected_blocks:=expected_blocks+1;
  end loop;
  perform public.validate_tutorial_publication(old.id,target);
  targets:=jsonb_set(targets,array[old.id],target,true);
 end loop;
 if expected_blocks<>${count} then raise exception 'Unexpected reviewed figure count';end if;
 for t in select value from jsonb_array_elements(payload) loop
  select * into strict old from public.tutorial_catalog where id=t->>'id';
  target:=targets->old.id;
  update public.tutorial_catalog set body=target,revision=old.revision+1,updated_at=now()
   where id=old.id and body=old.body and revision=old.revision and published;
  if not found then raise exception 'Native grid concurrent change: %',old.id;end if;
  insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body)
   values(old.id,null,old.revision+1,old.body,target) returning change_id into hid;
  changed:=array_append(changed,old.id);added_hist:=array_append(added_hist,hid);
 end loop;
 if cardinality(changed)<>${plan.length} or (select count(*) from public.tutorial_catalog)<>previousCount+${plan.length}
  or (select count(*) from public.tutorial_changes)<>previousHistory+${plan.length}
  or (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by id),'')) from public.tutorial_catalog x where id<>all(changed)) is distinct from old_rows
  or (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by change_id),'')) from public.tutorial_changes x where change_id<>all(added_hist)) is distinct from old_history
  or (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by tutorial_id,editor_id),'')) from public.tutorial_drafts x) is distinct from drafts
 then raise exception 'Native grid unrelated rows changed';end if;
end
$migration$;
commit;
`;
}
if(process.argv.length===5&&process.argv[1].endsWith('/tutorial_native_grid_job.mjs')){
 fs.writeFileSync(process.argv[3],await buildNativeGridWave(JSON.parse(fs.readFileSync(process.argv[2],'utf8')),process.argv[4]));
}
