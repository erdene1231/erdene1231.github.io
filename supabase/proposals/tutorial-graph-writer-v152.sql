-- Review-only v152 writer gate. Apply after the graph-library writer gate.
-- The exact existing RPC signatures and grants are preserved. No content writes.
-- Immutable tutorial history is still preserved by the existing history INSERTs.
-- Historical version reads are not writes; no other editor's draft is scanned.
-- The final intentional-null graph read response is the only capability signal.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
do $baseline$
declare
 expected record; target oid;
begin
 if auth.uid() is not null then raise exception 'Run as the unimpersonated function owner.';end if;
 for expected in select * from (values
  ('public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid)','55d7fa5a2b24bcb99554f61cc01e8768','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)','81108a26f946a44fdb092377979d0ce6','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_rebase_tutorial_draft(text,jsonb,integer,integer,uuid)','01f6a8cd2db1ea5602240a2b4feef690','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_save_tutorial(text,jsonb,integer)','28f80adfe60e7d936995c61cf76f6f96','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_store_learning_tutorial(jsonb,integer)','6fa7841d73c7a425cff10847acea33fc','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.get_my_studio_graph(uuid)','112b3cf31cd5913f197e18f7dd119b42','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}','s',true),
  ('public.save_my_studio_graph(uuid,text,jsonb,integer)','dc816516c9c6864f152c411571661ca8','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}','v',true),
  ('study_private.graph_v152_fields(jsonb)','056f15f0d649f5d4105f18236422fc83','{postgres=X/postgres}','i',false),
  ('public.validate_tutorial_extended_block(jsonb)','d722b002ca3f3778487239124208bf72','{postgres=X/postgres,service_role=X/postgres}','i',false),
  ('public.validate_tutorial_body(text,jsonb)','ace0c5da540dc4d21c34718ddbaa766e','{postgres=X/postgres,service_role=X/postgres}','i',false),
  ('public.validate_tutorial_publication(text,jsonb)','75ad9bcd99bfdb63a0fb533b5e9468f7','{postgres=X/postgres,service_role=X/postgres}','v',true)
 ) x(signature,definition_md5,acl,volatility,definer) loop
  target:=pg_catalog.to_regprocedure(expected.signature);
  if target is null or not exists(select 1 from pg_catalog.pg_proc p where p.oid=target
      and p.proowner::regrole::text='postgres' and pg_catalog.pg_has_role(current_user,p.proowner,'USAGE')
      and p.proacl::text=expected.acl and p.provolatile::text=expected.volatility
      and p.prosecdef=expected.definer and p.proconfig=array['search_path=""'])
     or pg_catalog.md5(pg_catalog.pg_get_functiondef(target)) is distinct from expected.definition_md5 then
   raise exception 'v152 tutorial writer baseline differs: %',expected.signature;
  end if;
 end loop;
end;
$baseline$;

