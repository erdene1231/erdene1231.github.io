-- Optional typed graph objects preserve the existing flat diagram arrays and plain groups.
begin;
set local lock_timeout = '5s';
do $guard$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 body text;
 old_parts text[]:=array[$edit$group_refs text[]; target_count integer;$edit$,$edit$  if b ? 'groups' then
   if b->>'kind' not in ('graph','tree') or jsonb_typeof(b->'groups') is distinct from 'array' then
    raise exception 'Invalid object groups.' using errcode='22023';
   end if;
   if jsonb_array_length(b->'groups')>60 then raise exception 'Object group limit is 60.' using errcode='22023';end if;
   group_refs:=array[]::text[];
   for group_value in select value from jsonb_array_elements(b->'groups') loop
    if jsonb_typeof(group_value) is distinct from 'array' then raise exception 'Invalid object group.' using errcode='22023';end if;
    if jsonb_array_length(group_value) not between 2 and 120 then raise exception 'Group size is 2–120.' using errcode='22023';end if;
    for member in select value from jsonb_array_elements(group_value) loop
     if jsonb_typeof(member) is distinct from 'array' then raise exception 'Invalid group member.' using errcode='22023';end if;
     if jsonb_array_length(member)<>2 or jsonb_typeof(member->0) is distinct from 'string' then
      raise exception 'Invalid group member.' using errcode='22023';
     end if;
     ref_kind:=member->>0;
     if ref_kind='node' then
      if jsonb_typeof(member->1) is distinct from 'string' or not ((member->>1)=any(ids)) then
       raise exception 'Unknown group vertex.' using errcode='22023';
      end if;
      ref_key:='node:'||(member->>1);
     elsif ref_kind in ('edge','shape','connector') then
      target_count:=coalesce(jsonb_array_length(b->(case ref_kind when 'edge' then 'edges' when 'shape' then 'shapes' else 'connectors' end)),0);
      if jsonb_typeof(member->1) is distinct from 'number' then raise exception 'Invalid group member index.' using errcode='22023';end if;
      n:=(member->>1)::numeric;
      if n<0 or n>=target_count or n<>trunc(n) then raise exception 'Unknown group member index.' using errcode='22023';end if;
      ref_key:=ref_kind||':'||(n::integer)::text;
     else raise exception 'Invalid object group kind.' using errcode='22023';
     end if;
     if ref_key=any(group_refs) then raise exception 'An object can belong to only one group.' using errcode='22023';end if;
     group_refs:=array_append(group_refs,ref_key);
    end loop;
   end loop;
  end if;
$edit$];
 new_parts text[]:=array[$edit$group_refs text[]; target_count integer;
 typed_graph boolean; contains_node boolean; graph_object_refs text[]; object_members jsonb; owned_edge jsonb;$edit$,$edit$  if b ? 'groups' then
   if b->>'kind' not in ('graph','tree') or jsonb_typeof(b->'groups') is distinct from 'array' then
    raise exception 'Invalid object groups.' using errcode='22023';
   end if;
   if jsonb_array_length(b->'groups')>60 then raise exception 'Object group limit is 60.' using errcode='22023';end if;
   group_refs:=array[]::text[]; graph_object_refs:=array[]::text[];
   for group_value in select value from jsonb_array_elements(b->'groups') loop
    typed_graph:=jsonb_typeof(group_value)='object'; contains_node:=false;
    if typed_graph then
     if group_value-array['kind','members','name']<>'{}'::jsonb or group_value->>'kind' is distinct from 'graph'
        or jsonb_typeof(group_value->'members') is distinct from 'array' then
      raise exception 'Invalid embedded graph object.' using errcode='22023';
     end if;
     if group_value ? 'name' then
      raw_text:=group_value->>'name';
      if jsonb_typeof(group_value->'name') is distinct from 'string' or char_length(raw_text)>100
          or btrim(raw_text,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')='' then
       raise exception 'Invalid embedded graph name.' using errcode='22023';
      end if;
     end if;
     object_members:=group_value->'members';
     if jsonb_array_length(object_members) not between 1 and 324 then
      raise exception 'Graph object size is 1–324.' using errcode='22023';
     end if;
    else
     if jsonb_typeof(group_value) is distinct from 'array' then raise exception 'Invalid object group.' using errcode='22023';end if;
     if jsonb_array_length(group_value) not between 2 and 120 then raise exception 'Group size is 2–120.' using errcode='22023';end if;
     object_members:=group_value;
    end if;
    for member in select value from jsonb_array_elements(object_members) loop
     if jsonb_typeof(member) is distinct from 'array' then raise exception 'Invalid group member.' using errcode='22023';end if;
     if jsonb_array_length(member)<>2 or jsonb_typeof(member->0) is distinct from 'string' then
      raise exception 'Invalid group member.' using errcode='22023';
     end if;
     ref_kind:=member->>0;
     if ref_kind='node' then
      contains_node:=true;
      if jsonb_typeof(member->1) is distinct from 'string' or not ((member->>1)=any(ids)) then
       raise exception 'Unknown group vertex.' using errcode='22023';
      end if;
      ref_key:='node:'||(member->>1);
     elsif ref_kind in ('edge','shape','connector') then
      target_count:=coalesce(jsonb_array_length(b->(case ref_kind when 'edge' then 'edges' when 'shape' then 'shapes' else 'connectors' end)),0);
      if jsonb_typeof(member->1) is distinct from 'number' then raise exception 'Invalid group member index.' using errcode='22023';end if;
      n:=(member->>1)::numeric;
      if n<0 or n>=target_count or n<>trunc(n) then raise exception 'Unknown group member index.' using errcode='22023';end if;
      ref_key:=ref_kind||':'||(n::integer)::text;
     else raise exception 'Invalid object group kind.' using errcode='22023';
     end if;
     if typed_graph then
      if ref_key=any(graph_object_refs) then raise exception 'An object can belong to only one graph object.' using errcode='22023';end if;
      graph_object_refs:=array_append(graph_object_refs,ref_key);
     else
      if ref_key=any(group_refs) then raise exception 'An object can belong to only one drawing group.' using errcode='22023';end if;
      group_refs:=array_append(group_refs,ref_key);
     end if;
    end loop;
    if typed_graph then
     if not contains_node then raise exception 'A graph object requires a vertex.' using errcode='22023';end if;
     for member in select value from jsonb_array_elements(object_members) where value->>0='edge' loop
      owned_edge:=(b->'edges')->(((member->>1)::numeric)::integer);
      if not (object_members @> jsonb_build_array(jsonb_build_array('node',owned_edge->>0))) or
         not (object_members @> jsonb_build_array(jsonb_build_array('node',owned_edge->>1))) then
       raise exception 'A graph object must own both vertices of each member edge.' using errcode='22023';
      end if;
     end loop;
    end if;
   end loop;
  end if;
$edit$];
 i integer;
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_proc where oid=validator
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and not prosecdef and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='1f4b7b5e45b06a57eb144470cfa3cd06') then
  raise exception 'Graph objects guarded procedure mismatch.';
 end if;
 body:=pg_get_functiondef(validator);
 for i in 1..array_length(old_parts,1) loop
  if length(body)-length(replace(body,old_parts[i],''))<>length(old_parts[i]) then
   raise exception 'Graph objects migration lost its exact scope.';
  end if;
  body:=replace(body,old_parts[i],new_parts[i]);
 end loop;
 execute body;
 if not exists(select 1 from pg_catalog.pg_proc where oid=validator
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and not prosecdef and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='daaa112b9cf1e8e295b75eeab0db4e67') then
  raise exception 'Graph objects procedure authority changed.';
 end if;
end;
$guard$;
do $verify$
declare
 doc jsonb:='{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"A"},{"id":"b","label":"B"}],"edges":[["a","b"]],"groups":[[["node","a"],["node","b"]],{"kind":"graph","name":"Graph A","members":[["node","a"],["node","b"],["edge",0]]}]}';
begin
 perform public.validate_tutorial_extended_block(doc);
 begin
  perform public.validate_tutorial_extended_block(jsonb_set(doc,'{groups,1,members}','[["edge",0]]'));
  raise exception 'Graph object without a vertex was accepted.';
 exception when sqlstate '22023' then null;end;
end;
$verify$;
commit;
