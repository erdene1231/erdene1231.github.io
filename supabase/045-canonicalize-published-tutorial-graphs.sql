-- Re-save published tutorial graph/tree blocks with an explicit direction per edge.
-- Same figures and labels, no changes to tutorial drafts or private Graph Studio documents.
begin;

-- Share the tutorial editor's transaction lock. The row/table guards cover other writers.
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.tutorial_catalog, public.tutorial_drafts in share row exclusive mode;
create temporary table graph_format_stage (
 id text primary key, revision integer not null, before_body jsonb not null, after_body jsonb not null
) on commit drop;

create function pg_temp.canonical_tutorial_graphs(value jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $function$
declare
 ret jsonb;
 field record;
 style jsonb;
 styles jsonb:='[]'::jsonb;
 i integer;
 direction text;
begin
 if jsonb_typeof(value)='array' then
  select coalesce(jsonb_agg(pg_temp.canonical_tutorial_graphs(t.item) order by t.idx),'[]'::jsonb)
  into ret from jsonb_array_elements(value) with ordinality as t(item,idx);
  return ret;
 end if;
 if jsonb_typeof(value) is distinct from 'object' then return value; end if;
 if value->>'type'='diagram' and value->>'kind' in ('graph','tree') then
  if jsonb_typeof(value->'nodes') is distinct from 'array' or jsonb_typeof(value->'edges') is distinct from 'array'
     or (value?'directed' and jsonb_typeof(value->'directed') is distinct from 'boolean') then
   raise exception '045 malformed graph block' using errcode='22023';
  end if;
  if value?'edgeStyles' then
   if jsonb_typeof(value->'edgeStyles') is distinct from 'array' then raise exception '045 malformed edgeStyles' using errcode='22023'; end if;
   if jsonb_array_length(value->'edgeStyles')>jsonb_array_length(value->'edges') then raise exception '045 too many edge style entries' using errcode='22023'; end if;
  end if;
  for i in 0..jsonb_array_length(value->'edges')-1 loop
   style:=coalesce(value->'edgeStyles'->i,'{}'::jsonb);
   if jsonb_typeof(style) is distinct from 'object' then raise exception '045 malformed edge style' using errcode='22023'; end if;
   direction:=case when style?'direction' then style->>'direction'
    when value->'directed'='true'::jsonb then 'forward' else 'none' end;
   if direction is null or direction not in ('forward','reverse','both','none') then
    raise exception '045 unsupported edge direction' using errcode='22023';
   end if;
   styles:=styles||jsonb_build_array(jsonb_set(style,'{direction}',to_jsonb(direction)));
  end loop;
  return jsonb_set(value-'directed','{edgeStyles}',styles);
 end if;
 if value ?| array['sections','blocks','translations','en','mn'] then
  ret:=value;
  for field in select e.key,e.value from jsonb_each(ret) e
   where e.key in ('sections','blocks','translations','en','mn') loop
   ret:=jsonb_set(ret,array[field.key],pg_temp.canonical_tutorial_graphs(field.value),false);
  end loop;
  return ret;
 end if;
 return value;
end;
$function$;

DO $migrate$
declare
 expected_hash constant text:='a865d29c574cbda9281759b5e84abd75';
 expected_tutorials constant integer:=37;
 expected_blocks constant integer:=666;
 expected_edges constant integer:=4008;
 diagram_path constant jsonpath:='strict $.** ? (@.type == "diagram" && (@.kind == "graph" || @.kind == "tree"))';
 manifest_hash text;
 changed integer;
 actual_tutorials integer;
 actual_blocks integer;
 after_edges integer;
 all_explicit boolean;
 row_to_check record;
begin
 select count(*),md5(coalesce(string_agg(id||':'||revision||':'||md5(body::text),',' order by id),''))
 into actual_tutorials,manifest_hash
 from public.tutorial_catalog where published and jsonb_path_exists(body,diagram_path);
 if actual_tutorials<>expected_tutorials or manifest_hash is distinct from expected_hash then
  raise exception '045 tutorial manifest drift or already applied (rows %, hash %)', actual_tutorials,manifest_hash;
 end if;
 if exists(
   select 1 from public.tutorial_drafts d join public.tutorial_catalog t on t.id=d.tutorial_id
   where t.published and d.base_revision=t.revision and jsonb_path_exists(t.body,diagram_path)
 ) then raise exception '045 found a current saved draft; do not touch it without review';end if;

 insert into pg_temp.graph_format_stage(id,revision,before_body,after_body)
 select id,revision,body,pg_temp.canonical_tutorial_graphs(body)
 from public.tutorial_catalog where published and jsonb_path_exists(body,diagram_path)
 order by id;

 select count(*),coalesce(sum(jsonb_array_length(b.graph->'edges')),0),bool_and(
  not(b.graph?'directed') and
  (jsonb_array_length(b.graph->'edges')=0 or
   coalesce(jsonb_array_length(b.graph->'edgeStyles')=jsonb_array_length(b.graph->'edges'),false) and
   not exists(select 1 from jsonb_array_elements(b.graph->'edgeStyles') s(style) where not(s.style?'direction')))
 ) into actual_blocks,after_edges,all_explicit
 from pg_temp.graph_format_stage s cross join lateral jsonb_path_query(s.after_body,diagram_path) b(graph);
 if actual_blocks<>expected_blocks or after_edges<>expected_edges or all_explicit is distinct from true then
  raise exception '045 incomplete graph conversion (blocks %, edges %)',actual_blocks,after_edges;
 end if;

 for row_to_check in select * from pg_temp.graph_format_stage order by id loop
  if row_to_check.before_body=row_to_check.after_body
     or row_to_check.after_body is distinct from pg_temp.canonical_tutorial_graphs(row_to_check.after_body) then
   raise exception '045 unchanged or non-idempotent tutorial %',row_to_check.id;
  end if;
  perform public.validate_tutorial_body(row_to_check.id,row_to_check.after_body);
  perform public.validate_tutorial_publication(row_to_check.id,row_to_check.after_body);
 end loop;

 update public.tutorial_catalog t
  set body=s.after_body, revision=s.revision+1, updated_at=pg_catalog.clock_timestamp()
 from pg_temp.graph_format_stage s
 where t.id=s.id and t.published and t.revision=s.revision and t.body=s.before_body;
 get diagnostics changed=row_count;
 if changed<>expected_tutorials then raise exception '045 compare-and-swap changed only % rows',changed;end if;

 -- Keep a recoverable before/after in the existing private revision log.
 insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body)
 select id,null,revision+1,before_body,after_body from pg_temp.graph_format_stage order by id;
end;
$migrate$;
drop function pg_temp.canonical_tutorial_graphs(jsonb);
commit;
