-- Restrict platform role management to the existing primary account.
-- This migration grants no account a role; provisioned owner and admins stay bound to their IDs.
begin;
lock table public.admin_accounts in share row exclusive mode;
do $check$
begin
 if (select count(*) from public.admin_accounts where is_primary) <> 1 then
  raise exception 'Expected one provisioned platform owner; no roles changed.';
 end if;
end;
$check$;

create schema platform_access_private;
revoke all on schema platform_access_private from public,anon,authenticated;
grant usage on schema platform_access_private to authenticated;
create table platform_access_private.admin_revocations(
 id bigint generated always as identity primary key,
 actor_id uuid references auth.users(id) on delete set null,
 target_id uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
alter table platform_access_private.admin_revocations enable row level security;
revoke all on platform_access_private.admin_revocations from public,anon,authenticated;

create function platform_access_private.is_platform_owner() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.admin_accounts where user_id=auth.uid() and is_primary)
$$;
create function public.is_platform_owner() returns boolean
language sql stable security invoker set search_path='' as $$
 select platform_access_private.is_platform_owner()
$$;

create or replace function public.admin_grant(p_user_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not platform_access_private.is_platform_owner() then
  raise exception 'Зөвхөн платформын эзэмшигч админ эрх олгоно.' using errcode='42501';
 end if;
 if p_user_id is null or not exists(select 1 from public.profiles where user_id=p_user_id) then
  raise exception 'Хэрэглэгч олдсонгүй.' using errcode='22023';
 end if;
 insert into public.admin_accounts(user_id,is_primary) values(p_user_id,false) on conflict do nothing;
 if found then insert into public.admin_grants(actor_id,target_id) values(auth.uid(),p_user_id); end if;
end;
$$;

create function platform_access_private.revoke_admin(p_user_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not platform_access_private.is_platform_owner() then
  raise exception 'Зөвхөн платформын эзэмшигч админ эрх цуцална.' using errcode='42501';
 end if;
 if p_user_id is null or p_user_id=auth.uid() then
  raise exception 'Эзэмшигчийн эрхийг цуцлах боломжгүй.' using errcode='42501';
 end if;
 delete from public.admin_accounts where user_id=p_user_id and not is_primary;
 if found then
  insert into platform_access_private.admin_revocations(actor_id,target_id) values(auth.uid(),p_user_id);
 end if;
end;
$$;
create function public.admin_revoke(p_user_id uuid) returns void
language sql security invoker set search_path='' as $$
 select platform_access_private.revoke_admin(p_user_id)
$$;

revoke all on function platform_access_private.is_platform_owner(),platform_access_private.revoke_admin(uuid),
 public.is_platform_owner(),public.admin_grant(uuid),public.admin_revoke(uuid) from public,anon,authenticated;
grant execute on function platform_access_private.is_platform_owner(),platform_access_private.revoke_admin(uuid),
 public.is_platform_owner(),public.admin_grant(uuid),public.admin_revoke(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
