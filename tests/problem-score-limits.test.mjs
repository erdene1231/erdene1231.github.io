import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {problemMaxScore,officialScoreLimits} from '../problem-score-limits.js';
import {cleanProgress,parseCurrentBackup,parseProgressScore,updateProgress,progressRows} from '../progress.js';
import {practiceReportRows} from '../report-activity.js';
const fixture={status:'new',notes:'keep'};
test('verified maxima, no over-limit entry, clamped old backups, and solved threshold',()=>{
 assert.equal(problemMaxScore('unknown'),100);
 assert.equal(problemMaxScore('task-728'),120);
 assert.equal(problemMaxScore('task-727'),160);
 assert.equal(parseProgressScore('120.01',120),null);
 assert.throws(()=>updateProgress(fixture,{score:120.01},'task-728'));
 assert.equal(updateProgress(fixture,{score:115},'task-728').status,'trying');
 assert.equal(updateProgress(fixture,{score:120},'task-728').status,'solved');
 assert.equal(updateProgress(fixture,{status:'solved'},'task-728').score,120);
 assert.deepEqual(cleanProgress({...fixture,score:180},'task-728'),{...fixture,status:'solved',score:120});
 assert.equal(parseCurrentBackup({version:3,progress:{'task-728':{...fixture,score:135}}},new Set(['task-728']))['task-728'].score,120);
 assert.equal(progressRows('user',{'task-728':{...fixture,score:105}})[0].max_score,120);
 const d='2026-12-14', [report]=practiceReportRows([{user_id:'user',report_date:d}],[{user_id:'user',day:d,problem_id:'task-728',title:'Mag',partial_score:105,max_score:120}],[],'https://erdeneclub.com');
 assert.match(report.display_partial_problems,/105\/120/);assert.equal(report.practice_solved_count,0);
});

test('DB migration caps old rows, ignores caller maxima, and enforces both score writers and partial reports',async()=>{
 const db=new PGlite(),u='00000000-0000-4000-8000-000000000001',g='00000000-0000-4000-8000-000000000002',s='00000000-0000-4000-8000-000000000003';
 async function mig(n){return db.exec(await readFile(new URL('../supabase/'+n,import.meta.url),'utf8'));}
 try{
  await db.exec(`
   create role anon;create role authenticated;create schema auth;create schema study_private;
   create function auth.uid() returns uuid language sql stable as $$select '${u}'::uuid$$;
   grant usage on schema auth,study_private to authenticated;
   create table auth.users(id uuid primary key);insert into auth.users values('${u}');
   create table public.study_groups(id uuid primary key);insert into public.study_groups values('${g}');
   create table public.study_group_members(group_id uuid,user_id uuid,role text,joined_at timestamptz);
   insert into public.study_group_members values('${g}','${u}','admin',now()-interval '1 day');
   create table public.problem_catalog(problem_id text primary key,number int,body jsonb,archived boolean default false);
   insert into public.problem_catalog values('task-728',728,'{"title":"Mag"}',false),('task-727',727,'{"title":"Burza"}',false),('ordinary',5,'{"title":"Ordinary"}',false);
   create table public.progress(user_id uuid,problem_id text,status text not null default 'new',hints integer default 0,notes text default '',primary key(user_id,problem_id));
   create table study_private.practice_sets(id uuid primary key,group_id uuid,title text,practice_date date,revision int);
   create table study_private.practice_tasks(set_id uuid,problem_id text,position int,max_score numeric not null,primary key(set_id,problem_id));
   create table study_private.practice_scores(set_id uuid,problem_id text,user_id uuid,score numeric,full_on date,primary key(set_id,problem_id,user_id));
   create function study_private.can_manage(uuid) returns boolean language sql as $$select true$$;
   create function study_private.is_member(uuid) returns boolean language sql as $$select true$$;
   alter table public.progress enable row level security;
   create policy owner on public.progress for all to authenticated using (user_id=auth.uid()) with check(user_id=auth.uid());
   grant select,insert,update on public.progress to authenticated;
  `);
  for(const n of ['017-real-progress-dates.sql','191-personal-problem-scores.sql','192-personal-score-maxima.sql','199-fixed-problem-score-maximum.sql','201-group-report-partial-scores.sql'])await mig(n);
  await db.exec(`insert into study_private.practice_sets values('${s}','${g}','set',current_date,1);
   insert into study_private.practice_tasks values('${s}','task-728',1,100),('${s}','ordinary',2,100);
   insert into study_private.practice_scores values('${s}','task-728','${u}',150,current_date);
   insert into public.progress(user_id,problem_id,status,score,notes) values('${u}','task-728','solved',150,'keep'),('${u}','task-727','solved',100,'keep2'),('${u}','ordinary','solved',201,'keep3');`);
  await mig('203-catalog-problem-score-limits.sql');
  const state=async id=>(await db.query('select status,score::float8 as score,max_score::float8 as max,notes,first_solved_at from public.progress where problem_id=$1',[id])).rows[0];
  for(const [id,cap] of Object.entries(officialScoreLimits))assert.equal((await db.query('select public.problem_points_limit($1)::float8 as cap',[id])).rows[0].cap,cap);
  assert.deepEqual(await state('task-728'),{status:'solved',score:120,max:120,notes:'keep',first_solved_at:null});
  assert.deepEqual(await state('task-727'),{status:'trying',score:100,max:160,notes:'keep2',first_solved_at:null});
  assert.equal((await state('ordinary')).score,100);
  const callGroup=points=>db.query('select study_private.practice_record($1,$2,$3,$4,$5)',[g,s,'task-728',u,points]);
  await assert.rejects(callGroup(120.01),{message:'GROUP_PRACTICE_SCORE'});
  await callGroup(115);assert.equal((await state('task-728')).status,'trying');
  const [{report}]=(await db.query("select study_private.daily_partial_report_items($1,array[(now() at time zone 'Asia/Ulaanbaatar')::date]) as report",[g])).rows;
  assert.equal(report[0].partial_score,115);assert.equal(report[0].max_score,120);
  await db.exec('set role authenticated');
  const save=points=>db.query('select public.save_scored_progress($1::jsonb)',[JSON.stringify([{user_id:u,problem_id:'task-728',status:'trying',score:points,max_score:999,record_activity:true}])]);
  await assert.rejects(save(121),{message:'SCORE_INVALID_ROWS'});
  await assert.rejects(db.exec("update public.progress set score=121,max_score=999 where problem_id='task-728'"),{message:'SCORE_OUT_OF_RANGE'});
  await save(120);assert.equal((await state('task-728')).status,'solved');
  assert.equal((await state('task-728')).max,120);
 }finally{await db.close();}
});
