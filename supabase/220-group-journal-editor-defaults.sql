begin;

-- Shared inputs for the public *aggregates*, never exposed as private solve rows.
create or replace function study_private.journal_completed_on(gid uuid, day date, learner uuid)
returns table(user_id uuid,problem_id text)
language sql stable security invoker set search_path='' as $$
  with bounds as (
    select $2::timestamp at time zone 'Asia/Ulaanbaatar' as starts,
           ($2+1)::timestamp at time zone 'Asia/Ulaanbaatar' as ends
  ), roster as (
    select m.user_id,m.joined_at,b.starts,b.ends
      from public.study_group_members m cross join bounds b
     where m.group_id=$1 and m.joined_at<b.ends and ($3 is null or m.user_id=$3)
  )
  select r.user_id,p.problem_id from roster r
  join public.progress p on p.user_id=r.user_id
  where p.status='solved' and p.first_solved_at>=greatest(r.starts,r.joined_at) and p.first_solved_at<r.ends
  union
  select r.user_id,sc.problem_id from study_private.practice_sets s
  join study_private.practice_tasks t on t.set_id=s.id
  join study_private.practice_scores sc on sc.set_id=t.set_id and sc.problem_id=t.problem_id
  join roster r on r.user_id=sc.user_id
  where s.group_id=$1 and sc.full_on=$2 and sc.score>=t.max_score
$$;
revoke all on function study_private.journal_completed_on(uuid,date,uuid) from public,anon,authenticated;

create or replace function study_private.journal_solved_counts(gid uuid, day date)
returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not (study_private.is_member(gid) or study_private.can_manage(gid)) then
  raise exception 'GROUP_JOURNAL_ACCESS' using errcode='42501';
 end if;
 if day is null or not isfinite(day) or day not between date '0001-01-01' and date '9999-12-31' then
  raise exception 'GROUP_JOURNAL_DATE' using errcode='22023';
 end if;
 return (
  with totals as (
    select s.user_id,count(*)::integer as solved_count
      from study_private.journal_completed_on(gid,day,null) s group by s.user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id',m.user_id,'solved_count',coalesce(t.solved_count,0)
  ) order by m.user_id),'[]'::jsonb)
  from public.study_group_members m left join totals t on t.user_id=m.user_id
  where m.group_id=gid and m.joined_at<((day+1)::timestamp at time zone 'Asia/Ulaanbaatar')
 );
end;
$$;

create or replace function study_private.journal_editor_defaults(gid uuid, learner uuid, day date)
returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not (study_private.can_manage(gid) or
      (learner=auth.uid() and study_private.is_member(gid))) or not exists (
    select 1 from public.study_group_members m where m.group_id=gid and m.user_id=learner
 ) then
  raise exception 'GROUP_JOURNAL_ACCESS' using errcode='42501';
 end if;
 if day is null or not isfinite(day) or day not between date '0001-01-01' and date '9999-12-31' then
  raise exception 'GROUP_JOURNAL_DATE' using errcode='22023';
 end if;
 if not exists (
    select 1 from public.study_group_members m where m.group_id=gid and m.user_id=learner
     and m.joined_at<((day+1)::timestamp at time zone 'Asia/Ulaanbaatar')
 ) then return null; end if;
 return (
   with ratings as (
     select case when jsonb_typeof(p.body->'rating')='number' and p.body->>'ratingKind' is distinct from 'unrated'
                 then (p.body->>'rating')::numeric end as rating,
            p.body->>'ratingKind'='estimated' as estimated
     from study_private.journal_completed_on(gid,day,learner) s
     left join public.problem_catalog p on p.problem_id=s.problem_id
   )
   select jsonb_build_object(
      'solved_count',count(*),'rated_count',count(*) filter(where rating>0),
      'min_rating',min(rating) filter(where rating>0),'max_rating',max(rating) filter(where rating>0),
      'has_estimates',coalesce(bool_or(estimated) filter(where rating>0),false)
   ) from ratings
 );
end;
$$;

create or replace function public.study_journal_editor_defaults(p_group_id uuid,p_user_id uuid,p_date date)
returns jsonb
language sql stable security invoker set search_path='' as $$
 select study_private.journal_editor_defaults(p_group_id,p_user_id,p_date)
$$;
revoke all on function study_private.journal_editor_defaults(uuid,uuid,date),public.study_journal_editor_defaults(uuid,uuid,date) from public,anon,authenticated;
grant execute on function study_private.journal_editor_defaults(uuid,uuid,date),public.study_journal_editor_defaults(uuid,uuid,date) to authenticated;
notify pgrst,'reload schema';
commit;
