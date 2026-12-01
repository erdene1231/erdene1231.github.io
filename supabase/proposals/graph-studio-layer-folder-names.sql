-- Persist optional layer-folder labels with existing native document writers.
-- No table rows, grants, reader policies or writer permissions change.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $update$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 body text;
 old_keys text:=$part$group_value-array['name','members','hidden','locked','folder','indexBase']$part$;
 old_check text:=$part$or (group_value ? 'indexBase' and group_value->'indexBase' not in ('0'::jsonb,'1'::jsonb))$part$;
begin
 if auth.uid() is not null then raise exception 'Unimpersonated migration required.';end if;
 if not exists(select 1 from pg_catalog.pg_proc where oid=validator
   and md5(pg_get_functiondef(oid))='bf84feae5905f4b569f906c0b6119673' and proowner='postgres'::regrole
   and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and not prosecdef and provolatile='i'
   and proconfig=array['search_path=""']) then raise exception 'Graph Studio validator baseline or authority differs.'; end if;
 body:=pg_get_functiondef(validator);
 if length(body)-length(replace(body,old_keys,''))<>length(old_keys)
 or length(body)-length(replace(body,old_check,''))<>length(old_check)
 then raise exception 'Graph Studio validator anchors differ.';end if;
 body:=replace(body,old_keys,$part$group_value-array['name','members','hidden','locked','folder','indexBase','folderName']$part$);
 body:=replace(body,old_check,old_check||$part$
         or (group_value ? 'folderName' and (not (group_value ? 'folder')
             or jsonb_typeof(group_value->'folderName') is distinct from 'string'
             or group_value->>'folderName' !~ '[^[:space:]]'
             or char_length(group_value->>'folderName') not between 1 and 100))$part$);
 execute body;
end;
$update$;
do $verify$
declare
 doc jsonb:='{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"1"}],"edges":[],"layers":[{"name":"Layer 1","folder":1,"folderName":"Мод","members":[["node","a"]]}]}';
 bad jsonb;
begin
 perform public.validate_tutorial_extended_block(doc);
 foreach bad in array array[
  doc #- '{layers,0,folder}',
  jsonb_set(doc,'{layers,0,folderName}','42'),
  jsonb_set(doc,'{layers,0,folderName}',to_jsonb(E'  \n\t '::text)),
  jsonb_set(doc,'{layers,0,folderName}',to_jsonb(repeat('ө',101)))
 ] loop
  begin
   perform public.validate_tutorial_extended_block(bad);
   raise exception 'Unexpected invalid folder-name acceptance.';
  exception when sqlstate '22023' then null;
  end;
 end loop;
end;
$verify$;
commit;
