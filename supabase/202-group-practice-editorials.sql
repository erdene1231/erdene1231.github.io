begin;

-- Documents are private to the set. Do not put these bodies or availability
-- flags into the public catalog, whose rows can be read anonymously.
create table if not exists study_private.practice_editorials (
 set_id uuid not null,
 problem_id text not null,
 body jsonb not null check(jsonb_typeof(body)='object' and octet_length(body::text)<=1000000),
 primary key (set_id,problem_id),
 foreign key (set_id,problem_id) references study_private.practice_tasks(set_id,problem_id) on delete cascade
);
alter table study_private.practice_editorials enable row level security;
revoke all on table study_private.practice_editorials from public,anon,authenticated;

create or replace function public.study_practice_editorial(p_group_id uuid,p_set_id uuid,p_problem_id text)
 returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
begin
 if auth.uid() is null or not (
   coalesce(study_private.is_member(p_group_id),false)
   or coalesce(study_private.can_manage(p_group_id),false)
 ) then
  return null;
 end if;
 return (
   select e.body
   from study_private.practice_editorials e
   join study_private.practice_sets s on s.id=e.set_id
   where s.group_id=p_group_id and e.set_id=p_set_id and e.problem_id=p_problem_id
 );
end;
$function$;
revoke all on function public.study_practice_editorial(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.study_practice_editorial(uuid,uuid,text) to authenticated;
commit;
