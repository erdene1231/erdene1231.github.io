-- Group names and readable route keys are discoverable without granting membership.
begin;

-- Keep the one purpose-built definer outside the exposed schema. In particular,
-- do not give anon USAGE on study_private or SELECT on any group table.
create schema if not exists study_directory;
revoke all on schema study_directory from public,anon,authenticated;
grant usage on schema study_directory to anon,authenticated;

create or replace function study_directory.list_entries() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(
   jsonb_build_object(
     'name',g.name,
     'link_slug',g.link_slug,
     'visibility',g.visibility
   ) order by lower(g.name),g.link_slug
 ),'[]'::jsonb)
 from public.study_groups g
 where g.link_slug is not null
$$;

create or replace function public.study_group_directory() returns jsonb
language sql stable security invoker set search_path='' as $$
 select study_directory.list_entries()
$$;

revoke all on function study_directory.list_entries(),public.study_group_directory() from public,anon,authenticated;
grant execute on function study_directory.list_entries(),public.study_group_directory() to anon,authenticated;

notify pgrst,'reload schema';
commit;
