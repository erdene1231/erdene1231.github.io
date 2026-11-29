-- Raise only intentional artboard graphs to 64 vertices. Legacy graphs stay at 32.
-- Do not alter Library ownership, ACL, saved rows, edge caps, or graph revision rules.
begin;
DO $guard$
declare
 target oid:='public.validate_tutorial_extended_block(jsonb)'::regprocedure;
 previous text;
 expected text:='jsonb_array_length(b->''nodes'') not between 1 and 32';
 updated text:='jsonb_array_length(b->''nodes'') not between 1 and (case when b ? ''artboard'' then 64 else 32 end)';
begin
 if auth.uid() is not null or not exists(
   select 1 from pg_proc where oid=target
    and md5(pg_get_functiondef(oid))='b0751dc115f003d185004af917664ed3'
    and pg_get_userbyid(proowner)='postgres'
    and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
    and prosecdef is false and provolatile='i' and proconfig=array['search_path=""'])
 or md5(pg_get_functiondef('public.save_my_studio_graph(uuid,text,jsonb,integer)'::regprocedure))<>'eb9d3069544f77dfe219104f7573da01' then
    raise exception '074 prior graph validator or authority differs';
 end if;
 select pg_get_functiondef(target) into strict previous;
 if (length(previous)-length(replace(previous,expected,'')))<>length(expected) then
   raise exception '074 expected exactly one authored node bound';
 end if;
 execute replace(previous,expected,updated);
 if not exists(select 1 from pg_proc where oid=target
    and md5(pg_get_functiondef(oid))='2bec732d7042059ad2165e1d21481c76'
    and pg_get_userbyid(proowner)='postgres'
    and proacl::text='{postgres=X/postgres,service_role=X/postgres}'
    and prosecdef is false and provolatile='i' and proconfig=array['search_path=""']) then
   raise exception '074 validator authority changed';
 end if;
end $guard$;
DO $check$
declare
 nodes jsonb;
 doc jsonb;
begin
 select jsonb_agg(jsonb_build_object('id',n::text,'label',n::text) order by n) into nodes from generate_series(1,64) n;
 doc:=jsonb_build_object('type','diagram','kind','graph','nodes',nodes,'edges','[]'::jsonb,'artboard',jsonb_build_object('width',1200,'height',900));
 perform public.validate_tutorial_extended_block(doc);
 begin
   perform public.validate_tutorial_extended_block(doc-'artboard');
   raise exception '074 invalid unbounded legacy graph was accepted';
 exception when sqlstate '22023' then null;end;
 begin
   perform public.validate_tutorial_extended_block(jsonb_set(doc,'{nodes}',nodes||jsonb_build_array(jsonb_build_object('id','65','label','65'))));
   raise exception '074 oversized artboard graph was accepted';
 exception when sqlstate '22023' then null;end;
end $check$;
commit;
