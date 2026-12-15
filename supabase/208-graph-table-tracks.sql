-- Permit proportional Studio table tracks on the existing document save paths.
-- No table rows, grants, or policies change.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $migration$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 owner_definition text;
 changed_definition text;
 before_hash text;
 expected_hash text;
begin
 if auth.uid() is not null or not exists(
   select 1 from pg_catalog.pg_proc where oid=validator and proowner::regrole::text='postgres'
    and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and proconfig=array['search_path=""']
    and not prosecdef and provolatile='i'
 ) then raise exception 'Graph table track validator authority differs.';end if;
 owner_definition:=pg_get_functiondef(validator);
 before_hash:=md5(owner_definition);
 -- Keep the checked-in migration chain and the independently verified
 -- production validator supported, without accepting an arbitrary routine.
 expected_hash:=case before_hash
  when '745490e9997a57aba9090d5bf9aa3e38' then '3f8c4a32123d127d289af44cd8e92956'
  when 'd21806e6f60f2bff4d3dacb86f185e4c' then 'f2ffbd45e8ad9b3ac40edf30bac0731c'
  else null end;
 if expected_hash is null then
  raise exception 'Graph table track validator baseline differs.';end if;
 changed_definition:=replace(owner_definition,
  $old$'colLabels','colLabelFontSizes'];$old$,
  $new$'colLabels','colLabelFontSizes','rowHeights','columnWidths'];$new$);
 if changed_definition=owner_definition then raise exception 'Graph table track schema was not updated.';end if;
 owner_definition:=changed_definition;
 changed_definition:=replace(owner_definition,$old$      if not (shape ? 'merges') then$old$,
 $new$      foreach field in array array['rowHeights','columnWidths'] loop
       if shape ? field then
        if jsonb_typeof(shape->field) is distinct from 'array' then
         raise exception 'Invalid table track sizes.' using errcode='22023';
        end if;
        if jsonb_array_length(shape->field) <> (case field when 'rowHeights' then row_count else column_count end) then
         raise exception 'Table track count differs.' using errcode='22023';
        end if;
        for cell in select value from jsonb_array_elements(shape->field) loop
         if jsonb_typeof(cell) is distinct from 'number' then
          raise exception 'Invalid table track size.' using errcode='22023';
         end if;
         if (cell#>>'{}')::numeric not between 0.0001 and 10000 then
          raise exception 'Table track size out of bounds.' using errcode='22023';
         end if;
        end loop;
       end if;
      end loop;
      if not (shape ? 'merges') then$new$);
 if changed_definition=owner_definition then raise exception 'Graph table track validator was not updated.';end if;
 if md5(changed_definition) is distinct from expected_hash then
  raise exception 'Compiled graph table track validator differs.';end if;
 execute changed_definition;
 if md5(pg_get_functiondef(validator)) is distinct from expected_hash then
  raise exception 'Graph table track validator postcondition differs.';end if;
end;
$migration$;
commit;
