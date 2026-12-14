begin;

-- Site points are independent of judge-specific display percentages or ratings.
create function public.problem_points_limit(problem text) returns numeric
language sql immutable security invoker set search_path='' as $$
 select case problem when 'task-727' then 160 when 'task-728' then 120 else 100 end
$$;
revoke all on function public.problem_points_limit(text) from public,anon,authenticated;
grant execute on function public.problem_points_limit(text) to authenticated;

alter table public.progress drop constraint personal_progress_fixed_max;
alter table study_private.practice_tasks drop constraint practice_task_fixed_max;
alter table study_private.daily_group_partial
 drop constraint daily_group_partial_score_check,
 alter column score type numeric(12,2),
 add column max_score numeric(12,2) not null default 100,
 add constraint daily_group_partial_score_range check (score>=0 and score<max_score);

-- Recalculate current points only; do not invent attempts or rewrite dated snapshots.
alter table public.progress disable trigger erdene_align_personal_score;
update public.progress set max_score=public.problem_points_limit(problem_id),
 score=least(coalesce(score,case when status='solved' then public.problem_points_limit(problem_id) end),public.problem_points_limit(problem_id)),
 record_activity=false
 where (score is not null or status='solved')
 and (max_score<>public.problem_points_limit(problem_id) or score>public.problem_points_limit(problem_id));
update public.progress set max_score=public.problem_points_limit(problem_id),record_activity=false
 where score is null and max_score<>public.problem_points_limit(problem_id);
update public.progress set status=case when score>=max_score then 'solved' else 'trying' end,record_activity=false
 where score is not null and status is distinct from case when score>=max_score then 'solved' else 'trying' end;
update study_private.practice_tasks set max_score=public.problem_points_limit(problem_id)
 where max_score<>public.problem_points_limit(problem_id);
update study_private.practice_scores s set score=least(s.score,t.max_score),
 full_on=case when least(s.score,t.max_score)>=t.max_score then s.full_on end
 from study_private.practice_tasks t where s.set_id=t.set_id and s.problem_id=t.problem_id
 and (s.score>t.max_score or (s.full_on is not null and s.score<t.max_score));

alter table public.progress add constraint personal_progress_catalog_limit
 check (max_score=public.problem_points_limit(problem_id) and (score is null or score between 0 and max_score));
alter table study_private.practice_tasks add constraint practice_task_catalog_limit
 check (max_score=public.problem_points_limit(problem_id));

create or replace function public.align_personal_problem_score() returns trigger
language plpgsql security invoker set search_path='' as $$
declare cap numeric:=public.problem_points_limit(new.problem_id);
begin
 new.max_score:=cap;
 if new.score>cap then raise exception 'SCORE_OUT_OF_RANGE' using errcode='22023'; end if;
 if tg_op='UPDATE' and new.status is distinct from old.status
    and new.score is not distinct from old.score then
   if new.status='solved' then new.score:=cap;
   elsif new.status='new' or new.score>=cap then new.score:=null;
   end if;
 elsif new.score is not null then
   new.status:=case when new.score>=cap then 'solved' else 'trying' end;
 elsif tg_op='UPDATE' and new.score is distinct from old.score
       and old.status='solved' and new.status='solved' then
   new.status:='trying';
 elsif new.status='solved' then
   new.score:=cap;
 end if;
 return new;
end;
$$;
alter table public.progress enable trigger erdene_align_personal_score;

create or replace function study_private.capture_daily_group_partial(target uuid, task text, source_group uuid) returns void
language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid(); saved_at timestamptz:=statement_timestamp();
begin
 if actor is null or (actor is distinct from target and (source_group is null or not exists(
  select 1 from public.study_group_members
   where group_id=source_group and user_id=actor and role='admin'
 ))) then
  raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501';
 end if;
 insert into study_private.daily_group_partial(group_id,day,user_id,problem_id,score,recorded_at,max_score)
 select m.group_id,(saved_at at time zone 'Asia/Ulaanbaatar')::date,target,task,p.score,saved_at,p.max_score
 from public.progress p join public.study_group_members m on m.user_id=p.user_id
 where p.user_id=target and p.problem_id=task and p.score>=0 and p.score<p.max_score
  and (source_group is null or m.group_id=source_group) and m.joined_at<=saved_at
  and exists(select 1 from study_private.practice_sets s
   join study_private.practice_tasks t on t.set_id=s.id
   where s.group_id=m.group_id and t.problem_id=task)
 on conflict(group_id,day,user_id,problem_id) do update set score=excluded.score,recorded_at=excluded.recorded_at,max_score=excluded.max_score
 where excluded.recorded_at>=daily_group_partial.recorded_at;
