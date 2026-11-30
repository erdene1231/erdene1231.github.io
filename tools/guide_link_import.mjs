import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {validateProblem} from '../problem-store.js';

const marker='$guide_reviewed_links$';
export async function linkSql(rows){
 if(!Array.isArray(rows)||rows.length<1||rows.length>80)throw Error('Expected 1–80 reviewed links');
 const refs=new Set(),titles=new Set();
 for(const b of rows){
  validateProblem(b);
  const ref=b.source+'|'+b.ref;
  const cf=b.source==='Codeforces',us=b.source==='USACO';
  if((!cf&&!us)||refs.has(ref)||b.sourceId!==b.ref||b.hints?.length!==0||b.hintsEn?.length!==0||b.lesson!==''||b.priority!==false||b.priorityLevel!=='low'||!b.tags?.includes('usaco guide')||
     ['id','number','pack','statement','statementProvenance','editorial','editorialUrl'].some(k=>Object.hasOwn(b,k)))
    throw Error('Not a reviewed link-only catalog row: '+ref);
  if(cf){
   const [contest,index]=b.ref.split('/');
   const title=b.title.trim().toLowerCase();
   if(!/^[1-9][0-9]*\/[A-Z][A-Z0-9]*$/.test(b.ref)||b.url!=='https://codeforces.com/contest/'+contest+'/problem/'+index||titles.has(title)||!['official','unrated'].includes(b.ratingKind))
    throw Error('Invalid or repeated Codeforces task: '+ref);
   titles.add(title);
  }
  if(us&&(!/^[1-9][0-9]*$/.test(b.ref)||b.url!=='https://usaco.org/index.php?page=viewproblem2&cpid='+b.ref||b.ratingKind!=='estimated'))
   throw Error('Invalid USACO task: '+ref);
  refs.add(ref);
 }
 const json=JSON.stringify(rows);if(json.includes(marker))throw Error('Invalid literal boundary');
 const db=new PGlite();let seal;
 try{seal=(await db.query('select md5($1::jsonb::text) as seal',[json])).rows[0].seal;}
 finally{await db.close();}
 return `-- Reviewed external problem links. No statement, solution, or test data.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
lock table public.problem_catalog, public.problem_changes in share row exclusive mode;
do $import$
declare
 payload jsonb := ${marker}${json}${marker}::jsonb;
 b jsonb; stored jsonb; ref text; src text; task text; n bigint; h bigint; r integer;
 before_count bigint; history_count bigint; before_catalog text; before_history text;
 created text[]:='{}'; new_history bigint[]:='{}';
begin
 if auth.uid() is not null or not pg_has_role(current_user,(select relowner from pg_class where oid='public.problem_catalog'::regclass),'USAGE') then
   raise exception 'Guide import requires the unimpersonated catalog owner';
 end if;
 if md5(pg_get_functiondef('public.validate_learning_problem(jsonb)'::regprocedure)) is distinct from '9414531ec68e16ce9a7c5b1a97dab2c5'
 or exists(select 1 from pg_trigger where tgrelid in ('public.problem_catalog'::regclass,'public.problem_changes'::regclass) and not tgisinternal)
 or md5(payload::text) is distinct from '${seal}' or jsonb_array_length(payload)<>${rows.length}
 then raise exception 'Guide import contract or reviewed allowlist differs';end if;
 select count(*),md5(coalesce(jsonb_agg(to_jsonb(x) order by problem_id)::text,'[]')) into before_count,before_catalog from public.problem_catalog x;
 select count(*),md5(coalesce(jsonb_agg(to_jsonb(x) order by change_id)::text,'[]')) into history_count,before_history from public.problem_changes x;
 for b in select value from jsonb_array_elements(payload) loop
  src:=b->>'source';ref:=b->>'ref';
  if b ?| array['id','number','pack','statement','statementProvenance','editorial','editorialUrl']
   or b->>'sourceId' is distinct from ref
   or not exists(select 1 from public.problem_sources where name=src) then raise exception 'Invalid link-only metadata: %',ref;end if;
  if exists(select 1 from public.problem_catalog c
    where (lower(c.body->>'source')=lower(src) and (lower(ref) in (lower(c.body->>'ref'),lower(c.body->>'sourceId'))
      or (src='Codeforces' and lower(btrim(c.body->>'title'))=lower(btrim(b->>'title')))))
     or (src='USACO' and (c.body->>'url') ~* '^https?://(www[.])?usaco[.]org/' and
         (regexp_match(c.body->>'url','[?&]cpid=([0-9]+)([&#]|$)'))[1]=ref)
     or (src='Codeforces' and lower(regexp_replace(c.body->>'url',
        '^https?://(www[.])?codeforces[.]com/(?:contest/([0-9]+)/problem/|problemset/problem/([0-9]+)/)([a-z][a-z0-9]*)/?([?#].*)?$','\\2\\3/\\4','i'))=lower(ref))
  )then raise exception 'Duplicate canonical, archived, or potential Codeforces alias: %/%',src,ref;end if;
  perform public.validate_learning_problem(b);
 end loop;
 for b in select value from jsonb_array_elements(payload) loop
  n:=nextval('public.problem_number_seq');task:='task-'||n;r:=(b->>'rating')::integer;
  stored:=b||jsonb_build_object('id',task,'number',n,'pack',case
   when r is null then 'core' when r<=1100 then 'foundation' when r<=1500 then 'core'
   when r<=1800 then 'challenge' when r<=2100 then 'stretch' else 'advanced' end);
  insert into public.problem_catalog(problem_id,number,body,revision,archived) values(task,n,stored,1,false);
  insert into public.problem_changes(problem_id,actor_id,action,previous_body,next_body)
   values(task,null,'create',null,stored) returning change_id into h;
  created:=array_append(created,task);new_history:=array_append(new_history,h);
 end loop;
 if cardinality(created)<>${rows.length} or (select count(*) from public.problem_catalog)<>before_count+${rows.length}
  or (select count(*) from public.problem_changes)<>history_count+${rows.length}
  or (select md5(coalesce(jsonb_agg(to_jsonb(x) order by problem_id)::text,'[]')) from public.problem_catalog x where problem_id<>all(created)) is distinct from before_catalog
  or (select md5(coalesce(jsonb_agg(to_jsonb(x) order by change_id)::text,'[]')) from public.problem_changes x where change_id<>all(new_history)) is distinct from before_history
 then raise exception 'Preserved catalog or history postcondition failed';end if;
end
$import$;
commit;
`;
}
if(process.argv[1]?.endsWith('/guide_link_import.mjs')&&process.argv.length===4){
 fs.writeFileSync(process.argv[3],await linkSql(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))));
}
