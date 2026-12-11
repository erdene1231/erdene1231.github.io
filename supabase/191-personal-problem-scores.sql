-- Personal progress is a 0–100 score. Group-assignment scores are independent.
-- Preserve existing progress and unknown historical solve dates.
begin;

alter table public.progress add column score numeric(5,2)
 check (score is null or score between 0 and 100);

create function public.align_personal_problem_score() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 -- A legacy client may update just the status of an already scored problem.
 if tg_op='UPDATE' and new.status is distinct from old.status
    and new.score is not distinct from old.score then
   if new.status='solved' then new.score:=100;
   elsif new.status='new' or new.score=100 then new.score:=null;
   end if;
 elsif new.score is not null then
   new.status:=case when new.score=100 then 'solved' else 'trying' end;
 elsif tg_op='UPDATE' and new.score is distinct from old.score
       and old.status='solved' and new.status='solved' then
   new.status:='trying';
 elsif new.status='solved' then
   new.score:=100;
 end if;
 return new;
end;
$$;
revoke all on function public.align_personal_problem_score() from public,anon,authenticated;
-- PostgreSQL orders same-kind triggers by name. Normalize before the existing
-- activity trigger so a transition to 100 is seen as a real solve.
create trigger erdene_align_personal_score before insert or update on public.progress
 for each row execute function public.align_personal_problem_score();

create function public.save_scored_progress(p_rows jsonb) returns void
language plpgsql volatile security invoker set search_path='' as $$
declare actor uuid:=auth.uid(); attempts text[]; records integer;
begin
 if actor is null then raise exception 'SCORE_ACCESS' using errcode='42501'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'SCORE_INVALID_ROWS' using errcode='22023'; end if;
 records:=jsonb_array_length(p_rows);
 if records>2000 then raise exception 'SCORE_TOO_MANY' using errcode='22023'; end if;
 if records=0 then return; end if;
 if exists (
  select 1 from jsonb_to_recordset(p_rows) as r(user_id uuid,problem_id text,status text,score numeric,hints integer,notes text)
  where r.user_id is distinct from actor or r.problem_id is null or length(r.problem_id) not between 1 and 100
   or r.status is null or r.status not in ('new','trying','solved')
   or (r.score is not null and not (r.score between 0 and 100 and r.score=round(r.score,2)))
   or (r.hints is not null and r.hints not between 0 and 3) or length(r.notes)>5000
 ) then raise exception 'SCORE_INVALID_ROWS' using errcode='22023'; end if;

 select coalesce(array_agg(distinct r.problem_id) filter (where r.record_activity),'{}'::text[]) into attempts
  from jsonb_to_recordset(p_rows) as r(problem_id text,record_activity boolean);
 insert into public.progress(user_id,problem_id,status,score,hints,notes,record_activity)
 select actor,r.problem_id,r.status,r.score,coalesce(r.hints,0),coalesce(r.notes,''),coalesce(r.record_activity,false)
 from jsonb_to_recordset(p_rows) as r(problem_id text,status text,score numeric,hints integer,notes text,record_activity boolean)
 on conflict(user_id,problem_id) do update set
  status=excluded.status,score=excluded.score,hints=excluded.hints,notes=excluded.notes,
  -- The BEFORE INSERT date trigger clears the flag on EXCLUDED. Reuse the
  -- caller’s explicit intent so an existing partial solution gets its real date.
  record_activity=(excluded.problem_id=any(attempts));
end;
$$;
revoke all on function public.save_scored_progress(jsonb) from public,anon,authenticated;
grant execute on function public.save_scored_progress(jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
