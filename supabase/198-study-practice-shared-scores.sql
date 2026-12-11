begin;

-- The personal progress row is the source of truth for visible scores.

create or replace function study_private.practice_list(gid uuid, page_offset integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not (study_private.is_member(gid) or study_private.can_manage(gid)) then
  raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501';
 end if;
 if page_offset is null or page_offset < 0 then raise exception 'GROUP_PRACTICE_INVALID' using errcode='22023'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(r) order by r.practice_date desc,r.id desc),'[]'::jsonb)
   from (
     select page.*,completion.task_count,completion.my_solved_count
       from (select s.id,s.title,s.practice_date,s.link_slug from study_private.practice_sets s
         where s.group_id=gid order by s.practice_date desc,s.id desc limit 31 offset page_offset) page
       cross join lateral (
         select count(*)::int as task_count,
           count(*) filter(where own.status='solved' or own.score>=t.max_score)::int as my_solved_count
         from study_private.practice_tasks t
         left join public.progress own on own.user_id=auth.uid() and own.problem_id=t.problem_id
         where t.set_id=page.id
       ) completion
   ) r);
end;
$$;

create or replace function study_private.practice_read(gid uuid, sid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare target study_private.practice_sets; is_group_admin boolean; viewer_is_member boolean;
begin
 if not (study_private.is_member(gid) or study_private.can_manage(gid)) then
  raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501';
 end if;
 select * into target from study_private.practice_sets where id=sid and group_id=gid;
 if not found then raise exception 'GROUP_PRACTICE_MISSING' using errcode='22023'; end if;
 viewer_is_member:=study_private.is_member(gid);
 select exists(select 1 from public.study_group_members a where a.group_id=gid and a.user_id=auth.uid() and a.role='admin')
 into is_group_admin;
 return jsonb_build_object(
  'set',to_jsonb(target),
  'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.problem_id,'max_score',t.max_score,
     'title',p.body->>'title','number',p.number,'archived',p.archived,
     'my_catalog_solved',exists(select 1 from public.progress own
       where own.user_id=auth.uid() and own.problem_id=t.problem_id and own.status='solved')) order by t.position)
     from study_private.practice_tasks t join public.problem_catalog p on p.problem_id=t.problem_id where t.set_id=sid),'[]'::jsonb),
  'members',coalesce((select jsonb_agg(
     jsonb_build_object('id',m.user_id,'name',coalesce(nullif(btrim(concat_ws(' ',p.last_name,p.first_name)),''),nullif(p.full_name,''),p.username),'username',p.username,
      'scores',coalesce(sc.points,'{}'::jsonb),
      'score_maxima',case when m.user_id=auth.uid() or is_group_admin then coalesce(sc.maxima,'{}'::jsonb) else '{}'::jsonb end) order by p.username nulls last,m.user_id)
     from public.study_group_members m left join public.profiles p on p.user_id=m.user_id
     left join lateral (
       select jsonb_object_agg(t.problem_id,coalesce(p.score,p.max_score)) filter(where p.score is not null or p.status='solved') points,
              jsonb_object_agg(t.problem_id,p.max_score) maxima
       from study_private.practice_tasks t
       join public.progress p on p.problem_id=t.problem_id and p.user_id=m.user_id
       where t.set_id=sid and viewer_is_member
     ) sc on true
     where m.group_id=gid),'[]'::jsonb)
 );
end;
$$;

create or replace function study_private.practice_record(gid uuid, sid uuid, task text, member_id uuid, points numeric) returns void
language plpgsql volatile security definer set search_path='' as $$
declare cap numeric; personal_cap numeric;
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
  update public.progress
     set status=case when status='new' then 'new' else 'trying' end,score=null,score_origin=null,record_activity=false
     where user_id=member_id and problem_id=task;
 elsif points>=0 and points<=1000000000 and round(points,2)=points then
  select p.max_score into personal_cap from public.progress p where p.user_id=member_id and p.problem_id=task;
  personal_cap:=greatest(cap,points,personal_cap);
  -- A deliberate group entry is still an event for the group report.
  insert into study_private.practice_scores(set_id,problem_id,user_id,score,full_on)
  values(sid,task,member_id,points,case when points>=cap then (now() at time zone 'Asia/Ulaanbaatar')::date end)
  on conflict(set_id,problem_id,user_id) do update set score=excluded.score,
      full_on=case when excluded.full_on is not null then coalesce(practice_scores.full_on,excluded.full_on) end;
  -- The score is a single current value. Do not touch notes or hints.
  insert into public.progress(user_id,problem_id,status,score,max_score,score_origin,record_activity)
  values(member_id,task,case when points=personal_cap then 'solved' else 'trying' end,points,personal_cap,sid,true)
  on conflict(user_id,problem_id) do update
  set status=case when excluded.score=greatest(progress.max_score,excluded.max_score) then 'solved' else 'trying' end,
      score=excluded.score,max_score=greatest(progress.max_score,excluded.max_score),
      score_origin=excluded.score_origin,record_activity=true;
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
  cap:=(item->>'max_score')::numeric;
  if not (cap>0 and cap<=1000000000 and round(cap,2)=cap) then raise exception 'GROUP_PRACTICE_SCORE' using errcode='22023'; end if;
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

create or replace function study_private.practice_report_items(gid uuid, dates date[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not (study_private.is_member(gid) or study_private.can_manage(gid)) then
  raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501';
 end if;
 if dates is null or cardinality(dates) not between 1 and 62 then
  raise exception 'GROUP_PRACTICE_INVALID' using errcode='22023';
 end if;
 return (select coalesce(jsonb_agg(to_jsonb(r) order by r."day",r.user_id,r.number),'[]'::jsonb)
 from (select distinct sc.full_on as "day",sc.user_id,sc.problem_id,p.number,p.body->>'title' title
  from study_private.practice_sets s
  join study_private.practice_tasks t on t.set_id=s.id
  join study_private.practice_scores sc on sc.set_id=t.set_id and sc.problem_id=t.problem_id
  join public.problem_catalog p on p.problem_id=t.problem_id
  where s.group_id=gid and sc.full_on=any(dates) and sc.score>=t.max_score) r);
end;
$$;

create or replace function public.align_personal_problem_score() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 -- A legacy client may update just the status of an already scored problem.
 if tg_op='UPDATE' and new.status is distinct from old.status
    and new.score is not distinct from old.score
    and new.max_score is not distinct from old.max_score then
   if new.status='solved' then new.score:=new.max_score;
   elsif new.status='new' or new.score=old.max_score then new.score:=null;
   end if;
 elsif new.score is not null then
   new.status:=case when new.score=new.max_score then 'solved' else 'trying' end;
 elsif tg_op='UPDATE' and new.score is distinct from old.score
       and old.status='solved' and new.status='solved' then
   new.status:='trying';
 elsif new.status='solved' then
   new.score:=new.max_score;
 end if;
 return new;
end;
$$;

notify pgrst, 'reload schema';
commit;
