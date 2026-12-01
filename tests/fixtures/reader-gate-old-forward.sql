-- Synthetic test fixture generated from cbe1faf tools/tutorial-visual-batch.mjs prior to defer.
-- apply · reader-gate-old-batch · 1 semantic table position(s)
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.tutorial_catalog,public.tutorial_changes in share row exclusive mode;
lock table public.tutorial_drafts in share mode;
do $batch$
declare
 slug constant text := 'reader-gate-old-batch';
 ops constant jsonb := $table_ops$[{"path":["sections",0,"blocks",0],"old":{"type":"table","headers":["A","B"],"rows":[["$x$","2"]]},"new":{"type":"diagram","kind":"graph","nodes":[{"id":"1","label":"1","x":50,"y":50}],"edges":[],"shapesOnly":true,"artboard":{"width":240,"height":160},"shapes":[{"type":"table","rows":[["$x$","2"]],"merges":[],"colLabels":["A","B"],"x":30,"y":20,"w":40,"h":60}],"edgeStyles":[],"lessonGrid":{"version":1,"kind":"table","frame":[240,160,30,20,40,60]}}}]$table_ops$::jsonb;
 old public.tutorial_catalog%rowtype;
 target jsonb; op jsonb; path text[];
begin
 if auth.uid() is not null or not pg_has_role(current_user,(select relowner from pg_class where oid='public.tutorial_catalog'::regclass),'USAGE') then
  raise exception 'Run as the unimpersonated catalog owner.';
 end if;
 if slug in ('sorting','segment-tree','complexity','binary-search','monotonic-stack') then
  raise exception 'Protected lesson.';
 end if;
 if md5(pg_get_functiondef('public.validate_tutorial_extended_block(jsonb)'::regprocedure)) not in
    ('d5ca83a89e49cbf84187dc2a3ea19ea3','d722b002ca3f3778487239124208bf72') or
    md5(pg_get_functiondef('public.validate_tutorial_publication(text,jsonb)'::regprocedure))<>'75ad9bcd99bfdb63a0fb533b5e9468f7' then
  raise exception 'Reviewed publication validators required.';
 end if;
 select * into strict old from public.tutorial_catalog where id=slug for update;
 if not old.published or old.revision<>7 or
    encode(sha256(convert_to(old.body::text,'UTF8')),'hex')<>'2d87be5ceaf743c3c822b0b250513b56b44541da7bb520fb1c0ae5adb6bff7f8' then
  raise exception 'Published lesson or revision differs: %',slug;
 end if;
 if exists(select 1 from public.tutorial_drafts where tutorial_id=slug) then
  raise exception 'Lesson has an active draft: %',slug;
 end if;
 target:=old.body;
 for op in select value from jsonb_array_elements(ops) loop
  path:=array(select jsonb_array_elements_text(op->'path'));
  if target#>path is distinct from op->'old' then raise exception 'Source differs at %',path;end if;
  target:=jsonb_set(target,path,op->'new',false);
 end loop;
 if encode(sha256(convert_to(target::text,'UTF8')),'hex')<>'bb2971a3c98223a6f8c41b65f1df33c47f56e48d067d2d3ea31ecb2a7d3f61b4' then
  raise exception 'Assembled target differs: %',slug;
 end if;
 perform public.validate_tutorial_publication(slug,target);
 update public.tutorial_catalog set body=target,revision=old.revision+1,updated_at=now()
  where id=slug and revision=old.revision and body=old.body and published;
 if not found then raise exception 'Concurrent lesson change.';end if;
 insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body)
 values(slug,null,old.revision+1,old.body,target);
end;
$batch$;
commit;
