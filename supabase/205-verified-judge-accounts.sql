create table public.external_judge_claims (
 user_id uuid not null references auth.users(id) on delete cascade,
 provider text not null check(provider in ('codeforces','atcoder')),
 handle text not null,
 challenge_id uuid not null default gen_random_uuid(),
 task_key text not null,
 issued_at timestamptz not null default clock_timestamp(),
 last_check_at timestamptz,
 primary key(user_id,provider)
);
create unique index external_judge_claim_handle on public.external_judge_claims(provider,handle);
create table public.external_judge_links (
 user_id uuid not null references auth.users(id) on delete cascade,
 provider text not null check(provider in ('codeforces','atcoder')),
 handle text not null,
 submission_id text not null,
 primary key(user_id,provider),
 unique(provider,handle)
);
-- Permanent receipt: a successful proof cannot be replayed after unlinking or relinking.
create table public.external_judge_proofs (
 provider text not null,
 submission_id text not null,
 primary key(provider,submission_id)
);
alter table public.external_judge_claims enable row level security;
alter table public.external_judge_links enable row level security;
alter table public.external_judge_proofs enable row level security;
revoke all on public.external_judge_claims,public.external_judge_links,public.external_judge_proofs from public,anon,authenticated;
grant select,insert,update,delete on public.external_judge_claims,public.external_judge_links,public.external_judge_proofs to service_role;

create function public.confirm_external_judge(p_owner uuid,p_provider text,p_challenge uuid,p_submission text,p_submitted_at timestamptz)
returns boolean language plpgsql set search_path='' as $$
declare c public.external_judge_claims%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text||':'||p_provider,0));
 select * into c from public.external_judge_claims where user_id=p_owner and provider=p_provider and challenge_id=p_challenge for update;
 if not found or p_submitted_at <= c.issued_at or p_submitted_at > now() or now()>c.issued_at+interval '15 minutes' then return false; end if;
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

create function public.enforce_external_judge_ownership() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text||':'||new.provider,0));
 if not exists(select 1 from public.external_judge_links where user_id=new.user_id and provider=new.provider and handle=lower(new.handle)) then
   raise exception 'JUDGE_OWNERSHIP_REQUIRED' using errcode='42501';
 end if;
 return new;
end;
$$;
revoke all on function public.enforce_external_judge_ownership() from public,anon,authenticated;
create trigger external_judge_ownership before insert or update on public.external_judge_progress
for each row execute function public.enforce_external_judge_ownership();

revoke delete on public.external_judge_progress from authenticated;
grant select,delete on public.external_judge_progress to service_role;

create function public.unlink_external_judge(p_owner uuid,p_provider text)
returns boolean language plpgsql set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text||':'||p_provider,0));
 delete from public.external_judge_claims where user_id=p_owner and provider=p_provider;
 delete from public.external_judge_links where user_id=p_owner and provider=p_provider;
 delete from public.external_judge_progress where user_id=p_owner and provider=p_provider;
 return true;
end;
$$;
revoke all on function public.unlink_external_judge(uuid,text) from public,anon,authenticated;
grant execute on function public.unlink_external_judge(uuid,text) to service_role;
