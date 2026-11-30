-- Optional per-object typography for Graph Studio and tutorial embeds.
-- The shape allowlist exposes size only on text, and labelSize only on rectangles.
-- No document rewrite or grants. Definition digests pin every untouched byte.
begin;
set local lock_timeout = '5s';
do $guard$
declare
 proc_id oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 body text;
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and prosecdef is false and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='868d96486fb8f204e2b5057bfb0b6adc') then
  raise exception 'Graph text sizes: unexpected existing validate_tutorial_extended_block definition or authority.';
 end if;
 body:=pg_get_functiondef(proc_id);
 body:=replace(body,$old$,'dash','text','textColor'];$old$,
                     $new$,'dash','text','textColor','labelSize'];$new$);
 body:=replace(body,$old$array['width','radius','size','depth'] loop$old$,
                     $new$array['width','radius','size','depth','labelSize'] loop$new$);
 body:=replace(body,$old$(field='size' and n not between 8 and 36)$old$,
                     $new$(field in ('size','labelSize') and n not between 8 and 96)$new$);
 body:=replace(body,$old$,'direction','label','arrowhead','arrowSize']<>'{}'::jsonb$old$,
                     $new$,'direction','label','arrowhead','arrowSize','labelSize']<>'{}'::jsonb$new$);
 body:=replace(body,$old$array['from','to','width','arrowSize'] loop$old$,
                     $new$array['from','to','width','arrowSize','labelSize'] loop$new$);
 body:=replace(body,$old$      or (field='arrowSize' and n not between 4 and 36) then raise exception 'Invalid connector bounds.'$old$,
                     $new$      or (field='labelSize' and n not between 8 and 96)
      or (field='arrowSize' and n not between 4 and 36) then raise exception 'Invalid connector bounds.'$new$);
 body:=replace(body,$old$    if item ? 'size' then$old$,
                     $new$    foreach field in array array['labelSize','annotationSize'] loop
     if item ? field then
      if jsonb_typeof(item->field) is distinct from 'number' then raise exception 'Invalid graph node font size.' using errcode='22023';end if;
      if (item->>field)::numeric not between 8 and 96 then raise exception 'Graph node font size is out of bounds.' using errcode='22023';end if;
     end if;
    end loop;
    if item ? 'size' then$new$);
 body:=replace(body,$old$     if item ? 'width' then$old$,
                     $new$     if item ? 'labelSize' then
      if jsonb_typeof(item->'labelSize') is distinct from 'number' then raise exception 'Invalid graph edge font size.' using errcode='22023';end if;
      if (item->>'labelSize')::numeric not between 8 and 96 then raise exception 'Graph edge font size is out of bounds.' using errcode='22023';end if;
     end if;
     if item ? 'width' then$new$);
 execute body;
 if not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and prosecdef is false and provolatile='i' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='dd50ce6a7a16d1838eb7fc430d2880f2') then
  raise exception 'Graph text sizes: unexpected resulting validate_tutorial_extended_block definition or authority.';
 end if;
end;
$guard$;
do $guard$
declare
 proc_id oid:='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
 body text;
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'
   and prosecdef is true and provolatile='v' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='60f79f1dda5eec1c6ce22f076d0e7900') then
  raise exception 'Graph text sizes: unexpected existing save_my_studio_graph definition or authority.';
 end if;
 body:=pg_get_functiondef(proc_id);
 body:=replace(body,$old$'annotationDx','annotationDy','form','size','height','radius']$old$,
                     $new$'annotationDx','annotationDy','form','size','height','radius','labelSize','annotationSize']$new$);
 body:=replace(body,$old$'labelDx','labelDy','width','arrowhead','arrowSize']$old$,
                     $new$'labelDx','labelDy','width','arrowhead','arrowSize','labelSize']$new$);
 execute body;
 if not exists(select 1 from pg_catalog.pg_proc where oid=proc_id
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'
   and prosecdef is true and provolatile='v' and proconfig=array['search_path=""']
   and md5(pg_get_functiondef(oid))='6ff28080c4a420fbb9e96a9d753e2bfa') then
  raise exception 'Graph text sizes: unexpected resulting save_my_studio_graph definition or authority.';
 end if;
end;
$guard$;

-- Pure validation probes: no fixtures are stored.
do $verify$
declare
 doc jsonb:='{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"1","labelSize":96,"annotationSize":8},{"id":"b","label":"2"}],"edges":[["a","b"]],"edgeStyles":[{"label":"7","labelSize":17.5}],"shapes":[{"type":"rect","x":10,"y":10,"w":30,"h":20,"text":"rect","labelSize":96},{"type":"text","x":5,"y":5,"text":"note","size":96}],"connectors":[{"from":0,"to":"a","label":"weight","labelSize":8}]}';
 path text; bad jsonb;
begin
 perform public.validate_tutorial_extended_block(doc);
 foreach path in array array['nodes,0,labelSize','nodes,0,annotationSize','edgeStyles,0,labelSize','connectors,0,labelSize','shapes,0,labelSize','shapes,1,size'] loop
  foreach bad in array array['null'::jsonb,'"20"'::jsonb,'7.99'::jsonb,'96.01'::jsonb] loop
   begin
    perform public.validate_tutorial_extended_block(jsonb_set(doc,string_to_array(path,','),bad));
    raise exception 'Invalid font size accepted for %.',path;
   exception when sqlstate '22023' then null;
   end;
  end loop;
 end loop;
end;
$verify$;
commit;
