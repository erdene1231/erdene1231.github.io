-- Publish validated Studio graphics losslessly to canonical readers. Legacy
-- tabs keep proven projections and see a refresh note for unsupported blocks.
-- This migration intentionally makes no data, RLS, trigger or grant changes.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483161);

create function study_private.tutorial_reader_safe_legacy_body(p_id text,p_body jsonb)
returns jsonb language plpgsql stable security invoker set search_path='' as $body$
declare result jsonb:=p_body; item record; projected jsonb;
begin
 begin
  return study_private.tutorial_reader_legacy_body(p_id,p_body);
 exception when sqlstate '22023' then
  if sqlerrm <> 'TUTORIAL_READER_LEGACY_PROJECTION_REQUIRED' then raise; end if;
 end;
 for item in select o.path,o.source_block,o.canonical_block
  from study_private.tutorial_reader_legacy_blocks o where o.tutorial_id=p_id order by o.path loop
  if (p_body#>item.path)::text is not distinct from item.canonical_block::text then
   result:=jsonb_set(result,item.path,item.source_block,false);
  end if;
 end loop;
 for item in
  select array['sections',(s.n-1)::text,'blocks',(b.n-1)::text] path,'mn' language,b.value
   from jsonb_array_elements(coalesce(result->'sections','[]')) with ordinality s(value,n)
   cross join lateral jsonb_array_elements(coalesce(s.value->'blocks','[]')) with ordinality b(value,n)
  union all
  select array['translations',e.key,'sections',(s.n-1)::text,'blocks',(b.n-1)::text],e.key,b.value
   from jsonb_each(coalesce(result->'translations','{}')) e
   cross join lateral jsonb_array_elements(coalesce(e.value->'sections','[]')) with ordinality s(value,n)
   cross join lateral jsonb_array_elements(coalesce(s.value->'blocks','[]')) with ordinality b(value,n)
 loop
  if not study_private.graph_v152_fields(item.value) then continue; end if;
  projected:=null;
  if item.value#>>'{lessonGrid,kind}'='table' then
   projected:=study_private.project_tutorial_native_semantic_table(item.value);
  end if;
  if projected is null or study_private.graph_v152_fields(projected) then
   projected:=jsonb_build_object('type','p','text',case when item.language='en'
     then 'Refresh this page to see the Graph Studio diagram.'
     else 'Graph Studio-ийн дүрсийг харахын тулд хуудсаа шинэчилнэ үү.' end);
  end if;
  result:=jsonb_set(result,item.path,projected,false);
 end loop;
 if study_private.graph_v152_fields(result) then
  raise exception 'TUTORIAL_READER_LEGACY_PROJECTION_REQUIRED' using errcode='22023';
 end if;
 return result;
end;
$body$;
alter function study_private.tutorial_reader_safe_legacy_body(text,jsonb) owner to postgres;
revoke all on function study_private.tutorial_reader_safe_legacy_body(text,jsonb) from public,anon,authenticated,service_role;

do $patch$
declare entry record; original text; modified text; g oid:='public.check_tutorial_publication()'::regprocedure;
 publisher oid:='public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)'::regprocedure;
 old_acl aclitem[];
begin
 if auth.uid() is not null or not exists(select 1 from pg_catalog.pg_trigger
   where tgrelid='public.tutorial_catalog'::regclass and tgname='tutorial_publication_check'
   and tgfoid=g and tgenabled='O' and tgtype=23 and not tgisinternal)
   or md5(pg_get_functiondef(g))<>'4066ee017a712da89b84904b8109c3b8'
   or md5(pg_get_functiondef(publisher))<>'5e4d46b20f41be79f345bac6b0695e21'
   or exists(select 1 from pg_catalog.pg_proc where oid in (g,publisher)
      and (proowner<>'postgres'::regrole or not prosecdef or proconfig is distinct from array['search_path=""'])) then
  raise exception 'Modern publication baseline differs.';
 end if;
 original:=pg_get_functiondef(publisher);
 modified:=replace(original,'writer_v152 boolean:=false;', 'writer_v152 boolean:=false; prior_publish_context text;');
 modified:=replace(modified,' if t.id is null then', $s$ prior_publish_context:=current_setting('erdene.tutorial_modern_publish',true);
 if writer_v152 then perform set_config('erdene.tutorial_modern_publish','1',true); end if;
 if t.id is null then$s$);
 modified:=replace(modified,$s$   perform study_private.refresh_tutorial_native_table_overlays(p_id,t.revision,t.body,p_body,d.body);$s$,$s$   begin
    perform study_private.refresh_tutorial_native_table_overlays(p_id,t.revision,t.body,p_body,d.body);
   exception when sqlstate '22023' then
    -- An old projection is optional for canonical readers. Discard partial
    -- overlay updates in this subtransaction, never swallow another error.
    if sqlerrm<>'PUBLIC_READER_COMPATIBILITY_REQUIRED' then raise; end if;
   end;$s$);
 modified:=replace(modified,' insert into public.tutorial_changes', $s$ if writer_v152 then perform set_config('erdene.tutorial_modern_publish',coalesce(prior_publish_context,''),true); end if;
 insert into public.tutorial_changes$s$);
 if modified=original or strpos(modified,'prior_publish_context:=')=0 or strpos(modified,'coalesce(prior_publish_context')=0
  or strpos(modified,'Discard partial')=0 then raise exception 'Modern publication writer patch did not match.'; end if;
 select proacl into old_acl from pg_proc where oid=publisher;execute modified;
 if pg_get_functiondef(publisher) is distinct from modified or (select proacl from pg_proc where oid=publisher) is distinct from old_acl then
  raise exception 'Modern publication writer postcondition differs.';end if;

 original:=pg_get_functiondef(g);
 modified:=replace(original,'declare prior public.tutorial_catalog%rowtype; mapping record;',
   'declare prior public.tutorial_catalog%rowtype; mapping record; modern boolean:=false;');
 modified:=replace(modified,$s$  if study_private.graph_v152_fields(new.body) then$s$,$s$  modern:=auth.uid() is not null and public.is_admin() and new.updated_by=auth.uid()
    and new.published_at=now() and coalesce(current_setting('erdene.tutorial_modern_publish',true),'')='1'
    and exists(select 1 from public.tutorial_drafts d where d.tutorial_id=new.id and d.editor_id=auth.uid()
      and d.base_revision=new.revision-1);
  if not modern and tg_op='UPDATE' then
   -- Restoring a hidden lesson has its own admin/CAS RPC and does not
   -- introduce different visual content.
   modern:=auth.uid() is not null and public.is_admin() and new.updated_by=auth.uid()
    and new.published_at=now() and old.published is false and new.id=old.id
    and new.revision=old.revision+1 and new.body::text=old.body::text;
  end if;
  if modern then
   perform study_private.tutorial_reader_safe_legacy_body(new.id,new.body);
  elsif study_private.graph_v152_fields(new.body) then$s$);
 modified:=replace(modified,'  if new.published and auth.uid() is not null and exists(', '  if new.published and not modern and auth.uid() is not null and exists(');
 if modified=original or strpos(modified,'modern:=auth.uid()')=0 or strpos(modified,'and not modern')=0
   then raise exception 'Modern publication trigger patch did not match.'; end if;
 select proacl into old_acl from pg_proc where oid=g;execute modified;
 if pg_get_functiondef(g) is distinct from modified or (select proacl from pg_proc where oid=g) is distinct from old_acl then
  raise exception 'Modern publication trigger postcondition differs.';end if;

 for entry in select * from (values
  ('public.get_tutorials()','3f4d524cc0cd1f390ee3563eacb0863c'),
  ('public.get_published_tutorial(text)','d01e5236cbf483e0a5cda44acdc37c54')) as r(signature,hash) loop
  original:=pg_get_functiondef(entry.signature::regprocedure);
  if md5(original)<>entry.hash then raise exception 'Unexpected public Tutorial reader baseline.';end if;
  modified:=replace(original,'study_private.tutorial_reader_legacy_body(t.id,t.body)','study_private.tutorial_reader_safe_legacy_body(t.id,t.body)');
  if modified=original then raise exception 'Public reader patch did not match.';end if;
  select proacl into old_acl from pg_proc where oid=entry.signature::regprocedure;execute modified;
  if pg_get_functiondef(entry.signature::regprocedure) is distinct from modified
    or (select proacl from pg_proc where oid=entry.signature::regprocedure) is distinct from old_acl then
   raise exception 'Public reader postcondition differs.';end if;
 end loop;
end;
$patch$;
commit;
