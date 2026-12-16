-- Verified Codeforces totals are a read projection, not dated progress.
begin;

-- Only the trusted sync RPCs can write a verified snapshot. Never promote
-- historical browser-writable external_judge_progress rows from SQL.
create table public.verified_codeforces_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  provider text not null default 'codeforces' check (provider = 'codeforces'),
  proof_submission_id text not null,
  keys text[] not null default '{}',
  synced_at timestamptz,
  lease uuid,
  attempted_at timestamptz not null,
  foreign key (user_id, provider)
    references public.external_judge_links (user_id, provider) on delete cascade,
  check (cardinality(keys) <= 40000)
);
alter table public.verified_codeforces_snapshots enable row level security;
revoke all on public.verified_codeforces_snapshots from public, anon, authenticated, service_role;

create function public.begin_verified_codeforces_sync(p_owner uuid, p_if_stale boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  linked public.external_judge_links%rowtype;
  previous public.verified_codeforces_snapshots%rowtype;
  ticket uuid := pg_catalog.gen_random_uuid();
  stamp timestamptz := pg_catalog.clock_timestamp();
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text || ':codeforces', 0));
  select * into linked from public.external_judge_links l where l.user_id=p_owner and l.provider='codeforces';
  if not found then return jsonb_build_object('status','unlinked'); end if;
  select * into previous from public.verified_codeforces_snapshots s where s.user_id=p_owner;
  if previous.proof_submission_id=linked.submission_id then
    if p_if_stale and previous.synced_at > stamp - interval '24 hours' then
      return jsonb_build_object('status','current');
    end if;
    if previous.attempted_at > stamp - interval '2 minutes' then
      return jsonb_build_object('status','wait');
    end if;
  end if;
  insert into public.verified_codeforces_snapshots as s(user_id,proof_submission_id,lease,attempted_at)
    values(p_owner,linked.submission_id,ticket,stamp)
  on conflict (user_id) do update set
    keys=case when s.proof_submission_id=excluded.proof_submission_id then s.keys else '{}' end,
    synced_at=case when s.proof_submission_id=excluded.proof_submission_id then s.synced_at else null end,
    proof_submission_id=excluded.proof_submission_id,lease=excluded.lease,attempted_at=excluded.attempted_at;
  return jsonb_build_object('status','ready','handle',linked.handle,'lease',ticket);
end
$$;

create function public.finish_verified_codeforces_sync(p_owner uuid, p_lease uuid, p_keys text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare matched jsonb;
begin
  if p_owner is null or p_lease is null or p_keys is null or cardinality(p_keys)>40000
     or exists (select 1 from unnest(p_keys) k where k is null or k !~ '^[1-9][0-9]{0,15}:[A-Z][A-Z0-9]{0,7}$') then
    raise exception 'INVALID_VERIFIED_SOLVES' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text || ':codeforces', 0));
  update public.verified_codeforces_snapshots s set keys=p_keys,synced_at=pg_catalog.clock_timestamp(),lease=null
  from public.external_judge_links l
  where s.user_id=p_owner and s.lease=p_lease and s.proof_submission_id=l.submission_id
    and l.user_id=p_owner and l.provider='codeforces';
  if not found then return jsonb_build_object('status','stale'); end if;
  -- Refresh the owner's existing catalog overlay for old and new clients,
  -- without creating progress rows or counting dates. This is not our authority.
  select coalesce(jsonb_object_agg(c.problem_id,
    case when jsonb_typeof(p.solves->c.problem_id)='number' then p.solves->c.problem_id else 'null'::jsonb end),'{}'::jsonb) into matched
  from public.verified_codeforces_problems c
  join public.external_judge_links l on l.user_id=c.user_id and l.provider='codeforces'
  left join public.external_judge_progress p on p.user_id=c.user_id and p.provider='codeforces' and lower(p.handle)=l.handle
  where c.user_id=p_owner;
  insert into public.external_judge_progress (user_id,provider,handle,solves,updated_at)
  select p_owner,'codeforces',l.handle,matched,now()
  from public.external_judge_links l where l.user_id=p_owner and l.provider='codeforces'
  on conflict (user_id,provider) do update set handle=excluded.handle,solves=excluded.solves,updated_at=excluded.updated_at;
  return jsonb_build_object('status','synced','solves',matched);
end
$$;

revoke all on function public.begin_verified_codeforces_sync(uuid,boolean),public.finish_verified_codeforces_sync(uuid,uuid,text[])
 from public, anon, authenticated;
grant execute on function public.begin_verified_codeforces_sync(uuid,boolean),public.finish_verified_codeforces_sync(uuid,uuid,text[])
 to service_role;

