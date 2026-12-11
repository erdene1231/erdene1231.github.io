begin;

-- Personal completion is visible only to the authenticated viewer. No group
-- score, standing, or daily-report rows are changed by this read projection.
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
           count(*) filter(where own.user_id is not null or sc.score=t.max_score)::int as my_solved_count
         from study_private.practice_tasks t
         left join public.progress own on own.user_id=auth.uid() and own.problem_id=t.problem_id and own.status='solved'
         left join study_private.practice_scores sc on sc.set_id=t.set_id and sc.problem_id=t.problem_id and sc.user_id=auth.uid()
         where t.set_id=page.id
       ) completion
   ) r);
end;
$$;

create or replace function study_private.practice_read(gid uuid, sid uuid) returns jsonb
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
     'title',p.body->>'title','number',p.number,'archived',p.archived,
     'my_catalog_solved',exists(select 1 from public.progress own
       where own.user_id=auth.uid() and own.problem_id=t.problem_id and own.status='solved')) order by t.position)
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

notify pgrst, 'reload schema';
commit;
