-- Persist the optional bottom-to-top Graph Studio scene order. No data or ACL changes.
begin;
set local lock_timeout = '5s';
do $guard$
declare
 proc_id oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 body text;
 old_part text:=$edit$  if b ? 'highlights' then$edit$;
 new_part text:=$edit$   if b ? 'layerOrder' then
    if jsonb_typeof(b->'layerOrder') is distinct from 'array' then
     raise exception 'Graph layers must be an array.' using errcode='22023';
    end if;
    if jsonb_array_length(b->'layerOrder')>221 then
     raise exception 'Graph layer limit exceeded.' using errcode='22023';
    end if;
    group_refs:='{}';
    for member in select value from jsonb_array_elements(b->'layerOrder') loop
     if jsonb_typeof(member) is distinct from 'array' then
      raise exception 'Invalid graph layer reference.' using errcode='22023';
     end if;
     if jsonb_array_length(member)<>2 or jsonb_typeof(member->0) is distinct from 'string'
        or jsonb_typeof(member->1) is distinct from 'number' then
      raise exception 'Invalid graph layer reference.' using errcode='22023';
     end if;
     ref_kind:=member->>0;
     n:=(member->>1)::numeric;
     target_count:=case ref_kind when 'graph' then 1 when 'shape' then coalesce(jsonb_array_length(b->'shapes'),0)
       when 'connector' then coalesce(jsonb_array_length(b->'connectors'),0)
       when 'group' then coalesce(jsonb_array_length(b->'groups'),0) else 0 end;
     if n<0 or n>=target_count or n<>trunc(n) then
      raise exception 'Unknown graph layer reference.' using errcode='22023';
     end if;
     if ref_kind='group' and (b->'groups'->(n::integer)->>'kind') is distinct from 'graph' then
      raise exception 'Only a graph object may be a group layer.' using errcode='22023';
     end if;
     ref_key:=ref_kind||':'||(n::integer)::text;
     if ref_key=any(group_refs) then raise exception 'Duplicate graph layer.' using errcode='22023';end if;
     group_refs:=array_append(group_refs,ref_key);
    end loop;
   end if;
  if b ? 'highlights' then$edit$;
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and prosecdef is false and provolatile='i'
   and proconfig=array['search_path=""'] and md5(pg_get_functiondef(oid))='856facccfaf107deb19540a1325e5bf4') then
  raise exception 'Graph layers: unexpected existing validate_tutorial_extended_block definition.';
 end if;
 body:=pg_get_functiondef(proc_id);
 if length(body)-length(replace(body,old_part,''))<>length(old_part) then
  raise exception 'Graph layers migration lost its exact scope.';
 end if;
 execute replace(body,old_part,new_part);
 if not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and prosecdef is false and provolatile='i'
   and proconfig=array['search_path=""'] and md5(pg_get_functiondef(oid))='868d96486fb8f204e2b5057bfb0b6adc') then
  raise exception 'Graph layers: changed validate_tutorial_extended_block authority.';
 end if;
end;
$guard$;
do $guard$
declare
 proc_id oid:='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
 body text;
 old_part text:=$edit$'artboard','connectors','groups']$edit$;
 new_part text:=$edit$'artboard','connectors','groups','layerOrder']$edit$;
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'
   and prosecdef is true and provolatile='v'
   and proconfig=array['search_path=""'] and md5(pg_get_functiondef(oid))='82a3f459bd425ac2040a7df857ba78dc') then
  raise exception 'Graph layers: unexpected existing save_my_studio_graph definition.';
 end if;
 body:=pg_get_functiondef(proc_id);
 if length(body)-length(replace(body,old_part,''))<>length(old_part) then
  raise exception 'Graph layers migration lost its exact scope.';
 end if;
 execute replace(body,old_part,new_part);
 if not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'
   and prosecdef is true and provolatile='v'
   and proconfig=array['search_path=""'] and md5(pg_get_functiondef(oid))='60f79f1dda5eec1c6ce22f076d0e7900') then
  raise exception 'Graph layers: changed save_my_studio_graph authority.';
 end if;
end;
$guard$;
do $verify$
declare
 doc jsonb:='{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"A"}],"edges":[],"shapes":[{"type":"rect","x":9,"y":9,"w":20,"h":20}],"groups":[{"kind":"graph","members":[["node","a"]]}],"layerOrder":[["group",0],["shape",0]]}';
 layer jsonb;
begin
 perform public.validate_tutorial_extended_block(doc);
 for layer in select value from jsonb_array_elements('[[["shape",1]], [["group",1]], [["shape",0],["shape",0]], [["node",0]], [["shape","0"]], [["graph",1]]]'::jsonb) loop
  begin
   perform public.validate_tutorial_extended_block(jsonb_set(doc,'{layerOrder}',layer));
   raise exception 'Invalid graph layer was accepted.';
  exception when sqlstate '22023' then null;
  end;
 end loop;
end;
$verify$;
commit;
