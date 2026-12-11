-- Private group practice sets. No catalog, daily reports, or existing progress rows change.
begin;

create table study_private.practice_sets (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.study_groups(id) on delete cascade,
 title text not null check (length(btrim(title)) between 1 and 120),
 practice_date date not null check (practice_date between date '2000-01-01' and date '2100-12-31'),
 revision integer not null default 1 check (revision > 0)
);
create index practice_sets_by_group on study_private.practice_sets(group_id,practice_date desc,id desc);

create table study_private.practice_tasks (
 set_id uuid not null references study_private.practice_sets(id) on delete cascade,
 problem_id text not null references public.problem_catalog(problem_id),
 position integer not null check (position between 1 and 30),
 max_score numeric(12,2) not null check (max_score > 0 and max_score <= 1000000000),
 primary key(set_id,problem_id)
);
create index practice_tasks_by_problem on study_private.practice_tasks(problem_id);

create table study_private.practice_scores (
 set_id uuid not null,
 problem_id text not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 score numeric(12,2) not null check (score between 0 and 1000000000),
 full_on date,
 primary key(set_id,problem_id,user_id),
 foreign key(set_id,problem_id) references study_private.practice_tasks(set_id,problem_id)
);
create index practice_scores_by_user on study_private.practice_scores(user_id);
create index practice_scores_full_day on study_private.practice_scores(set_id,full_on) where full_on is not null;

alter table study_private.practice_sets enable row level security;
alter table study_private.practice_tasks enable row level security;
alter table study_private.practice_scores enable row level security;
revoke all on study_private.practice_sets,study_private.practice_tasks,study_private.practice_scores from public,anon,authenticated;

create function study_private.practice_list(gid uuid, page_offset integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not (study_private.is_member(gid) or study_private.can_manage(gid)) then
  raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501';
 end if;
 if page_offset is null or page_offset < 0 then raise exception 'GROUP_PRACTICE_INVALID' using errcode='22023'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(r) order by r.practice_date desc,r.id desc),'[]'::jsonb)
   from (select s.id,s.title,s.practice_date from study_private.practice_sets s
     where s.group_id=gid order by s.practice_date desc,s.id desc limit 31 offset page_offset) r);
end;
$$;

create function study_private.practice_read(gid uuid, sid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare target study_private.practice_sets;
begin
 if not (study_private.is_member(gid) or study_private.can_manage(gid)) then
  raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501';
 end if;
 select * into target from study_private.practice_sets where id=sid and group_id=gid;
 if not found then raise exception 'GROUP_PRACTICE_MISSING' using errcode='22023'; end if;
 return jsonb_build_object(
  'set',to_jsonb(target),
  'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.problem_id,'max_score',t.max_score,
     'title',p.body->>'title','number',p.number,'archived',p.archived) order by t.position)
     from study_private.practice_tasks t join public.problem_catalog p on p.problem_id=t.problem_id where t.set_id=sid),'[]'::jsonb),
  'members',coalesce((select jsonb_agg(
     jsonb_build_object('id',m.user_id,'name',coalesce(nullif(btrim(concat_ws(' ',p.last_name,p.first_name)),''),nullif(p.full_name,''),p.username),'username',p.username,
      'scores',coalesce(sc.points,'{}'::jsonb)) order by p.username nulls last,m.user_id)
     from public.study_group_members m left join public.profiles p on p.user_id=m.user_id
     left join (select s.user_id,jsonb_object_agg(s.problem_id,s.score) points
       from study_private.practice_scores s where s.set_id=sid group by s.user_id) sc on sc.user_id=m.user_id
     where m.group_id=gid),'[]'::jsonb)
 );
end;
$$;