-- Match the same public catalog links as judgeKey. Unknown/archived problems,
-- source keys, proof receipts, handles and upstream metadata are never exposed.
create view public.verified_codeforces_problems as
select s.user_id,pc.problem_id
from public.verified_codeforces_snapshots s
join public.external_judge_links l on (l.user_id,l.provider,l.submission_id)=(s.user_id,s.provider,s.proof_submission_id)
join (
 select p.problem_id, coalesce(m[1],m[3])||':'||upper(coalesce(m[2],m[4])) as source_key
 from public.problem_catalog p
 cross join lateral regexp_match(p.body->>'url',
  '^https?://(?:www\.)?codeforces\.com(?::[0-9]+)?/(?:problemset/problem/([0-9]+)/([a-z][a-z0-9]{0,7})|(?:contest|gym)/([0-9]+)/problem/([a-z][a-z0-9]{0,7}))/?(?:[?#].*)?$','i') m
 where not p.archived and p.body is not null
) pc on pc.source_key=any(s.keys)
where s.synced_at is not null;
revoke all on public.verified_codeforces_problems from public,anon,authenticated;

create view public.community_problem_progress as
with combined as (
  select pg.user_id,pg.problem_id,pg.status,pg.first_solved_at,pg.first_attempted_at,0 as priority
  from public.progress pg join public.problem_catalog pc on pc.problem_id=pg.problem_id and not pc.archived and pc.body is not null
  where pg.status in ('solved','trying')
  union all
  select v.user_id,v.problem_id,'solved',null::timestamptz,pg.first_attempted_at,1
  from public.verified_codeforces_problems v left join public.progress pg using (user_id,problem_id)
)
select distinct on (c.user_id,c.problem_id) c.user_id,c.problem_id,c.status,c.first_solved_at,c.first_attempted_at
from combined c join public.profiles p on p.user_id=c.user_id
order by c.user_id,c.problem_id,(c.status='solved') desc,c.priority;
revoke all on public.community_problem_progress from public,anon,authenticated;

create or replace view public.community_summary as
select pr.user_id,pr.username,pr.full_name,pr.school,pr.avatar_path,
 count(pg.problem_id) filter(where pg.status='solved') as solved_count,
 count(pg.problem_id) filter(where pg.status='trying') as trying_count
from public.profiles pr left join public.community_problem_progress pg on pg.user_id=pr.user_id
group by pr.user_id;
revoke all on public.community_summary from public,anon,authenticated;

create or replace function public.get_public_progress(p_user_id uuid)
returns table(problem_id text,status text) language sql stable security definer set search_path='' as $$
 select pg.problem_id,pg.status
 from public.community_problem_progress pg join public.problem_catalog pc using(problem_id)
 where pg.user_id=p_user_id order by pc.number;
$$;

create or replace function public.get_problem_solvers(p_problem_id text,p_offset integer default 0,p_limit integer default 50)
returns table(username text,total_count bigint) language sql stable security definer set search_path='' as $$
 select pr.username,count(*) over()
 from public.community_problem_progress pg join public.profiles pr on pr.user_id=pg.user_id
 where pg.problem_id=p_problem_id and pg.status='solved' and pr.username is not null order by pr.username
 limit least(greatest(coalesce(p_limit,50),1),50) offset greatest(coalesce(p_offset,0),0);
$$;

create or replace function public.get_learning_profile(p_user_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'profile',to_jsonb(pr)||jsonb_build_object('bio',p.bio,'joined_at',u.created_at),
  'progress',coalesce((select jsonb_agg(jsonb_build_object('problem_id',pg.problem_id,'status',pg.status,'first_solved_at',pg.first_solved_at,'first_attempted_at',pg.first_attempted_at))
   from (
     select c.problem_id,c.status,c.first_solved_at,c.first_attempted_at
     from public.community_problem_progress c where c.user_id=p_user_id
     union all
     -- Keep native historical learning-profile entries exactly as before; only
     -- newly projected imports are restricted to active, published catalog IDs.
     select p.problem_id,p.status,p.first_solved_at,p.first_attempted_at
     from public.progress p join public.problem_catalog pc using(problem_id)
     where p.user_id=p_user_id and p.status in ('trying','solved') and (pc.archived or pc.body is null)
   ) pg),'[]'::jsonb),
  'plan',coalesce((select jsonb_build_object('started',lr.value ? 'startedAt','paused',coalesce(lr.value->'paused'='true'::jsonb,false),'completedDays',case when jsonb_typeof(lr.value->'completedDays')='array' then (select count(distinct day_index) from (select case when jsonb_typeof(d.value)='number' and d.value::text ~ '^[0-9]{1,3}$' then d.value::text::integer end as day_index from jsonb_array_elements(lr.value->'completedDays') d(value)) valid_days where day_index between 1 and 100) else 0 end)
   from public.learning_records lr where lr.user_id=p_user_id and lr.kind='plan' and lr.key='olympiad-100-v1'),'{}'::jsonb))
 from public.get_public_profile(p_user_id) pr join public.profiles p on p.user_id=pr.user_id join auth.users u on u.id=p.user_id;
