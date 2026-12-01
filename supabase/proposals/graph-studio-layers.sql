-- Review alongside the layer-aware readers before applying. No data rewrite.
begin;
set local lock_timeout = '5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $proposal$
declare
 validator oid := 'public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 saver oid := 'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
 before_validator text := pg_get_functiondef(validator);
 before_saver text := pg_get_functiondef(saver);
 marker text := $old$   if b ? 'layerOrder' then$old$;
 fields text := $old$'artboard','connectors','groups','layerOrder']$old$;
 validate_layers text := $check$   if b ? 'layers' then
    if b->>'kind' not in ('graph','tree') or b ? 'layerOrder' or jsonb_typeof(b->'layers') is distinct from 'array' then
     raise exception 'Invalid drawing layers.' using errcode='22023';
    end if;
    if jsonb_array_length(b->'layers') not between 1 and 256 then
     raise exception 'Invalid drawing layer count.' using errcode='22023';
    end if;
    group_refs:=array[]::text[];
    for group_value in select value from jsonb_array_elements(b->'layers') loop
     if jsonb_typeof(group_value) is distinct from 'object' then
      raise exception 'Invalid drawing layer.' using errcode='22023';
     end if;
     if group_value-array['name','members','hidden','locked']<>'{}'::jsonb
         or jsonb_typeof(group_value->'name') is distinct from 'string'
         or char_length(group_value->>'name')>100
         or btrim(group_value->>'name',U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')=''
         or jsonb_typeof(group_value->'members') is distinct from 'array'
         or (group_value ? 'hidden' and jsonb_typeof(group_value->'hidden') is distinct from 'boolean')
         or (group_value ? 'locked' and jsonb_typeof(group_value->'locked') is distinct from 'boolean') then
      raise exception 'Invalid drawing layer fields.' using errcode='22023';
     end if;
     if jsonb_array_length(group_value->'members')>324 then
      raise exception 'Drawing layer is too large.' using errcode='22023';
     end if;
     for member in select value from jsonb_array_elements(group_value->'members') loop
      if jsonb_typeof(member) is distinct from 'array' then raise exception 'Invalid layer member.' using errcode='22023';end if;
      if jsonb_array_length(member)<>2 or jsonb_typeof(member->0) is distinct from 'string' then
       raise exception 'Invalid layer member.' using errcode='22023';
      end if;
      ref_kind:=member->>0;
      if ref_kind='node' then
       if jsonb_typeof(member->1) is distinct from 'string' or not ((member->>1)=any(ids)) then
        raise exception 'Unknown layer vertex.' using errcode='22023';
       end if;
       ref_key:='node:'||(member->>1);
      elsif ref_kind in ('edge','shape','connector') and jsonb_typeof(member->1)='number' then
       n:=(member->>1)::numeric;
       target_count:=coalesce(jsonb_array_length(b->(case ref_kind when 'edge' then 'edges' when 'shape' then 'shapes' else 'connectors' end)),0);
       if n<>trunc(n) or n<0 or n>=target_count then raise exception 'Unknown layer index.' using errcode='22023';end if;
       ref_key:=ref_kind||':'||(n::integer)::text;
      else
       raise exception 'Invalid layer member type.' using errcode='22023';
      end if;
      if ref_key=any(group_refs) then raise exception 'Duplicate layer member.' using errcode='22023';end if;
      group_refs:=array_append(group_refs,ref_key);
     end loop;
    end loop;
   end if;
$check$;
begin
 if auth.uid() is not null
  or md5(before_validator)<>'745490e9997a57aba9090d5bf9aa3e38'
  or md5(before_saver)<>'4428f2514de57dd361dc567011449bdd'
  or not exists (select 1 from pg_catalog.pg_proc where oid=validator and proowner::regrole::text='postgres'
       and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and not prosecdef)
  or not exists (select 1 from pg_catalog.pg_proc where oid=saver and proowner::regrole::text='postgres'
       and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}' and prosecdef)
  or length(before_validator)-length(replace(before_validator,marker,''))<>length(marker)
  or length(before_saver)-length(replace(before_saver,fields,''))<>length(fields) then
  raise exception 'Drawing layer baseline or authority differs.';
 end if;
 execute replace(before_validator,marker,validate_layers||marker);
 execute replace(before_saver,fields,$new$'artboard','connectors','groups','layerOrder','layers']$new$);
end;
$proposal$;
commit;