create function study_private.practice_save(gid uuid, sid uuid, label text, work_date date, tasks jsonb, expected integer) returns uuid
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
    left join unnest(ids,caps) as incoming(id,max_score) on incoming.id=s.problem_id
    where s.set_id=sid and (incoming.id is null or s.score>incoming.max_score)) into old_scores_conflict;
  if old_scores_conflict then raise exception 'GROUP_PRACTICE_SCORED_TASK' using errcode='22023'; end if;
  update study_private.practice_sets set title=btrim(label),practice_date=work_date,revision=revision+1 where id=sid;
  delete from study_private.practice_tasks where set_id=sid and not (problem_id=any(ids));
 end if;
 insert into study_private.practice_tasks(set_id,problem_id,position,max_score)
 select sid,x.id,x.ordinality,x.max_score from unnest(ids,caps) with ordinality as x(id,max_score,ordinality)
 on conflict(set_id,problem_id) do update set position=excluded.position,max_score=excluded.max_score;
 update study_private.practice_scores s set full_on=null from study_private.practice_tasks t
 where s.set_id=sid and t.set_id=s.set_id and t.problem_id=s.problem_id and s.full_on is not null and s.score<>t.max_score;
 return sid;
end;
$$;

create function study_private.practice_record(gid uuid, sid uuid, task text, member_id uuid, points numeric) returns void
language plpgsql volatile security definer set search_path='' as $$
declare cap numeric;
begin
 if not ((auth.uid() is not null and auth.uid() is not distinct from member_id and study_private.is_member(gid)) or study_private.can_manage(gid)) then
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
 else
  raise exception 'GROUP_PRACTICE_SCORE' using errcode='22023';
 end if;
end;
$$;

-- Add only full scores on the actual recording day, never partials or
-- scores from other groups. No changes are made to manually written reports.
create function study_private.practice_report_items(gid uuid, dates date[]) returns jsonb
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
  where s.group_id=gid and sc.full_on=any(dates) and sc.score=t.max_score) r);
end;
$$;

-- Expose only invoker wrappers over validated, non-exposed implementations.
create function public.study_practice_list(p_group_id uuid,p_offset integer default 0) returns jsonb
language sql stable security invoker set search_path='' as $$select study_private.practice_list(p_group_id,p_offset)$$;
create function public.study_practice_read(p_group_id uuid,p_set_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$select study_private.practice_read(p_group_id,p_set_id)$$;
create function public.study_practice_save(p_group_id uuid,p_set_id uuid,p_title text,p_date date,p_tasks jsonb,p_revision integer) returns uuid
language sql volatile security invoker set search_path='' as $$select study_private.practice_save(p_group_id,p_set_id,p_title,p_date,p_tasks,p_revision)$$;
create function public.study_practice_record(p_group_id uuid,p_set_id uuid,p_problem_id text,p_user_id uuid,p_score numeric) returns void
language sql volatile security invoker set search_path='' as $$select study_private.practice_record(p_group_id,p_set_id,p_problem_id,p_user_id,p_score)$$;

create function public.study_practice_reports(p_group_id uuid,p_dates date[]) returns jsonb
language sql stable security invoker set search_path='' as $$select study_private.practice_report_items(p_group_id,p_dates)$$;

revoke all on function
 study_private.practice_list(uuid,integer), study_private.practice_read(uuid,uuid),
 study_private.practice_save(uuid,uuid,text,date,jsonb,integer), study_private.practice_record(uuid,uuid,text,uuid,numeric),study_private.practice_report_items(uuid,date[]),
 public.study_practice_list(uuid,integer), public.study_practice_read(uuid,uuid),
 public.study_practice_save(uuid,uuid,text,date,jsonb,integer), public.study_practice_record(uuid,uuid,text,uuid,numeric),public.study_practice_reports(uuid,date[])
from public,anon,authenticated;
grant execute on function
 study_private.practice_list(uuid,integer), study_private.practice_read(uuid,uuid),
 study_private.practice_save(uuid,uuid,text,date,jsonb,integer), study_private.practice_record(uuid,uuid,text,uuid,numeric),study_private.practice_report_items(uuid,date[]),
 public.study_practice_list(uuid,integer), public.study_practice_read(uuid,uuid),
 public.study_practice_save(uuid,uuid,text,date,jsonb,integer), public.study_practice_record(uuid,uuid,text,uuid,numeric),public.study_practice_reports(uuid,date[])
to authenticated;

commit;
