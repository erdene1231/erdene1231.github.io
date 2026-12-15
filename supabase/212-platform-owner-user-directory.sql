-- The private owner dashboard lists public profile fields, not auth email or secrets.
-- Existing profile validation, CAS, auditing and Storage policies continue to apply.
begin;
create function platform_access_private.user_page(p_query text,p_offset integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 needle text:=lower(btrim(left(coalesce(p_query,''),80),' @'));
 page_start integer:=greatest(0,least(1000000,coalesce(p_offset,0)));
begin
 if not platform_access_private.is_platform_owner() then
  raise exception 'Platform owner required.' using errcode='42501';
 end if;
 return (
  with listed as (
   select p.user_id,p.username,p.full_name,(a.user_id is not null) as is_admin,coalesce(a.is_primary,false) as is_owner
   from public.profiles p left join public.admin_accounts a on a.user_id=p.user_id
   where needle='' or strpos(lower(coalesce(p.username,'')||' '||coalesce(p.full_name,'')),needle)>0
  ), picked as (
   select * from listed order by is_owner desc,is_admin desc,lower(username) nulls last,user_id limit 50 offset page_start
  )
  select jsonb_build_object('total',(select count(*) from listed),'offset',page_start,'users',
    coalesce((select jsonb_agg(to_jsonb(p) order by p.is_owner desc,p.is_admin desc,lower(p.username) nulls last,p.user_id) from picked p),'[]'::jsonb))
 );
end;
$$;
create function public.owner_list_users(p_query text default '',p_offset integer default 0) returns jsonb
language sql stable security invoker set search_path='' as $$
 select platform_access_private.user_page(p_query,p_offset)
$$;
revoke all on function platform_access_private.user_page(text,integer),public.owner_list_users(text,integer) from public,anon,authenticated;
grant execute on function platform_access_private.user_page(text,integer),public.owner_list_users(text,integer) to authenticated;

-- Replace only the authorization expression, guarding against unexpected routine drift.
do $owner_guard$
declare routine regprocedure; definition text; source text; changed text;
begin
 foreach routine in array array[
  'public.admin_profile_for_edit(text,uuid)'::regprocedure,
  'public.admin_save_profile(uuid,text,jsonb)'::regprocedure,
  'public.admin_prepare_profile_avatar(uuid,text)'::regprocedure,
  'public.can_upload_admin_profile_avatar(text)'::regprocedure,
  'public.can_cleanup_admin_profile_avatar(text)'::regprocedure
 ] loop
  select pg_get_functiondef(oid),prosrc into strict definition,source from pg_proc
  where oid=routine and prosecdef and proowner='postgres'::regrole and proconfig=array['search_path=""'];
  if (length(source)-length(replace(source,'public.is_admin()','')))<>length('public.is_admin()') then
   raise exception 'Unexpected authorization baseline for %.',routine;
  end if;
  changed:=replace(definition,'public.is_admin()','platform_access_private.is_platform_owner()');
  execute changed;
  if (select prosrc from pg_proc where oid=routine)<>replace(source,'public.is_admin()','platform_access_private.is_platform_owner()') then
   raise exception 'Could not restrict % to the platform owner.',routine;
  end if;
 end loop;
end;
$owner_guard$;
notify pgrst,'reload schema';
commit;
