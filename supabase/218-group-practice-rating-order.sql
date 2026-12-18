-- Keep a saved set’s task order scoped to its own group administrators.
begin;

create or replace function study_private.practice_save(gid uuid, sid uuid, label text, work_date date, tasks jsonb, expected integer) returns uuid
language plpgsql volatile security definer set search_path='' as $$
declare target study_private.practice_sets; item jsonb; ids text[]:='{}'; caps numeric[]:='{}';
 task_id text; cap numeric; old_scores_conflict boolean;
 actor_is_group_admin boolean; formerly_ordered text[]; incoming_order text[];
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
  -- Site administrators keep their previous set editing rights, but cannot
  -- reorder a saved set solely as a platform administrator. Lock this specific
  -- membership so role changes and this write cannot pass each other.
  perform 1 from public.study_group_members member
   where member.group_id=gid and member.user_id=auth.uid() and member.role='admin' for share;
  actor_is_group_admin:=found;
  if not actor_is_group_admin then
   if not study_private.can_manage(gid) then raise exception 'GROUP_PRACTICE_ACCESS' using errcode='42501'; end if;
   select coalesce(array_agg(t.problem_id order by t.position),'{}') into formerly_ordered
    from study_private.practice_tasks t where t.set_id=sid and t.problem_id=any(ids);
   select coalesce(array_agg(ordered.id order by ordered.ordinality),'{}') into incoming_order
    from unnest(ids) with ordinality as ordered(id,ordinality) where ordered.id=any(formerly_ordered);
   if formerly_ordered is distinct from incoming_order then
    raise exception 'GROUP_PRACTICE_ORDER_ACCESS' using errcode='42501';
   end if;
  end if;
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

notify pgrst,'reload schema';
commit;
