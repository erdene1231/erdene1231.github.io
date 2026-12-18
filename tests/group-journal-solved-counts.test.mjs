import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';

const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const [coach,student,newStudent,outsider,admin,g1,g2,s1,s2,former]=[1,2,3,4,5,10,11,12,13,14].map(id);
const migration=async (db,name)=>db.exec(await readFile(new URL('../supabase/'+name,import.meta.url),'utf8'));

test('journal exposes only same-group aggregate counts for Ulaanbaatar dates without writes',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   create role authenticated; create role anon; create schema auth;
   create table auth.users(id uuid primary key);
   insert into auth.users values ('${coach}'),('${student}'),('${newStudent}'),('${outsider}'),('${admin}'),('${former}');
   create function auth.uid() returns uuid language sql stable as
    $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to authenticated,anon;
   create function public.is_admin() returns boolean language sql stable as
    $$select auth.uid()='${admin}'::uuid$$;
   create table public.profiles(user_id uuid primary key,username text,full_name text);
   create table public.problem_catalog(problem_id text primary key,body jsonb);
   insert into public.problem_catalog values
    ('same','{"rating":1200,"ratingKind":"official"}'),
    ('library','{"rating":1600,"ratingKind":"estimated"}'),
    ('in-group','{"rating":3000,"ratingKind":"unrated"}');
   create table public.progress(user_id uuid,problem_id text,status text,first_solved_at timestamptz,primary key(user_id,problem_id));
   alter table public.progress enable row level security;
   create policy own_progress on public.progress for select to authenticated using (user_id=auth.uid());
   grant select on public.progress to authenticated;
  `);
  await migration(db,'013-study-groups.sql');
  await db.exec(`
   create table study_private.practice_sets(id uuid primary key,group_id uuid);
   create table study_private.practice_tasks(set_id uuid,problem_id text,max_score numeric,primary key(set_id,problem_id));
   create table study_private.practice_scores(set_id uuid,problem_id text,user_id uuid,score numeric,full_on date);
   insert into public.study_groups(id,name,visibility,created_by) values
    ('${g1}','Primary group','public','${coach}'),('${g2}','Other group','private','${outsider}');
   insert into public.study_group_members(group_id,user_id,role,joined_at) values
    ('${g1}','${coach}','admin','2026-01-01'),('${g1}','${student}','member','2026-01-01'),
    ('${g1}','${newStudent}','member','2026-12-18T08:00:00Z'),('${g2}','${outsider}','admin','2026-01-01');
   insert into public.progress values
    ('${student}','same','solved','2026-12-17T16:00:00Z'),
    ('${student}','library','solved','2026-12-18T15:59:59Z'),
    ('${student}','after','solved','2026-12-18T16:00:00Z'),
    ('${student}','before','solved','2026-12-17T15:59:59Z'),
    ('${student}','import','solved',null),
    ('${student}','partial','trying','2026-12-18T10:00:00Z'),
    ('${newStudent}','before-join','solved','2026-12-18T07:59:00Z'),
    ('${outsider}','separate','solved','2026-12-18T10:00:00Z'),
    ('${former}','former','solved','2026-12-18T10:00:00Z');
   insert into study_private.practice_sets values ('${s1}','${g1}'),('${s2}','${g2}');
   insert into study_private.practice_tasks values
    ('${s1}','same',100),('${s1}','in-group',120),('${s1}','partial',100),('${s2}','other-group',100);
   insert into study_private.practice_scores values
    ('${s1}','same','${student}',100,'2026-12-18'),
    ('${s1}','in-group','${student}',120,'2026-12-18'),
    ('${s1}','partial','${student}',99,'2026-12-18'),
    ('${s1}','in-group','${former}',120,'2026-12-18'),
    ('${s2}','other-group','${student}',100,'2026-12-18');
  `);
  await migration(db,'219-group-journal-solved-counts.sql');
  await migration(db,'220-group-journal-editor-defaults.sql');
  await migration(db,'221-group-journal-export-stats.sql');
  const counts=async(gid=g1,day='2026-12-18')=>(await db.query('select public.study_journal_solved_counts($1,$2) as value',[gid,day])).rows[0].value;
  const actor=async (uid,role='authenticated')=>{
   await db.exec('reset role');
   await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);
   await db.exec('set role '+role);
  };
  const wanted=[{user_id:coach,solved_count:0},{user_id:student,solved_count:3},{user_id:newStudent,solved_count:0}];
  for(const reader of [coach,student,admin]){await actor(reader);assert.deepEqual(await counts(),wanted);}
  const defaults=async (learner=student,day='2026-12-18')=>(await db.query(
   'select public.study_journal_editor_defaults($1,$2,$3) as value',[g1,learner,day])).rows[0].value;
  const studentDraft={solved_count:3,rated_count:2,min_rating:1200,max_rating:1600,has_estimates:true};
  for(const reader of [coach,student,admin]){await actor(reader);assert.deepEqual(await defaults(),studentDraft);}
  const exportStats=async (gid=g1,days=['2026-12-18','2026-12-19'],students=[student,former,outsider])=>(await db.query(
   'select public.study_journal_export_stats($1,$2,$3) as value',[gid,days,students])).rows[0].value;
  for(const reader of [coach,student,admin]){
   await actor(reader);
   assert.deepEqual(await exportStats(),[
    {user_id:student,report_date:'2026-12-18',...studentDraft},
    {user_id:student,report_date:'2026-12-19',solved_count:1,rated_count:0,min_rating:null,max_rating:null,has_estimates:false},
   ]);
  }
  await actor(coach);
  assert.equal((await exportStats(g1,['2026-12-18','2026-12-18'],null)).length,3);
  assert.deepEqual(await exportStats(g1,['2026-12-17'],[newStudent]),[]);
  await assert.rejects(()=>exportStats(g1,Array(63).fill('2026-12-18')),{code:'22023'});
  await assert.rejects(()=>exportStats(g1,['infinity']),{code:'22023'});
  await actor(student);
  await assert.rejects(()=>defaults(coach),{code:'42501'});
  await assert.rejects(()=>db.query('select * from study_private.journal_completed_on($1,$2,$3)',[g1,'2026-12-18',student]),{code:'42501'});
  await actor(coach);
  assert.deepEqual(await defaults(coach),{solved_count:0,rated_count:0,min_rating:null,max_rating:null,has_estimates:false});
  assert.equal(await defaults(newStudent,'2026-12-17'),null);
  await assert.rejects(()=>defaults(former),{code:'42501'});
  assert.deepEqual((await counts(g1,'2026-12-19')).map(row=>row.solved_count),[0,1,0]);
  assert.equal((await counts(g1,'2026-12-17')).some(row=>row.user_id===newStudent),false);
  assert.equal((await db.query('select count(*)::integer n from public.progress where user_id=$1',[student])).rows[0].n,0);
  await assert.rejects(()=>counts(g1,'infinity'),{code:'22023'});
  await actor(outsider);
  await assert.rejects(()=>counts(),{code:'42501'});
  await assert.rejects(()=>exportStats(),{code:'42501'});
  await assert.rejects(()=>defaults(),{code:'42501'});
  assert.deepEqual(await counts(g2),[{user_id:outsider,solved_count:1}]);
  await actor('','anon');await assert.rejects(()=>counts(),{code:'42501'});await assert.rejects(()=>defaults(),{code:'42501'});
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::integer n from public.study_reports')).rows[0].n,0);
 }finally{await db.close();}
});
