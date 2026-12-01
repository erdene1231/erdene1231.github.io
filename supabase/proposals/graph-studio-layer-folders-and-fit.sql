-- Graph Studio layer folders, truly empty canvases, and proportional fit on shrink.
-- Only replace confirmed validator and writer predicate clauses. No graph or tutorial rows are changed.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);

do $release$
declare
  validator oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
  predicate oid:='study_private.graph_v152_fields(jsonb)'::regprocedure;
  body text; old_parts text[]; new_parts text[]; n int;
begin
  if auth.uid() is not null then raise exception 'Administrative migration session required.'; end if;
  if not exists(select 1 from pg_catalog.pg_proc where oid=validator
     and md5(pg_get_functiondef(oid))='d722b002ca3f3778487239124208bf72'
     and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
     and not prosecdef and provolatile='i' and proconfig=array['search_path=""']) then
    raise exception 'Graph Studio validator baseline or permissions changed.';
  end if;
  body:=pg_get_functiondef(validator);
  old_parts:=array[$edit$array['width','height','font','fontSize','heightUnits']$edit$,
    $edit$array['width','height','fontSize','heightUnits']$edit$,
    $edit$field in ('fontSize','heightUnits')$edit$,
    $edit$(field='heightUnits' and n not between 50 and 1000) then$edit$,
    $edit$jsonb_array_length(b->'nodes') not between 1 and (case when b ? 'artboard' then 64 else 32 end)$edit$,
    $edit$group_value-array['name','members','hidden','locked']$edit$,
    $edit$or (group_value ? 'locked' and jsonb_typeof(group_value->'locked') is distinct from 'boolean') then$edit$,
    $edit$(shape->>'w')::numeric < 1 or (shape->>'h')::numeric < coalesce(10::numeric/nullif(b#>>'{artboard,heightUnits}','')::numeric-.000001,1)$edit$,
    $edit$if shape-fields <> '{}'::jsonb then raise exception 'Unknown graph shape fields.' using errcode='22023';end if;$edit$];
  new_parts:=array[$edit$array['width','height','font','fontSize','heightUnits','contentScale']$edit$,
    $edit$array['width','height','fontSize','heightUnits','contentScale']$edit$,
    $edit$field in ('fontSize','heightUnits','contentScale')$edit$,
    $edit$(field='heightUnits' and n not between 30 and 1000)
       or (field='contentScale' and n not between .0001 and 1) then$edit$,
    $edit$jsonb_array_length(b->'nodes') > (case when b ? 'artboard' then 64 else 32 end)$edit$,
    $edit$group_value-array['name','members','hidden','locked','folder']$edit$,
    $edit$or (group_value ? 'locked' and jsonb_typeof(group_value->'locked') is distinct from 'boolean')
         or (group_value ? 'folder' and case when jsonb_typeof(group_value->'folder')='number'
           then (group_value->>'folder')::numeric not between 1 and 256
             or (group_value->>'folder')::numeric<>trunc((group_value->>'folder')::numeric)
           else true end) then$edit$,
    $edit$(shape->>'w')::numeric < coalesce((b#>>'{artboard,contentScale}')::numeric-.00000001,1)
       or (shape->>'h')::numeric < coalesce(10::numeric/nullif(b#>>'{artboard,heightUnits}','')::numeric
         *coalesce((b#>>'{artboard,contentScale}')::numeric,1)-.000001,1)$edit$,
    $edit$if shape-fields-array['visualScale'] <> '{}'::jsonb then raise exception 'Unknown graph shape fields.' using errcode='22023';end if;
     if shape ? 'visualScale' then
      if shape_type='image' or jsonb_typeof(shape->'visualScale') is distinct from 'number' then
       raise exception 'Invalid artwork scale.' using errcode='22023';
      end if;
      if (shape->>'visualScale')::numeric not between .01 and 100 then
       raise exception 'Invalid artwork scale.' using errcode='22023';
      end if;
     end if;$edit$];
  for n in 1..cardinality(old_parts) loop
    if length(body)-length(replace(body,old_parts[n],''))<>length(old_parts[n]) then
      raise exception 'Graph Studio validator migration anchor changed.';
    end if;
    body:=replace(body,old_parts[n],new_parts[n]);
  end loop;
  execute body;
  if not exists(select 1 from pg_catalog.pg_proc where oid=predicate
     and md5(pg_get_functiondef(oid))='056f15f0d649f5d4105f18236422fc83'
     and pg_get_userbyid(proowner)='postgres' and proacl::text='{postgres=X/postgres}'
     and not prosecdef and provolatile='i' and proconfig=array['search_path=""']) then
    raise exception 'Graph Studio predicate baseline or permissions changed.';
  end if;
  body:=pg_get_functiondef(predicate);
  old_parts:=array[$edit$and (block ? 'layers'$edit$];
  new_parts:=array[$edit$and (block ? 'layers'
        or block->'nodes'='[]'::jsonb
        or block#>'{artboard,contentScale}' is not null
        or jsonb_path_exists(block,'$.shapes[*].visualScale')$edit$];
  for n in 1..cardinality(old_parts) loop
    if length(body)-length(replace(body,old_parts[n],''))<>length(old_parts[n]) then
      raise exception 'Graph Studio predicate migration anchor changed.';
    end if;
    body:=replace(body,old_parts[n],new_parts[n]);
  end loop;
  execute body;
end;
$release$;

do $verify$
declare
  blank jsonb:='{"type":"diagram","kind":"graph","nodes":[],"edges":[],"artboard":{"width":320,"height":320,"heightUnits":30}}';
  scaled jsonb;
  invalid jsonb;
begin
  perform public.validate_tutorial_extended_block(blank);
  if not study_private.graph_v152_fields(blank) then raise exception 'The empty graph must be covered by the writer guard.'; end if;
  scaled:=jsonb_set(blank,'{artboard,contentScale}','0.3')||
    '{"layers":[{"name":"A","folder":2,"members":[["shape",0]]},{"name":"B","folder":2,"members":[]}],"shapes":[{"type":"rect","x":3,"y":10,"w":0.3,"h":1,"visualScale":0.5}]}';
  perform public.validate_tutorial_extended_block(scaled);
  foreach invalid in array array[
     jsonb_set(blank,'{artboard,heightUnits}','29.999'),
     jsonb_set(blank,'{artboard,contentScale}','0'),
     jsonb_set(scaled,'{layers,0,folder}','"2"'),
     jsonb_set(scaled,'{layers,0,folder}','2.5'),
     jsonb_set(scaled,'{layers,0,folder}','257'),
     jsonb_set(scaled,'{shapes,0,w}','0.2'),
     jsonb_set(scaled,'{shapes,0,visualScale}','0'),
     blank||'{"edges":[["missing","missing"]]}'
  ] loop
     begin
       perform public.validate_tutorial_extended_block(invalid);
       raise exception 'Expected invalid Graph Studio data to be rejected.';
     exception when sqlstate '22023' then null;
     end;
  end loop;
end;
$verify$;
commit;
