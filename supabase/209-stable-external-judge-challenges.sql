-- Let an authenticated Edge function create or reuse exactly one immutable
-- challenge per owner/provider during its hour; no tables become client-readable.
create function public.begin_external_judge(
 p_owner uuid,p_provider text,p_handle text,p_task_key text,p_challenge uuid
) returns jsonb language plpgsql set search_path='' as $$
declare
 c public.external_judge_claims%rowtype;
 t timestamptz;
begin
 if p_owner is null or p_provider is null or p_provider not in ('atcoder','codeforces')
    or p_handle is null or p_handle !~ '^[a-z0-9_.-]{1,40}$'
    or p_task_key is null or p_challenge is null then
   raise exception 'INVALID_CHALLENGE' using errcode='22023';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text||':'||p_provider,0));
 t := pg_catalog.clock_timestamp();
 select * into c from public.external_judge_claims
 where user_id=p_owner and provider=p_provider for update;
 if found and t < c.issued_at+interval '60 minutes' then
   return pg_catalog.jsonb_build_object('status','challenge','claim',pg_catalog.to_jsonb(c));
 end if;
 if exists(select 1 from public.external_judge_links where user_id=p_owner and provider=p_provider and handle=p_handle) then
   return '{"status":"verified"}'::jsonb;
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('judge-handle:'||p_provider||':'||p_handle,0));
 t := pg_catalog.clock_timestamp();
 if exists(select 1 from public.external_judge_links where provider=p_provider and handle=p_handle) then
   return '{"status":"conflict"}'::jsonb;
 end if;
 delete from public.external_judge_claims where provider=p_provider and handle=p_handle
 and user_id<>p_owner and issued_at+interval '60 minutes'<=t;
 if exists(select 1 from public.external_judge_claims where provider=p_provider and handle=p_handle and user_id<>p_owner) then
   return '{"status":"conflict"}'::jsonb;
 end if;
 insert into public.external_judge_claims(user_id,provider,handle,task_key,issued_at,challenge_id,last_check_at)
 values(p_owner,p_provider,p_handle,p_task_key,t,p_challenge,null)
 on conflict(user_id,provider) do update set handle=excluded.handle,task_key=excluded.task_key,
 issued_at=excluded.issued_at,challenge_id=excluded.challenge_id,last_check_at=null
 returning * into c;
 return pg_catalog.jsonb_build_object('status','challenge','claim',pg_catalog.to_jsonb(c));
exception when unique_violation then return '{"status":"conflict"}'::jsonb;
end;
$$;
revoke all on function public.begin_external_judge(uuid,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.begin_external_judge(uuid,text,text,text,uuid) to service_role;

create or replace function public.confirm_external_judge(p_owner uuid,p_provider text,p_challenge uuid,p_submission text,p_submitted_at timestamptz)
returns boolean language plpgsql set search_path='' as $$
declare
 c public.external_judge_claims%rowtype;
 t timestamptz;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text||':'||p_provider,0));
 select * into c from public.external_judge_claims where user_id=p_owner and provider=p_provider and challenge_id=p_challenge for update;
 t := pg_catalog.clock_timestamp();
 if not found or p_submitted_at is null or p_submitted_at <= c.issued_at or p_submitted_at > t
    or t >= c.issued_at+interval '60 minutes' then return false; end if;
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
