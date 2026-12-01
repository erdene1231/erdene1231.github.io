-- Extend only the per-edge style format. No data rewrite or new grants.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $migration$
declare
 validator oid := 'public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 saver oid := 'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
 f text;
begin
 if auth.uid() is not null or not exists(
  select 1 from pg_catalog.pg_proc where oid=validator and proowner::regrole::text='postgres'
  and proacl::text='{postgres=X/postgres,service_role=X/postgres}' and proconfig=array['search_path=""']
  and not prosecdef and provolatile='i' and md5(pg_get_functiondef(oid))='38054aa39c8b64f7a1bbe186c1fb7064'
 ) or not exists(
  select 1 from pg_catalog.pg_proc where oid=saver and proowner::regrole::text='postgres'
  and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}' and proconfig=array['search_path=""']
  and prosecdef and provolatile='v' and md5(pg_get_functiondef(oid))='6ff28080c4a420fbb9e96a9d753e2bfa'
 ) then raise exception 'Graph edge curve baseline or authority differs.';end if;

 f:=replace(pg_get_functiondef(validator),
 $old$    for item in select value from jsonb_array_elements(b->'edgeStyles') loop$old$,
 $new$    for item in select value from jsonb_array_elements(b->'edgeStyles') loop
     if item ? 'curve' then
      declare
       curve jsonb:=item->'curve'; anchor jsonb; parameter numeric; last_parameter numeric:=0; coord text;
      begin
       if jsonb_typeof(curve) is distinct from 'object' then raise exception 'Invalid graph edge curve.' using errcode='22023';end if;
       if curve - array['sx','sy','ex','ey','points'] <> '{}'::jsonb or jsonb_typeof(curve->'points') is distinct from 'array' then
        raise exception 'Invalid graph edge curve fields.' using errcode='22023';
       end if;
       if jsonb_array_length(curve->'points') not between 1 and 64 then raise exception 'Invalid graph edge anchor count.' using errcode='22023';end if;
       foreach coord in array array['sx','sy','ex','ey'] loop
        if jsonb_typeof(curve->coord) is distinct from 'number' then raise exception 'Invalid edge end tangent.' using errcode='22023';end if;
        if abs((curve->>coord)::numeric)>1000 then raise exception 'Edge end tangent out of range.' using errcode='22023';end if;
       end loop;
       for anchor in select value from jsonb_array_elements(curve->'points') loop
        if jsonb_typeof(anchor) is distinct from 'object' then raise exception 'Invalid edge anchor.' using errcode='22023';end if;
        if anchor - array['t','x','y','ix','iy','ox','oy'] <> '{}'::jsonb or jsonb_typeof(anchor->'t') is distinct from 'number' then
         raise exception 'Invalid edge anchor fields.' using errcode='22023';
        end if;
        parameter:=(anchor->>'t')::numeric;
        if parameter<=last_parameter or parameter>=1 then raise exception 'Invalid edge anchor order.' using errcode='22023';end if;
        last_parameter:=parameter;
        foreach coord in array array['x','y','ix','iy','ox','oy'] loop
         if jsonb_typeof(anchor->coord) is distinct from 'number' then raise exception 'Invalid edge anchor coordinate.' using errcode='22023';end if;
         if abs((anchor->>coord)::numeric)>1000 then raise exception 'Edge anchor coordinate out of range.' using errcode='22023';end if;
        end loop;
       end loop;
      end;
     end if;$new$);
 if md5(f)<>'745490e9997a57aba9090d5bf9aa3e38' then raise exception 'Graph edge compiled validator differs: %',md5(f);end if;
 execute f;

 f:=replace(pg_get_functiondef(saver),
  $old$'labelDx','labelDy','width','arrowhead','arrowSize','labelSize']$old$,
  $new$'labelDx','labelDy','width','arrowhead','arrowSize','labelSize','curve']$new$);
 if md5(f)<>'4428f2514de57dd361dc567011449bdd' then raise exception 'Graph edge compiled saver differs: %',md5(f);end if;
 execute f;
 if md5(pg_get_functiondef(validator))<>'745490e9997a57aba9090d5bf9aa3e38' or md5(pg_get_functiondef(saver))<>'4428f2514de57dd361dc567011449bdd' then
  raise exception 'Graph edge curve postcondition differs.';
 end if;
end;
$migration$;

-- Exercise the new contract without creating a tutorial or account document.
do $verify$
declare
 doc jsonb:='{"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"A"},{"id":"b","label":"B"}],"edges":[["a","b"]],"edgeStyles":[{"curve":{"sx":1,"sy":0,"ex":-1,"ey":0,"points":[{"t":0.5,"x":0,"y":2,"ix":-1,"iy":0,"ox":1,"oy":0}]}}]}';
begin
 perform public.validate_tutorial_extended_block(doc);
 begin
  perform public.validate_tutorial_extended_block(jsonb_set(doc,'{edgeStyles,0,curve,points,0,t}','1'::jsonb));
  raise exception 'Edge endpoint parameter unexpectedly accepted.';
 exception when invalid_parameter_value then null;end;
end;
$verify$;
commit;
