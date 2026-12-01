-- Validator-only proposal, reviewed after graph-studio-layers.sql. Keeps the
-- source order of semantic table formatting when projecting from a Studio shape.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483161);
do $proposal$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 original text:=pg_get_functiondef(validator);
 before_fragment text:=$old$      or shape-array['version','kind','frame','fixedCells'] <> '{}'::jsonb
      or shape->'version' is distinct from '1'::jsonb
      or coalesce(shape->>'kind','') not in ('array','dp')$old$;
 after_fragment text:=$new$      or shape->'version' is distinct from '1'::jsonb
      or coalesce(shape->>'kind','') not in ('array','dp','table')
      or (case when shape->>'kind'='table' then shape-array['version','kind','frame','presentation']
               else shape-array['version','kind','frame','fixedCells'] end) <> '{}'::jsonb$new$;
 marker text:=$old$   if jsonb_array_length(shape->'frame')<>6 then$old$;
 checks text:=$new$   if shape ? 'presentation' then
    declare
     formatting jsonb:=shape->'presentation';
     property text; addresses jsonb; address text;
    begin
     if jsonb_typeof(formatting) is distinct from 'object' then
      raise exception 'Invalid semantic table presentation.' using errcode='22023';
     end if;
     if formatting-array['colors','merges','fontSizes'] <> '{}'::jsonb
        or (formatting ? 'merges' and formatting->'merges' is distinct from 'true'::jsonb) then
      raise exception 'Invalid semantic table presentation fields.' using errcode='22023';
     end if;
     foreach property in array array['colors','fontSizes'] loop
      if not formatting ? property then continue;end if;
      addresses:=formatting->property;
      if jsonb_typeof(addresses) is distinct from 'array' then
       raise exception 'Invalid semantic table address list.' using errcode='22023';
      end if;
      if jsonb_array_length(addresses)>(case when property='colors' then 600 else 630 end) or
         (select count(distinct value) from jsonb_array_elements(addresses))<>jsonb_array_length(addresses) then
       raise exception 'Duplicate or excessive semantic table addresses.' using errcode='22023';
      end if;
      for cell in select value from jsonb_array_elements(addresses) loop
       address:=cell#>>'{}';
       if jsonb_typeof(cell) is distinct from 'string'
          or address !~ '^(-1|[0-9]|1[0-9]),([0-9]|[12][0-9])$'
          or (property='colors' and address like '-1,%') then
        raise exception 'Invalid semantic table address.' using errcode='22023';
       end if;
      end loop;
     end loop;
    end;
   end if;
$new$;
 updated text;
begin
 if auth.uid() is not null or md5(original)<>'ce027dc2aec09ab935d94ab322d597aa'
    or not exists(select 1 from pg_catalog.pg_proc where oid=validator and proowner::regrole::text='postgres'
       and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and not prosecdef
       and proconfig=array['search_path=""'] and provolatile='i')
    or length(original)-length(replace(original,before_fragment,''))<>length(before_fragment)
    or length(original)-length(replace(original,marker,''))<>length(marker) then
   raise exception 'Semantic table proposal requires the reviewed layer validator and authority.';
 end if;
 updated:=replace(replace(original,before_fragment,after_fragment),marker,checks||marker);
 execute updated;
 if md5(pg_get_functiondef(validator)) is distinct from 'd5ca83a89e49cbf84187dc2a3ea19ea3' then
   raise exception 'Semantic table validator definition differs.';
 end if;
end;
$proposal$;
commit;
