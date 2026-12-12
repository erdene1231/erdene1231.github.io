begin;

-- Dates of older partial scores are unknown. Start capturing deliberate saves
-- going forward instead of assigning the present score to an old attempt date.
create table study_private.daily_group_partial (
 group_id uuid not null references public.study_groups(id) on delete cascade,
 day date not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 problem_id text not null references public.problem_catalog(problem_id),
 score numeric(5,2) not null check(score>=0 and score<100),
 recorded_at timestamptz not null,
 primary key(group_id,day,user_id,problem_id)
);
create index daily_group_partial_by_user on study_private.daily_group_partial(user_id);
alter table study_private.daily_group_partial enable row level security;
revoke all on study_private.daily_group_partial from public,anon,authenticated;

-- Capture only the already-written authoritative score. Invoked after a real
-- progress save, never a backup import or a note-only sync.
create function study_private.capture_daily_group_partial(target uuid, task text, source_group uuid) returns void
language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid(); saved_at timestamptz:=statement_timestamp();
begin
 if actor is null or (actor is distinct from target and (source_group is null or not exists(
  select 1 from public.study_group_members
   where group_id=source_group and user_id=actor and role='admin'
 ))) then
  raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501';
 end if;
 insert into study_private.daily_group_partial(group_id,day,user_id,problem_id,score,recorded_at)
 select m.group_id,(saved_at at time zone 'Asia/Ulaanbaatar')::date,target,task,p.score,saved_at
 from public.progress p join public.study_group_members m on m.user_id=p.user_id
 where p.user_id=target and p.problem_id=task and p.score>=0 and p.score<100
  and (source_group is null or m.group_id=source_group) and m.joined_at<=saved_at
  and exists(select 1 from study_private.practice_sets s
   join study_private.practice_tasks t on t.set_id=s.id
   where s.group_id=m.group_id and t.problem_id=task)
 on conflict(group_id,day,user_id,problem_id) do update set score=excluded.score,recorded_at=excluded.recorded_at
 where excluded.recorded_at>=daily_group_partial.recorded_at;
end;
$$;
revoke all on function study_private.capture_daily_group_partial(uuid,text,uuid) from public,anon,authenticated;
grant execute on function study_private.capture_daily_group_partial(uuid,text,uuid) to authenticated;

create or replace function public.save_scored_progress(p_rows jsonb) returns void
language plpgsql volatile security invoker set search_path='' as $$
declare actor uuid:=auth.uid(); attempts text[]; records integer;
begin
 if actor is null then raise exception 'SCORE_ACCESS' using errcode='42501'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'SCORE_INVALID_ROWS' using errcode='22023'; end if;
 records:=jsonb_array_length(p_rows);
 if records>2000 then raise exception 'SCORE_TOO_MANY' using errcode='22023'; end if;
 if records=0 then return; end if;
 if exists (
  select 1 from jsonb_to_recordset(p_rows) as r(user_id uuid,problem_id text,status text,score numeric,max_score numeric,hints integer,notes text)
  where r.user_id is distinct from actor or r.problem_id is null or length(r.problem_id) not between 1 and 100
   or r.status is null or r.status not in ('new','trying','solved')
   or (r.max_score is not null and not (r.max_score>0 and r.max_score<=1000000000 and r.max_score=round(r.max_score,2)))
   or (r.score is not null and not (r.score between 0 and 1000000000 and r.score=round(r.score,2)))
   or (r.hints is not null and r.hints not between 0 and 3) or length(r.notes)>5000
 ) then raise exception 'SCORE_INVALID_ROWS' using errcode='22023'; end if;

 select coalesce(array_agg(distinct r.problem_id) filter (where r.record_activity),'{}'::text[]) into attempts
  from jsonb_to_recordset(p_rows) as r(problem_id text,record_activity boolean);
 insert into public.progress(user_id,problem_id,status,score,max_score,hints,notes,record_activity)
 select actor,r.problem_id,r.status,r.score,100,coalesce(r.hints,0),coalesce(r.notes,''),coalesce(r.record_activity,false)
 from jsonb_to_recordset(p_rows) as r(problem_id text,status text,score numeric,max_score numeric,hints integer,notes text,record_activity boolean)
 on conflict(user_id,problem_id) do update set
  status=excluded.status,score=excluded.score,max_score=excluded.max_score,
  score_origin=case when row(progress.status,progress.score,progress.max_score)
   is not distinct from row(excluded.status,excluded.score,excluded.max_score) then progress.score_origin end,
  notes=excluded.notes,
  -- The BEFORE INSERT date trigger clears the flag on EXCLUDED. Reuse the
  -- caller’s explicit intent so an existing partial solution gets its real date.
  record_activity=(excluded.problem_id=any(attempts));
 perform study_private.capture_daily_group_partial(actor,problem_id,null) from unnest(attempts) as pending(problem_id);
