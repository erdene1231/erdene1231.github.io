-- Replace only individually verified IOI/APIO task links, retaining problem IDs/content.
-- The embedded allowlist is reviewed against the catalog and the individual oj.uz pages.
begin;
set local lock_timeout = '5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
lock table public.problem_catalog, public.problem_changes in share row exclusive mode;

DO $refresh$
declare
 patch jsonb := $verified$[{"id":"task-994","number":994,"revision":1,"source":"IOI","ref":"IOI20_mushrooms","title":"Counting Mushrooms","url":"https://ioinformatics.org/files/ioi2020problem5.pdf","body_md5":"08df3ff1b987ee57b3157de20f9a903d","next_url":"https://oj.uz/problem/view/IOI20_mushrooms"},{"id":"task-995","number":995,"revision":1,"source":"IOI","ref":"IOI22_prison","title":"Prisoner Challenge","url":"https://ioinformatics.org/files/ioi2022problem2.pdf","body_md5":"14fa1bb5ef3dd32852b84e04e1a945d6","next_url":"https://oj.uz/problem/view/IOI22_prison"},{"id":"task-996","number":996,"revision":1,"source":"IOI","ref":"IOI24_sphinx","title":"Sphinx's Riddle","url":"https://ioinformatics.org/files/ioi2024problem6.pdf","body_md5":"f329a56bdd31f75b6078ec55d995e2ec","next_url":"https://oj.uz/problem/view/IOI24_sphinx"},{"id":"task-997","number":997,"revision":1,"source":"IOI","ref":"IOI25_souvenirs","title":"Souvenirs","url":"https://ioinformatics.org/files/ioi2025problem1.pdf","body_md5":"8ec39f26cd251a7870de98bfcd9333db","next_url":"https://oj.uz/problem/view/IOI25_souvenirs"},{"id":"task-998","number":998,"revision":1,"source":"IOI","ref":"IOI25_migrations","title":"Migrations","url":"https://ioinformatics.org/files/ioi2025problem5.pdf","body_md5":"4fd37bee0a5f8168bd025eb44e263780","next_url":"https://oj.uz/problem/view/IOI25_migrations"},{"id":"task-999","number":999,"revision":1,"source":"IOI","ref":"IOI26_ballmachine","title":"Ball Machine","url":"https://ioinformatics.org/files/ioi2026problem1.pdf","body_md5":"11c84787c9e2db0b0e331de2879fed30","next_url":"https://oj.uz/problem/view/IOI26_ballmachine"},{"id":"task-1000","number":1000,"revision":1,"source":"IOI","ref":"IOI26_classroom","title":"Classroom Game","url":"https://ioinformatics.org/files/ioi2026problem4.pdf","body_md5":"a717348661c15e68bb844bdf7c51b30d","next_url":"https://oj.uz/problem/view/IOI26_classroom"},{"id":"task-1001","number":1001,"revision":1,"source":"IOI","ref":"IOI26_partition","title":"Partition","url":"https://ioinformatics.org/files/ioi2026problem6.pdf","body_md5":"92cdd01a6317f9e1901f19b331963ef9","next_url":"https://oj.uz/problem/view/IOI26_partition"},{"id":"task-1004","number":1004,"revision":1,"source":"APIO","ref":"APIO22_mars","title":"Mars","url":"https://qoj.ac/problem/4250","body_md5":"3a7d15990cf45bb248d36d1402e2c0cd","next_url":"https://oj.uz/problem/view/APIO22_mars"},{"id":"task-1005","number":1005,"revision":1,"source":"APIO","ref":"APIO23_abc","title":"Alice, Bob, and Circuit","url":"https://github.com/apio2023/apio2023_tasks/blob/af6519ce925e3489a07ed4248a4fb10860246e8a/statements/abc/ISC.pdf","body_md5":"e444850a4993cce23152e641c482b082","next_url":"https://oj.uz/problem/view/APIO23_abc"},{"id":"task-1006","number":1006,"revision":1,"source":"APIO","ref":"APIO24_show","title":"Magic Show","url":"https://qoj.ac/problem/8726","body_md5":"58503b1c4d10604b887735b69b6bae82","next_url":"https://oj.uz/problem/view/APIO24_show"},{"id":"task-1007","number":1007,"revision":1,"source":"APIO","ref":"APIO25_hack","title":"Hack!","url":"https://qoj.ac/problem/9205","body_md5":"a3b02b10e78eababb641d49441d2c8af","next_url":"https://oj.uz/problem/view/APIO25_hack"},{"id":"task-1008","number":1008,"revision":1,"source":"APIO","ref":"APIO25_permgame","title":"Permutation Game","url":"https://qoj.ac/problem/9206","body_md5":"4d43709007bc773a7e25894497f7a0d0","next_url":"https://oj.uz/problem/view/APIO25_permgame"},{"id":"task-1009","number":1009,"revision":1,"source":"APIO","ref":"APIO26_navigation","title":"Navigation","url":"https://qoj.ac/problem/17644","body_md5":"ea305cbf19d5681039c8090dc940a6ee","next_url":"https://oj.uz/problem/view/APIO26_navigation"},{"id":"task-1010","number":1010,"revision":1,"source":"APIO","ref":"APIO26_party","title":"Scallion Pancake Party","url":"https://qoj.ac/problem/17645","body_md5":"ef22a8781b6d350cb8346ca18436154d","next_url":"https://oj.uz/problem/view/APIO26_party"}]$verified$::jsonb;
 item jsonb;
 old public.problem_catalog%rowtype;
 next_body jsonb;
 touched integer:=0;
