-- AtCoder retains the original 15-minute proof window, with extra time for mirror indexing.
create or replace function public.confirm_external_judge(p_owner uuid,p_provider text,p_challenge uuid,p_submission text,p_submitted_at timestamptz)
returns boolean language plpgsql set search_path='' as $$
declare c public.external_judge_claims%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text||':'||p_provider,0));
 select * into c from public.external_judge_claims where user_id=p_owner and provider=p_provider and challenge_id=p_challenge for update;
 if not found or p_submitted_at <= c.issued_at or p_submitted_at > now() or p_submitted_at > c.issued_at+interval '15 minutes' or
    now() >= c.issued_at + (case when p_provider='atcoder' then interval '60 minutes' else interval '15 minutes' end) then return false; end if;
 insert into public.external_judge_proofs values(p_provider,p_submission);
 insert into public.external_judge_links values(p_owner,p_provider,c.handle,p_submission)
 on conflict (user_id,provider) do update set handle=excluded.handle,submission_id=excluded.submission_id;
 delete from public.external_judge_claims where user_id=p_owner and provider=p_provider and challenge_id=p_challenge;
 return true;
exception when unique_violation then return false;
end;
$$;
revoke all on function public.confirm_external_judge(uuid,text,uuid,text,timestamptz) from public,anon,authenticated;
grant execute on function public.confirm_external_judge(uuid,text,uuid,text,timestamptz) to service_role;
