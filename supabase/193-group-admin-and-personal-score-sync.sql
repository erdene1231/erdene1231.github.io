-- Group admins may record group scores. Project the same raw score and maximum into personal progress.
begin;
create or replace function study_private.practice_record(gid uuid, sid uuid, task text, member_id uuid, points numeric) returns void
language plpgsql volatile security definer set search_path='' as $$
declare cap numeric;
begin
 if auth.uid() is null or not exists (
   select 1 from public.study_group_members actor
   where actor.group_id=gid and actor.user_id=auth.uid()
    and (actor.user_id=member_id or actor.role='admin')
 ) then
  raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501';
 end if;
 -- Reader and writer both enforce the supplied group, even when the caller manages two groups.
 perform 1 from study_private.practice_sets s where s.id=sid and s.group_id=gid for update;
 if not found then raise exception 'GROUP_PRACTICE_MISSING' using errcode='22023'; end if;
 perform 1 from public.study_group_members m where m.group_id=gid and m.user_id=member_id for key share;
 if not found then raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501'; end if;
 select max_score into cap from study_private.practice_tasks where set_id=sid and problem_id=task;
 if not found then raise exception 'GROUP_PRACTICE_TASK' using errcode='22023'; end if;
 if points is null then
  delete from study_private.practice_scores where set_id=sid and problem_id=task and user_id=member_id;
 elsif points>=0 and points<=cap and round(points,2)=points then
  insert into study_private.practice_scores(set_id,problem_id,user_id,score,full_on)
  values(sid,task,member_id,points,case when points=cap then (now() at time zone 'Asia/Ulaanbaatar')::date end)
  on conflict(set_id,problem_id,user_id) do update set score=excluded.score,
      full_on=case when excluded.full_on is not null then coalesce(practice_scores.full_on,excluded.full_on) end;
  -- This permission covers only the selected problem for a current member,
  -- never personal notes. In the same set, explicit corrections update the
  -- projected score. Across sets an existing full solve beats partial scores;
  -- otherwise keep the stronger completion (larger raw score breaks ties).
  insert into public.progress(user_id,problem_id,status,score,max_score,score_origin,record_activity)
  values(member_id,task,case when points=cap then 'solved' else 'trying' end,points,cap,sid,true)
  on conflict(user_id,problem_id) do update
  set status=excluded.status,score=excluded.score,max_score=excluded.max_score,score_origin=excluded.score_origin,record_activity=true
  where progress.score_origin=sid
    or (progress.score is null and progress.status<>'solved')
    or excluded.score*progress.max_score > coalesce(progress.score,progress.max_score)*excluded.max_score
    or (excluded.score*progress.max_score = coalesce(progress.score,progress.max_score)*excluded.max_score
        and excluded.score>coalesce(progress.score,progress.max_score));
 else
  raise exception 'GROUP_PRACTICE_SCORE' using errcode='22023';
 end if;
end;
$$;
commit;
