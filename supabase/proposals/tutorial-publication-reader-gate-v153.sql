-- REVIEW ONLY. Defer newly exposed v151-only public visuals until legacy
-- reader compatibility is reviewed. No content writes and no grant/RLS changes.
-- This replaces only the existing tutorial_catalog publication trigger function.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483161);
-- Prevent a catalog publication from interleaving with the trigger replacement.
lock table public.tutorial_catalog in share row exclusive mode;
do $baseline$
declare
 expected record; target oid;
 catalog oid:='public.tutorial_catalog'::regclass;
 checker oid:='public.check_tutorial_publication()'::regprocedure;
begin
 if auth.uid() is not null then raise exception 'Run as the unimpersonated catalog owner.';end if;
 if not exists(select 1 from pg_catalog.pg_class c where c.oid=catalog
     and c.relkind='r' and c.relowner::regrole::text='postgres'
     and pg_catalog.pg_has_role(current_user,c.relowner,'USAGE')
     and c.relrowsecurity and not c.relforcerowsecurity
     and c.relacl::text='{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}')
   or exists(select 1 from pg_catalog.pg_policy where polrelid=catalog) then
  raise exception 'v153 publication catalog authority differs.';
 end if;
 if not exists(select 1 from pg_catalog.pg_trigger t where t.tgrelid=catalog
     and t.tgname='tutorial_publication_check' and t.tgfoid=checker
     and t.tgtype=23 and t.tgenabled='O' and not t.tgisinternal
     and t.tgnargs=0 and t.tgqual is null and t.tgattr::text='')
   or exists(select 1 from pg_catalog.pg_trigger t where t.tgfoid=checker
     and (t.tgrelid<>catalog or t.tgname<>'tutorial_publication_check')) then
  raise exception 'v153 tutorial publication trigger identity differs.';
 end if;
 for expected in select * from (values
  ('public.check_tutorial_publication()','72bab7959d632cf4ae60227d7d532ebe','{postgres=X/postgres,service_role=X/postgres}','v',true),
  ('public.validate_tutorial_extended_block(jsonb)','d722b002ca3f3778487239124208bf72','{postgres=X/postgres,service_role=X/postgres}','i',false),
  ('public.validate_tutorial_body(text,jsonb)','ace0c5da540dc4d21c34718ddbaa766e','{postgres=X/postgres,service_role=X/postgres}','i',false),
  ('public.validate_tutorial_publication(text,jsonb)','75ad9bcd99bfdb63a0fb533b5e9468f7','{postgres=X/postgres,service_role=X/postgres}','v',true),
  ('study_private.graph_v152_fields(jsonb)','056f15f0d649f5d4105f18236422fc83','{postgres=X/postgres}','i',false),
  ('public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)','33b4cfd352e5ae14be1f9428b8a09783','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.get_my_studio_graph(uuid)','c63ab7af9a227f352110010cda8ca03d','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}','s',true)
 ) x(signature,definition_md5,acl,volatility,definer) loop
  target:=pg_catalog.to_regprocedure(expected.signature);
  if target is null or not exists(select 1 from pg_catalog.pg_proc p where p.oid=target
      and p.proowner::regrole::text='postgres' and p.proacl::text=expected.acl
      and p.provolatile::text=expected.volatility and p.prosecdef=expected.definer
      and p.proconfig=array['search_path=""'])
     or pg_catalog.md5(pg_catalog.pg_get_functiondef(target)) is distinct from expected.definition_md5 then
   raise exception 'v153 publication baseline differs: %',expected.signature;
  end if;
 end loop;
end;
$baseline$;

CREATE OR REPLACE FUNCTION public.check_tutorial_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare protected_count bigint; placed_count bigint; changed boolean;
begin
 if new.published then
  -- Preserve the existing publication validation and advisory serialization.
  perform public.validate_tutorial_publication(new.id,new.body);
  if study_private.graph_v152_fields(new.body) then
   -- No new public incompatible blocks, including a hidden-to-public restore.
   if tg_op='INSERT' then
    raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
   elsif old.published is distinct from true then
    raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
   elsif new.body is distinct from old.body then
    -- For a previously exposed lesson, allow a protected block only if its
    -- exact JSON remains at its exact edition/section/block path. This allows
    -- unrelated metadata/prose updates and removal/rollback at stable paths,
    -- without allowing a newly placed, reshaped or re-associated visual.
    with editions(path) as (
     select array['sections']::text[]
     union all
     select array['translations',e.key,'sections']::text[]
      from jsonb_each(case when jsonb_typeof(new.body->'translations')='object'
       then new.body->'translations' else '{}'::jsonb end) e(key,value)
    ), placed(path,block) as (
     select e.path||array[(s.i-1)::text,'blocks',(b.i-1)::text],b.block
      from editions e
      cross join lateral jsonb_array_elements(case when jsonb_typeof(new.body#>e.path)='array'
       then new.body#>e.path else '[]'::jsonb end) with ordinality s(section,i)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(s.section->'blocks')='array'
       then s.section->'blocks' else '[]'::jsonb end) with ordinality b(block,i)
      where b.block->>'type'='diagram' and b.block->>'kind' in ('graph','tree')
       and study_private.graph_v152_fields(b.block)
    )
    select count(*),coalesce(bool_or((old.body#>p.path) is distinct from p.block),false)
     into placed_count,changed from placed p;
    -- The writer predicate uses lax JSON paths. If a malformed/unexpected
    -- edition structure is detectable there but cannot be mapped to precise
    -- array positions, fail closed instead of treating it as unchanged.
    select count(*) into protected_count from (
     select new.body as block
     union all select * from jsonb_path_query(new.body,'$.sections[*].blocks[*]')
     union all select * from jsonb_path_query(new.body,'$.translations.*.sections[*].blocks[*]')
    ) candidates where block->>'type'='diagram' and block->>'kind' in ('graph','tree')
       and study_private.graph_v152_fields(block);
    if changed or protected_count=0 or placed_count<>protected_count then
     raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
    end if;
   end if;
  end if;
 end if;
 return new;
end;
$function$;

-- Final checks preserve the trigger's security attributes and exact validator
-- fingerprints and the exact locally verified gate definition.
do $post$
declare checker oid:='public.check_tutorial_publication()'::regprocedure;
begin
 if not exists(select 1 from pg_catalog.pg_proc p where p.oid=checker
      and p.proowner::regrole::text='postgres' and p.proacl::text='{postgres=X/postgres,service_role=X/postgres}'
      and p.prosecdef and p.provolatile='v' and p.proconfig=array['search_path=""'])
   or pg_catalog.md5(pg_catalog.pg_get_functiondef(checker))<>'c40ae4109d80e12950ec2f1e70c8fbb8'
   or pg_catalog.md5(pg_catalog.pg_get_functiondef('study_private.graph_v152_fields(jsonb)'::regprocedure))<>'056f15f0d649f5d4105f18236422fc83'
   or pg_catalog.md5(pg_catalog.pg_get_functiondef('public.validate_tutorial_extended_block(jsonb)'::regprocedure))<>'d722b002ca3f3778487239124208bf72'
   or pg_catalog.md5(pg_catalog.pg_get_functiondef('public.validate_tutorial_body(text,jsonb)'::regprocedure))<>'ace0c5da540dc4d21c34718ddbaa766e'
   or pg_catalog.md5(pg_catalog.pg_get_functiondef('public.validate_tutorial_publication(text,jsonb)'::regprocedure))<>'75ad9bcd99bfdb63a0fb533b5e9468f7' then
  raise exception 'v153 publication postcondition differs.';
 end if;
end;
$post$;
commit;
