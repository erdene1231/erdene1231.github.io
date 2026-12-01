-- Save the per-graph Force target length (canvas units) in the existing layer
-- metadata. Do not rewrite existing rows or modify permissions.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $update$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 body text;
 old_keys text:=$part$group_value-array['name','members','hidden','locked','folder','indexBase','folderName']$part$;
 old_check text:=$part$or (group_value ? 'indexBase' and group_value->'indexBase' not in ('0'::jsonb,'1'::jsonb))$part$;
begin
 if auth.uid() is not null then raise exception 'Unimpersonated migration required.';end if;
 if not exists(select 1 from pg_catalog.pg_proc where oid=validator
   and md5(pg_get_functiondef(oid))='875291904a23eceff43c4c82357c1980' and proowner='postgres'::regrole
   and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and not prosecdef and provolatile='i'
   and proconfig=array['search_path=""']) then raise exception 'Graph Studio validator baseline or authority differs.'; end if;
 body:=pg_get_functiondef(validator);
 if length(body)-length(replace(body,old_keys,''))<>length(old_keys)
 or length(body)-length(replace(body,old_check,''))<>length(old_check)
 then raise exception 'Graph Studio validator anchors differ.';end if;
 body:=replace(body,old_keys,$part$group_value-array['name','members','hidden','locked','folder','indexBase','folderName','forceLength']$part$);
 body:=replace(body,old_check,old_check||$part$
         or (group_value ? 'forceLength' and case when jsonb_typeof(group_value->'forceLength')='number'
             then (group_value->>'forceLength')::numeric not between 1 and 100 else true end)$part$);
 execute body;
end;
$update$;
do $verify$
declare
 doc jsonb:='{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"1"}],"edges":[],"layers":[{"name":"Layer 1","forceLength":33.5,"members":[["node","a"]]}]}';
 val jsonb;
begin
 perform public.validate_tutorial_extended_block(doc);
 foreach val in array array['"25"'::jsonb,'null'::jsonb,'0'::jsonb,'101'::jsonb] loop
  begin
   perform public.validate_tutorial_extended_block(jsonb_set(doc,'{layers,0,forceLength}',val));
   raise exception 'Unexpected invalid Force length acceptance.';
  exception when sqlstate '22023' then null;
  end;
 end loop;
end;
$verify$;
commit;
