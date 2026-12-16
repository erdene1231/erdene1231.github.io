-- Local review proposal. No table rewrites or grants.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $migration$
declare
 validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 saver oid:='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
 loop_head constant text:=$old$for item in select value from jsonb_array_elements(b->'edgeStyles') loop$old$;
 pie_check constant text:=$old$if shape_type='pie' and not positive then raise exception 'Pie chart needs a positive value.' using errcode='22023';end if;$old$;
 fields constant text:=$old$'labelDx','labelDy','width','arrowhead','arrowSize','labelSize','curve']$old$;
 v text:=pg_get_functiondef(validator);
 s text:=pg_get_functiondef(saver);
begin
 if auth.uid() is not null or position(loop_head in v)=0 or position(pie_check in v)=0
    or position(fields in s)=0 or position('hideLabel' in v)>0
    or (select count(*) from pg_catalog.pg_proc where oid in (validator,saver)
       and proowner::regrole::text='postgres' and proconfig=array['search_path=""'])<>2
 then raise exception 'Unexpected graph properties baseline or role';end if;
 if position($old$'src','alt','lockAspect']$old$ in v)=0 then raise exception 'Image fields changed';end if;
 v:=replace(v,$old$'src','alt','lockAspect']$old$,$new$'src','alt','lockAspect','fit']$new$);
 v:=replace(v,$old$if jsonb_typeof(shape->'src') is distinct from 'string'$old$,
   $new$if (shape ? 'fit' and coalesce(shape->>'fit','') not in ('contain','cover','stretch'))
         or jsonb_typeof(shape->'src') is distinct from 'string'$new$);
 if position('shape ? ''fit''' in v)=0 then raise exception 'Image validator changed';end if;
 v:=replace(v,$old$'points','closed','stroke','fill','width','dash']$old$,
   $new$'points','closed','stroke','fill','width','dash','join','cap']$new$);
 v:=replace(v,$old$if jsonb_typeof(shape->'points')$old$,
   $new$if (shape ? 'join' and coalesce(shape->>'join','') not in ('round','miter','bevel'))
       or (shape ? 'cap' and coalesce(shape->>'cap','') not in ('round','butt','square'))
       or jsonb_typeof(shape->'points')$new$);
 v:=replace(v,$old$or vector_item-array['from','to','stroke'$old$,
   $new$or (vector_item ? 'route' and coalesce(vector_item->>'route','') not in ('auto','elbow'))
     or vector_item-array['route','from','to','stroke'$new$);
 if position('shape ? ''join''' in v)=0 or position('vector_item ? ''route''' in v)=0
    or position('''dash'',''join'',''cap'']' in v)=0 then raise exception 'Path or connector contract changed';end if;
 execute replace(replace(v,pie_check,''),loop_head,loop_head||$new$
     if item ? 'hideLabel' and jsonb_typeof(item->'hideLabel') is distinct from 'boolean' then
       raise exception 'Invalid edge label visibility' using errcode='22023';
     end if;$new$);
 execute replace(s,fields,$new$'labelDx','labelDy','width','arrowhead','arrowSize','labelSize','curve','hideLabel']$new$);
end;
$migration$;
commit;
