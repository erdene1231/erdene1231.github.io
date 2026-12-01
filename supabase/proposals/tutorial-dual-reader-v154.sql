-- REVIEW ONLY: exact-path public reader compatibility; no catalog/draft rewrites.
-- Apply atomically with tutorial-reader-publication-v154.sql after local review.
-- Existing published incompatible content needs separately verified source proof;
-- this empty-overlay installation deliberately fails before exposing such content.
begin;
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
commit;
