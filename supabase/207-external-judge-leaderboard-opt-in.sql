-- Extend only the site-wide Users leaderboard. Keep private imported snapshots private.
create table public.external_judge_leaderboard_opt_ins (
  user_id uuid not null,
  provider text not null,
  proof_submission_id text not null,
  primary key (user_id, provider),
  foreign key (user_id, provider)
    references public.external_judge_links (user_id, provider) on delete cascade
);
alter table public.external_judge_leaderboard_opt_ins enable row level security;
revoke all on public.external_judge_leaderboard_opt_ins from public, anon, authenticated;

-- No direct access to the private links/opt-ins tables. With no parameters,
-- return the caller's opted-in providers. With both, explicitly set one choice.
create function public.external_judge_leaderboard_preferences(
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
    if p_enabled then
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
    where l.user_id = v_owner;
end
$$;
revoke all on function public.external_judge_leaderboard_preferences(text, boolean)
  from public, anon, authenticated;
grant execute on function public.external_judge_leaderboard_preferences(text, boolean)
  to authenticated;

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
      and (
        (s.provider = 'codeforces' and pc.body->>'url' ~*
          '^https?://(www\.)?codeforces\.com(:[0-9]+)?/(problemset/problem/[0-9]+/|(?:contest|gym)/[0-9]+/problem/)[a-z][a-z0-9]{0,7}/?([?#].*)?$')
        or
        (s.provider = 'atcoder' and pc.body->>'url' ~*
          '^https?://atcoder\.jp(:[0-9]+)?/contests/[^/?#]+/tasks/[a-z0-9_]{1,100}/?([?#].*)?$')
      )
      and pg_catalog.jsonb_typeof(s.solves->k.problem_id) in ('null', 'number')
  ), additions as (
    select e.user_id, count(*) as solved_count
    from eligible e
    where not exists (
      select 1 from public.progress p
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
