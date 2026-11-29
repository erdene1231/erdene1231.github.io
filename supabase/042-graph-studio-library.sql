-- Private per-account Graph Studio documents. No writes to existing application data.
-- Apply after verifying the installed tutorial extended-block validator and 042 absence.
begin;

create table study_private.graph_studio_documents (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (name = pg_catalog.btrim(name) and pg_catalog.char_length(name) between 1 and 100),
  document jsonb not null check (pg_catalog.octet_length(document::text) <= 100000),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default pg_catalog.now()
);
create index graph_studio_documents_owner_recent
  on study_private.graph_studio_documents (owner_id, updated_at desc, id);
alter table study_private.graph_studio_documents enable row level security;
revoke all on table study_private.graph_studio_documents from public, anon, authenticated;

create function public.list_my_studio_graphs() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := auth.uid(); result jsonb;
begin
  if actor is null then raise exception 'Sign in to use the graph library.' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'updated_at', g.updated_at)
    order by g.updated_at desc, g.id),'[]'::jsonb) into result
    from study_private.graph_studio_documents g where g.owner_id = actor;
  return result;
end;
$$;

create function public.get_my_studio_graph(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := auth.uid(); result jsonb;
begin
  if actor is null then raise exception 'Sign in to use the graph library.' using errcode='42501'; end if;
  select jsonb_build_object('id',g.id,'name',g.name,'document',g.document,'revision',g.revision,'updated_at',g.updated_at)
    into result from study_private.graph_studio_documents g where g.owner_id=actor and g.id=p_id;
  if not found then raise exception 'Saved graph not found.' using errcode='P0002'; end if;
  return result;
end;
$$;

create function public.save_my_studio_graph(p_id uuid, p_name text, p_document jsonb, p_revision integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid(); title text := pg_catalog.btrim(p_name);
  saved_id uuid; style jsonb; item jsonb; field text;
begin
  if actor is null then raise exception 'Sign in to use the graph library.' using errcode='42501'; end if;
  if title is null or char_length(title) not between 1 and 100 then
    raise exception 'Graph name must contain 1–100 characters.' using errcode='22023';
  end if;
  if p_document is null or jsonb_typeof(p_document) is distinct from 'object'
     or p_document->>'type' is distinct from 'diagram' or coalesce(p_document->>'kind','') not in ('graph','tree')
     or octet_length(p_document::text) > 100000 then
    raise exception 'Invalid graph document or document exceeds 100 KB.' using errcode='22023';
  end if;
  if p_document ? 'directed' and jsonb_typeof(p_document->'directed') is distinct from 'boolean' then
    raise exception 'Invalid default graph direction.' using errcode='22023';
  end if;
  if p_document - array['type','kind','directed','nodes','edges','edgeStyles','highlights','caption'] <> '{}'::jsonb then
    raise exception 'Unknown graph fields.' using errcode='22023';
  end if;
  perform public.validate_tutorial_extended_block(p_document);
  for item in select value from jsonb_array_elements(p_document->'nodes') loop
    if jsonb_typeof(item) is distinct from 'object'
       or item - array['id','label','x','y','color','textColor','annotation','annotationColor','annotationDx','annotationDy'] <> '{}'::jsonb then
      raise exception 'Invalid graph node.' using errcode='22023';
    end if;
    foreach field in array array['color','textColor','annotationColor'] loop
      if item ? field and (jsonb_typeof(item->field) is distinct from 'string' or (item->>field) !~ '^#[0-9A-Fa-f]{6}$') then
        raise exception 'Invalid graph node color.' using errcode='22023';
      end if;
    end loop;
    if item ? 'annotation' and (jsonb_typeof(item->'annotation') is distinct from 'string' or char_length(item->>'annotation') > 100) then
      raise exception 'Invalid graph node annotation.' using errcode='22023';
    end if;
    foreach field in array array['annotationDx','annotationDy'] loop
      if item ? field then
        if jsonb_typeof(item->field) is distinct from 'number' then raise exception 'Invalid graph annotation offset.' using errcode='22023'; end if;
        if abs((item->>field)::numeric) > 100 then raise exception 'Invalid graph annotation offset.' using errcode='22023'; end if;
      end if;
    end loop;
  end loop;
  for item in select value from jsonb_array_elements(p_document->'edges') loop
    if jsonb_typeof(item->0) is distinct from 'string' or jsonb_typeof(item->1) is distinct from 'string' then
      raise exception 'Invalid graph endpoint.' using errcode='22023';
    end if;
  end loop;
  if p_document ? 'edgeStyles' then
    if jsonb_typeof(p_document->'edgeStyles') is distinct from 'array' then
      raise exception 'Invalid edge styles.' using errcode='22023';
    end if;
    if jsonb_array_length(p_document->'edgeStyles') > jsonb_array_length(p_document->'edges') then
      raise exception 'Invalid edge styles.' using errcode='22023';
    end if;
    for style in select value from jsonb_array_elements(p_document->'edgeStyles') loop
      if jsonb_typeof(style) is distinct from 'object'
        or style - array['direction','label','color','labelDx','labelDy'] <> '{}'::jsonb then
        raise exception 'Invalid edge style.' using errcode='22023';
      end if;
      if style ? 'direction' and (jsonb_typeof(style->'direction') is distinct from 'string'
          or (style->>'direction') not in ('forward','reverse','both','none')) then
        raise exception 'Invalid edge direction.' using errcode='22023';
      end if;
      if style ? 'color' and (jsonb_typeof(style->'color') is distinct from 'string' or (style->>'color') !~ '^#[0-9A-Fa-f]{6}$') then
        raise exception 'Invalid graph edge color.' using errcode='22023';
      end if;
      if style ? 'label' and (jsonb_typeof(style->'label') is distinct from 'string' or char_length(style->>'label') > 100) then
        raise exception 'Invalid graph edge label.' using errcode='22023';
      end if;
      foreach field in array array['labelDx','labelDy'] loop
        if style ? field then
          if jsonb_typeof(style->field) is distinct from 'number' then raise exception 'Invalid graph edge label offset.' using errcode='22023'; end if;
          if abs((style->>field)::numeric) > 100 then raise exception 'Invalid graph edge label offset.' using errcode='22023'; end if;
        end if;
      end loop;
    end loop;
  end if;
  if p_id is null then
    if p_revision is distinct from 0 then raise exception 'Invalid initial revision.' using errcode='22023'; end if;
    -- Serialize creation for this owner only so concurrent saves cannot exceed the cap.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 425817));
    if (select count(*) from study_private.graph_studio_documents g where g.owner_id=actor) >= 100 then
      raise exception 'Graph library limit is 100 graphs per account.' using errcode='22023';
    end if;
    insert into study_private.graph_studio_documents(owner_id,name,document) values(actor,title,p_document)
      returning id into saved_id;
  else
    if p_revision is null or p_revision < 1 then raise exception 'Invalid graph revision.' using errcode='22023'; end if;
    update study_private.graph_studio_documents g
      set name=title, document=p_document, revision=g.revision+1, updated_at=pg_catalog.clock_timestamp()
      where g.owner_id=actor and g.id=p_id and g.revision=p_revision returning g.id into saved_id;
    if not found then
      if exists(select 1 from study_private.graph_studio_documents g where g.owner_id=actor and g.id=p_id) then
        raise exception 'Graph changed; reopen it before saving.' using errcode='40001';
      end if;
      raise exception 'Saved graph not found.' using errcode='P0002';
    end if;
  end if;
  return public.get_my_studio_graph(saved_id);
end;
$$;

revoke all on function public.list_my_studio_graphs() from public, anon, authenticated;
revoke all on function public.get_my_studio_graph(uuid) from public, anon, authenticated;
revoke all on function public.save_my_studio_graph(uuid,text,jsonb,integer) from public, anon, authenticated;
grant execute on function public.list_my_studio_graphs() to authenticated;
grant execute on function public.get_my_studio_graph(uuid) to authenticated;
grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to authenticated;
notify pgrst, 'reload schema';
commit;
