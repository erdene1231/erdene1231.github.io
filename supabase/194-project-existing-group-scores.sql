-- Initialize personal scores from group results saved before score projection.
-- Keep stronger personal results, notes, hint counters, and historical dates.
begin;
with earned as (
 select distinct on (sc.user_id,sc.problem_id)
  sc.user_id,sc.problem_id,sc.score,t.max_score,sc.set_id
 from study_private.practice_scores sc
 join study_private.practice_tasks t using(set_id,problem_id)
 join study_private.practice_sets s on s.id=t.set_id
 join public.study_group_members m on m.group_id=s.group_id and m.user_id=sc.user_id
 order by sc.user_id,sc.problem_id,sc.score/t.max_score desc,sc.score desc,sc.full_on desc nulls last,sc.set_id
)
insert into public.progress(user_id,problem_id,status,score,max_score,score_origin,record_activity)
select user_id,problem_id,case when score=max_score then 'solved' else 'trying' end,score,max_score,set_id,false
from earned
on conflict(user_id,problem_id) do update set
 status=excluded.status,score=excluded.score,max_score=excluded.max_score,score_origin=excluded.score_origin,record_activity=false
where (progress.score is null and progress.status<>'solved')
 or excluded.score*progress.max_score>coalesce(progress.score,progress.max_score)*excluded.max_score
 or (excluded.score*progress.max_score=coalesce(progress.score,progress.max_score)*excluded.max_score
     and excluded.score>coalesce(progress.score,progress.max_score));
commit;