$$;

-- Keep explicitly opted-in legacy AtCoder ranking behavior unchanged.
create or replace function public.get_leaderboard(
  p_offset integer default 0, p_limit integer default 50, p_search text default ''
)
returns table(user_id uuid, username text, full_name text, school text, avatar_path text,
              solved_count bigint, trying_count bigint, rank bigint, total_count bigint)
language sql stable security definer set search_path = ''
as $$
  with eligible as (
    select distinct s.user_id, pc.problem_id
    from public.external_judge_leaderboard_opt_ins o
    join public.external_judge_links l using (user_id, provider)
    join public.external_judge_progress s using (user_id, provider)
    cross join lateral pg_catalog.jsonb_object_keys(s.solves) k(problem_id)
    join public.problem_catalog pc on pc.problem_id = k.problem_id
    where o.proof_submission_id = l.submission_id
      and l.handle = pg_catalog.lower(s.handle)
      and not pc.archived and pc.body is not null
      -- Match the same catalog links the client importer recognizes. External
      -- snapshot keys alone must not turn arbitrary catalog problems into solves.
      and s.provider = 'atcoder' and pc.body->>'url' ~*
          '^https?://atcoder\.jp(:[0-9]+)?/contests/[^/?#]+/tasks/[a-z0-9_]{1,100}/?([?#].*)?$'
      and pg_catalog.jsonb_typeof(s.solves->k.problem_id) in ('null', 'number')
  ), additions as (
    select e.user_id, count(*) as solved_count
    from eligible e
    where not exists (
      select 1 from public.community_problem_progress p
      where p.user_id = e.user_id and p.problem_id = e.problem_id and p.status = 'solved'
    )
    group by e.user_id
  ), summary as (
    select s.user_id, s.username, s.full_name, s.school, s.avatar_path,
      s.solved_count + coalesce(a.solved_count, 0) as solved_count,
      s.trying_count
    from public.community_summary s left join additions a using (user_id)
  ), ranked as (
    select s.*, dense_rank() over(order by s.solved_count desc) as rank from summary s
  )
  select r.*, count(*) over() from ranked r
  where coalesce(r.username, '') ilike '%'||left(coalesce(p_search,''),100)||'%'
     or r.full_name ilike '%'||left(coalesce(p_search,''),100)||'%'
     or r.school ilike '%'||left(coalesce(p_search,''),100)||'%'
  order by r.solved_count desc,r.username nulls last,r.user_id
  limit least(greatest(coalesce(p_limit,50),1),50) offset greatest(coalesce(p_offset,0),0);
$$;

create or replace function public.external_judge_leaderboard_preferences(
  p_provider text default null, p_enabled boolean default null
)
returns table(provider text, enabled boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_proof text;
begin
  if v_owner is null then
    raise exception 'SIGN_IN_REQUIRED' using errcode = '42501';
  end if;
  if p_provider is not null or p_enabled is not null then
    if p_provider is null or p_provider not in ('codeforces', 'atcoder') or p_enabled is null then
      raise exception 'INVALID_LEADERBOARD_PREFERENCE' using errcode = '22023';
    end if;
    -- Same lock as verification/unlink, so consent applies to this exact proof.
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(v_owner::text || ':' || p_provider, 0)
    );
    if p_provider = 'codeforces' then
      null; -- Legacy clients can call this without changing verified solve visibility.
    elsif p_enabled then
      select l.submission_id into v_proof
      from public.external_judge_links l
      where l.user_id = v_owner and l.provider = p_provider;
      if not found then
        raise exception 'JUDGE_OWNERSHIP_REQUIRED' using errcode = '42501';
      end if;
      insert into public.external_judge_leaderboard_opt_ins as o
        (user_id, provider, proof_submission_id)
      values (v_owner, p_provider, v_proof)
      on conflict on constraint external_judge_leaderboard_opt_ins_pkey
      do update set proof_submission_id = excluded.proof_submission_id;
    else
      delete from public.external_judge_leaderboard_opt_ins o
      where o.user_id = v_owner and o.provider = p_provider;
    end if;
  end if;
  return query
    select l.provider, (o.proof_submission_id = l.submission_id) is true
    from public.external_judge_links l
    left join public.external_judge_leaderboard_opt_ins o using (user_id, provider)
    where l.user_id = v_owner and l.provider = 'atcoder';
end
$$;
revoke all on function public.external_judge_leaderboard_preferences(text, boolean)
  from public, anon, authenticated;
grant execute on function public.external_judge_leaderboard_preferences(text, boolean)
  to authenticated;


notify pgrst,'reload schema';
commit;