CREATE OR REPLACE FUNCTION public.admin_save_tutorial_draft(p_id text, p_body jsonb, p_base_revision integer, p_draft_revision integer, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.tutorial_drafts%rowtype;writer_v152 boolean:=false;
begin
 if not public.is_admin() or auth.uid() is distinct from p_actor then raise exception 'Admin/actor mismatch.' using errcode='42501';end if;
 -- Protocol metadata is transient, not part of the reviewed document.
 if p_body ? '__erdeneGraphWriter' then
  if p_body->'__erdeneGraphWriter' is distinct from '152'::jsonb then
   raise exception 'INVALID_GRAPH_WRITER_PROTOCOL' using errcode='22023';
  end if;
  writer_v152:=true;p_body:=p_body-'__erdeneGraphWriter';
 end if;
 if p_id is null or p_id !~ '^[a-z0-9-]{1,80}$' or jsonb_typeof(p_body) is distinct from 'object' or p_body->>'id' is distinct from p_id or pg_column_size(p_body)>1500000 or p_base_revision is null or p_base_revision<0 or p_draft_revision is null or p_draft_revision<0 then raise exception 'Invalid draft.' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(72483161);
 select * into d from public.tutorial_drafts where tutorial_id=p_id and editor_id=auth.uid() for update;
 if coalesce(d.revision,0)<>p_draft_revision then raise exception 'REVISION_CONFLICT: draft changed.' using errcode='40001';end if;
 if d.tutorial_id is not null and d.base_revision<>p_base_revision then raise exception 'REVISION_CONFLICT: draft base changed.' using errcode='40001';end if;
 -- Do not read another editor's private work. Existing owner-admin authority
 -- and the document's revision checks precede this format compatibility gate.
 if not writer_v152 then
  if coalesce(study_private.graph_v152_fields(p_body),false)
   or coalesce(study_private.graph_v152_fields(d.body),false)
   or exists(select 1 from public.tutorial_catalog c where c.id=p_id and study_private.graph_v152_fields(c.body)) then
   raise exception 'GRAPH_WRITER_UPGRADE_REQUIRED' using errcode='22023';
  end if;
 end if;
 insert into public.tutorial_drafts(tutorial_id,editor_id,body,base_revision,revision) values(p_id,auth.uid(),p_body,p_base_revision,1)
 on conflict(tutorial_id,editor_id) do update set body=excluded.body,revision=tutorial_drafts.revision+1,updated_at=now()
 returning * into d;return to_jsonb(d)-'editor_id';
end;
$function$;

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
 insert into public.tutorial_catalog(id,body,revision,published,published_at,updated_by) values(p_id,p_body,next_revision,true,now(),auth.uid())
 on conflict(id) do update set body=excluded.body,revision=excluded.revision,published=true,published_at=now(),updated_at=now(),updated_by=auth.uid();
 insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body) values(p_id,auth.uid(),next_revision,old_body,p_body);
 if d.body=p_body then delete from public.tutorial_drafts where tutorial_id=p_id and editor_id=auth.uid();
 else update public.tutorial_drafts set base_revision=next_revision,revision=revision+1,updated_at=now() where tutorial_id=p_id and editor_id=auth.uid() returning to_jsonb(tutorial_drafts)-'editor_id' into remaining;end if;
 return jsonb_build_object('body',p_body,'revision',next_revision,'published',true,'updated_at',now(),'draft',remaining);
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_rebase_tutorial_draft(p_id text, p_body jsonb, p_current_revision integer, p_draft_revision integer, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.tutorial_drafts%rowtype;current_revision integer;writer_v152 boolean:=false;
begin
 if not public.is_admin() or auth.uid() is distinct from p_actor then raise exception 'Admin/actor mismatch.' using errcode='42501';end if;
 -- Protocol metadata is transient, not part of the reviewed document.
 if p_body ? '__erdeneGraphWriter' then
  if p_body->'__erdeneGraphWriter' is distinct from '152'::jsonb then
   raise exception 'INVALID_GRAPH_WRITER_PROTOCOL' using errcode='22023';
  end if;
  writer_v152:=true;p_body:=p_body-'__erdeneGraphWriter';
 end if;
 if p_id is null or p_id !~ '^[a-z0-9-]{1,80}$' or jsonb_typeof(p_body) is distinct from 'object' or p_body->>'id' is distinct from p_id or pg_column_size(p_body)>1500000 then raise exception 'Invalid draft.' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(72483161);
 select revision into current_revision from public.tutorial_catalog where id=p_id for update;
 select * into d from public.tutorial_drafts where tutorial_id=p_id and editor_id=auth.uid() for update;
 if coalesce(current_revision,0) is distinct from p_current_revision or coalesce(d.revision,0) is distinct from p_draft_revision then raise exception 'REVISION_CONFLICT: compare the latest versions again.' using errcode='40001';end if;
 -- Do not read another editor's private work. Existing owner-admin authority
 -- and the document's revision checks precede this format compatibility gate.
 if not writer_v152 then
  if coalesce(study_private.graph_v152_fields(p_body),false)
   or coalesce(study_private.graph_v152_fields(d.body),false)
   or exists(select 1 from public.tutorial_catalog c where c.id=p_id and study_private.graph_v152_fields(c.body)) then
   raise exception 'GRAPH_WRITER_UPGRADE_REQUIRED' using errcode='22023';
  end if;
 end if;
 insert into public.tutorial_drafts(tutorial_id,editor_id,body,base_revision,revision) values(p_id,auth.uid(),p_body,p_current_revision,1)
 on conflict(tutorial_id,editor_id) do update set body=excluded.body,base_revision=excluded.base_revision,revision=tutorial_drafts.revision+1,updated_at=now()
 returning * into d;
 return to_jsonb(d)-'editor_id';
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_save_tutorial(p_id text, p_body jsonb, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare old public.tutorial_catalog%rowtype; saved public.tutorial_catalog%rowtype;writer_v152 boolean:=false;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Admin эрх шаардлагатай.' using errcode='42501'; end if;
 -- Protocol metadata is transient, not part of the reviewed document.
 if p_body ? '__erdeneGraphWriter' then
  if p_body->'__erdeneGraphWriter' is distinct from '152'::jsonb then
   raise exception 'INVALID_GRAPH_WRITER_PROTOCOL' using errcode='22023';
  end if;
  writer_v152:=true;p_body:=p_body-'__erdeneGraphWriter';
 end if;
 perform public.validate_tutorial_body(p_id,p_body);
 perform pg_catalog.pg_advisory_xact_lock(72483161);
 select * into old from public.tutorial_catalog where id=p_id for update;
 if not found then raise exception 'Tutorial not found.' using errcode='22023'; end if;
 if p_revision is distinct from old.revision then raise exception 'REVISION_CONFLICT: reload this tutorial.' using errcode='40001'; end if;
 -- Do not read another editor's private work. Existing owner-admin authority
 -- and the document's revision checks precede this format compatibility gate.
 if not writer_v152 then
  if coalesce(study_private.graph_v152_fields(p_body),false)
   or coalesce(study_private.graph_v152_fields(old.body),false)
   or exists(select 1 from public.tutorial_drafts own_draft where own_draft.tutorial_id=p_id
     and own_draft.editor_id=auth.uid() and study_private.graph_v152_fields(own_draft.body)) then
   raise exception 'GRAPH_WRITER_UPGRADE_REQUIRED' using errcode='22023';
  end if;
 end if;
 update public.tutorial_catalog set body=p_body,revision=old.revision+1,updated_at=now(),updated_by=auth.uid() where id=p_id returning * into saved;
 insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body) values(p_id,auth.uid(),saved.revision,old.body,saved.body);
 return jsonb_build_object('body',saved.body,'revision',saved.revision);
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_store_learning_tutorial(p_body jsonb, p_revision integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare tid text:=p_body->>'id';current_row public.tutorial_catalog%rowtype;writer_v152 boolean:=false;
begin
 if not public.is_admin() then raise exception 'Admin эрх шаардлагатай.' using errcode='42501';end if;
 -- Protocol metadata is transient, not part of the reviewed document.
 if p_body ? '__erdeneGraphWriter' then
  if p_body->'__erdeneGraphWriter' is distinct from '152'::jsonb then
   raise exception 'INVALID_GRAPH_WRITER_PROTOCOL' using errcode='22023';
  end if;
  writer_v152:=true;p_body:=p_body-'__erdeneGraphWriter';
 end if;
 perform public.validate_tutorial_body(tid,p_body);perform pg_catalog.pg_advisory_xact_lock(72483161);
 select * into current_row from public.tutorial_catalog where id=tid for update;
 if found then
  -- The guarded direct writer performs the revision and locked existing-row checks.
  return public.admin_save_tutorial(tid,case when writer_v152 then p_body||jsonb_build_object('__erdeneGraphWriter',152) else p_body end,p_revision);
 end if;
 if p_revision<>0 then raise exception 'REVISION_CONFLICT: reload tutorial.' using errcode='40001';end if;
 -- Do not read another editor's private work. Existing owner-admin authority
 -- and the document's revision checks precede this format compatibility gate.
 if not writer_v152 then
  if coalesce(study_private.graph_v152_fields(p_body),false)
   or exists(select 1 from public.tutorial_drafts own_draft where own_draft.tutorial_id=tid
     and own_draft.editor_id=auth.uid() and study_private.graph_v152_fields(own_draft.body)) then
   raise exception 'GRAPH_WRITER_UPGRADE_REQUIRED' using errcode='22023';
  end if;
 end if;
 insert into public.tutorial_catalog(id,body,revision,updated_by) values(tid,p_body,1,auth.uid());
 return jsonb_build_object('body',p_body,'revision',1);
end;
$function$;

-- This intentional-null capability probe does not read a graph row. The
-- pre-existing sign-in check, owner-restricted ordinary reads and ACL stay.
-- It is installed only after every body-writing guard above has succeeded.
do $capability$
declare
 target oid:='public.get_my_studio_graph(uuid)'::regprocedure;
 expected record; checked oid;
 old_definition text:=pg_catalog.pg_get_functiondef(target);
 marker text:=$old$  select jsonb_build_object('id',g.id,'name',g.name,'document',g.document,'revision',g.revision,'updated_at',g.updated_at)$old$;
 capability text:=$new$  if p_id is null then return jsonb_build_object('graphWriterProtocol',152);end if;
$new$;
begin
 -- Confirm every installed guard's actual postimage before advertising support.
 for expected in select * from (values
  ('public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid)','a1ac6af63dea7bd7ad4395b6d9052604','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)','33b4cfd352e5ae14be1f9428b8a09783','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_rebase_tutorial_draft(text,jsonb,integer,integer,uuid)','e50dbe581bfa3b20c3b6975c0e98581b','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_save_tutorial(text,jsonb,integer)','0602751b1fc6d18fe6e1219217d94238','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_store_learning_tutorial(jsonb,integer)','6a7be0a345409771c4fc6abd9e78ade5','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.save_my_studio_graph(uuid,text,jsonb,integer)','dc816516c9c6864f152c411571661ca8','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}','v',true),
  ('study_private.graph_v152_fields(jsonb)','056f15f0d649f5d4105f18236422fc83','{postgres=X/postgres}','i',false)
 ) x(signature,definition_md5,acl,volatility,definer) loop
  checked:=pg_catalog.to_regprocedure(expected.signature);
  if checked is null or not exists(select 1 from pg_catalog.pg_proc p where p.oid=checked
      and p.proowner::regrole::text='postgres' and p.proacl::text=expected.acl
      and p.provolatile::text=expected.volatility and p.prosecdef=expected.definer
      and p.proconfig=array['search_path=""'])
     or pg_catalog.md5(pg_catalog.pg_get_functiondef(checked)) is distinct from expected.definition_md5 then
   raise exception 'v152 tutorial writer postcondition differs: %',expected.signature;
  end if;
 end loop;
 if pg_catalog.length(old_definition)-pg_catalog.length(pg_catalog.replace(old_definition,marker,''))<>pg_catalog.length(marker) then
  raise exception 'v152 capability baseline changed.';
 end if;
 execute pg_catalog.replace(old_definition,marker,capability||marker);
 if pg_catalog.md5(pg_catalog.pg_get_functiondef(target)) is distinct from 'c63ab7af9a227f352110010cda8ca03d'
    or not exists(select 1 from pg_catalog.pg_proc p where p.oid=target
       and p.proowner::regrole::text='postgres' and p.prosecdef and p.provolatile='s'
       and p.proconfig=array['search_path=""'] and p.proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}') then
  raise exception 'v152 capability postcondition differs.';
 end if;
end;
$capability$;
commit;
