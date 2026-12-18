begin;

-- The journal needs aggregate counts, not members' private progress rows.
create or replace function study_private.journal_solved_counts(gid uuid, day date)
returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare start_at timestamptz; end_at timestamptz;
begin
 if auth.uid() is null or not (study_private.is_member(gid) or study_private.can_manage(gid)) then
  raise exception 'GROUP_JOURNAL_ACCESS' using errcode='42501';
 end if;
 if day is null or not isfinite(day) or day not between date '0001-01-01' and date '9999-12-31' then
  raise exception 'GROUP_JOURNAL_DATE' using errcode='22023';
 end if;
 start_at := day::timestamp at time zone 'Asia/Ulaanbaatar';
 end_at := (day+1)::timestamp at time zone 'Asia/Ulaanbaatar';
 return (
  with roster as (
    select m.user_id,m.joined_at from public.study_group_members m
    where m.group_id=gid and m.joined_at<end_at
  ), solved as (
    select r.user_id,p.problem_id
    from roster r join public.progress p on p.user_id=r.user_id
    where p.status='solved' and p.first_solved_at>=greatest(start_at,r.joined_at) and p.first_solved_at<end_at
    union
    select r.user_id,sc.problem_id
    from study_private.practice_sets s
    join study_private.practice_tasks t on t.set_id=s.id
    join study_private.practice_scores sc on sc.set_id=t.set_id and sc.problem_id=t.problem_id
    join roster r on r.user_id=sc.user_id
    where s.group_id=gid and sc.full_on=day and sc.score>=t.max_score
  ), totals as (
    select q.user_id,count(*)::integer as solved_count from solved q group by q.user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id',r.user_id,'solved_count',coalesce(t.solved_count,0)
  ) order by r.user_id),'[]'::jsonb)
  from roster r left join totals t on t.user_id=r.user_id
 );
end;
$$;

create or replace function public.study_journal_solved_counts(p_group_id uuid,p_date date)
returns jsonb
language sql stable security invoker set search_path='' as $$
  select study_private.journal_solved_counts(p_group_id,p_date)
$$;
revoke all on function study_private.journal_solved_counts(uuid,date),public.study_journal_solved_counts(uuid,date) from public,anon,authenticated;
grant execute on function study_private.journal_solved_counts(uuid,date),public.study_journal_solved_counts(uuid,date) to authenticated;
notify pgrst,'reload schema';
commit;
