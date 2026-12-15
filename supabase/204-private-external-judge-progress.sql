-- External username imports are private and are deliberately not progress rows:
-- no personal activity dates, public solvers, or group standings can be written.
create table public.external_judge_progress (
 user_id uuid not null references auth.users(id) on delete cascade,
 provider text not null check (provider in ('codeforces','atcoder')),
 handle text not null check (handle ~ '^[A-Za-z0-9_.-]{1,40}$'),
 solves jsonb not null default '{}'::jsonb check (
   jsonb_typeof(solves) = 'object' and octet_length(solves::text) <= 250000
 ),
 updated_at timestamptz not null default now(),
 primary key (user_id, provider)
);

alter table public.external_judge_progress enable row level security;
revoke all on public.external_judge_progress from public, anon, authenticated;
grant select, insert, update, delete on public.external_judge_progress to authenticated;
create policy own_external_judge_progress on public.external_judge_progress
 for all to authenticated
 using ((select auth.uid()) = user_id)
 with check ((select auth.uid()) = user_id);
