// Build monotonic, optimistic tutorial practice updates from reviewed additions.
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
export async function buildPracticeExpansion(plan){
 if(!Array.isArray(plan)||plan.length<1||plan.length>76)throw Error('Expected bounded tutorial plan');
 const ids=new Set();
 for(const t of plan){
  if(!/^[a-z0-9-]{1,80}$/.test(t.id)||t.id==='mongolia'||ids.has(t.id)||!Number.isInteger(t.revision)||t.revision<1||!/^[a-f0-9]{32}$/.test(t.hash)||
     typeof t.native!=='boolean'||!Array.isArray(t.base?.practice)||!Array.isArray(t.base?.variants)||!Array.isArray(t.add)||!t.add.length||t.add.length+t.base.practice.length>30)
   throw Error('Invalid reviewed tutorial row '+t.id);
  ids.add(t.id);
  const keys=new Set(t.base.practice.map(p=>p.key));
  for(const p of t.add){
   if(!/^(?:[0-9]+|[a-z]+\|[^|]+)$/.test(p.key)||keys.has(p.key)||p.priority!==false||
     !['Warm-up','Standard','Observation','Application','Challenge','Olympiad extension'].includes(p.stage))throw Error('Invalid supplemental task '+p.key);
   keys.add(p.key);
  }
 }
 const payload=JSON.stringify(plan);
 if(payload.includes('$practice_reviewed$'))throw Error('Unsafe SQL literal boundary');
 const db=new PGlite();let seal;
 try{seal=(await db.query('select md5($1::jsonb::text) as seal',[payload])).rows[0].seal;}
 finally{await db.close();}
 return `-- Reviewed topic-specific supplemental practice only. Existing priorities and body fields retained.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.tutorial_catalog,public.tutorial_changes in share row exclusive mode;
lock table public.tutorial_drafts in share mode;
do $practice$
declare
 payload jsonb := $practice_reviewed$${payload}$practice_reviewed$::jsonb;
 t jsonb; old public.tutorial_catalog%rowtype; target jsonb; relation jsonb; pick jsonb;
 changed text[] := '{}'; cuts bigint[] := '{}'; hid bigint;
 old_rows text; old_history text; old_drafts text; n bigint; histories bigint;
begin
 if auth.uid() is not null or not pg_has_role(current_user,(select relowner from pg_class where oid='public.tutorial_catalog'::regclass),'USAGE') then
  raise exception 'Unimpersonated tutorial owner required';end if;
 if md5(pg_get_functiondef('public.validate_tutorial_publication(text,jsonb)'::regprocedure)) is distinct from '75ad9bcd99bfdb63a0fb533b5e9468f7'
 or (select array_agg(tgname::text order by tgname) from pg_trigger where tgrelid='public.tutorial_catalog'::regclass and not tgisinternal) is distinct from
 array['tutorial_deleted_catalog_guard','tutorial_media_catalog_refs','tutorial_media_check','tutorial_publication_check']
 or (select array_agg(tgname::text order by tgname) from pg_trigger where tgrelid='public.tutorial_changes'::regclass and not tgisinternal) is distinct from array['tutorial_media_history_refs']
 then raise exception 'Tutorial publication contract differs';end if;
 if md5(payload::text) is distinct from '${seal}' or jsonb_array_length(payload)<>${plan.length}
 or (select count(distinct v->>'id') from jsonb_array_elements(payload) v)<>${plan.length}
 then raise exception 'Reviewed additions differ';end if;
 select count(*),md5(coalesce(jsonb_agg(to_jsonb(x) order by id)::text,'[]')) into n,old_rows from public.tutorial_catalog x
   where not exists(select 1 from jsonb_array_elements(payload) item where item->>'id'=x.id);
 select count(*),md5(coalesce(jsonb_agg(to_jsonb(x) order by change_id)::text,'[]')) into histories,old_history from public.tutorial_changes x;
 select md5(coalesce(jsonb_agg(to_jsonb(x) order by tutorial_id,editor_id)::text,'[]')) into old_drafts from public.tutorial_drafts x;
 -- Validate all selected documents and added refs before the first change.
 for t in select value from jsonb_array_elements(payload) loop
  select * into strict old from public.tutorial_catalog where id=t->>'id' for update;
  if old.id='mongolia' or not old.published or old.revision is distinct from (t->>'revision')::int
   or md5(old.body::text) is distinct from t->>'hash' or (old.body?'learningRelations') is distinct from (t->>'native')::boolean
   or ((t->>'native')::boolean and old.body->'learningRelations' is distinct from t->'base')
   or exists(select 1 from public.tutorial_drafts x where x.tutorial_id=old.id) then raise exception 'Tutorial row/draft drift: %',old.id;end if;
  for pick in select value from jsonb_array_elements(t->'add') loop
   if pick->'priority' is distinct from 'false'::jsonb then raise exception 'Additions must remain supplemental';end if;
  end loop;
  relation:=jsonb_set(t->'base','{practice}',(t->'base'->'practice')||(t->'add'));
  target:=old.body||jsonb_build_object('learningRelations',relation);
  perform public.validate_tutorial_publication(old.id,target);
 end loop;
 for t in select value from jsonb_array_elements(payload) loop
  select * into strict old from public.tutorial_catalog where id=t->>'id';
  relation:=jsonb_set(t->'base','{practice}',(t->'base'->'practice')||(t->'add'));
  target:=old.body||jsonb_build_object('learningRelations',relation);
  update public.tutorial_catalog set body=target,revision=old.revision+1,updated_at=now()
   where id=old.id and body=old.body and revision=old.revision and published;
  if not found then raise exception 'Concurrent tutorial update: %',old.id;end if;
  insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body)
   values(old.id,null,old.revision+1,old.body,target) returning change_id into hid;
  changed:=array_append(changed,old.id);cuts:=array_append(cuts,hid);
 end loop;
 if cardinality(changed)<>${plan.length} or (select count(*) from public.tutorial_catalog)<>n+${plan.length}
  or (select count(*) from public.tutorial_changes)<>histories+${plan.length}
  or (select md5(coalesce(jsonb_agg(to_jsonb(x) order by id)::text,'[]')) from public.tutorial_catalog x where id<>all(changed)) is distinct from old_rows
  or (select md5(coalesce(jsonb_agg(to_jsonb(x) order by change_id)::text,'[]')) from public.tutorial_changes x where change_id<>all(cuts)) is distinct from old_history
  or (select md5(coalesce(jsonb_agg(to_jsonb(x) order by tutorial_id,editor_id)::text,'[]')) from public.tutorial_drafts x) is distinct from old_drafts
  then raise exception 'Unexpected unrelated tutorial or history change';end if;
end
$practice$;
commit;
`;
}
if(process.argv.length===4&&process.argv[1].endsWith('/tutorial_practice_expansion_job.mjs')){
 fs.writeFileSync(process.argv[3],await buildPracticeExpansion(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))));
}