end;
$$;

create or replace function study_private.practice_record(gid uuid, sid uuid, task text, member_id uuid, points numeric) returns void
language plpgsql volatile security definer set search_path='' as $$
declare cap constant numeric:=100;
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
 perform 1 from study_private.practice_tasks where set_id=sid and problem_id=task;
 if not found then raise exception 'GROUP_PRACTICE_TASK' using errcode='22023'; end if;
 if points is null then
  delete from study_private.practice_scores where set_id=sid and problem_id=task and user_id=member_id;
  update public.progress
     set status=case when status='new' then 'new' else 'trying' end,score=null,score_origin=null,record_activity=false
     where user_id=member_id and problem_id=task;
 elsif points>=0 and points<=1000000000 and round(points,2)=points then
  -- A deliberate group entry is still an event for the group report.
  insert into study_private.practice_scores(set_id,problem_id,user_id,score,full_on)
  values(sid,task,member_id,points,case when points>=cap then (now() at time zone 'Asia/Ulaanbaatar')::date end)
  on conflict(set_id,problem_id,user_id) do update set score=excluded.score,
      full_on=case when excluded.full_on is not null then coalesce(practice_scores.full_on,excluded.full_on) end;
  -- The score is a single current value. Do not touch notes or hints.
  insert into public.progress(user_id,problem_id,status,score,max_score,score_origin,record_activity)
  values(member_id,task,case when points>=cap then 'solved' else 'trying' end,points,cap,sid,true)
  on conflict(user_id,problem_id) do update
  set status=case when excluded.score>=cap then 'solved' else 'trying' end,
      score=excluded.score,max_score=cap,
      score_origin=excluded.score_origin,record_activity=true;
  perform study_private.capture_daily_group_partial(member_id,task,gid);
 else
  raise exception 'GROUP_PRACTICE_SCORE' using errcode='22023';
 end if;
end;
$$;

-- Keep the older solved-items endpoint unchanged. Cached clients must never
-- mistake new partial rows for solved problems.
create function study_private.daily_partial_report_items(gid uuid, dates date[]) returns jsonb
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
  select coalesce(jsonb_agg(jsonb_build_object(
   'day',a.day,'user_id',a.user_id,'problem_id',a.problem_id,'number',p.number,
   'title',p.body->>'title','partial_score',a.score
  ) order by a.day,a.user_id,p.number),'[]'::jsonb)
  from study_private.daily_group_partial a
  join public.study_group_members m on m.group_id=gid and m.user_id=a.user_id
  join public.problem_catalog p on p.problem_id=a.problem_id
  where a.group_id=gid and a.day=any(dates) and a.recorded_at>=m.joined_at
 );
end;
$$;
create function public.study_daily_partial_reports(p_group_id uuid,p_dates date[]) returns jsonb
language sql stable security invoker set search_path='' as $$
 select study_private.daily_partial_report_items(p_group_id,p_dates)
$$;
revoke all on function study_private.daily_partial_report_items(uuid,date[]),public.study_daily_partial_reports(uuid,date[])
 from public,anon,authenticated;
grant execute on function study_private.daily_partial_report_items(uuid,date[]),public.study_daily_partial_reports(uuid,date[])
 to authenticated;

notify pgrst,'reload schema';
commit;
