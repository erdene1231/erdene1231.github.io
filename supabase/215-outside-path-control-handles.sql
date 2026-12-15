-- Allow finite, limited pasteboard coordinates for vector-path control points.
-- Path anchors and all graph vertex/edge coordinates keep their existing limits.
begin;
set local lock_timeout = '5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $migration$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 old_definition text;
 next_definition text;
 context constant text := $match$        if jsonb_typeof(vector_item->field) is distinct from 'number' or (vector_item->>field)::numeric not between 0 and 100 then
         raise exception 'Invalid vector anchor coordinate.' using errcode='22023';$match$;
 revised constant text := $match$        if jsonb_typeof(vector_item->field) is distinct from 'number' then
         raise exception 'Invalid vector anchor coordinate.' using errcode='22023';
        end if;
        if (field in ('x','y') and (vector_item->>field)::numeric not between 0 and 100)
          or (field not in ('x','y') and (vector_item->>field)::numeric not between -400 and 500) then
         raise exception 'Invalid vector anchor coordinate.' using errcode='22023';$match$;
begin
 if auth.uid() is not null or not exists(
   select 1 from pg_catalog.pg_proc where oid=validator and proowner::regrole::text='postgres'
    and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and proconfig=array['search_path=""']
    and not prosecdef and provolatile='i'
 ) then raise exception 'Vector path validator authority differs.';end if;
 old_definition:=pg_get_functiondef(validator);
 if md5(old_definition)<>'e141556d170741026f2dd9fc9984f091' then
   raise exception 'Expected the minimum-canvas-10 validator before altering vector path bounds.';
 end if;
 next_definition:=replace(old_definition,context,revised);
 if length(old_definition)-length(replace(old_definition,context,''))<>length(context) then
   raise exception 'Path control validation clause did not match exactly once.';
 end if;
 execute next_definition;
 if pg_get_functiondef(validator) is distinct from next_definition then
   raise exception 'Vector path validator postcondition differs.';
 end if;
end;
$migration$;
do $verify$
declare
 doc constant jsonb := '{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"A"}],"edges":[],"shapes":[{"type":"path","points":[{"x":20,"y":30,"ix":-25,"iy":125,"ox":30,"oy":-40},{"x":85,"y":52,"ix":130,"iy":90}]}]}';
begin
 perform public.validate_tutorial_extended_block(doc);
 begin
  perform public.validate_tutorial_extended_block(jsonb_set(doc,'{shapes,0,points,0,x}','-1'));
  raise exception 'An off-board anchor was accepted.';
 exception when sqlstate '22023' then null;end;
 begin
  perform public.validate_tutorial_extended_block(jsonb_set(doc,'{shapes,0,points,0,iy}','501'));
  raise exception 'An out-of-range path control was accepted.';
 exception when sqlstate '22023' then null;end;
end;
$verify$;
commit;
