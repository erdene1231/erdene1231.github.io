-- Run as postgres against a local migrated DB with the Erdene Club catalog seeded.
-- Leaves no records; never run against production as a deployment step.
begin;
do $$
declare
  u constant uuid := '37ad5693-365c-43fd-a887-f8b39e8734a2';
  other_user constant uuid := '37ad5693-365c-43fd-a887-f8b39e8734a3';
  a text; b text; c text; foreign_id text;
  n bigint;
begin
  select min(problem_id), max(problem_id) into a,b
    from public.problem_catalog
    where not archived and body->>'url' ~ '^https://(www\.)?codeforces\.com/(problemset/problem/[0-9]+/|(?:contest|gym)/[0-9]+/problem/)[a-zA-Z][a-zA-Z0-9]{0,7}/?$';
  select min(problem_id) into c from public.problem_catalog
    where not archived and body->>'url' ~ '^https://atcoder\.jp/contests/[^/?#]+/tasks/[a-z0-9_]{1,100}/?$';
  select min(problem_id) into foreign_id from public.problem_catalog
    where not archived and body->>'url' like 'https://cses.fi/%';
  if a is null or b is null or a = b or c is null or foreign_id is null then
    raise exception 'Seed the Erdene Club problem catalog before testing';
  end if;

  insert into auth.users(id,email) values
    (u, 'mock-207-owner@example.invalid'),(other_user, 'mock-207-other@example.invalid');
  insert into public.profiles(user_id, username, full_name)
    values (u,'mock_207_owner','Mock Test'),(other_user,'mock_207_other','Mock Other')
    on conflict(user_id) do update set username=excluded.username,full_name=excluded.full_name;
  insert into public.external_judge_links(user_id,provider,handle,submission_id)
    values(u,'codeforces','mock-handle','mock-207-proof'), (u,'atcoder','mock-atcoder','mock-207-proof2');
  insert into public.external_judge_progress(user_id,provider,handle,solves)
    values(u,'codeforces','Mock-Handle',jsonb_build_object(a,10,b,null,c,30,foreign_id,8,'missing-207',8)),
          (u,'atcoder','mock-atcoder',jsonb_build_object(c,null));
  insert into public.progress(user_id,problem_id,status,max_score)
    values(u,a,'solved',public.problem_points_limit(a));

  select solved_count into n from public.get_leaderboard(0,50,'mock_207_owner');
  if n is distinct from 1 then raise exception 'default privacy: %',n; end if;

  perform set_config('request.jwt.claim.sub',other_user::text,true);
  begin
    perform public.external_judge_leaderboard_preferences('codeforces',true);
    raise exception 'should reject owner without a verified link';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform public.external_judge_leaderboard_preferences('codeforces',true);
  select solved_count into n from public.get_leaderboard(0,50,'mock_207_owner');
  if n is distinct from 2 then raise exception 'dedupe and catalog/provider filter: %',n; end if;
  perform public.external_judge_leaderboard_preferences('atcoder',true);
  select solved_count into n from public.get_leaderboard(0,50,'mock_207_owner');
  if n is distinct from 3 then raise exception 'independent provider consent: %',n; end if;

  update public.external_judge_links set submission_id='mock-207-new-proof'
    where user_id=u and provider='codeforces';
  select solved_count into n from public.get_leaderboard(0,50,'mock_207_owner');
  if n is distinct from 2 then raise exception 'invalidated by new proof: %',n; end if;

  perform public.external_judge_leaderboard_preferences('atcoder',false);
  select solved_count into n from public.get_leaderboard(0,50,'mock_207_owner');
  if n is distinct from 1 then raise exception 'revocation: %',n; end if;
  if pg_catalog.has_function_privilege('anon','public.external_judge_leaderboard_preferences(text,boolean)','execute')
    or pg_catalog.has_table_privilege('authenticated','public.external_judge_leaderboard_opt_ins','select')
  then raise exception 'direct opt-in or anonymous preference access'; end if;
end
$$;
rollback;