end;
$$;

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
   or (r.score is not null and not (r.score between 0 and public.problem_points_limit(r.problem_id) and r.score=round(r.score,2)))
   or (r.hints is not null and r.hints not between 0 and 3) or length(r.notes)>5000
 ) then raise exception 'SCORE_INVALID_ROWS' using errcode='22023'; end if;

 select coalesce(array_agg(distinct r.problem_id) filter (where r.record_activity),'{}'::text[]) into attempts
  from jsonb_to_recordset(p_rows) as r(problem_id text,record_activity boolean);
 insert into public.progress(user_id,problem_id,status,score,max_score,hints,notes,record_activity)
 select actor,r.problem_id,r.status,r.score,public.problem_points_limit(r.problem_id),coalesce(r.hints,0),coalesce(r.notes,''),coalesce(r.record_activity,false)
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
declare cap numeric:=public.problem_points_limit(task);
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
 elsif points>=0 and points<=cap and round(points,2)=points then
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

create or replace function study_private.practice_save(gid uuid, sid uuid, label text, work_date date, tasks jsonb, expected integer) returns uuid
language plpgsql volatile security definer set search_path='' as $$
declare target study_private.practice_sets; item jsonb; ids text[]:='{}'; caps numeric[]:='{}';
 task_id text; cap numeric; old_scores_conflict boolean;
begin
 if not study_private.can_manage(gid) then raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501'; end if;
 if label is null or length(btrim(label)) not between 1 and 120 or work_date is null
    or work_date not between date '2000-01-01' and date '2100-12-31' or jsonb_typeof(tasks) is distinct from 'array'
 then raise exception 'GROUP_PRACTICE_INVALID' using errcode='22023'; end if;
 if jsonb_array_length(tasks) not between 1 and 30 then raise exception 'GROUP_PRACTICE_SIZE' using errcode='22023'; end if;
 if sid is not null then
  select * into target from study_private.practice_sets where id=sid and group_id=gid for update;
  if not found then raise exception 'GROUP_PRACTICE_MISSING' using errcode='22023'; end if;
  if target.revision is distinct from expected then raise exception 'GROUP_PRACTICE_REVISION' using errcode='40001'; end if;
 elsif expected is not null then raise exception 'GROUP_PRACTICE_INVALID' using errcode='22023';
 end if;
 for item in select value from jsonb_array_elements(tasks) loop
  task_id:=item->>'id';
  if jsonb_typeof(item->'id') is distinct from 'string' or jsonb_typeof(item->'max_score') is distinct from 'number'
     or task_id=any(ids)
     or not exists (select 1 from public.problem_catalog p where p.problem_id=task_id and
       (not p.archived or exists(select 1 from study_private.practice_tasks t where t.set_id=sid and t.problem_id=task_id)))
  then raise exception 'GROUP_PRACTICE_TASK' using errcode='22023'; end if;
  cap:=public.problem_points_limit(task_id); -- Ignore the caller’s maximum.
  ids:=array_append(ids,task_id);caps:=array_append(caps,cap);
 end loop;
 if sid is null then
  insert into study_private.practice_sets(group_id,title,practice_date) values(gid,btrim(label),work_date) returning id into sid;
 else
  select exists (select 1 from study_private.practice_scores s
    join study_private.practice_tasks existing on existing.set_id=s.set_id and existing.problem_id=s.problem_id
    left join unnest(ids,caps) as incoming(id,max_score) on incoming.id=s.problem_id
    where s.set_id=sid and (incoming.id is null or (incoming.max_score<existing.max_score and s.score>incoming.max_score))) into old_scores_conflict;
  if old_scores_conflict then raise exception 'GROUP_PRACTICE_SCORED_TASK' using errcode='22023'; end if;
  update study_private.practice_sets set title=btrim(label),practice_date=work_date,revision=revision+1 where id=sid;
  delete from study_private.practice_tasks where set_id=sid and not (problem_id=any(ids));
 end if;
 insert into study_private.practice_tasks(set_id,problem_id,position,max_score)
 select sid,x.id,x.ordinality,x.max_score from unnest(ids,caps) with ordinality as x(id,max_score,ordinality)
 on conflict(set_id,problem_id) do update set position=excluded.position,max_score=excluded.max_score;
 update study_private.practice_scores s set full_on=null from study_private.practice_tasks t
 where s.set_id=sid and t.set_id=s.set_id and t.problem_id=s.problem_id and s.full_on is not null and s.score<t.max_score;
 return sid;
end;
$$;

create or replace function study_private.daily_partial_report_items(gid uuid, dates date[]) returns jsonb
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
   'title',p.body->>'title','partial_score',a.score,'max_score',a.max_score
  ) order by a.day,a.user_id,p.number),'[]'::jsonb)
  from study_private.daily_group_partial a
  join public.study_group_members m on m.group_id=gid and m.user_id=a.user_id
  join public.problem_catalog p on p.problem_id=a.problem_id
  where a.group_id=gid and a.day=any(dates) and a.recorded_at>=m.joined_at
 );
end;
$$;

notify pgrst,'reload schema';
commit;
