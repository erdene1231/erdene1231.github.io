-- Correct only the false output-only classification of existing task 731.
-- Organizer statement specifies program input/output; exact target judge labels it Batch.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
lock table public.problem_catalog, public.problem_changes in share row exclusive mode;
DO $format$
declare
 old public.problem_catalog%rowtype;
 adapted jsonb;
 category text:='Batch '||chr(183)||' EGOI 2025';
begin
 if auth.uid() is not null or not pg_has_role(current_user,(select relowner from pg_class where oid='public.problem_catalog'::regclass),'USAGE') then
   raise exception '087 requires an unimpersonated catalog owner';
 end if;
 if md5(pg_get_functiondef('public.validate_learning_problem(jsonb)'::regprocedure))<>'f49450474cf7748089d26d3d31ceeb85'
   or md5(pg_get_functiondef('public.validate_native_problem_statement(jsonb,jsonb)'::regprocedure))<>'9b0b83947fae67bcf179ba560eae27af'
   or exists(select 1 from pg_trigger where tgrelid in ('public.problem_catalog'::regclass,'public.problem_changes'::regclass) and not tgisinternal) then
   raise exception '087 installed baseline differs';
 end if;
 select * into strict old from public.problem_catalog where problem_id='task-731' for update;
 if old.archived or old.number<>731 or old.revision<>3 or md5(old.body::text)<>'994038c13ef5504816dbff4bbbffc4a1'
   or old.body->>'source' is distinct from 'EGOI'
   or old.body->>'ref' is distinct from 'EGOI25_monstergo'
   or old.body->>'sourceCategory' is distinct from ('Output-only '||chr(183)||' EGOI 2025')
   or (old.body->'tags') is distinct from '["constructive","combinatorics","knapsack","output-only"]'::jsonb
   or md5((old.body->'statement')::text) is distinct from 'e52fbc52396be93d7e3c84970d94c14c'
   or md5((old.body->'statementProvenance')::text) is distinct from '5be02d0360b65f174a4873b2aba6a104' then
   raise exception '087 exact task format or revision differs';
 end if;
 adapted:=old.body||jsonb_build_object('sourceCategory',category,'tags',(old.body->'tags')-'output-only');
 if (adapted-array['sourceCategory','tags']) is distinct from (old.body-array['sourceCategory','tags'])
   or adapted->'tags' is distinct from '["constructive","combinatorics","knapsack"]'::jsonb then
   raise exception '087 protected body fields changed';
 end if;
 perform public.validate_learning_problem(adapted);
 perform public.validate_native_problem_statement(adapted->'statement',adapted->'statementProvenance');
 update public.problem_catalog set body=adapted,revision=old.revision+1,updated_at=pg_catalog.clock_timestamp()
   where problem_id=old.problem_id and revision=old.revision and body=old.body and not archived;
 if not found then raise exception '087 write CAS conflict';end if;
 insert into public.problem_changes(problem_id,actor_id,action,previous_body,next_body)
 values(old.problem_id,null,'edit',old.body,adapted);
end $format$;
commit;
