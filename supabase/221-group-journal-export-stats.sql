begin;

-- Authorized per-date/member aggregates only; never return solve IDs or progress rows.
create or replace function study_private.journal_export_stats(gid uuid, days date[], learners uuid[])
returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not (study_private.is_member(gid) or study_private.can_manage(gid)) then
  raise exception 'GROUP_JOURNAL_ACCESS' using errcode='42501';
 end if;
 if coalesce(cardinality(days),0) not between 1 and 62 or exists (
  select 1 from unnest(days) d where d is null or not isfinite(d) or d not between date '0001-01-01' and date '9999-12-31'
 ) then
  raise exception 'GROUP_JOURNAL_DATE' using errcode='22023';
 end if;
 if cardinality(learners)=0 then return '[]'::jsonb; end if;
 return (
  with dates as (
    select distinct d as day from unnest(days) d
  ), roster as (
    select d.day,m.user_id
    from dates d join public.study_group_members m on m.group_id=gid
     and (learners is null or m.user_id=any(learners)) and m.joined_at<((d.day+1)::timestamp at time zone 'Asia/Ulaanbaatar')
  ), ratings as (
    select d.day,s.user_id,
     case when jsonb_typeof(p.body->'rating')='number' and p.body->>'ratingKind' is distinct from 'unrated'
          then (p.body->>'rating')::numeric end as rating,
     p.body->>'ratingKind'='estimated' as estimated
    from dates d cross join lateral study_private.journal_completed_on(gid,d.day,null) s
    left join public.problem_catalog p on p.problem_id=s.problem_id
    where learners is null or s.user_id=any(learners)
  ), totals as (
    select a.day,a.user_id,count(*)::integer as solved_count,
           count(*) filter(where a.rating>0)::integer as rated_count,
           min(a.rating) filter(where a.rating>0) as min_rating,
           max(a.rating) filter(where a.rating>0) as max_rating,
           coalesce(bool_or(a.estimated) filter(where a.rating>0),false) as has_estimates
    from ratings a group by a.day,a.user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'report_date',r.day,'user_id',r.user_id,'solved_count',coalesce(t.solved_count,0),
    'rated_count',coalesce(t.rated_count,0),'min_rating',t.min_rating,'max_rating',t.max_rating,
    'has_estimates',coalesce(t.has_estimates,false)
  ) order by r.day,r.user_id),'[]'::jsonb)
  from roster r left join totals t on t.day=r.day and t.user_id=r.user_id
 );
end;
$$;

create or replace function public.study_journal_export_stats(p_group_id uuid,p_dates date[],p_user_ids uuid[])
returns jsonb
language sql stable security invoker set search_path='' as $$
 select study_private.journal_export_stats(p_group_id,p_dates,p_user_ids)
$$;
revoke all on function study_private.journal_export_stats(uuid,date[],uuid[]),public.study_journal_export_stats(uuid,date[],uuid[]) from public,anon,authenticated;
grant execute on function study_private.journal_export_stats(uuid,date[],uuid[]),public.study_journal_export_stats(uuid,date[],uuid[]) to authenticated;
notify pgrst,'reload schema';
commit;
