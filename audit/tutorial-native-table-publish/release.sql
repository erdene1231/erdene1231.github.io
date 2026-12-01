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
 then raise exception 'native-table publish baseline: catalog/overlay/trigger authority differs.';end if;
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
  then raise exception 'native-table publish baseline: reviewed routine differs: %',expected.signature;end if;
 end loop;
 if pg_catalog.to_regprocedure('study_private.project_tutorial_native_semantic_table(jsonb)') is not null then raise exception 'native-table publish baseline: unexpected private helper.';end if;
 if pg_catalog.to_regprocedure('study_private.refresh_tutorial_native_table_overlays(text,integer,jsonb,jsonb,jsonb)') is not null then raise exception 'native-table publish baseline: unexpected private helper.';end if;
end;
$native_publish_guard$;

-- Owner-only semantic inverse for publication of the exact compact native
-- table format. It never rewrites the canonical diagram or loads any data.
-- The surrounding reviewed publication proposal supplies transaction guards.
create function study_private.project_tutorial_native_semantic_table(p_native jsonb)
returns jsonb language plpgsql immutable security invoker set search_path='' as $function$
declare
 board jsonb; shape jsonb; meta jsonb; frame jsonb;
 source jsonb; formatting jsonb; presentation jsonb:='{}';
 colors jsonb; sizes jsonb; headers jsonb; style_map jsonb; style_value jsonb;
 ordered jsonb; item jsonb; property text; address text; col text;
 coordinate_row integer; coordinate_col integer;
