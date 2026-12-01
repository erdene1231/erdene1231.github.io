-- Component of the review-only atomic native-table publication proposal.
-- The existing mapping is the authority for placement and the old reader
-- representation. A draft cannot create a mapping, move it, or choose its
-- source_block. Only the locked, marked publish RPC below calls this helper.
create function study_private.refresh_tutorial_native_table_overlays(
 p_id text,p_revision integer,p_prior jsonb,p_body jsonb,p_saved_draft jsonb)
returns void language plpgsql volatile security invoker set search_path='' as $function$
declare
 m record; updated_block jsonb; projected jsonb; prior_projection jsonb;
 masked_prior jsonb:=p_prior; masked_next jsonb:=p_body;
 changed boolean:=false; has_nonsemantic boolean:=false;
 edition text; edited_unkeyed text[]:='{}';
begin
 if auth.uid() is null or public.is_admin() is not true then
  raise exception 'Admin/actor mismatch.' using errcode='42501';
 end if;
 -- This also rejects removal of an incompatible visual whose prior mapping
 -- was already missing. A new draft can never repair an unproven source.
 begin
  perform study_private.tutorial_reader_legacy_body(p_id,p_prior);
 exception when sqlstate '22023' then
  if sqlerrm='TUTORIAL_READER_LEGACY_PROJECTION_REQUIRED' then
   raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
  end if;
  raise;
 end;
 for m in select o.* from study_private.tutorial_reader_legacy_blocks o
   where o.tutorial_id=p_id order by o.path for update loop
  if (p_prior#>m.path)::text is distinct from m.canonical_block::text
     or m.source_revision>=p_revision then
   raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
  end if;
  if m.canonical_block#>>'{lessonGrid,kind}'='table' then
   prior_projection:=study_private.project_tutorial_native_semantic_table(m.canonical_block);
   if prior_projection::text is distinct from m.source_block::text then
    raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
   end if;
  else
   has_nonsemantic:=true;
  end if;
  updated_block:=p_body#>m.path;
  if updated_block::text is not distinct from m.canonical_block::text then continue; end if;
  changed:=true;
  projected:=study_private.project_tutorial_native_semantic_table(updated_block);
  if m.canonical_block#>>'{lessonGrid,kind}' is distinct from 'table' or projected is null
     or (p_saved_draft#>m.path)::text is distinct from updated_block::text
     or (m.canonical_block->'key') is distinct from (updated_block->'key')
     or (m.canonical_block#>'{lessonGrid,frame}')::text is distinct from (updated_block#>'{lessonGrid,frame}')::text then
   raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
  end if;
  -- The projector verifies both boards/shapes against the immutable frame.
  -- Two unkeyed edits in one edition or an old twin have ambiguous identity.
  edition:=m.path[1];
  if exists(select 1 from study_private.tutorial_reader_legacy_blocks o
       where o.tutorial_id=p_id and o.path<>m.path
        and ((p_prior#>o.path)::text=updated_block::text
         or ((p_body#>o.path)::text=m.canonical_block::text and (p_prior#>o.path)::text<>m.canonical_block::text)
         or (o.path[1]=edition and ((p_prior#>o.path)::text=m.canonical_block::text
          or (p_prior#>o.path)->'key'=m.canonical_block->'key'))))
     or ((m.canonical_block ? 'key') is false and edition=any(edited_unkeyed)) then
   raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
  end if;
  if not (m.canonical_block ? 'key') then edited_unkeyed:=array_append(edited_unkeyed,edition); end if;
  masked_prior:=jsonb_set(masked_prior,m.path,'null'::jsonb,false);
  masked_next:=jsonb_set(masked_next,m.path,'null'::jsonb,false);
  update study_private.tutorial_reader_legacy_blocks set source_block=projected,
   canonical_block=updated_block,source_revision=p_revision where tutorial_id=p_id and path=m.path;
 end loop;
 -- Raw equality outside the changed paths preserves section identities,
 -- paragraph text, numeric scale and every other visual. Row updates above
 -- roll back along with this statement on any failure, including this guard.
 if changed and (has_nonsemantic or masked_prior::text is distinct from masked_next::text) then
  raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
 end if;
end;
$function$;
alter function study_private.refresh_tutorial_native_table_overlays(text,integer,jsonb,jsonb,jsonb) owner to postgres;
revoke all on function study_private.refresh_tutorial_native_table_overlays(text,integer,jsonb,jsonb,jsonb) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.admin_publish_tutorial_draft(p_id text, p_body jsonb, p_base_revision integer, p_draft_revision integer, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.tutorial_drafts%rowtype;t public.tutorial_catalog%rowtype;old_body jsonb;next_revision integer;remaining jsonb;writer_v152 boolean:=false;
begin
 if not public.is_admin() or auth.uid() is distinct from p_actor then raise exception 'Admin/actor mismatch.' using errcode='42501';end if;
 -- Protocol metadata is transient, not part of the reviewed document.
 if p_body ? '__erdeneGraphWriter' then
  if p_body->'__erdeneGraphWriter' is distinct from '152'::jsonb then
   raise exception 'INVALID_GRAPH_WRITER_PROTOCOL' using errcode='22023';
  end if;
  writer_v152:=true;p_body:=p_body-'__erdeneGraphWriter';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(72483161);
 select * into d from public.tutorial_drafts where tutorial_id=p_id and editor_id=auth.uid() for update;
 select * into t from public.tutorial_catalog where id=p_id for update;
 if d.tutorial_id is null or d.revision is distinct from p_draft_revision or d.base_revision is distinct from p_base_revision or coalesce(t.revision,0)<>p_base_revision then raise exception 'REVISION_CONFLICT: draft or publication changed.' using errcode='40001';end if;
 -- Do not read another editor's private work. Existing owner-admin authority
 -- and the document's revision checks precede this format compatibility gate.
 if not writer_v152 then
  if coalesce(study_private.graph_v152_fields(p_body),false)
   or coalesce(study_private.graph_v152_fields(d.body),false)
   or coalesce(study_private.graph_v152_fields(t.body),false) then
   raise exception 'GRAPH_WRITER_UPGRADE_REQUIRED' using errcode='22023';
  end if;
 end if;
 perform public.validate_tutorial_body(p_id,p_body);old_body:=coalesce(t.body,'{}'::jsonb);next_revision:=coalesce(t.revision,0)+1;
 if t.id is null then
  insert into public.tutorial_catalog(id,body,revision,published,published_at,updated_by)
   values(p_id,p_body,next_revision,true,now(),auth.uid());
 else
  -- Only this marker-aware draft publisher can refresh an existing overlay.
  -- Locks, actor, saved-draft revision and catalog CAS were verified above.
  if writer_v152 and t.published then
   perform study_private.refresh_tutorial_native_table_overlays(p_id,t.revision,t.body,p_body,d.body);
  end if;
  update public.tutorial_catalog set body=p_body,revision=next_revision,published=true,published_at=now(),updated_at=now(),updated_by=auth.uid()
   where id=p_id;
 end if;
 insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body) values(p_id,auth.uid(),next_revision,old_body,p_body);
 if d.body::text=p_body::text then delete from public.tutorial_drafts where tutorial_id=p_id and editor_id=auth.uid();
 else update public.tutorial_drafts set base_revision=next_revision,revision=revision+1,updated_at=now() where tutorial_id=p_id and editor_id=auth.uid() returning to_jsonb(tutorial_drafts)-'editor_id' into remaining;end if;
 return jsonb_build_object('body',p_body,'revision',next_revision,'published',true,'updated_at',now(),'draft',remaining);
end;
$function$;

create or replace function public.check_tutorial_publication()
returns trigger language plpgsql security definer set search_path='' as $function$
declare prior public.tutorial_catalog%rowtype; mapping record;
begin
 if new.published then
  perform public.validate_tutorial_publication(new.id,new.body);
  if study_private.graph_v152_fields(new.body) then
   -- Also support existing owner operations using INSERT ... ON CONFLICT.
   if tg_op='INSERT' then
    select c.id,c.body,c.revision,c.published into prior.id,prior.body,prior.revision,prior.published
     from public.tutorial_catalog c where c.id=new.id for update;
   else prior:=old; end if;
   if prior.id is distinct from new.id then
    raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
   end if;
   begin
    perform study_private.tutorial_reader_legacy_body(new.id,new.body);
   exception when sqlstate '22023' then
    if sqlerrm='TUTORIAL_READER_LEGACY_PROJECTION_REQUIRED' then
     raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
    end if;
    raise;
   end;
   for mapping in select m.* from study_private.tutorial_reader_legacy_blocks m
     where m.tutorial_id=new.id and (new.body#>m.path)=m.canonical_block loop
    if (prior.body#>mapping.path)::text is not distinct from mapping.canonical_block::text
       and (new.body#>mapping.path)::text is not distinct from mapping.canonical_block::text then
     continue;
    end if;
    if prior.published and prior.revision=mapping.source_revision and new.revision=prior.revision+1
       and (new.body#>mapping.path)::text is not distinct from mapping.canonical_block::text then
     -- Original owner-staged conversion of the exact published source.
     if (prior.body#>mapping.path)::text is not distinct from mapping.source_block::text then continue; end if;
     -- The only other transition consumes an already-refreshed private mapping.
     -- Check the authenticated publisher and its saved draft independently.
     if tg_op='UPDATE' and auth.uid() is not null and public.is_admin()
        and new.updated_by=auth.uid() and new.published_at=now()
        and study_private.project_tutorial_native_semantic_table(prior.body#>mapping.path) is not null
        and study_private.project_tutorial_native_semantic_table(mapping.canonical_block)::text
          is not distinct from mapping.source_block::text
        and exists(select 1 from public.tutorial_drafts d where d.tutorial_id=new.id and d.editor_id=auth.uid()
          and d.base_revision=prior.revision and (d.body#>mapping.path)::text=mapping.canonical_block::text) then
      continue;
     end if;
    end if;
    raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
   end loop;
  end if;
 end if;
 if tg_op='UPDATE' then
  -- A published authenticated write cannot discard a proven mapping. The
  -- reviewed unimpersonated owner rollback still prunes its restored sources.
  if new.published and auth.uid() is not null and exists(
     select 1 from study_private.tutorial_reader_legacy_blocks m where m.tutorial_id=old.id
       and (new.id is distinct from old.id or (new.body#>m.path)::text is distinct from m.canonical_block::text)) then
   raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
  end if;
  delete from study_private.tutorial_reader_legacy_blocks m where m.tutorial_id=old.id
    and (new.id is distinct from old.id or (new.body#>m.path) is distinct from m.canonical_block);
 end if;
 return new;
end;
$function$;
