-- Validate optional per-cell alignment pairs without changing any existing rows or ACLs.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $migration$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 original text;
 modified text;
begin
 if auth.uid() is not null or not exists(
   select 1 from pg_catalog.pg_proc where oid=validator and proowner::regrole::text='postgres'
    and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and proconfig=array['search_path=""']
    and not prosecdef and provolatile='i'
 ) then raise exception 'Graph table validator authority differs.';end if;
 original:=pg_get_functiondef(validator);
 if md5(original) not in ('3f8c4a32123d127d289af44cd8e92956','f2ffbd45e8ad9b3ac40edf30bac0731c') then
  raise exception 'Graph table validator baseline differs.';end if;
 modified:=replace(original,$old$'colLabels','colLabelFontSizes','rowHeights','columnWidths'];$old$,
  $new$'colLabels','colLabelFontSizes','rowHeights','columnWidths','cellAlignments'];$new$);
 if modified=original then raise exception 'Graph table alignment key not added.';end if;
 original:=modified;
 modified:=replace(original,$old$      if not (shape ? 'merges') then$old$,
 $new$      if shape ? 'cellAlignments' then
       if jsonb_typeof(shape->'cellAlignments') is distinct from 'object' then
        raise exception 'Invalid table cell alignments.' using errcode='22023';
       end if;
       for field,cell in select key,value from jsonb_each(shape->'cellAlignments') loop
        if field !~ '^(0|[1-9][0-9]?),(0|[1-9][0-9]?)$' then
         raise exception 'Invalid table alignment cell key.' using errcode='22023';
        end if;
        if split_part(field,',',1)::int >= row_count or split_part(field,',',2)::int >= column_count then
         raise exception 'Table alignment cell outside bounds.' using errcode='22023';
        end if;
        if jsonb_typeof(cell) is distinct from 'array' then
         raise exception 'Invalid table alignment pair.' using errcode='22023';
        end if;
        if jsonb_array_length(cell)<>2 or coalesce(cell->>0,'') not in ('left','center','right')
         or coalesce(cell->>1,'') not in ('top','middle','bottom') then
         raise exception 'Unknown table alignment.' using errcode='22023';
        end if;
       end loop;
      end if;
      if not (shape ? 'merges') then$new$);
 if modified=original then raise exception 'Graph table alignment validation not added.';end if;
 execute modified;
 if pg_get_functiondef(validator) is distinct from modified then
  raise exception 'Graph table validator postcondition differs.';end if;
end;
$migration$;
commit;
