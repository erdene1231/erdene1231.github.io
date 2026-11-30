-- Optional height units preserve the legacy schema and resize using normalized storage.
begin;
set local lock_timeout = '5s';
do $guard$
declare
 validator oid := 'public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 body text;
 old_parts text[] := array[$edit$or (shape-array['width','height','font','fontSize']) <> '{}'::jsonb$edit$,$edit$foreach field in array array['width','height','fontSize'] loop$edit$,$edit$if field='fontSize' and not (shape ? field) then continue;end if;$edit$,$edit$or (field='fontSize' and n not between 8 and 72) then$edit$,$edit$(shape->>'h')::numeric < 1$edit$];
 new_parts text[] := array[$edit$or (shape-array['width','height','font','fontSize','heightUnits']) <> '{}'::jsonb$edit$,$edit$foreach field in array array['width','height','fontSize','heightUnits'] loop$edit$,$edit$if field in ('fontSize','heightUnits') and not (shape ? field) then continue;end if;$edit$,$edit$or (field='fontSize' and n not between 8 and 72)
       or (field='heightUnits' and (n<100 or n>1000 or n<>trunc(n))) then$edit$,$edit$(shape->>'h')::numeric < coalesce(10::numeric/nullif(b#>>'{artboard,heightUnits}','')::numeric-.000001,1)$edit$];
 i int;
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_proc
  where oid=validator
    and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
    and not prosecdef and provolatile='i' and proconfig=array['search_path=""']
    and md5(pg_get_functiondef(oid))='0ca1bfa9de9a909f77d453e1c38dbe24') then
  raise exception 'Canvas unit height guarded procedure mismatch.';
 end if;
 body:=pg_get_functiondef(validator);
 for i in 1..array_length(old_parts,1) loop
  if length(body)-length(replace(body,old_parts[i],''))<>length(old_parts[i]) then
   raise exception 'Canvas unit height migration lost its exact scope.';
  end if;
  body:=replace(body,old_parts[i],new_parts[i]);
 end loop;
 execute body;
 if not exists(select 1 from pg_catalog.pg_proc
  where oid=validator
    and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
    and not prosecdef and provolatile='i' and proconfig=array['search_path=""']
    and md5(pg_get_functiondef(oid))='1f4b7b5e45b06a57eb144470cfa3cd06') then
  raise exception 'Canvas unit height procedure authority changed.';
 end if;
end;
$guard$;
do $check$
declare
 original jsonb:='{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"A","x":75,"y":80}],"edges":[],"artboard":{"width":800,"height":480}}';
 tall jsonb;
begin
 perform public.validate_tutorial_extended_block(original);
 perform public.validate_tutorial_extended_block(jsonb_set(original,'{artboard,heightUnits}','100'));
 tall:=jsonb_set(original,'{artboard,heightUnits}','1000') ||
   '{"shapes":[{"type":"rect","x":1,"y":2,"w":5,"h":0.1},{"type":"table","x":10,"y":10,"w":20,"h":0.4,"rows":[["A"]],"merges":[]}]}';
 perform public.validate_tutorial_extended_block(tall);
 begin
  perform public.validate_tutorial_extended_block(jsonb_set(original,'{artboard,heightUnits}','1001'));
  raise exception 'An invalid canvas unit height was accepted.';
 exception when sqlstate '22023' then null;end;
 begin
  perform public.validate_tutorial_extended_block(tall#- '{artboard,heightUnits}');
  raise exception 'A legacy shape incorrectly received the new canvas bounds.';
 exception when sqlstate '22023' then null;end;
end;
$check$;
commit;
