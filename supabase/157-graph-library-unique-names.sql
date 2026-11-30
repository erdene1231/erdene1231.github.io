-- Name uniqueness is per owner and enforced atomically, even across tabs.
-- The preflight refuses legacy duplicates instead of modifying anyone's data.
begin;
set local lock_timeout = '5s';
do $guard$
begin
 if auth.uid() is not null or md5(pg_get_functiondef('public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure))<>'7a365fae696c78de7e6ff35f6fffe61d'
   or md5(pg_get_functiondef('public.get_my_studio_graph(uuid)'::regprocedure))<>'112b3cf31cd5913f197e18f7dd119b42'
   or to_regprocedure('public.rename_my_studio_graph(uuid,text,integer)') is not null
 then raise exception 'Graph Library naming baseline differs.';end if;
 if exists(select 1 from study_private.graph_studio_documents
   group by owner_id,lower(btrim(name)) having count(*)>1) then
   raise exception 'Existing duplicate graph titles need review; no data changed.';
 end if;
end;
$guard$;
create unique index graph_studio_owner_normalized_name_key
 on study_private.graph_studio_documents(owner_id,lower(btrim(name)));

CREATE OR REPLACE FUNCTION public.save_my_studio_graph(p_id uuid, p_name text, p_document jsonb, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := auth.uid(); title text := pg_catalog.btrim(p_name);
  saved_id uuid; style jsonb; item jsonb; field text; collision text;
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
  if p_document - array['type','kind','directed','nodes','edges','edgeStyles','highlights','caption','shapes','shapesOnly','artboard','connectors','groups'] <> '{}'::jsonb then
    raise exception 'Unknown graph fields.' using errcode='22023';
  end if;
  perform public.validate_tutorial_extended_block(p_document);
  for item in select value from jsonb_array_elements(p_document->'nodes') loop
    if jsonb_typeof(item) is distinct from 'object'
       or item - array['id','label','x','y','color','textColor','annotation','annotationColor','annotationDx','annotationDy','form','size','height','radius'] <> '{}'::jsonb then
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
        or style - array['direction','label','color','labelDx','labelDy','width','arrowhead','arrowSize'] <> '{}'::jsonb then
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
exception when unique_violation then
  get stacked diagnostics collision = CONSTRAINT_NAME;
  if collision = 'graph_studio_owner_normalized_name_key' then
    raise exception 'GRAPH_NAME_TAKEN' using errcode='23505';
  end if;
  raise;
end;
$function$;

create function public.rename_my_studio_graph(p_id uuid,p_name text,p_revision integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $rename$
declare
 actor uuid := auth.uid(); title text := pg_catalog.btrim(p_name);
 saved_id uuid; old_name text; current_revision integer; collision text;
begin
 if actor is null then raise exception 'Sign in to use the graph library.' using errcode='42501';end if;
 if title is null or char_length(title) not between 1 and 100 then
  raise exception 'Graph name must contain 1–100 characters.' using errcode='22023';
 end if;
 if p_id is null or p_revision is null or p_revision < 1 then
  raise exception 'Invalid graph revision.' using errcode='22023';
 end if;
 select g.name,g.revision into old_name,current_revision
  from study_private.graph_studio_documents g where g.owner_id=actor and g.id=p_id for update;
 if not found then raise exception 'Saved graph not found.' using errcode='P0002';end if;
 if current_revision<>p_revision then raise exception 'Graph changed; reopen it before saving.' using errcode='40001';end if;
 if old_name=title then return public.get_my_studio_graph(p_id);end if;
 update study_private.graph_studio_documents g
  set name=title,revision=g.revision+1,updated_at=pg_catalog.clock_timestamp()
  where g.owner_id=actor and g.id=p_id and g.revision=p_revision returning id into saved_id;
 return public.get_my_studio_graph(saved_id);

exception when unique_violation then
  get stacked diagnostics collision = CONSTRAINT_NAME;
  if collision = 'graph_studio_owner_normalized_name_key' then
    raise exception 'GRAPH_NAME_TAKEN' using errcode='23505';
  end if;
  raise;
end;
$rename$;
revoke all on function public.rename_my_studio_graph(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.rename_my_studio_graph(uuid,text,integer) to authenticated;

do $check$
begin
 if has_function_privilege('anon','public.rename_my_studio_graph(uuid,text,integer)','execute')
   or not has_function_privilege('authenticated','public.rename_my_studio_graph(uuid,text,integer)','execute')
   or not exists(select 1 from pg_proc where oid='public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure
    and pg_get_userbyid(proowner)='postgres'
    and proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'
    and prosecdef and provolatile='v' and proconfig=array['search_path=""'])
 then raise exception 'Unexpected graph Library naming privileges.';end if;
end;
$check$;
commit;