begin
 -- Deliberately narrower than generic valid Graph Studio documents. No
 -- invisible objects, extra style/layout fields, captions or unreviewed
 -- semantic templates may silently disappear from an old reader.
 if jsonb_typeof(p_native) is distinct from 'object'
    or octet_length(p_native::text)>100000
    or p_native-array['type','kind','key','nodes','edges','edgeStyles','shapesOnly','artboard','shapes','lessonGrid']<>'{}'::jsonb
    or p_native->>'type' is distinct from 'diagram' or p_native->>'kind' is distinct from 'graph'
    or p_native->'shapesOnly' is distinct from 'true'::jsonb
    or (p_native->'nodes')::text is distinct from '[{"id":"1","label":"1","x":50,"y":50}]'::jsonb::text
    or p_native->'edges' is distinct from '[]'::jsonb or p_native->'edgeStyles' is distinct from '[]'::jsonb
    or (p_native ? 'key' and jsonb_typeof(p_native->'key') is distinct from 'string')
    or jsonb_typeof(p_native->'shapes') is distinct from 'array' then return null; end if;
 if jsonb_array_length(p_native->'shapes')<>1 then return null; end if;
 board:=p_native->'artboard'; shape:=p_native#>'{shapes,0}'; meta:=p_native->'lessonGrid';
 if jsonb_typeof(board) is distinct from 'object' or board-array['width','height']<>'{}'::jsonb
    or jsonb_typeof(shape) is distinct from 'object'
    or shape-array['type','x','y','w','h','rows','merges','cellColors','cellFontSizes','colLabels','colLabelFontSizes']<>'{}'::jsonb
    or shape->>'type' is distinct from 'table'
    or jsonb_typeof(meta) is distinct from 'object'
    or meta-array['version','kind','frame','presentation']<>'{}'::jsonb
    or (meta->'version')::text is distinct from '1' or meta->>'kind' is distinct from 'table'
    or jsonb_typeof(shape->'rows') is distinct from 'array'
    or jsonb_typeof(shape->'colLabels') is distinct from 'array'
    or jsonb_typeof(shape->'merges') is distinct from 'array' then return null; end if;
 -- Every native number in the frame must agree *as raw PostgreSQL JSONB
 -- text*, not merely numeric equality (which ignores decimal scale).
 frame:=jsonb_build_array(board->'width',board->'height',shape->'x',shape->'y',shape->'w',shape->'h');
 if (meta->'frame')::text is distinct from frame::text then return null; end if;
 if jsonb_array_length(shape->'rows') not between 1 and 20
    or jsonb_array_length(shape->'colLabels') not between 1 and 8 then return null; end if;
 perform public.validate_tutorial_extended_block(p_native);
 source:=jsonb_build_object('type','table','headers',shape->'colLabels','rows',shape->'rows');
 if p_native ? 'key' then source:=source||jsonb_build_object('key',p_native->'key'); end if;
 formatting:=meta->'presentation';
 if meta ? 'presentation' and (jsonb_typeof(formatting) is distinct from 'object'
    or formatting-array['colors','merges','fontSizes']<>'{}'::jsonb
    or (formatting ? 'merges' and formatting->'merges' is distinct from 'true'::jsonb)) then return null; end if;
 colors:=coalesce(shape->'cellColors','{}'::jsonb);
 sizes:=coalesce(shape->'cellFontSizes','{}'::jsonb);
 headers:=coalesce(shape->'colLabelFontSizes','{}'::jsonb);
 -- Native optional maps, when present, must contain values. An empty map
 -- would be dropped by the exact reviewed forward matcher.
 if (shape ? 'cellColors' and colors='{}'::jsonb)
    or (shape ? 'cellFontSizes' and sizes='{}'::jsonb)
    or (shape ? 'colLabelFontSizes' and headers='{}'::jsonb) then return null; end if;
 for col,style_value in select key,value from jsonb_each(headers) loop
  sizes:=sizes||jsonb_build_object('-1,'||col,style_value);
 end loop;
 foreach property in array array['colors','fontSizes'] loop
  style_map:=case when property='colors' then colors else sizes end;
  if formatting ? property then
   if jsonb_typeof(formatting->property) is distinct from 'array' then return null; end if;
   if jsonb_array_length(formatting->property)<>(select count(*) from jsonb_object_keys(style_map)) then return null; end if;
   ordered:='[]'::jsonb;
   for item in select value from jsonb_array_elements(formatting->property) loop
    address:=item#>>'{}';
    if not (style_map ? address) or jsonb_typeof(item) is distinct from 'string' then return null; end if;
    coordinate_row:=split_part(address,',',1)::integer;coordinate_col:=split_part(address,',',2)::integer;
    -- Copy JSONB values (and their numeric tokens) directly. Never serialize
    -- through a float or rebuild authored colors/fonts from model defaults.
    ordered:=ordered||jsonb_build_array(jsonb_build_object('row',coordinate_row,'col',coordinate_col,
     case when property='colors' then 'color' else 'size' end,style_map->address));
   end loop;
   presentation:=presentation||jsonb_build_object(property,ordered);
  elsif style_map<>'{}'::jsonb then return null; end if;
 end loop;
 if formatting ? 'merges' then
  ordered:='[]'::jsonb;
  for item in select value from jsonb_array_elements(shape->'merges') loop
   ordered:=ordered||jsonb_build_array(jsonb_build_object('row',item->0,'col',item->1,'rowSpan',item->2,'colSpan',item->3));
  end loop;
  presentation:=presentation||jsonb_build_object('merges',ordered);
 elsif jsonb_array_length(shape->'merges')>0 then return null; end if;
 if meta ? 'presentation' then source:=source||jsonb_build_object('gridPresentation',presentation); end if;
 -- Validate the actual projected legacy block using its existing body
 -- validator, including its eight-column limit, non-empty cells and
 -- headers, style ranges, merge bounds and duplicate checks. This wrapper
 -- is synthetic and never persisted or read from an existing lesson.
 perform public.validate_tutorial_body('semantic-table-projection',jsonb_build_object(
  'id','semantic-table-projection','levelKey','beginner','order',1,'title','Semantic table projection',
  'sections',jsonb_build_array(jsonb_build_object('blocks',jsonb_build_array(source)))));
 -- Reuse the exact already-reviewed forward mapping, including MathJax
 -- delimiter compatibility, style order, merged-cell and font-size
 -- parity, and the exact canonical object/layout allowlist. Do not infer
 -- a fallback if edited presentation metadata has not been synchronized.
 if study_private.tutorial_reader_conversion_matches(source,p_native) is distinct from true then return null; end if;
 return source;
exception when data_exception then
 -- Existing format validators reject malformed/unsupported input with
 -- SQLSTATE 22023; do not catch permission or missing/schema errors.
 return null;
end;
$function$;
alter function study_private.project_tutorial_native_semantic_table(jsonb) owner to postgres;
revoke all on function study_private.project_tutorial_native_semantic_table(jsonb) from public,anon,authenticated,service_role;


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
 then raise exception 'native-table publish postcondition: catalog/overlay/trigger authority differs.';end if;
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
  then raise exception 'native-table publish postcondition: reviewed routine differs: %',expected.signature;end if;
 end loop;

end;
$native_publish_guard$;

commit;
