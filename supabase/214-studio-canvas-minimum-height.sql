-- Change only the lower bound for authored canvas height; do not rewrite any documents.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $migration$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 old_clause constant text := $clause$(field='heightUnits' and n not between 30 and 1000)$clause$;
 new_clause constant text := $clause$(field='heightUnits' and n not between 10 and 1000)$clause$;
 original text;
 modified text;
 test_doc constant jsonb := '{"type":"diagram","kind":"graph","nodes":[],"edges":[],"artboard":{"width":320,"height":320,"heightUnits":10}}';
begin
 if auth.uid() is not null or not exists(
  select 1 from pg_catalog.pg_proc where oid=validator
   and proowner::regrole::text='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and proconfig=array['search_path=""'] and not prosecdef and provolatile='i'
 ) then raise exception 'Canvas height validator authority differs.';end if;
 original:=pg_get_functiondef(validator);
 if md5(original) <> '5e264dd8576b220f8e2710435790c7db'
  or length(original)-length(replace(original,old_clause,''))<>length(old_clause) then
  raise exception 'Canvas height validator baseline differs.';
 end if;
 modified:=replace(original,old_clause,new_clause);
 execute modified;
 if md5(modified) <> 'e141556d170741026f2dd9fc9984f091' or pg_get_functiondef(validator) is distinct from modified then
  raise exception 'Canvas height validator postcondition differs.';
 end if;
 perform public.validate_tutorial_extended_block(test_doc);
 perform public.validate_tutorial_extended_block(jsonb_set(test_doc,'{artboard,heightUnits}','1000'));
 begin
  perform public.validate_tutorial_extended_block(jsonb_set(test_doc,'{artboard,heightUnits}','9.99'));
  raise exception 'Canvas below minimum height was accepted.';
 exception when sqlstate '22023' then null;end;
 begin
  perform public.validate_tutorial_extended_block(jsonb_set(test_doc,'{artboard,heightUnits}','1000.01'));
  raise exception 'Canvas above maximum height was accepted.';
 exception when sqlstate '22023' then null;end;
end;
$migration$;
commit;
