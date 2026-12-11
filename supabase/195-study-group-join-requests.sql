begin;

create table study_private.group_join_requests (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(),
  state text not null default 'pending' check (state in ('pending','declined')),
  primary key (group_id,user_id)
);
alter table study_private.group_join_requests enable row level security;
revoke all on study_private.group_join_requests from public,anon,authenticated;
create index group_join_queue on study_private.group_join_requests(group_id,requested_at,user_id) where state='pending';

-- Share links do not change visibility. This endpoint discloses only the signed-in
-- visitor's own request state; no group content or practice-set metadata.
create function study_private.join_state(gid uuid) returns text
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise insufficient_privilege; end if;
 if not exists(select 1 from public.study_groups g where g.id=gid) then return 'unavailable'; end if;
 if study_private.is_member(gid) then return 'member'; end if;
 return coalesce((select r.state from study_private.group_join_requests r
   where r.group_id=gid and r.user_id=auth.uid()),'available');
end;
$$;

create function study_private.request_join(gid uuid) returns text
language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
 if actor is null then raise insufficient_privilege; end if;
 perform 1 from public.study_groups g where g.id=gid for update;
 if not found then return 'unavailable'; end if;
 if study_private.is_member(gid) then return 'member'; end if;
 insert into study_private.group_join_requests(group_id,user_id) values(gid,actor)
 on conflict (group_id,user_id) do nothing;
 return (select r.state from study_private.group_join_requests r where r.group_id=gid and r.user_id=actor);
end;
$$;

create function study_private.join_queue(gid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.study_group_members m
    where m.group_id=gid and m.user_id=auth.uid() and m.role='admin') then raise insufficient_privilege; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',q.user_id,'username',p.username,
   'full_name',p.full_name,'first_name',p.first_name,'last_name',p.last_name) order by q.requested_at,q.user_id)
   from (select r.user_id,r.requested_at from study_private.group_join_requests r
     where r.group_id=gid and r.state='pending' and not exists(select 1 from public.study_group_members m
       where m.group_id=gid and m.user_id=r.user_id)
     order by r.requested_at,r.user_id limit 50) q
   left join public.profiles p on p.user_id=q.user_id),'[]'::jsonb);
end;
$$;

create function study_private.review_join(gid uuid, applicant uuid, accept_request boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or accept_request is null then raise insufficient_privilege; end if;
 perform 1 from public.study_groups g where g.id=gid for update;
 if not found or not exists(select 1 from public.study_group_members m
    where m.group_id=gid and m.user_id=auth.uid() and m.role='admin') then raise insufficient_privilege; end if;
 if not exists(select 1 from study_private.group_join_requests r
    where r.group_id=gid and r.user_id=applicant and r.state='pending') then
   raise no_data_found using message='GROUP_REQUEST_NOT_PENDING';
 end if;
 if accept_request then
   insert into public.study_group_members(group_id,user_id,role) values(gid,applicant,'member')
   on conflict (group_id,user_id) do nothing;
   delete from study_private.group_join_requests r where r.group_id=gid and r.user_id=applicant;
 else
   update study_private.group_join_requests r set state='declined' where r.group_id=gid and r.user_id=applicant;
 end if;
end;
$$;

create function public.study_join_state(p_group_id uuid) returns text
language sql stable security invoker set search_path='' as $$select study_private.join_state(p_group_id)$$;
create function public.study_request_join(p_group_id uuid) returns text
language sql security invoker set search_path='' as $$select study_private.request_join(p_group_id)$$;
create function public.study_join_queue(p_group_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$select study_private.join_queue(p_group_id)$$;
create function public.study_review_join(p_group_id uuid,p_user_id uuid,p_accept boolean) returns void
language sql security invoker set search_path='' as $$select study_private.review_join(p_group_id,p_user_id,p_accept)$$;

revoke all on function study_private.join_state(uuid),study_private.request_join(uuid),
  study_private.join_queue(uuid),study_private.review_join(uuid,uuid,boolean),
  public.study_join_state(uuid),public.study_request_join(uuid),public.study_join_queue(uuid),
  public.study_review_join(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function study_private.join_state(uuid),study_private.request_join(uuid),
  study_private.join_queue(uuid),study_private.review_join(uuid,uuid,boolean),
  public.study_join_state(uuid),public.study_request_join(uuid),public.study_join_queue(uuid),
  public.study_review_join(uuid,uuid,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
