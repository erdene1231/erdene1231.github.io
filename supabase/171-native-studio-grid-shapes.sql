-- Native editable tutorial grid dimensions and passive cell metadata. No data or permissions change.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $guard$
declare
 id oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 f text;
begin
 if auth.uid() is not null or not exists(select 1 from pg_proc where oid=id and proowner::regrole::text='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and proconfig=array['search_path=""'] and not prosecdef and provolatile='i' and md5(pg_get_functiondef(oid))='aeda736be6316e37d828d7edea6bbd82') then
  raise exception 'Native grid validator baseline differs';
 end if;
 f:=pg_get_functiondef(id);
 f:=replace(f,$before$array['type','x','y','w','h','rows','merges','cellFontSizes'];$before$,$after$array['type','x','y','w','h','rows','merges','cellFontSizes','cellColors','cellHighlights','colLabels','colLabelFontSizes'];$after$);
 f:=replace(f,$before$row_count not between 1 and 10 then raise exception 'Table row limit is 1–10.'$before$,$after$row_count not between 1 and 20 then raise exception 'Table row limit is 1–20.'$after$);
 f:=replace(f,$before$column_count not between 1 and 10 or jsonb_array_length(row_value)$before$,$after$column_count not between 1 and 30 or jsonb_array_length(row_value)$after$);
 f:=replace(f,$before$        -- A ten-by-ten vector grid uses one digit per zero-based coordinate.
        if field !~ '^[0-9],[0-9]$'$before$,$after$        if field !~ '^(0|[1-9][0-9]?),(0|[1-9][0-9]?)$'$after$);
 f:=replace(f,$before$if n not between 0 and 10 or n<>trunc(n) then raise exception 'Invalid merged cell index.'$before$,$after$if n not between 0 and 30 or n<>trunc(n) then raise exception 'Invalid merged cell index.'$after$);
 f:=replace(f,$before$position:=r*10+c;$before$,$after$position:=r*30+c;$after$);
 f:=replace(f,$before$      if not (shape ? 'merges') then$before$,$after$      if shape ? 'cellColors' then
       if jsonb_typeof(shape->'cellColors') is distinct from 'object' then raise exception 'Invalid native grid colors.' using errcode='22023';end if;
       for field,cell in select key,value from jsonb_each(shape->'cellColors') loop
        if field !~ '^(0|[1-9][0-9]?),(0|[1-9][0-9]?)$' or jsonb_typeof(cell) is distinct from 'string'
           or (cell#>>'{}') !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'Invalid native grid color.' using errcode='22023';end if;
        if split_part(field,',',1)::integer>=row_count or split_part(field,',',2)::integer>=column_count then
         raise exception 'Native grid color coordinate out of bounds.' using errcode='22023';end if;
       end loop;
      end if;
      if shape ? 'cellHighlights' then
       if jsonb_typeof(shape->'cellHighlights') is distinct from 'array' then raise exception 'Invalid native grid highlights.' using errcode='22023';end if;
       if jsonb_array_length(shape->'cellHighlights')>row_count*column_count then raise exception 'Too many grid highlights.' using errcode='22023';end if;
       occupied:=array[]::integer[];
       for cell in select value from jsonb_array_elements(shape->'cellHighlights') loop
        if jsonb_typeof(cell) is distinct from 'string' or (cell#>>'{}') !~ '^(0|[1-9][0-9]?),(0|[1-9][0-9]?)$' then
         raise exception 'Invalid native grid highlight.' using errcode='22023';end if;
        r:=split_part(cell#>>'{}',',',1)::integer;c:=split_part(cell#>>'{}',',',2)::integer;
        position:=r*30+c;
        if r>=row_count or c>=column_count or position=any(occupied) then
         raise exception 'Native grid highlight outside grid or duplicate.' using errcode='22023';end if;
        occupied:=array_append(occupied,position);
       end loop;
      end if;
      if shape ? 'colLabels' then
       if jsonb_typeof(shape->'colLabels') is distinct from 'array' then raise exception 'Invalid native grid column labels.' using errcode='22023';end if;
       if jsonb_array_length(shape->'colLabels')<>column_count then raise exception 'Native grid column-label count differs.' using errcode='22023';end if;
       for cell in select value from jsonb_array_elements(shape->'colLabels') loop
        if jsonb_typeof(cell) is distinct from 'string' or char_length(cell#>>'{}')>160 then raise exception 'Invalid native grid column label.' using errcode='22023';end if;
       end loop;
      end if;
      if shape ? 'colLabelFontSizes' then
       if not (shape ? 'colLabels') or jsonb_typeof(shape->'colLabelFontSizes') is distinct from 'object' then
        raise exception 'Invalid native grid column-label font sizes.' using errcode='22023';end if;
       for field,cell in select key,value from jsonb_each(shape->'colLabelFontSizes') loop
        if field !~ '^(0|[1-9][0-9]?)$' or jsonb_typeof(cell) is distinct from 'number' then
         raise exception 'Invalid native grid column-label font size or coordinate.' using errcode='22023';end if;
        if field::integer>=column_count or (cell#>>'{}')::numeric not between 8 and 96 then
         raise exception 'Native grid column-label style outside bounds.' using errcode='22023';end if;
       end loop;
      end if;
      if not (shape ? 'merges') then$after$);
 f:=replace(f,$before$  if b ? 'artboard' then$before$,$after$  if b ? 'lessonGrid' then
   shape:=b->'lessonGrid';
   if jsonb_typeof(shape) is distinct from 'object'
      or shape-array['version','kind','frame','fixedCells'] <> '{}'::jsonb
      or shape->'version' is distinct from '1'::jsonb
      or coalesce(shape->>'kind','') not in ('array','dp')
      or (shape ? 'fixedCells' and jsonb_typeof(shape->'fixedCells') is distinct from 'boolean')
      or jsonb_typeof(shape->'frame') is distinct from 'array' then
    raise exception 'Invalid lesson grid projection.' using errcode='22023';
   end if;
   if jsonb_array_length(shape->'frame')<>6 then raise exception 'Invalid lesson grid projection frame.' using errcode='22023';end if;
   for position in 0..5 loop
    cell:=shape->'frame'->position;
    if jsonb_typeof(cell) is distinct from 'number' then raise exception 'Invalid lesson grid frame number.' using errcode='22023';end if;
    n:=(cell#>>'{}')::numeric;
    if (position=0 and (n not between 240 and 1600 or n<>trunc(n))) or
       (position=1 and (n not between 160 and 1200 or n<>trunc(n))) or
       (position>=2 and n not between 0 and 100) then
     raise exception 'Lesson grid frame outside bounds.' using errcode='22023';
    end if;
   end loop;
  end if;

  if b ? 'artboard' then$after$);
 if md5(f) is distinct from '38054aa39c8b64f7a1bbe186c1fb7064' then raise exception 'Native grid compiled definition differs';end if;
 execute f;
 if not exists(select 1 from pg_proc where oid=id and proowner::regrole::text='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and proconfig=array['search_path=""'] and not prosecdef and provolatile='i'
  and md5(pg_get_functiondef(oid))='38054aa39c8b64f7a1bbe186c1fb7064') then raise exception 'Native grid postcondition differs';end if;
end;
$guard$;
commit;
