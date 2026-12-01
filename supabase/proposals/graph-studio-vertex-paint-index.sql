-- Add optional vertex paint and per-topology indexing. Preserve all existing
-- owners, access grants and graph/tutorial content; no rows are rewritten.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $update$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 saver oid:='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
 part int; body text; old_parts text[]; new_parts text[];
begin
 if auth.uid() is not null then raise exception 'Unimpersonated migration required.';end if;
 if not exists(select 1 from pg_catalog.pg_proc where oid=validator
   and md5(pg_get_functiondef(oid))='d1e175634d2a9997d45ca414ca20a4a6' and proowner='postgres'::regrole
   and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and not prosecdef and provolatile='i'
   and proconfig=array['search_path=""']) then raise exception 'Graph Studio validator baseline or authority differs.'; end if;
 body:=pg_get_functiondef(validator);
 old_parts:=array[$edit$   for item in select value from jsonb_array_elements(b->'nodes') loop$edit$,
  $edit$group_value-array['name','members','hidden','locked','folder']$edit$,
  $edit$or (group_value ? 'folder' and case when jsonb_typeof(group_value->'folder')='number'$edit$];
 new_parts:=array[$edit$   for item in select value from jsonb_array_elements(b->'nodes') loop
    foreach field in array array['fill','stroke'] loop
     if item ? field and (jsonb_typeof(item->field) is distinct from 'string'
       or item->>field not in ('none') and item->>field !~ '^#[0-9A-Fa-f]{6}$') then
      raise exception 'Invalid vertex paint.' using errcode='22023';
     end if;
    end loop;
    if item ? 'strokeWidth' then
     if jsonb_typeof(item->'strokeWidth') is distinct from 'number' or
        (item->>'strokeWidth')::numeric not between 0 and 12 then
      raise exception 'Invalid vertex outline width.' using errcode='22023';
     end if;
    end if;$edit$,
  $edit$group_value-array['name','members','hidden','locked','folder','indexBase']$edit$,
  $edit$or (group_value ? 'indexBase' and group_value->'indexBase' not in ('0'::jsonb,'1'::jsonb))
         or (group_value ? 'folder' and case when jsonb_typeof(group_value->'folder')='number'$edit$];
 for part in 1..cardinality(old_parts) loop
  if length(body)-length(replace(body,old_parts[part],''))<>length(old_parts[part]) then
   raise exception 'Graph Studio validator migration anchor differs.';end if;
  body:=replace(body,old_parts[part],new_parts[part]);
 end loop;
 execute body;
 if not exists(select 1 from pg_catalog.pg_proc where oid=saver
   and md5(pg_get_functiondef(oid))='dc816516c9c6864f152c411571661ca8' and proowner='postgres'::regrole
   and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}' and prosecdef and provolatile='v'
   and proconfig=array['search_path=""']) then raise exception 'Graph Studio saver baseline or authority differs.'; end if;
 body:=pg_get_functiondef(saver);
 old_parts:=array[$edit$'radius','labelSize','annotationSize','fixed']$edit$];
 new_parts:=array[$edit$'radius','labelSize','annotationSize','fixed','fill','stroke','strokeWidth']$edit$];
 for part in 1..cardinality(old_parts) loop
  if length(body)-length(replace(body,old_parts[part],''))<>length(old_parts[part]) then
   raise exception 'Graph Studio saver migration anchor differs.';end if;
  body:=replace(body,old_parts[part],new_parts[part]);
 end loop;
 execute body;
end;
$update$;
do $verify$
declare sample jsonb:='{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"0","fill":"none","stroke":"#abcdef","strokeWidth":3.5}],"edges":[],"layers":[{"name":"Graph","indexBase":0,"members":[["node","a"]]}]}';
 bad jsonb;
begin
 perform public.validate_tutorial_extended_block(sample);
 foreach bad in array array[
  jsonb_set(sample,'{layers,0,indexBase}','2'),
  jsonb_set(sample,'{layers,0,indexBase}','"0"'),
  jsonb_set(sample,'{nodes,0,fill}','"url(invalid)"'),
  jsonb_set(sample,'{nodes,0,strokeWidth}','19')
 ] loop
   begin
     perform public.validate_tutorial_extended_block(bad);
     raise exception 'Unexpected invalid vertex paint or index acceptance.';
   exception when sqlstate '22023' then null; end;
 end loop;
end;
$verify$;
commit;
