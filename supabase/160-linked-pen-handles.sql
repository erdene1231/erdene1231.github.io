-- Save optional linked tangents on native Bezier anchors. Legacy anchors remain valid.
begin;
set local lock_timeout = '5s';
do $guard$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 body text;
 old_parts text[]:=array[$edit$vector_item-array['x','y','ix','iy','ox','oy']<>'{}'::jsonb$edit$,$edit$or (vector_item ? 'ix')<>(vector_item ? 'iy') or (vector_item ? 'ox')<>(vector_item ? 'oy') then$edit$,$edit$       foreach field in array array['x','y','ix','iy','ox','oy'] loop$edit$];
 new_parts text[]:=array[$edit$vector_item-array['x','y','ix','iy','ox','oy','linked','handleAngle']<>'{}'::jsonb$edit$,$edit$or (vector_item ? 'ix')<>(vector_item ? 'iy') or (vector_item ? 'ox')<>(vector_item ? 'oy')
        or (vector_item ? 'linked' and jsonb_typeof(vector_item->'linked') is distinct from 'boolean')
        or (vector_item ? 'handleAngle' and jsonb_typeof(vector_item->'handleAngle') is distinct from 'number') then$edit$,$edit$       if vector_item ? 'handleAngle' and ((vector_item->>'handleAngle')::numeric<0 or (vector_item->>'handleAngle')::numeric>=360) then
        raise exception 'Linked handle angle must be 0–360 (exclusive).' using errcode='22023';
       end if;
       foreach field in array array['x','y','ix','iy','ox','oy'] loop$edit$];
 i integer;
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_proc where oid=validator
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and not prosecdef and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='daaa112b9cf1e8e295b75eeab0db4e67') then
  raise exception 'Linked pen handles guarded procedure mismatch.';
 end if;
 body:=pg_get_functiondef(validator);
 for i in 1..array_length(old_parts,1) loop
  if length(body)-length(replace(body,old_parts[i],''))<>length(old_parts[i]) then
   raise exception 'Linked pen handles migration lost its exact scope.';
  end if;
  body:=replace(body,old_parts[i],new_parts[i]);
 end loop;
 execute body;
 if not exists(select 1 from pg_catalog.pg_proc where oid=validator
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and not prosecdef and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='8610eb1d5150753a7872a576eb6d85fb') then
  raise exception 'Linked pen handles validator authority changed.';
 end if;
end;
$guard$;
do $verify$
declare
 doc jsonb:='{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"A"}],"edges":[],"shapes":[{"type":"path","closed":true,"points":[{"x":15,"y":15,"ix":8,"iy":15,"ox":19,"oy":15,"linked":true,"handleAngle":142.25},{"x":40,"y":40},{"x":55,"y":12,"linked":false}]}]}';
begin
 perform public.validate_tutorial_extended_block(doc);
 begin
  perform public.validate_tutorial_extended_block(jsonb_set(doc,'{shapes,0,points,0,linked}','"true"'));
  raise exception 'Non-boolean linked handles flag was accepted.';
 exception when sqlstate '22023' then null;end;
 begin
  perform public.validate_tutorial_extended_block(jsonb_set(doc,'{shapes,0,points,0,handleAngle}','360'));
  raise exception 'Out-of-bounds linked handle angle was accepted.';
 exception when sqlstate '22023' then null;end;
end;
$verify$;
commit;
