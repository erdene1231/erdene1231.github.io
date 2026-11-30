-- Allow bounded individual type sizes in vector charts/tables and native tutorial grids.
-- Update the two existing validators in place. No catalog rows, grants or permission changes.
begin;
set local lock_timeout = '5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
do $guard$
declare
 proc_id oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 def text;
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and proowner::regrole::text='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and prosecdef is false and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='dd50ce6a7a16d1838eb7fc430d2880f2') then
  raise exception '168 typography: unexpected current validate_tutorial_extended_block(jsonb) authority or definition.';
 end if;
 def:=pg_get_functiondef(proc_id);
 def:=replace(def,$old$array['type','x','y','w','h','rows','merges'];$old$,$new$array['type','x','y','w','h','rows','merges','cellFontSizes'];$new$);
 def:=replace(def,$old$vector_item-array['label','value','color']$old$,$new$vector_item-array['label','value','color','labelSize','valueSize','valueText']$new$);
 def:=replace(def,$old$char_length(vector_item->>'label')>32$old$,$new$char_length(vector_item->>'label')>96$new$);
 def:=replace(def,$old$       n:=(vector_item->>'value')::numeric;$old$,$new$       foreach field in array array['labelSize','valueSize'] loop
        if vector_item ? field then
         if jsonb_typeof(vector_item->field) is distinct from 'number' then raise exception 'Invalid chart font size.' using errcode='22023';end if;
         if (vector_item->>field)::numeric not between 8 and 96 then raise exception 'Chart font size out of bounds.' using errcode='22023';end if;
        end if;
       end loop;
       if vector_item ? 'valueText' and (jsonb_typeof(vector_item->'valueText') is distinct from 'string'
         or char_length(vector_item->>'valueText')>96 or btrim(vector_item->>'valueText', U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')='') then
        raise exception 'Invalid chart value caption.' using errcode='22023';
       end if;
       n:=(vector_item->>'value')::numeric;$new$);
 def:=replace(def,$old$char_length(cell#>>'{}')>64$old$,$new$char_length(cell#>>'{}')>160$new$);
 def:=replace(def,$old$      if not (shape ? 'merges') then$old$,$new$      if shape ? 'cellFontSizes' then
       if jsonb_typeof(shape->'cellFontSizes') is distinct from 'object' then raise exception 'Invalid table font sizes.' using errcode='22023';end if;
       for field,cell in select key,value from jsonb_each(shape->'cellFontSizes') loop
        -- A ten-by-ten vector grid uses one digit per zero-based coordinate.
        if field !~ '^[0-9],[0-9]$' or jsonb_typeof(cell) is distinct from 'number' then
         raise exception 'Invalid table font size or coordinate.' using errcode='22023';
        end if;
        if split_part(field,',',1)::integer>=row_count or split_part(field,',',2)::integer>=column_count
          or (cell#>>'{}')::numeric not between 8 and 96 then
         raise exception 'Table font size or coordinate out of bounds.' using errcode='22023';
        end if;
       end loop;
      end if;
      if not (shape ? 'merges') then$new$);
 if md5(def) is distinct from 'aeda736be6316e37d828d7edea6bbd82' then raise exception '168 typography: unexpected generated definition.';end if;
 execute def;
 if not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and proowner::regrole::text='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and prosecdef is false and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='aeda736be6316e37d828d7edea6bbd82') then
  raise exception '168 typography: unexpected updated validate_tutorial_extended_block(jsonb) authority or definition.';
 end if;
end;
$guard$;

do $guard$
declare
 proc_id oid:='public.validate_tutorial_body(text,jsonb)'::regprocedure;
 def text;
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and proowner::regrole::text='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and prosecdef is false and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='0f9b801dc278b722b623f62591be4c42') then
  raise exception '168 typography: unexpected current validate_tutorial_body(text,jsonb) authority or definition.';
 end if;
 def:=pg_get_functiondef(proc_id);
 def:=replace(def,$old$x not in ('colors','merges')$old$,$new$x not in ('colors','merges','fontSizes')$new$);
 def:=replace(def,$old$     painted:=array[]::text[];occupied:=array[]::text[];$old$,$new$     if grid ? 'fontSizes' then
      if jsonb_typeof(grid->'fontSizes') is distinct from 'array' then raise exception 'Invalid grid font-size list.' using errcode='22023';end if;
      if jsonb_array_length(grid->'fontSizes')>(nr+case when typ='table' then 1 else 0 end)*nc then
       raise exception 'Too many grid font sizes.' using errcode='22023';
      end if;
      painted:=array[]::text[];
      for entry in select value from jsonb_array_elements(grid->'fontSizes') loop
       if jsonb_typeof(entry) is distinct from 'object' or entry-array['row','col','size'] <> '{}'::jsonb
         or jsonb_typeof(entry->'row') is distinct from 'number'
         or jsonb_typeof(entry->'col') is distinct from 'number'
         or jsonb_typeof(entry->'size') is distinct from 'number' then
        raise exception 'Invalid grid font-size entry.' using errcode='22023';
       end if;
       foreach grid_field in array array['row','col'] loop
        num:=(entry->>grid_field)::numeric;
        if num<>trunc(num) or num<(case when grid_field='row' and typ='table' then -1 else 0 end)
          or num>=(case when grid_field='row' then nr else nc end) then
         raise exception 'Grid font-size coordinate out of bounds.' using errcode='22023';
        end if;
       end loop;
       if (entry->>'size')::numeric not between 8 and 96 then raise exception 'Grid font size out of bounds.' using errcode='22023';end if;
       coord:=(entry->>'row')::numeric::integer||':'||(entry->>'col')::numeric::integer;
       if coord=any(painted) then raise exception 'Duplicate grid font size.' using errcode='22023';end if;
       painted:=array_append(painted,coord);
      end loop;
     end if;
     painted:=array[]::text[];occupied:=array[]::text[];$new$);
 if md5(def) is distinct from 'ace0c5da540dc4d21c34718ddbaa766e' then raise exception '168 typography: unexpected generated definition.';end if;
 execute def;
 if not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and proowner::regrole::text='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and prosecdef is false and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='ace0c5da540dc4d21c34718ddbaa766e') then
  raise exception '168 typography: unexpected updated validate_tutorial_body(text,jsonb) authority or definition.';
 end if;
end;
$guard$;

-- The private graph saver delegates nested shape validation; it must not change.
do $save$ begin
 if not exists(select 1 from pg_catalog.pg_proc
  where oid='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure
  and proowner::regrole::text='postgres'
  and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'
  and prosecdef is true and provolatile='v' and proconfig=array['search_path=""']
  and md5(pg_get_functiondef(oid))='6ff28080c4a420fbb9e96a9d753e2bfa')
 then raise exception '168 typography: unexpected private graph saver authority or definition.';end if;
end $save$;
commit;
