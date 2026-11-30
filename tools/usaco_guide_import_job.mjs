// Build an atomic, metadata-only catalog import from an already reviewed allowlist.
// Local generator only. Never judges a program or accesses the source or production.
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const compact=j=>JSON.stringify(j);
export async function buildUsacoImport(bodies){
 if(!Array.isArray(bodies)||bodies.length<1||bodies.length>120)throw Error('1–120 reviewed problem records required');
 const seen=new Set();
 const metadata=bodies.map(row=>{
  const {sourceId,source,ref,url,title,sourceCategory,rating,ratingSource,tags}=row;
  const parsed=new URL(url);
  if(source!=='USACO'||!/^[1-9][0-9]{0,5}$/.test(ref)||sourceId!==ref||seen.has(ref)||
     parsed.protocol!=='https:'||parsed.host!=='usaco.org'||parsed.pathname!=='/index.php'||parsed.hash||
     parsed.username||parsed.password||parsed.searchParams.size!==2||parsed.searchParams.get('page')!=='viewproblem2'||parsed.searchParams.get('cpid')!==ref||
     !/^\d{4} (?:December|January|February|March|April|US Open|Open) (?:Bronze|Silver|Gold|Platinum)$/.test(sourceCategory)||!title?.startsWith('USACO '+sourceCategory+' — ')||
     !Array.isArray(tags)||!tags.length||tags.some(t=>!/^[A-Za-z0-9 +/&()_-]{1,50}$/.test(t))||
     !Number.isInteger(rating)||rating<800||rating>4000||typeof ratingSource!=='string'||!/^https:\/\/usaco\.guide\//.test(ratingSource))throw Error('Not an exact reviewed USACO metadata record: '+ref);
  seen.add(ref);
  return {source,sourceId,ref,url,title,sourceCategory,rating,ratingSource,tags,ratingKind:'estimated',
   ratingBasis:row.ratingBasis||'Хуваарь, USACO Guide дахь сэдэв болон хэрэгжүүлэх алхамд тулгуурласан Erdene Club-ийн ойролцоо үнэлгээ.',
   learningObjective:row.learningObjective||'Тохирох алгоритмыг таньж, хязгаартаа багтаан хэрэгжүүлэх дадлага.',
   ratingConfidence:'rough',ratingEstimatedAt:'2026-11-30',verifiedAt:'2026-11-30',
   level:'Practice',priority:false,priorityLevel:'low',
   priorityReason:'Хичээлийн сэдвийг бататгах нэмэлт дадлага.',hints:[],hintsEn:[],lesson:''};
 }).sort((a,b)=>Number(a.ref)-Number(b.ref));
 const payload=compact(metadata);
 if(payload.includes('$usaco_reviewed$'))throw Error('Invalid literal boundary');
 const db=new PGlite();let seal;
 try{seal=(await db.query('select md5($1::jsonb::text) as seal',[payload])).rows[0].seal;}
 finally{await db.close();}
 return `-- Reviewed metadata-only catalog additions; original statements remain at usaco.org.
-- Atomic; preflight all identities before nextval. Existing sequence gaps are never reset.
begin;
set local lock_timeout='5s';
select pg_catalog.pg_advisory_xact_lock(72483160);
lock table public.problem_catalog,public.problem_changes in share row exclusive mode;
do $import$
declare
 payload jsonb := $usaco_reviewed$${payload}$usaco_reviewed$::jsonb;
 b jsonb; stored jsonb; cpid text; task text; n bigint; h bigint; r integer;
 before_count bigint; history_count bigint; before_catalog text; before_history text;
 created text[] := '{}'; new_history bigint[] := '{}';
begin
 if auth.uid() is not null or not pg_has_role(current_user,(select relowner from pg_class where oid='public.problem_catalog'::regclass),'USAGE') then
  raise exception 'USACO import requires the unimpersonated catalog owner';
 end if;
 if md5(pg_get_functiondef('public.validate_learning_problem(jsonb)'::regprocedure)) is distinct from '9414531ec68e16ce9a7c5b1a97dab2c5'
 or exists(select 1 from pg_trigger where tgrelid in ('public.problem_catalog'::regclass,'public.problem_changes'::regclass) and not tgisinternal)
 or not exists(select 1 from public.problem_sources where name='USACO') then raise exception 'USACO import catalog contract differs';end if;
 if md5(payload::text) is distinct from '${seal}' or jsonb_array_length(payload)<>${metadata.length}
 or (select count(distinct v->>'ref') from jsonb_array_elements(payload) v)<>${metadata.length} then
  raise exception 'USACO reviewed allowlist differs';
 end if;
 select count(*),md5(coalesce(jsonb_agg(to_jsonb(x) order by problem_id)::text,'[]')) into before_count,before_catalog from public.problem_catalog x;
 select count(*),md5(coalesce(jsonb_agg(to_jsonb(x) order by change_id)::text,'[]')) into history_count,before_history from public.problem_changes x;
 for b in select value from jsonb_array_elements(payload) loop
  cpid:=b->>'ref';
  if b->>'source' is distinct from 'USACO' or b->>'sourceId' is distinct from cpid or cpid !~ '^[1-9][0-9]{0,5}$'
   or (b->>'url') not in ('https://usaco.org/index.php?page=viewproblem2&cpid='||cpid,'https://usaco.org/index.php?cpid='||cpid||'&page=viewproblem2')
   or b ?| array['id','number','pack','statement','statementProvenance','editorial','editorialUrl']
   or b->>'ratingKind' is distinct from 'estimated' or b->>'level' is distinct from 'Practice' then
   raise exception 'Non-link metadata or invalid source identity: %',cpid;
  end if;
  if exists(select 1 from public.problem_catalog c
   where (lower(c.body->>'source')='usaco' and cpid in(c.body->>'ref',c.body->>'sourceId'))
    or ((c.body->>'url') ~* '^https://(www[.])?usaco[.]org/' and (regexp_match(c.body->>'url','[?&]cpid=([0-9]+)([&#]|$)'))[1]=cpid))
  then raise exception 'Duplicate or archived USACO cpid: %',cpid;end if;
  perform public.validate_learning_problem(b);
 end loop;
 for b in select value from jsonb_array_elements(payload) loop
  n:=nextval('public.problem_number_seq');task:='task-'||n; r:=(b->>'rating')::integer;
  stored:=b||jsonb_build_object('id',task,'number',n,'pack',
   case when r<=1100 then 'foundation' when r<=1500 then 'core' when r<=1800 then 'challenge' when r<=2100 then 'stretch' else 'advanced' end);
  insert into public.problem_catalog(problem_id,number,body,revision,archived) values(task,n,stored,1,false);
  insert into public.problem_changes(problem_id,actor_id,action,previous_body,next_body)
    values(task,null,'create',null,stored) returning change_id into h;
  created:=array_append(created,task);new_history:=array_append(new_history,h);
 end loop;
 if cardinality(created)<>${metadata.length} or (select count(*) from public.problem_catalog)<>before_count+${metadata.length}
  or (select count(*) from public.problem_changes)<>history_count+${metadata.length}
  or (select md5(coalesce(jsonb_agg(to_jsonb(x) order by problem_id)::text,'[]')) from public.problem_catalog x where problem_id<>all(created)) is distinct from before_catalog
  or (select md5(coalesce(jsonb_agg(to_jsonb(x) order by change_id)::text,'[]')) from public.problem_changes x where change_id<>all(new_history)) is distinct from before_history then
  raise exception 'USACO preserved-row or history postcondition failed';
 end if;
end
$import$;
commit;
`;
}
if(process.argv.length===4&&process.argv[1].endsWith('/usaco_guide_import_job.mjs')){
 fs.writeFileSync(process.argv[3],await buildUsacoImport(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))));
}
