begin;

-- Supplement group score entries with dated solves from the shared progress
-- record. Only group-assigned problems and current members are in scope.
-- UNION deduplicates scores and progress on the same local calendar day.
create or replace function study_private.practice_report_items(gid uuid, dates date[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not (study_private.is_member(gid) or study_private.can_manage(gid)) then
  raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501';
 end if;
 if dates is null or cardinality(dates) not between 1 and 62 or array_position(dates,null) is not null
    or exists(select 1 from unnest(dates) d where not isfinite(d)) then
  raise exception 'GROUP_PRACTICE_INVALID' using errcode='22023';
 end if;
 return (
  with requested_days as (select distinct unnest(dates) as day),
  group_tasks as (
   select distinct t.problem_id from study_private.practice_sets s
   join study_private.practice_tasks t on t.set_id=s.id
   where s.group_id=gid
  ), solves as (
   select sc.full_on as day,sc.user_id,sc.problem_id
   from study_private.practice_sets s
   join study_private.practice_tasks t on t.set_id=s.id
   join study_private.practice_scores sc on sc.set_id=t.set_id and sc.problem_id=t.problem_id
   where s.group_id=gid and sc.full_on=any(dates) and sc.score>=t.max_score
   union
   select d.day,m.user_id,pg.problem_id
   from public.study_group_members m
   cross join requested_days d
   join public.progress pg on pg.user_id=m.user_id
    and pg.first_solved_at >= (d.day::timestamp at time zone 'Asia/Ulaanbaatar')
    and pg.first_solved_at < ((d.day+1)::timestamp at time zone 'Asia/Ulaanbaatar')
   join group_tasks t on t.problem_id=pg.problem_id
   where m.group_id=gid and pg.status='solved' and pg.first_solved_at>=m.joined_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
   'day',s.day,'user_id',s.user_id,'problem_id',s.problem_id,'number',p.number,'title',p.body->>'title'
  ) order by s.day,s.user_id,p.number),'[]'::jsonb)
  from solves s join public.problem_catalog p on p.problem_id=s.problem_id
 );
end;
$$;

commit;
