-- Run with the test schema, after migrations 204, 205, 206 and 209.
do $$
declare
 a constant uuid := '12000000-0000-4000-8000-000000000001';
 b constant uuid := '12000000-0000-4000-8000-000000000002';
 id1 constant uuid := '13000000-0000-4000-8000-000000000001';
 id2 constant uuid := '13000000-0000-4000-8000-000000000002';
 id3 constant uuid := '13000000-0000-4000-8000-000000000003';
 f jsonb;
 r jsonb;
begin
 insert into auth.users(id) values(a),(b);
 f:=public.begin_external_judge(a,'atcoder','alice','abc100_a',id1);
 r:=public.begin_external_judge(a,'atcoder','alice','abc101_a',id2);
 if f is distinct from r or f->>'status'<>'challenge' then raise exception 'same request issued a new task/deadline';end if;
 r:=public.begin_external_judge(a,'atcoder','different','abc102_a',id2);
 if f is distinct from r then raise exception 'same provider can reset deadline using another handle';end if;
 if public.begin_external_judge(b,'atcoder','alice','abc103_a',id2)->>'status'<>'conflict' then raise exception 'handle not reserved';end if;
 update public.external_judge_claims set issued_at=clock_timestamp()-interval '59 minutes' where user_id=a;
 if not public.confirm_external_judge(a,'atcoder',id1,'1',clock_timestamp()-interval '1 minute') then raise exception 'late matching proof rejected';end if;
 perform public.unlink_external_judge(a,'atcoder');
 f:=public.begin_external_judge(a,'atcoder','alice','abc101_a',id2);
 if public.confirm_external_judge(a,'atcoder',id1,'2',clock_timestamp()) then raise exception 'old challenge replayed'; end if;
 if public.confirm_external_judge(a,'atcoder',id2,'1',clock_timestamp()) then raise exception 'used proof replayed'; end if;
 update public.external_judge_claims set issued_at=clock_timestamp()-interval '60 minutes' where user_id=a;
 if public.confirm_external_judge(a,'atcoder',id2,'3',clock_timestamp()) then raise exception 'expired challenge confirmed'; end if;
 f:=public.begin_external_judge(a,'atcoder','alice','abc102_a',id3);
 if f->'claim'->>'challenge_id'<>id3::text then raise exception 'post-expiry request did not renew'; end if;
 if has_function_privilege('authenticated','public.begin_external_judge(uuid,text,text,text,uuid)','execute')
    or has_table_privilege('authenticated','public.external_judge_claims','select')
 then raise exception 'client can access protected challenge';end if;
end;
$$;
