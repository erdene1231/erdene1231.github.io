begin;

-- REVIEW ONLY. Defer newly exposed v151-only public visuals until legacy
-- reader compatibility is reviewed. No content writes and no grant/RLS changes.
-- This replaces only the existing tutorial_catalog publication trigger function.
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

-- REVIEW ONLY: exact-path public reader compatibility; no catalog/draft rewrites.
-- Apply atomically with tutorial-reader-publication-v154.sql after local review.
-- Existing published incompatible content needs separately verified source proof;
-- this empty-overlay installation deliberately fails before exposing such content.
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.tutorial_catalog in share row exclusive mode;
do $baseline$
declare expected record; target oid; catalog oid:='public.tutorial_catalog'::regclass;
begin
 if auth.uid() is not null then raise exception 'Run as the unimpersonated catalog owner.';end if;
 if not exists(select 1 from pg_catalog.pg_class c where c.oid=catalog and c.relkind='r'
     and c.relowner::regrole::text='postgres' and pg_catalog.pg_has_role(current_user,c.relowner,'USAGE')
     and c.relrowsecurity and not c.relforcerowsecurity
     and c.relacl::text='{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}')
   or exists(select 1 from pg_catalog.pg_policy where polrelid=catalog)
   or not exists(select 1 from pg_catalog.pg_namespace n where n.nspname='study_private' and n.nspowner::regrole::text='postgres') then
  raise exception 'v154 reader catalog or private schema authority differs.';
 end if;
 if pg_catalog.to_regclass('study_private.tutorial_reader_legacy_blocks') is not null
    or pg_catalog.to_regprocedure('study_private.tutorial_reader_legacy_body(text,jsonb)') is not null
    or pg_catalog.to_regprocedure('study_private.tutorial_reader_is_canonical()') is not null
    or pg_catalog.to_regprocedure('study_private.tutorial_reader_cache_headers()') is not null then
  raise exception 'v154 reader overlay already exists; re-audit.';
 end if;
 for expected in select * from (values
  ('public.get_tutorials()','02ec6f7e5cdebf27bab9565819a3b918','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true),
  ('public.get_published_tutorial(text)','c88840f0cb1793892af5218ef7297112','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true),
  ('public.check_tutorial_publication()','c40ae4109d80e12950ec2f1e70c8fbb8','{postgres=X/postgres,service_role=X/postgres}','v',true),
  ('public.validate_tutorial_extended_block(jsonb)','d722b002ca3f3778487239124208bf72','{postgres=X/postgres,service_role=X/postgres}','i',false),
  ('public.validate_tutorial_body(text,jsonb)','ace0c5da540dc4d21c34718ddbaa766e','{postgres=X/postgres,service_role=X/postgres}','i',false),
  ('public.validate_tutorial_publication(text,jsonb)','75ad9bcd99bfdb63a0fb533b5e9468f7','{postgres=X/postgres,service_role=X/postgres}','v',true),
  ('study_private.graph_v152_fields(jsonb)','056f15f0d649f5d4105f18236422fc83','{postgres=X/postgres}','i',false)
 ) x(signature,definition_md5,acl,volatility,definer) loop
  target:=pg_catalog.to_regprocedure(expected.signature);
  if target is null or not exists(select 1 from pg_catalog.pg_proc p where p.oid=target
      and p.proowner::regrole::text='postgres' and p.proacl::text=expected.acl
      and p.provolatile::text=expected.volatility and p.prosecdef=expected.definer
      and p.proconfig=array['search_path=""'])
     or pg_catalog.md5(pg_catalog.pg_get_functiondef(target)) is distinct from expected.definition_md5 then
   raise exception 'v154 reader baseline differs: %',expected.signature;
  end if;
 end loop;
 -- No source-proof rows exist yet. Never guess an inverse for already
 -- published advanced content or leak lesson IDs/body details in this error.
 if exists(select 1 from public.tutorial_catalog t where t.published and study_private.graph_v152_fields(t.body)) then
  raise exception 'v154 reader requires reviewed source proof for existing incompatible public content.';
 end if;
end;
$baseline$;

create table study_private.tutorial_reader_legacy_blocks (
 tutorial_id text not null references public.tutorial_catalog(id) on delete cascade,
 path text[] not null,
 source_block jsonb not null,
 canonical_block jsonb not null,
 source_revision integer not null check(source_revision>0),
 primary key(tutorial_id,path),
 -- The reader only supports the two existing authored editions and exact
 -- index positions. Reject aliases, nulls, leading zeroes and nested arrays.
 constraint tutorial_reader_legacy_path check(coalesce(
  array_ndims(path)=1 and array_lower(path,1)=1 and array_position(path,null) is null and (
   (cardinality(path)=4 and path[1]='sections' and path[2]~'^(0|[1-9]|[1-7][0-9])$' and path[3]='blocks' and path[4]~'^(0|[1-9][0-9]?)$')
   or (cardinality(path)=6 and path[1]='translations' and path[2]='en' and path[3]='sections' and path[4]~'^(0|[1-9]|[1-7][0-9])$' and path[5]='blocks' and path[6]~'^(0|[1-9][0-9]?)$')
  ),false)),
 constraint tutorial_reader_legacy_pair check(coalesce(
  jsonb_typeof(source_block)='object' and jsonb_typeof(canonical_block)='object'
  and source_block<>canonical_block and not study_private.graph_v152_fields(source_block)
  and canonical_block->>'type'='diagram' and canonical_block->>'kind' in ('graph','tree')
  and study_private.graph_v152_fields(canonical_block),false))
);
alter table study_private.tutorial_reader_legacy_blocks owner to postgres;
alter table study_private.tutorial_reader_legacy_blocks enable row level security;
revoke all on table study_private.tutorial_reader_legacy_blocks from public,anon,authenticated,service_role;

create function study_private.tutorial_reader_is_canonical() returns boolean
language plpgsql stable security invoker set search_path='' as $function$
declare raw text:=nullif(current_setting('request.headers',true),'');headers json; matches bigint; opted text;
begin
 if raw is null then return false;end if;
 begin
  headers:=raw::json;
  if json_typeof(headers) is distinct from 'object' then return false;end if;
  -- JSON (not JSONB) preserves duplicates, so conflicting/repeated
  -- header names cannot opt in via last-key-wins parsing.
  select count(*),max(case when h.key='x-erdene-tutorial-reader' and json_typeof(h.value)='string'
    then h.value#>>'{}' else null end) into matches,opted
   from json_each(headers) h(key,value) where lower(h.key)='x-erdene-tutorial-reader';
  return matches=1 and opted is not distinct from 'canonical-v1';
 exception when invalid_text_representation or untranslatable_character then return false;
 end;
end;
$function$;
alter function study_private.tutorial_reader_is_canonical() owner to postgres;
revoke all on function study_private.tutorial_reader_is_canonical() from public,anon,authenticated,service_role;

-- PostgREST supplies default Vary: Accept, Prefer, Range. Its response.headers
-- GUC is a transactional JSON array of singleton objects. Preserve unrelated
-- headers (including CORS and repeated values), override only Cache-Control,
-- Vary, and the mode acknowledgment; retain all existing Vary dimensions.
-- The acknowledgment confirms the actual deterministic choice, not the request
-- value, and contains no identity or lesson data.
create function study_private.tutorial_reader_cache_headers() returns void
language plpgsql volatile security invoker set search_path='' as $function$
declare raw text:=nullif(current_setting('response.headers',true),'');headers jsonb:='[]'::jsonb;
 out_headers jsonb:='[]'::jsonb; item jsonb; h record; token text;
 vary_tokens text[]:=array['Accept','Prefer','Range','Origin','x-erdene-tutorial-reader'];vary_all boolean:=false;
begin
 if raw is not null then
  begin headers:=raw::jsonb;
  exception when invalid_text_representation or untranslatable_character then
   raise exception 'TUTORIAL_READER_RESPONSE_HEADERS_INVALID' using errcode='22023';
  end;
 end if;
 if jsonb_typeof(headers) is distinct from 'array' then
  raise exception 'TUTORIAL_READER_RESPONSE_HEADERS_INVALID' using errcode='22023';
 end if;
 for item in select value from jsonb_array_elements(headers) loop
  if jsonb_typeof(item) is distinct from 'object' then
   raise exception 'TUTORIAL_READER_RESPONSE_HEADERS_INVALID' using errcode='22023';
  end if;
  for h in select key,value from jsonb_each(item) loop
   if jsonb_typeof(h.value) is distinct from 'string' then
    raise exception 'TUTORIAL_READER_RESPONSE_HEADERS_INVALID' using errcode='22023';
   end if;
   if lower(h.key) in ('cache-control','x-erdene-tutorial-reader-mode') then continue;
   elsif lower(h.key)='vary' then
    foreach token in array string_to_array(h.value#>>'{}',',') loop
     token:=btrim(token);
     if token='*' then vary_all:=true;
     elsif token<>'' and not exists(select 1 from unnest(vary_tokens) v(value) where lower(v.value)=lower(token)) then
      vary_tokens:=array_append(vary_tokens,token);
     end if;
    end loop;
   else out_headers:=out_headers||jsonb_build_array(jsonb_build_object(h.key,h.value));
   end if;
  end loop;
 end loop;
 perform set_config('response.headers',(out_headers||jsonb_build_array(jsonb_build_object('Cache-Control','no-store'),
  jsonb_build_object('Vary',case when vary_all then '*' else array_to_string(vary_tokens,', ') end),
  jsonb_build_object('X-Erdene-Tutorial-Reader-Mode',case when study_private.tutorial_reader_is_canonical() then 'canonical-v1' else 'legacy' end)))::text,true);
end;
$function$;
alter function study_private.tutorial_reader_cache_headers() owner to postgres;
revoke all on function study_private.tutorial_reader_cache_headers() from public,anon,authenticated,service_role;

create function study_private.tutorial_reader_legacy_body(p_id text,p_body jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $function$
declare result jsonb:=p_body; overlay record;
begin
 -- Source data is used only at its exact current canonical position. Stale
 -- mappings never overwrite ordinary edits or substitute an entire snapshot.
 for overlay in select o.path,o.source_block,o.canonical_block
  from study_private.tutorial_reader_legacy_blocks o where o.tutorial_id=p_id order by o.path loop
  if p_body#>overlay.path is not distinct from overlay.canonical_block then
   result:=jsonb_set(result,overlay.path,overlay.source_block,false);
  end if;
 end loop;
 -- A missing/stale mapping is an exceptional deployment-integrity failure:
 -- fail closed instead of delivering unsupported canonical data to old tabs.
 if study_private.graph_v152_fields(result) then
  raise exception 'TUTORIAL_READER_LEGACY_PROJECTION_REQUIRED' using errcode='22023';
 end if;
 return result;
end;
$function$;
alter function study_private.tutorial_reader_legacy_body(text,jsonb) owner to postgres;
revoke all on function study_private.tutorial_reader_legacy_body(text,jsonb) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.get_tutorials()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare canonical boolean:=study_private.tutorial_reader_is_canonical();result jsonb;
begin
 perform study_private.tutorial_reader_cache_headers();
 select coalesce(jsonb_agg(jsonb_build_object('body',case when canonical then t.body else study_private.tutorial_reader_legacy_body(t.id,t.body) end,'revision',t.revision)
   order by (t.body->>'order')::integer),'[]'::jsonb) into result from public.tutorial_catalog t where t.published;
 return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_published_tutorial(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare canonical boolean:=study_private.tutorial_reader_is_canonical();result jsonb;
begin
 perform study_private.tutorial_reader_cache_headers();
 select jsonb_build_object('body',case when canonical then t.body else study_private.tutorial_reader_legacy_body(t.id,t.body) end,'revision',t.revision,'updatedAt',t.updated_at)
  into result from public.tutorial_catalog t where t.id=p_id and t.published;
 return result;
end;
$function$;

-- Exact locally compiled postimages preserve public signatures, grants,
-- volatility and security settings.
do $post$
declare expected record; target oid; overlay oid:='study_private.tutorial_reader_legacy_blocks'::regclass;
begin
 if not exists(select 1 from pg_catalog.pg_class c where c.oid=overlay and c.relkind='r'
      and c.relowner::regrole::text='postgres' and c.relrowsecurity and not c.relforcerowsecurity
      and c.relacl::text='{postgres=arwdDxtm/postgres}')
     or exists(select 1 from pg_catalog.pg_policy where polrelid=overlay) then
  raise exception 'v154 reader overlay authority differs.';
 end if;
 for expected in select * from (values
  ('public.get_tutorials()','3f4d524cc0cd1f390ee3563eacb0863c','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true),
  ('public.get_published_tutorial(text)','d01e5236cbf483e0a5cda44acdc37c54','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true),
  ('study_private.tutorial_reader_legacy_body(text,jsonb)','5f1166258e3560228b4372b62dda7307','{postgres=X/postgres}','s',false),
  ('study_private.tutorial_reader_is_canonical()','33db1ac7b0f6044084787941e5c55eb1','{postgres=X/postgres}','s',false),
  ('study_private.tutorial_reader_cache_headers()','4b57080af6cba4f759a8dbed1f438b87','{postgres=X/postgres}','v',false)
 ) x(signature,definition_md5,acl,volatility,definer) loop
  target:=pg_catalog.to_regprocedure(expected.signature);
  if target is null or not exists(select 1 from pg_catalog.pg_proc p where p.oid=target
      and p.proowner::regrole::text='postgres' and p.proacl::text=expected.acl
      and p.provolatile::text=expected.volatility and p.prosecdef=expected.definer
      and p.proconfig=array['search_path=""'])
     or pg_catalog.md5(pg_catalog.pg_get_functiondef(target)) is distinct from expected.definition_md5 then
   raise exception 'v154 reader postcondition differs: %',expected.signature;
  end if;
 end loop;
end;
$post$;

-- Component 2 of the reviewed dual-reader proposal. The release builder runs
-- this and the reader/overlay component in one transaction.
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.tutorial_catalog in share row exclusive mode;

do $preflight$
declare c oid:='public.tutorial_catalog'::regclass;
 g oid:='public.check_tutorial_publication()'::regprocedure;
 m oid:='study_private.tutorial_reader_legacy_blocks'::regclass;
begin
 if auth.uid() is not null or not exists(select 1 from pg_class where oid=c
     and relowner='postgres'::regrole and pg_has_role(current_user,relowner,'USAGE')
     and relrowsecurity and not relforcerowsecurity
     and relacl::text='{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}')
    or not exists(select 1 from pg_trigger where tgrelid=c and tgname='tutorial_publication_check'
     and tgfoid=g and tgtype=23 and tgenabled='O' and not tgisinternal and tgnargs=0
     and tgqual is null and tgattr::text='')
    or not exists(select 1 from pg_proc where oid=g and proowner='postgres'::regrole and prosecdef
     and provolatile='v' and proconfig=array['search_path=""'] and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
     and md5(pg_get_functiondef(oid))='c40ae4109d80e12950ec2f1e70c8fbb8')
    or not exists(select 1 from pg_class where oid=m and relowner='postgres'::regrole
     and relrowsecurity and not relforcerowsecurity and relacl::text='{postgres=arwdDxtm/postgres}')
    or exists(select 1 from pg_policy where polrelid in (c,m))
    or not exists(select 1 from pg_constraint where conrelid=m and confrelid=c and contype='f' and confdeltype='c' and convalidated)
    or not exists(select 1 from pg_proc where oid='study_private.tutorial_reader_legacy_body(text,jsonb)'::regprocedure
     and proowner='postgres'::regrole and not prosecdef and provolatile='s' and proconfig=array['search_path=""']
     and proacl::text='{postgres=X/postgres}' and md5(pg_get_functiondef(oid))='5f1166258e3560228b4372b62dda7307')
    or to_regprocedure('study_private.tutorial_reader_conversion_matches(jsonb,jsonb)') is not null
    or to_regprocedure('study_private.stage_tutorial_reader_legacy_block(text,text[],integer,jsonb,jsonb)') is not null then
  raise exception 'v154 publication requires the reviewed v153 trigger and private dual-reader overlay.';
 end if;
end;
$preflight$;

-- Recognize the reviewed native semantic-table representation, or the
-- legacy-aspect conversion. No fallback is synthesized from a canonical graph.
create function study_private.tutorial_reader_conversion_matches(src jsonb,dst jsonb)
returns boolean language plpgsql immutable security invoker set search_path='' as $function$
declare
 board jsonb:=src->'artboard'; item jsonb; shape jsonb; native jsonb; meta jsonb;
 presentation jsonb:='{}'; colors jsonb:='{}'; sizes jsonb:='{}'; header_sizes jsonb:='{}';
 merges jsonb:='[]'; ordered jsonb; node_list jsonb:='[]'; coord text; field text;
 span double precision; y numeric;
 cell text; delim text; split_at integer; end_at integer; literal_part text;
 origin_row integer; origin_col integer; rr integer; cc integer;
begin
 if jsonb_typeof(src) is distinct from 'object' or jsonb_typeof(dst) is distinct from 'object'
    or study_private.graph_v152_fields(src) or not study_private.graph_v152_fields(dst)
    or dst->>'type' is distinct from 'diagram' or dst->>'kind' not in ('graph','tree') then return false; end if;
 if src->>'type'='diagram' and src->>'kind' in ('graph','tree') then
  if jsonb_typeof(board) is distinct from 'object' or board ? 'heightUnits' or src ? 'lessonGrid'
     or jsonb_typeof(board->'width') is distinct from 'number' or jsonb_typeof(board->'height') is distinct from 'number'
     or (board->>'width')::numeric<=0 or (board->>'height')::numeric<=0 then return false; end if;
  span:=100::double precision*(board->>'height')::double precision/(board->>'width')::double precision;
  if dst#>'{artboard,heightUnits}' is distinct from to_jsonb(greatest(50::double precision,span))
     or span>1000 then return false; end if;
  native:=jsonb_set(src,'{artboard,heightUnits}',dst#>'{artboard,heightUnits}');
  if span>=50 then return native=dst; end if;
  -- The reviewed short-aspect boards have positioned vertices, no drawing
  -- shapes or curved edges and no loops whose automatic orientation may flip.
  if coalesce(src->'shapes','[]')<>'[]' or coalesce(src->'connectors','[]')<>'[]'
     or coalesce(src->'groups','[]')<>'[]' or coalesce(src->'layerOrder','[]')<>'[]' or jsonb_path_exists(src,'$.edgeStyles[*].curve')
     or exists(select 1 from jsonb_array_elements(src->'edges') e where e->0=e->1) then return false; end if;
  for item in select value from jsonb_array_elements(src->'nodes') loop
   if jsonb_typeof(item->'y') is distinct from 'number' then return false; end if;
   -- Match planGraphHeight's Math.round(y * (span/50) * 1e6) / 1e6.
   y:=floor((item->>'y')::double precision*(span/50)*1000000+0.5)::numeric/1000000;
   node_list:=node_list||jsonb_build_array(jsonb_set(item,'{y}',to_jsonb(y)));
  end loop;
  return dst=jsonb_set(native,'{nodes}',node_list);
 end if;
 if src->>'type' is distinct from 'table' or src-array['type','key','headers','rows','gridPresentation']<>'{}'
    or jsonb_typeof(src->'headers') is distinct from 'array' or jsonb_typeof(src->'rows') is distinct from 'array'
    or dst#>>'{lessonGrid,kind}' is distinct from 'table' then return false; end if;
 board:=dst->'artboard';shape:=dst#>'{shapes,0}';
 if jsonb_typeof(board) is distinct from 'object' or board-array['width','height']<>'{}'
    or jsonb_typeof(shape) is distinct from 'object' then return false; end if;
 meta:=jsonb_build_object('version',1,'kind','table','frame',jsonb_build_array(board->'width',board->'height',
   shape->'x',shape->'y',shape->'w',shape->'h'));
 if src ? 'gridPresentation' then
  if jsonb_typeof(src->'gridPresentation') is distinct from 'object'
     or (src->'gridPresentation')-array['colors','merges','fontSizes']<>'{}' then return false; end if;
  for field in select jsonb_object_keys(src->'gridPresentation') loop
   if jsonb_typeof(src#>array['gridPresentation',field]) is distinct from 'array' then return false; end if;
   ordered:='[]';
   for item in select value from jsonb_array_elements(src#>array['gridPresentation',field]) loop
    coord:=(item->>'row')||','||(item->>'col');
    if coord is null then return false; end if;
    if field='colors' then colors:=colors||jsonb_build_object(coord,item->'color');
    elsif field='fontSizes' then
     if item->>'row'='-1' then header_sizes:=header_sizes||jsonb_build_object(item->>'col',item->'size');
     else sizes:=sizes||jsonb_build_object(coord,item->'size'); end if;
    else merges:=merges||jsonb_build_array(jsonb_build_array(item->'row',item->'col',item->'rowSpan',item->'colSpan'));
    end if;
    ordered:=ordered||jsonb_build_array(coord);
   end loop;
   presentation:=presentation||jsonb_build_object(field,case when field='merges' then 'true'::jsonb else ordered end);
  end loop;
  meta:=meta||jsonb_build_object('presentation',presentation);
 end if;
 -- Only stage cells that both readers render with the same math syntax.
 -- Unsupported escaped-dollar spellings remain in their original table.
 for item in select value from jsonb_array_elements(src->'headers')
   union all select * from jsonb_path_query(src,'$.rows[*][*]') loop
  if jsonb_typeof(item) is distinct from 'string' then return false; end if;
  cell:=item#>>'{}';
  if strpos(cell,chr(92)||'(')>0 or strpos(cell,chr(92)||'[')>0 or strpos(cell,chr(92)||'$')>0 then return false; end if;
  loop
   split_at:=strpos(cell,'$');
   literal_part:=case when split_at=0 then cell else left(cell,split_at-1) end;
   if literal_part~$tex$\\(begin|end|eqref|ref)[[:space:]]*\{$tex$ then return false; end if;
   exit when split_at=0;
   delim:=case when substr(cell,split_at,2)='$$' then '$$' else '$' end;
   cell:=substr(cell,split_at+length(delim));end_at:=strpos(cell,delim);
   if end_at=0 or left(cell,end_at-1)!~'[^[:space:]]' then return false; end if;
   cell:=substr(cell,end_at+length(delim));
  end loop;
 end loop;
 -- A merged native rectangle exposes only its origin. Refuse a fallback
 -- pairing that would hide distinct values or font sizes in the drawing.
 for item in select value from jsonb_array_elements(merges) loop
  origin_row:=(item->>0)::integer;origin_col:=(item->>1)::integer;
  if origin_row not between 0 and 19 or origin_col not between 0 and 29
     or (item->>2)::integer not between 1 and 20-origin_row
     or (item->>3)::integer not between 1 and 30-origin_col then return false; end if;
  for rr in origin_row..origin_row+(item->>2)::integer-1 loop
   for cc in origin_col..origin_col+(item->>3)::integer-1 loop
    if src#>array['rows',rr::text,cc::text] is distinct from src#>array['rows',origin_row::text,origin_col::text]
       or sizes->(rr::text||','||cc::text) is distinct from sizes->(origin_row::text||','||origin_col::text) then return false; end if;
   end loop;
  end loop;
 end loop;
 shape:=jsonb_build_object('type','table','rows',src->'rows','colLabels',src->'headers','merges',merges,
    'x',shape->'x','y',shape->'y','w',shape->'w','h',shape->'h');
 if colors<>'{}' then shape:=shape||jsonb_build_object('cellColors',colors); end if;
 if sizes<>'{}' then shape:=shape||jsonb_build_object('cellFontSizes',sizes); end if;
 if header_sizes<>'{}' then shape:=shape||jsonb_build_object('colLabelFontSizes',header_sizes); end if;
 native:=jsonb_build_object('type','diagram','kind','graph','artboard',board,'shapesOnly',true,
   'nodes','[{"id":"1","label":"1","x":50,"y":50}]'::jsonb,'edges','[]'::jsonb,'edgeStyles','[]'::jsonb,
   'shapes',jsonb_build_array(shape),'lessonGrid',meta);
 if src ? 'key' then native:=native||jsonb_build_object('key',src->'key'); end if;
 return dst=native;
end;
$function$;
alter function study_private.tutorial_reader_conversion_matches(jsonb,jsonb) owner to postgres;
revoke all on function study_private.tutorial_reader_conversion_matches(jsonb,jsonb) from public,anon,authenticated,service_role;

create function study_private.stage_tutorial_reader_legacy_block(
 p_id text,p_path text[],p_source_revision integer,p_source_block jsonb,p_canonical_block jsonb)
returns void language plpgsql volatile security invoker set search_path='' as $function$
declare row_revision integer; published_body jsonb;
begin
 if auth.uid() is not null or not pg_has_role(current_user,'postgres','USAGE') then
  raise exception 'Unimpersonated tutorial owner required.' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(72483161);
 -- Never load a hidden catalog body, or any private draft, to stage a fallback.
 select c.revision,c.body into row_revision,published_body from public.tutorial_catalog c
  where c.id=p_id and c.published for update;
 if not found or p_source_revision is distinct from row_revision then
  raise exception 'Tutorial source revision differs.' using errcode='40001';
 end if;
 if exists(select 1 from public.tutorial_drafts d where d.tutorial_id=p_id) then
  raise exception 'Active tutorial draft prevents staging.' using errcode='40001';
 end if;
 if p_source_block is null or p_path is null or (published_body#>p_path) is distinct from p_source_block
    or study_private.tutorial_reader_conversion_matches(p_source_block,p_canonical_block) is distinct from true then
  raise exception 'Unreviewed tutorial source or conversion.' using errcode='22023';
 end if;
 -- The initial rollout holds reviewed artboards that require padding. Keep
 -- the source proof available for review without staging any such overlay.
 if p_source_block->>'type'='diagram' and p_source_block->>'kind' in ('graph','tree')
    and 2*(p_source_block#>>'{artboard,height}')::numeric < (p_source_block#>>'{artboard,width}')::numeric then
  raise exception 'PADDED_TUTORIAL_READER_CONVERSION_HELD' using errcode='22023';
 end if;
 perform public.validate_tutorial_extended_block(p_canonical_block);
 insert into study_private.tutorial_reader_legacy_blocks(tutorial_id,path,source_revision,source_block,canonical_block)
  values(p_id,p_path,p_source_revision,p_source_block,p_canonical_block);
end;
$function$;
alter function study_private.stage_tutorial_reader_legacy_block(text,text[],integer,jsonb,jsonb) owner to postgres;
revoke all on function study_private.stage_tutorial_reader_legacy_block(text,text[],integer,jsonb,jsonb) from public,anon,authenticated,service_role;

create or replace function public.check_tutorial_publication()
returns trigger language plpgsql security definer set search_path='' as $function$
declare prior public.tutorial_catalog%rowtype; mapping record;
begin
 if new.published then
  perform public.validate_tutorial_publication(new.id,new.body);
  if study_private.graph_v152_fields(new.body) then
   -- In the publish RPC's INSERT ... ON CONFLICT DO UPDATE, PostgreSQL runs
   -- this BEFORE INSERT trigger as well as the final BEFORE UPDATE trigger.
   if tg_op='INSERT' then
    select c.id,c.body,c.revision,c.published into prior.id,prior.body,prior.revision,prior.published
     from public.tutorial_catalog c where c.id=new.id for update;
   else prior:=old; end if;
   if prior.id is distinct from new.id then
    raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
   end if;
   begin
    perform study_private.tutorial_reader_legacy_body(new.id,new.body);
   exception when sqlstate '22023' then
    if sqlerrm='TUTORIAL_READER_LEGACY_PROJECTION_REQUIRED' then
     raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
    end if;
    raise;
   end;
   for mapping in select m.* from study_private.tutorial_reader_legacy_blocks m
     where m.tutorial_id=new.id and (new.body#>m.path)=m.canonical_block loop
    if (prior.body#>mapping.path) is distinct from mapping.canonical_block
       and (prior.published is distinct from true or prior.revision is distinct from mapping.source_revision
         or (prior.body#>mapping.path) is distinct from mapping.source_block
         or new.revision is distinct from prior.revision+1) then
     raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
    end if;
   end loop;
  end if;
 end if;
 if tg_op='UPDATE' then
  delete from study_private.tutorial_reader_legacy_blocks m where m.tutorial_id=old.id
    and (new.id is distinct from old.id or (new.body#>m.path) is distinct from m.canonical_block);
 end if;
 return new;
end;
$function$;

do $verified$
declare expected record;
begin
 for expected in select * from (values
  ('public.get_tutorials()','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}',true,'s','3f4d524cc0cd1f390ee3563eacb0863c'),
  ('public.get_published_tutorial(text)','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}',true,'s','d01e5236cbf483e0a5cda44acdc37c54'),
  ('study_private.tutorial_reader_legacy_body(text,jsonb)','{postgres=X/postgres}',false,'s','5f1166258e3560228b4372b62dda7307'),
  ('study_private.tutorial_reader_is_canonical()','{postgres=X/postgres}',false,'s','33db1ac7b0f6044084787941e5c55eb1'),
  ('study_private.tutorial_reader_cache_headers()','{postgres=X/postgres}',false,'v','4b57080af6cba4f759a8dbed1f438b87'),
  ('public.check_tutorial_publication()','{postgres=X/postgres,service_role=X/postgres}',true,'v','ae1d08d6c756913a0409d153dbe7a394'),
  ('study_private.tutorial_reader_conversion_matches(jsonb,jsonb)','{postgres=X/postgres}',false,'i','56d3f0c765bb479f3a7af341ff21cd17'),
  ('study_private.stage_tutorial_reader_legacy_block(text,text[],integer,jsonb,jsonb)','{postgres=X/postgres}',false,'v','97336a32a6f1c77bc8242fac67c48e3e')
 ) x(signature,acl,definer,volatility,definition_md5) loop
  if not exists(select 1 from pg_proc p where p.oid=expected.signature::regprocedure and p.proowner='postgres'::regrole
    and p.proconfig=array['search_path=""'] and p.prosecdef=expected.definer and p.provolatile::text=expected.volatility
    and p.proacl::text=expected.acl and md5(pg_get_functiondef(p.oid))=expected.definition_md5) then raise exception 'v154 publication postcondition differs: %',expected.signature; end if;
 end loop;
end;
$verified$;

commit;
