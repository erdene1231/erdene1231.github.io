-- After the reviewed named-layer and semantic-table proposals. No data writes.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $proposal$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 saver oid:='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
 original_validator text:=pg_get_functiondef(validator);
 original_saver text:=pg_get_functiondef(saver);
 old_height text:=$part$(field='heightUnits' and (n<100 or n>1000 or n<>trunc(n)))$part$;
 new_height text:=$part$(field='heightUnits' and n not between 50 and 1000)$part$;
 node_loop text:=$part$   for item in select value from jsonb_array_elements(b->'nodes') loop$part$;
 check_fixed text:=$part$
    if item ? 'fixed' and jsonb_typeof(item->'fixed') is distinct from 'boolean' then
     raise exception 'Invalid force pin.' using errcode='22023';
    end if;$part$;
 node_fields text:=$part$'radius','labelSize','annotationSize']$part$;
begin
 if auth.uid() is not null
    or md5(original_validator)<>'d5ca83a89e49cbf84187dc2a3ea19ea3'
    or md5(original_saver)<>'682bbb54bc4806ad33c9f841f998053f'
    or not exists(select 1 from pg_catalog.pg_proc where oid=validator and proowner::regrole::text='postgres'
       and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and not prosecdef)
    or not exists(select 1 from pg_catalog.pg_proc where oid=saver and proowner::regrole::text='postgres'
       and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}' and prosecdef)
    or length(original_validator)-length(replace(original_validator,node_loop,''))<>length(node_loop)
    or length(original_validator)-length(replace(original_validator,old_height,''))<>length(old_height)
    or length(original_saver)-length(replace(original_saver,node_fields,''))<>length(node_fields) then
  raise exception 'Canvas height and pin proposal requires the reviewed validator and library saver.';
 end if;
 execute replace(replace(original_validator,old_height,new_height),node_loop,node_loop||check_fixed);
 execute replace(original_saver,node_fields,$new$'radius','labelSize','annotationSize','fixed']$new$);
end;
$proposal$;
commit;
