begin;
set local lock_timeout='5s';
set local search_path='';
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.tutorial_catalog,public.tutorial_changes in share row exclusive mode;
lock table public.tutorial_drafts in share row exclusive mode;
lock table study_private.tutorial_reader_legacy_blocks in share row exclusive mode;

do $native_publish_guard$
declare expected record; target oid; c oid:='public.tutorial_catalog'::regclass;
 m oid:='study_private.tutorial_reader_legacy_blocks'::regclass; g oid:='public.check_tutorial_publication()'::regprocedure;
begin
 if current_user<>'postgres' or auth.uid() is not null then raise exception 'Run as the existing unimpersonated owner.';end if;
 if not exists(select 1 from pg_catalog.pg_class where oid=c and relkind='r' and relowner='postgres'::regrole
   and relrowsecurity and not relforcerowsecurity and relacl::text='{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}')
 or not exists(select 1 from pg_catalog.pg_class where oid=m and relkind='r' and relowner='postgres'::regrole
   and relrowsecurity and not relforcerowsecurity and relacl::text='{postgres=arwdDxtm/postgres}')
 or exists(select 1 from pg_catalog.pg_policy where polrelid in (c,m))
 or not exists(select 1 from pg_catalog.pg_constraint where conrelid=m and confrelid=c and contype='f' and confdeltype='c' and convalidated)
 or not exists(select 1 from pg_catalog.pg_trigger where tgrelid=c and tgname='tutorial_publication_check' and tgfoid=g
   and tgtype=23 and tgenabled='O' and not tgisinternal and tgnargs=0 and tgqual is null and tgattr::text='')
 or exists(select 1 from pg_catalog.pg_trigger where tgfoid=g and (tgrelid<>c or tgname<>'tutorial_publication_check'))
 then raise exception 'native-table rollback baseline: catalog/overlay/trigger authority differs.';end if;
 for expected in select * from (values
  ('public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)','5e4d46b20f41be79f345bac6b0695e21','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.check_tutorial_publication()','4066ee017a712da89b84904b8109c3b8','{postgres=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid)','a1ac6af63dea7bd7ad4395b6d9052604','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_rebase_tutorial_draft(text,jsonb,integer,integer,uuid)','e50dbe581bfa3b20c3b6975c0e98581b','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_save_tutorial(text,jsonb,integer)','0602751b1fc6d18fe6e1219217d94238','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_store_learning_tutorial(jsonb,integer)','6a7be0a345409771c4fc6abd9e78ade5','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_tutorial_document(text)','4bc5b021a603f0c96f31c47f2a8361e9','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true),
  ('public.admin_set_tutorial_publication(text,integer,boolean,uuid)','74e58fcdc6c7ef51d4b18721b5dc3f5a','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.validate_tutorial_body(text,jsonb)','ace0c5da540dc4d21c34718ddbaa766e','{postgres=X/postgres,service_role=X/postgres}','i',false),
  ('public.validate_tutorial_publication(text,jsonb)','75ad9bcd99bfdb63a0fb533b5e9468f7','{postgres=X/postgres,service_role=X/postgres}','v',true),
  ('public.validate_tutorial_extended_block(jsonb)','d722b002ca3f3778487239124208bf72','{postgres=X/postgres,service_role=X/postgres}','i',false),
  ('study_private.graph_v152_fields(jsonb)','056f15f0d649f5d4105f18236422fc83','{postgres=X/postgres}','i',false),
  ('public.get_tutorials()','3f4d524cc0cd1f390ee3563eacb0863c','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true),
  ('public.get_published_tutorial(text)','d01e5236cbf483e0a5cda44acdc37c54','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true),
  ('study_private.tutorial_reader_legacy_body(text,jsonb)','5f1166258e3560228b4372b62dda7307','{postgres=X/postgres}','s',false),
  ('study_private.tutorial_reader_conversion_matches(jsonb,jsonb)','56d3f0c765bb479f3a7af341ff21cd17','{postgres=X/postgres}','i',false),
  ('study_private.stage_tutorial_reader_legacy_block(text,text[],integer,jsonb,jsonb)','97336a32a6f1c77bc8242fac67c48e3e','{postgres=X/postgres}','v',false),
  ('study_private.tutorial_reader_cache_headers()','4b57080af6cba4f759a8dbed1f438b87','{postgres=X/postgres}','v',false),
  ('study_private.tutorial_reader_is_canonical()','33db1ac7b0f6044084787941e5c55eb1','{postgres=X/postgres}','s',false),
  ('public.get_my_studio_graph(uuid)','c63ab7af9a227f352110010cda8ca03d','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}','s',true),
  ('public.save_my_studio_graph(uuid,text,jsonb,integer)','dc816516c9c6864f152c411571661ca8','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}','v',true),
  ('study_private.project_tutorial_native_semantic_table(jsonb)','fd4e047adc84fe793bfca31830bf81ee','{postgres=X/postgres}','i',false),
  ('study_private.refresh_tutorial_native_table_overlays(text,integer,jsonb,jsonb,jsonb)','6c9251d1255f1482e6aa0bb0c4dca042','{postgres=X/postgres}','v',false)
 ) x(signature,definition_md5,acl,volatility,definer) loop
  target:=pg_catalog.to_regprocedure(expected.signature);
  if target is null or not exists(select 1 from pg_catalog.pg_proc p where p.oid=target and p.proowner='postgres'::regrole
   and (p.proacl::text=expected.acl or (
     expected.signature='public.admin_tutorial_document(text)'
     and p.proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'))
   and p.provolatile::text=expected.volatility and p.prosecdef=expected.definer
   and p.proconfig=array['search_path=""'] and pg_catalog.md5(pg_catalog.pg_get_functiondef(p.oid))=expected.definition_md5)
  then raise exception 'native-table rollback baseline: reviewed routine differs: %',expected.signature;end if;
 end loop;

end;
$native_publish_guard$;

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

create or replace function public.check_tutorial_publication()
returns trigger language plpgsql security definer set search_path='' as $function$
declare prior public.tutorial_catalog%rowtype; mapping record;
begin
 if new.published then
  perform public.validate_tutorial_publication(new.id,new.body);
  if study_private.graph_v152_fields(new.body) then
   -- In the publish RPC's INSERT ... ON CONFLICT DO UPDATE, PostgreSQL runs
   -- this BEFORE INSERT trigger as well as the final BEFORE UPDATE trigger.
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
    if (prior.body#>mapping.path) is distinct from mapping.canonical_block
       and (prior.published is distinct from true or prior.revision is distinct from mapping.source_revision
         or (prior.body#>mapping.path) is distinct from mapping.source_block
         or new.revision is distinct from prior.revision+1) then
     raise exception 'PUBLIC_READER_COMPATIBILITY_REQUIRED' using errcode='22023';
    end if;
   end loop;
  end if;
 end if;
 if tg_op='UPDATE' then
  delete from study_private.tutorial_reader_legacy_blocks m where m.tutorial_id=old.id
    and (new.id is distinct from old.id or (new.body#>m.path) is distinct from m.canonical_block);
 end if;
 return new;
end;
$function$;

drop function study_private.refresh_tutorial_native_table_overlays(text,integer,jsonb,jsonb,jsonb);

drop function study_private.project_tutorial_native_semantic_table(jsonb);

do $native_publish_guard$
declare expected record; target oid; c oid:='public.tutorial_catalog'::regclass;
 m oid:='study_private.tutorial_reader_legacy_blocks'::regclass; g oid:='public.check_tutorial_publication()'::regprocedure;
begin
 if current_user<>'postgres' or auth.uid() is not null then raise exception 'Run as the existing unimpersonated owner.';end if;
 if not exists(select 1 from pg_catalog.pg_class where oid=c and relkind='r' and relowner='postgres'::regrole
   and relrowsecurity and not relforcerowsecurity and relacl::text='{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}')
 or not exists(select 1 from pg_catalog.pg_class where oid=m and relkind='r' and relowner='postgres'::regrole
   and relrowsecurity and not relforcerowsecurity and relacl::text='{postgres=arwdDxtm/postgres}')
 or exists(select 1 from pg_catalog.pg_policy where polrelid in (c,m))
 or not exists(select 1 from pg_catalog.pg_constraint where conrelid=m and confrelid=c and contype='f' and confdeltype='c' and convalidated)
 or not exists(select 1 from pg_catalog.pg_trigger where tgrelid=c and tgname='tutorial_publication_check' and tgfoid=g
   and tgtype=23 and tgenabled='O' and not tgisinternal and tgnargs=0 and tgqual is null and tgattr::text='')
 or exists(select 1 from pg_catalog.pg_trigger where tgfoid=g and (tgrelid<>c or tgname<>'tutorial_publication_check'))
 then raise exception 'native-table rollback postcondition: catalog/overlay/trigger authority differs.';end if;
 for expected in select * from (values
  ('public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)','33b4cfd352e5ae14be1f9428b8a09783','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.check_tutorial_publication()','ae1d08d6c756913a0409d153dbe7a394','{postgres=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid)','a1ac6af63dea7bd7ad4395b6d9052604','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_rebase_tutorial_draft(text,jsonb,integer,integer,uuid)','e50dbe581bfa3b20c3b6975c0e98581b','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_save_tutorial(text,jsonb,integer)','0602751b1fc6d18fe6e1219217d94238','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_store_learning_tutorial(jsonb,integer)','6a7be0a345409771c4fc6abd9e78ade5','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.admin_tutorial_document(text)','4bc5b021a603f0c96f31c47f2a8361e9','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true),
  ('public.admin_set_tutorial_publication(text,integer,boolean,uuid)','74e58fcdc6c7ef51d4b18721b5dc3f5a','{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}','v',true),
  ('public.validate_tutorial_body(text,jsonb)','ace0c5da540dc4d21c34718ddbaa766e','{postgres=X/postgres,service_role=X/postgres}','i',false),
  ('public.validate_tutorial_publication(text,jsonb)','75ad9bcd99bfdb63a0fb533b5e9468f7','{postgres=X/postgres,service_role=X/postgres}','v',true),
  ('public.validate_tutorial_extended_block(jsonb)','d722b002ca3f3778487239124208bf72','{postgres=X/postgres,service_role=X/postgres}','i',false),
  ('study_private.graph_v152_fields(jsonb)','056f15f0d649f5d4105f18236422fc83','{postgres=X/postgres}','i',false),
  ('public.get_tutorials()','3f4d524cc0cd1f390ee3563eacb0863c','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true),
  ('public.get_published_tutorial(text)','d01e5236cbf483e0a5cda44acdc37c54','{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}','s',true),
  ('study_private.tutorial_reader_legacy_body(text,jsonb)','5f1166258e3560228b4372b62dda7307','{postgres=X/postgres}','s',false),
  ('study_private.tutorial_reader_conversion_matches(jsonb,jsonb)','56d3f0c765bb479f3a7af341ff21cd17','{postgres=X/postgres}','i',false),
  ('study_private.stage_tutorial_reader_legacy_block(text,text[],integer,jsonb,jsonb)','97336a32a6f1c77bc8242fac67c48e3e','{postgres=X/postgres}','v',false),
  ('study_private.tutorial_reader_cache_headers()','4b57080af6cba4f759a8dbed1f438b87','{postgres=X/postgres}','v',false),
  ('study_private.tutorial_reader_is_canonical()','33db1ac7b0f6044084787941e5c55eb1','{postgres=X/postgres}','s',false),
  ('public.get_my_studio_graph(uuid)','c63ab7af9a227f352110010cda8ca03d','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}','s',true),
  ('public.save_my_studio_graph(uuid,text,jsonb,integer)','dc816516c9c6864f152c411571661ca8','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}','v',true)
 ) x(signature,definition_md5,acl,volatility,definer) loop
  target:=pg_catalog.to_regprocedure(expected.signature);
  if target is null or not exists(select 1 from pg_catalog.pg_proc p where p.oid=target and p.proowner='postgres'::regrole
   and (p.proacl::text=expected.acl or (
     expected.signature='public.admin_tutorial_document(text)'
     and p.proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'))
   and p.provolatile::text=expected.volatility and p.prosecdef=expected.definer
   and p.proconfig=array['search_path=""'] and pg_catalog.md5(pg_catalog.pg_get_functiondef(p.oid))=expected.definition_md5)
  then raise exception 'native-table rollback postcondition: reviewed routine differs: %',expected.signature;end if;
 end loop;
 if pg_catalog.to_regprocedure('study_private.project_tutorial_native_semantic_table(jsonb)') is not null then raise exception 'native-table rollback postcondition: unexpected private helper.';end if;
 if pg_catalog.to_regprocedure('study_private.refresh_tutorial_native_table_overlays(text,integer,jsonb,jsonb,jsonb)') is not null then raise exception 'native-table rollback postcondition: unexpected private helper.';end if;
end;
$native_publish_guard$;

commit;
