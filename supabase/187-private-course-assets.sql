-- Restrict the unpublished course and archival copies to the site owner's account.
create table public.private_course_assets (
  id text primary key,
  owner_user_id uuid not null references auth.users(id),
  gzip_base64 text not null check (length(gzip_base64) between 1 and 1000000)
);
alter table public.private_course_assets enable row level security;
revoke all on public.private_course_assets from public, anon, authenticated;
grant select (id, gzip_base64) on public.private_course_assets to authenticated;
create policy private_course_owner_read on public.private_course_assets
  for select to authenticated using ((select auth.uid()) = owner_user_id);
notify pgrst, 'reload schema';
