-- Add transparent, labelled-by-identity frame vertices to native graph documents.
-- No content, ACL, table, graph ownership, edge or node limit changes.
begin;
DO $frame$
declare
 tutorial oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 studio oid:='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
 old_t text;
 old_s text;
 f_old text:=$source$not in ('circle','square')$source$;
 f_new text:=$target$not in ('circle','square','frame')$target$;
 h_old text:=$source$    foreach id in array array['x','y'] loop$source$;
 h_new text:=$target$    if item ? 'height' then
     if item->>'form' is distinct from 'frame' or jsonb_typeof(item->'height') is distinct from 'number' then
      raise exception 'Graph node height requires a frame.' using errcode='22023';
     end if;
     if (item->>'height')::numeric not between 8 and 320 then raise exception 'Graph frame height is out of bounds.' using errcode='22023';end if;
    end if;
    foreach id in array array['x','y'] loop$target$;
 l_old text:=$source$'annotationDy','form','size']$source$;
 l_new text:=$target$'annotationDy','form','size','height']$target$;
begin
 if auth.uid() is not null or not exists(select 1 from pg_proc where oid=tutorial
   and md5(pg_get_functiondef(oid))='2bec732d7042059ad2165e1d21481c76'
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and prosecdef is false and provolatile='i' and proconfig=array['search_path=""'])
 or not exists(select 1 from pg_proc where oid=studio
   and md5(pg_get_functiondef(oid))='eb9d3069544f77dfe219104f7573da01'
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'
   and prosecdef is true and provolatile='v' and proconfig=array['search_path=""']) then
   raise exception '077 prior graph validator or authority differs';
 end if;
 select pg_get_functiondef(tutorial),pg_get_functiondef(studio) into strict old_t,old_s;
 if length(old_t)-length(replace(old_t,f_old,''))<>length(f_old)
    or length(old_t)-length(replace(old_t,h_old,''))<>length(h_old)
    or length(old_s)-length(replace(old_s,l_old,''))<>length(l_old) then
   raise exception '077 scope marker differs from exact reviewed definitions';
 end if;
 execute replace(replace(old_t,f_old,f_new),h_old,h_new);
 execute replace(old_s,l_old,l_new);
 if not exists(select 1 from pg_proc where oid=tutorial and md5(pg_get_functiondef(oid))='2b417ded11f42f942ae989a11e131977'
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
   and prosecdef is false and provolatile='i' and proconfig=array['search_path=""'])
 or not exists(select 1 from pg_proc where oid=studio and md5(pg_get_functiondef(oid))='ce4c2157d1522a6c8b50b5aa9c4d246f'
   and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'
   and prosecdef is true and provolatile='v' and proconfig=array['search_path=""']) then
   raise exception '077 graph validator authority changed';
 end if;
end $frame$;
DO $verify$
declare
 g jsonb:='{"type":"diagram","kind":"graph","artboard":{"width":989,"height":550},"nodes":[{"id":"outer","label":"outer","x":50,"y":25,"form":"frame","size":150,"height":250},{"id":"inner","label":"1","x":50,"y":75,"form":"circle"}],"edges":[["outer","inner"]]}'::jsonb;
begin
 perform public.validate_tutorial_extended_block(g);
 begin
   perform public.validate_tutorial_extended_block(jsonb_set(g,'{nodes,0,form}','"square"'));
   raise exception '077 invalid nonframe height was accepted';
 exception when sqlstate '22023' then null;end;
 begin
   perform public.validate_tutorial_extended_block(jsonb_set(g,'{nodes,0,height}','321'));
   raise exception '077 oversized frame was accepted';
 exception when sqlstate '22023' then null;end;
end $verify$;
commit;