begin
 if auth.uid() is not null or not pg_has_role(current_user,(select relowner from pg_class where oid='public.problem_catalog'::regclass),'USAGE') then
  raise exception '046 requires unimpersonated catalog owner';
 end if;
 if jsonb_array_length(patch)<>15 or (select count(distinct v->>'id') from jsonb_array_elements(patch) v)<>15 or
    exists(select 1 from pg_trigger where tgrelid in('public.problem_catalog'::regclass,'public.problem_changes'::regclass) and not tgisinternal) then
  raise exception '046 reviewed allowlist or trigger baseline differs';
 end if;
 for item in select value from jsonb_array_elements(patch) loop
  select * into old from public.problem_catalog where problem_id=item->>'id' for update;
  if not found or old.archived or old.number is distinct from (item->>'number')::bigint or
     old.revision is distinct from (item->>'revision')::integer or md5(old.body::text) is distinct from item->>'body_md5' or
     old.body->>'title' is distinct from item->>'title' or old.body->>'ref' is distinct from item->>'ref' or
     old.body->>'source' is distinct from item->>'source' or old.body->>'url' is distinct from item->>'url' then
   raise exception '046 target baseline differs: %',item->>'id';
  end if;
  if item->>'source' not in ('IOI','APIO') or item->>'next_url' !~ '^https://oj[.]uz/problem/view/(IOI|APIO)[a-zA-Z0-9_]+$'
     or item->>'next_url'=item->>'url' or not public.valid_task_url(item->>'next_url') then
   raise exception '046 invalid preferred individual URL';
  end if;
  next_body:=jsonb_set(old.body,'{url}',item->'next_url',false);
  if next_body-'url' is distinct from old.body-'url' then raise exception '046 changed a non-URL field';end if;
  perform public.validate_learning_problem(next_body);
  update public.problem_catalog set body=next_body,revision=old.revision+1,updated_at=now()
    where problem_id=old.problem_id and revision=old.revision and body=old.body;
  if not found then raise exception '046 write conflict: %',old.problem_id;end if;
  insert into public.problem_changes(problem_id,actor_id,action,previous_body,next_body) values(old.problem_id,null,'edit',old.body,next_body);
  touched:=touched+1;
 end loop;
 if touched<>15 then raise exception '046 unexpected catalog coverage';end if;
end;
$refresh$;
commit;
