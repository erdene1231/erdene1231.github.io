-- Add one narrow owner-only deletion RPC; deployment itself never deletes rows.
begin;
DO $guard$ BEGIN
 IF to_regprocedure('public.delete_my_studio_graph(uuid,integer)') IS NOT NULL OR NOT EXISTS (
  SELECT 1 FROM pg_class WHERE oid='study_private.graph_studio_documents'::regclass
   AND relrowsecurity AND NOT has_table_privilege('anon',oid,'DELETE')
   AND NOT has_table_privilege('authenticated',oid,'DELETE')
 ) THEN RAISE EXCEPTION '044 graph deletion baseline drift/already applied'; END IF;
END $guard$;

create function public.delete_my_studio_graph(p_id uuid, p_revision integer) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare
  actor uuid := auth.uid();
  removed uuid;
begin
  if actor is null then raise exception 'Sign in to use the graph library.' using errcode='42501'; end if;
  if p_id is null or p_revision is null or p_revision < 1 then
    raise exception 'Invalid graph ID or revision.' using errcode='22023';
  end if;
  delete from study_private.graph_studio_documents as g
    where g.owner_id=actor and g.id=p_id and g.revision=p_revision
    returning g.id into removed;
  if not found then
    if exists(select 1 from study_private.graph_studio_documents as g where g.owner_id=actor and g.id=p_id) then
      raise exception 'Graph changed; reopen it before deleting.' using errcode='40001';
    end if;
    -- Use the same error for an unknown ID and a different owner's ID.
    raise exception 'Saved graph not found.' using errcode='P0002';
  end if;
  return pg_catalog.jsonb_build_object('id',removed);
end;
$function$;

revoke all on function public.delete_my_studio_graph(uuid,integer) from public, anon, authenticated, service_role;
grant execute on function public.delete_my_studio_graph(uuid,integer) to authenticated;
DO $verify$ BEGIN
 IF NOT has_function_privilege('authenticated','public.delete_my_studio_graph(uuid,integer)','EXECUTE') OR
     has_function_privilege('anon','public.delete_my_studio_graph(uuid,integer)','EXECUTE') OR
     has_function_privilege('service_role','public.delete_my_studio_graph(uuid,integer)','EXECUTE') THEN
  RAISE EXCEPTION '044 graph deletion privileges are not confined to authenticated callers';
 END IF;
END $verify$;
notify pgrst, 'reload schema';
commit;
