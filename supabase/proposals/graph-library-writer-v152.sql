-- Graph-library half of the v152 writer handshake. Install before the tutorial guards.
-- Replaces no rows. Both the incoming document and the owner/revision-matched
-- current document are checked; the marker is a client capability, not authority.
begin;
set local lock_timeout = '5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);

do $before$
declare
  saver oid := 'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
  validator oid := 'public.validate_tutorial_extended_block(jsonb)'::regprocedure;
begin
  if auth.uid() is not null
     or to_regprocedure('study_private.graph_v152_fields(jsonb)') is not null
     or not exists (select 1 from pg_proc where oid=saver
       and md5(pg_get_functiondef(oid))='87e6d72942d5aa8d5d8b7a2ad9a6c7f7'
       and proowner='postgres'::regrole and prosecdef and provolatile='v'
       and proconfig=array['search_path=""']
       and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}')
     or not exists (select 1 from pg_proc where oid=validator
       and md5(pg_get_functiondef(oid))='d722b002ca3f3778487239124208bf72'
       and proowner='postgres'::regrole and not prosecdef and provolatile='i'
       and proconfig=array['search_path=""']
       and proacl::text='{postgres=X/postgres,service_role=X/postgres}') then
    raise exception 'Graph writer v152 requires the reviewed canvas validator and library saver.';
  end if;
end;
$before$;

create function study_private.graph_v152_fields(doc jsonb)
returns boolean
language sql immutable security invoker
set search_path = ''
as $predicate$
  select exists (
    select 1
    from (
      select doc as block
      union all
      select * from jsonb_path_query(doc, '$.sections[*].blocks[*]')
      union all
      select * from jsonb_path_query(doc, '$.translations.*.sections[*].blocks[*]')
    ) as blocks
    where block->>'type'='diagram' and block->>'kind' in ('graph','tree')
      and (block ? 'layers'
        or block#>>'{lessonGrid,kind}'='table'
        or exists (
          select 1 from jsonb_array_elements(case when jsonb_typeof(block->'nodes')='array'
            then block->'nodes' else '[]'::jsonb end) as n(node)
          where jsonb_typeof(node)='object' and node ? 'fixed'
        )
        or case when jsonb_typeof(block#>'{artboard,heightUnits}')='number'
          then (block#>>'{artboard,heightUnits}')::numeric < 100
            or mod((block#>>'{artboard,heightUnits}')::numeric, 1) <> 0
          else false end)
  )
$predicate$;
alter function study_private.graph_v152_fields(jsonb) owner to postgres;
revoke all on function study_private.graph_v152_fields(jsonb) from public, anon, authenticated, service_role;

do $update$
declare
  saver oid := 'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
  original text := pg_get_functiondef(saver);
  input_start text := $old$  if p_document is null or jsonb_typeof(p_document) is distinct from 'object'$old$;
  update_start text := $old$    if p_revision is null or p_revision < 1 then raise exception 'Invalid graph revision.'$old$;
  update_end text := $old$  end if;
  return public.get_my_studio_graph(saved_id);$old$;
  new_locals text := $add$  capable boolean := false; stored_revision integer; stored_document jsonb;
$add$;
  guard text := $add$  if p_id is not null then
    if p_revision is null or p_revision < 1 then raise exception 'Invalid graph revision.' using errcode='22023'; end if;
    select g.revision,g.document into stored_revision,stored_document
      from study_private.graph_studio_documents g where g.owner_id=actor and g.id=p_id for update;
    if not found then raise exception 'Saved graph not found.' using errcode='P0002'; end if;
    if stored_revision <> p_revision then raise exception 'Graph changed; reopen it before saving.' using errcode='40001'; end if;
  end if;
  if jsonb_typeof(p_document)='object' and p_document ? '__erdeneGraphWriter' then
    if p_document->'__erdeneGraphWriter' is distinct from '152'::jsonb then
      raise exception 'INVALID_GRAPH_WRITER_PROTOCOL' using errcode='22023';
    end if;
    capable := true;
    p_document := p_document - '__erdeneGraphWriter';
  end if;
  if not capable and (study_private.graph_v152_fields(stored_document) or study_private.graph_v152_fields(p_document)) then
    raise exception 'GRAPH_WRITER_UPGRADE_REQUIRED' using errcode='22023';
  end if;
$add$;
  locked_update text := $add$    update study_private.graph_studio_documents g
      set name=title, document=p_document, revision=g.revision+1, updated_at=pg_catalog.clock_timestamp()
      where g.owner_id=actor and g.id=p_id and g.revision=p_revision returning g.id into strict saved_id;
$add$;
  replaced text;
begin
  if strpos(original,input_start)=0 or strpos(original,update_start)=0
     or strpos(original,update_end)<=strpos(original,update_start) then
    raise exception 'Graph saver anchors changed.';
  end if;
  replaced := split_part(original,update_start,1) || locked_update || update_end || split_part(original,update_end,2);
  replaced := replace(replaced,'  saved_id uuid;',new_locals || '  saved_id uuid;');
  execute replace(replaced,input_start,guard || input_start);
end;
$update$;

do $after$
declare
  predicate oid := 'study_private.graph_v152_fields(jsonb)'::regprocedure;
  saver oid := 'public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure;
begin
  if not exists (select 1 from pg_proc where oid=predicate and md5(pg_get_functiondef(oid))='056f15f0d649f5d4105f18236422fc83'
       and proowner='postgres'::regrole
       and not prosecdef and provolatile='i' and proconfig=array['search_path=""']
       and proacl::text='{postgres=X/postgres}')
     or not exists (select 1 from pg_proc where oid=saver and md5(pg_get_functiondef(oid))='dc816516c9c6864f152c411571661ca8'
       and proowner='postgres'::regrole
       and prosecdef and provolatile='v' and proconfig=array['search_path=""']
       and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}') then
    raise exception 'Graph writer v152 postcondition differs.';
  end if;
end;
$after$;
commit;
