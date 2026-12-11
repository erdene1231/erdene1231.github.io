import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {parseScore,shuffleProblems,standings} from '../group-practice-model.js';

test('partial points, above-100 full points, missing versus zero, and ties',()=>{
 assert.equal(parseScore('150.25',200),150.25);
 assert.equal(parseScore('0',200),0);
 for(const invalid of ['','NaN','100.005','201','-1','1e2'])assert.equal(parseScore(invalid,200),null);
 const rows=standings([{id:'1',name:'A',scores:{x:119.1,y:20.1}},{id:'2',name:'B',scores:{x:129.2,y:10}},{id:'3',name:'C',scores:{x:0}},{id:'4',name:'D',scores:{}}],[{id:'x'},{id:'y'}]);
 assert.deepEqual(rows.map(r=>[r.rank,r.total]),[[1,139.2],[1,139.2],[3,0],[3,0]]);
 assert.equal(rows[2].scores.x,0);assert.equal(rows[3].scores.x,undefined);
 assert.deepEqual(shuffleProblems(['A','B','C'],()=>.999),['B','C','A']);
});

test('group database RPCs scope books and scores, protect historical results, and accept precise scores above 100',async()=>{
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const [coach,student,other,outsider,admin,g1,g2]=[1,2,3,4,5,11,12].map(id);
 const db=new PGlite();
 try{
  await db.exec(`
  create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key);
  insert into auth.users values ('${coach}'),('${student}'),('${other}'),('${outsider}'),('${admin}');
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
  grant usage on schema auth to authenticated,anon;
  create function public.is_admin() returns boolean language sql stable as $$select auth.uid()='${admin}'::uuid$$;
  create table public.progress(user_id uuid,problem_id text,status text not null default 'new',hints integer default 0,notes text default '',primary key(user_id,problem_id));
  insert into public.progress(user_id,problem_id,status,notes) values ('${other}','one','trying','private note');
  alter table public.progress enable row level security;
  grant select,insert,update on public.progress to authenticated;
  create policy test_owner on public.progress for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
  create table public.profiles(user_id uuid primary key,username text,full_name text);
  insert into public.profiles values ('${coach}','coach','Coach'),('${student}','s','Student'),('${other}','o','Other');
  create table public.problem_catalog(problem_id text primary key,number bigint,body jsonb,archived boolean default false);
  insert into public.problem_catalog values ('one',1,'{"title":"One"}',false),('two',2,'{"title":"Two"}',false),('archived',3,'{}',true);
  `);
  await db.exec(await readFile(new URL('../supabase/013-study-groups.sql',import.meta.url),'utf8'));
  await db.exec(`
   insert into public.study_groups(id,name,visibility,created_by) values ('${g1}','g1','public','${coach}'),('${g2}','g2','private','${coach}');
   insert into public.study_group_members(group_id,user_id,role) values ('${g1}','${coach}','admin'),('${g1}','${student}','member'),('${g1}','${other}','member'),('${g2}','${coach}','admin');
  `);
  await db.exec(await readFile(new URL('../supabase/189-group-practice-sets.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/190-own-group-practice-scores.sql',import.meta.url),'utf8'));
  for(const file of ['017-real-progress-dates.sql','191-personal-problem-scores.sql','192-personal-score-maxima.sql','193-group-admin-and-personal-score-sync.sql','196-study-group-readable-links.sql','197-study-practice-personal-completion.sql','198-study-practice-shared-scores.sql'])
    await db.exec(await readFile(new URL('../supabase/'+file,import.meta.url),'utf8'));
  async function personal(task){
   return (await db.query('select status,score::text score,max_score::text max_score,notes,first_solved_at from public.progress where problem_id=$1',[task])).rows[0];
  }
  async function as(uid,role='authenticated'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid||'']);await db.exec('set role '+role);}
  async function api(name,args){return (await db.query('select public.study_practice_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args)).rows[0].result;}
  const input=[{id:'one',max_score:250},{id:'two',max_score:100}];
  await as(coach);
  const sid=await api('save',[g1,null,'Day 1','2026-12-11',JSON.stringify(input),null]);
  const sid2=await api('save',[g1,null,'Day 2','2026-12-12',JSON.stringify(input),null]);assert.notEqual(sid2,sid);
  await assert.rejects(api('save',[g1,null,'Duplicate','2026-12-11',JSON.stringify([input[0],input[0]]),null]),{message:'GROUP_PRACTICE_TASK'});
  await assert.rejects(api('save',[g1,null,'Archive','2026-12-11','[{"id":"archived","max_score":100}]',null]),{message:'GROUP_PRACTICE_TASK'});
  assert.deepEqual((await api('list',[g1,0])).map(s=>s.id),[sid2,sid]);
  await as(student);
  await assert.rejects(api('save',[g1,null,'Bad','2026-12-11',JSON.stringify(input),null]),{code:'42501'});
  await assert.rejects(api('record',[g1,sid,'one',other,100]),{code:'42501'});
  await assert.rejects(api('record',[g1,sid,'one',student,1000000000.01]),{message:'GROUP_PRACTICE_SCORE'});
  await api('record',[g1,sid,'one',student,173.25]);await api('record',[g1,sid,'two',student,0]);
  await assert.rejects(db.query('select * from study_private.practice_scores'),{code:'42501'});
  const read=await api('read',[g1,sid]);assert.deepEqual(read.members.find(m=>m.id===student).scores,{one:173.25,two:0});
  assert.deepEqual(read.members.find(m=>m.id===other).scores,{});
  assert.deepEqual((await api('read',[g1,sid2])).members.find(m=>m.id===student).scores,{one:173.25,two:0});
  await as(outsider);await assert.rejects(api('read',[g1,sid]),{code:'42501'});await assert.rejects(api('reports',[g1,['2026-12-11']]),{code:'42501'});
  await as(null,'anon');await assert.rejects(api('list',[g1,0]),{code:'42501'});
  await as(coach);
  await assert.rejects(api('read',[g2,sid]),{message:'GROUP_PRACTICE_MISSING'});
  await assert.rejects(api('record',[g2,sid,'one',coach,50]),{message:'GROUP_PRACTICE_MISSING'});
  await assert.rejects(api('save',[g1,sid,'Stale','2026-12-11',JSON.stringify(input),0]),{code:'40001'});
  await assert.rejects(api('save',[g1,sid,'Remove','2026-12-11',JSON.stringify([input[1]]),1]),{message:'GROUP_PRACTICE_SCORED_TASK'});
  await assert.rejects(api('save',[g1,sid,'Lower cap','2026-12-11',JSON.stringify([{id:'one',max_score:50},input[1]]),1]),{message:'GROUP_PRACTICE_SCORED_TASK'});
  await api('save',[g1,sid,'Reordered','2026-12-11',JSON.stringify([input[1],input[0]]),1]);
  await api('record',[g1,sid,'one',other,250]);
  assert.equal(await personal('one'),undefined,'group admin cannot read personal progress');
  await as(other);
  const projected=await personal('one');
  assert.equal(projected.score,'250.00');assert.equal(projected.max_score,'250.00');assert.equal(projected.status,'solved');
  assert.equal(projected.notes,'private note');assert(projected.first_solved_at);
  await as(coach);

  const date=(await db.query("select (now() at time zone 'Asia/Ulaanbaatar')::date::text as date")).rows[0].date;
  const report=await api('reports',[g1,[date]]);assert.deepEqual(report.map(r=>[r.user_id,r.problem_id]),[[other,'one']],'only full scores enter a report on the actual recording day');
  assert.deepEqual(await api('reports',[g1,['2000-01-01']]),[]);
  const revised=await api('read',[g1,sid]);assert.deepEqual(revised.tasks.map(t=>t.id),['two','one']);assert.equal(revised.members.find(m=>m.id===other).scores.one,250);
  await as(student);await api('record',[g1,sid,'two',student,null]);assert.deepEqual((await api('read',[g1,sid])).members.find(m=>m.id===student).scores,{one:173.25});
  await as(admin);const outsiderAdmin=await api('read',[g1,sid]);assert.equal(outsiderAdmin.set.revision,2);
  assert(outsiderAdmin.members.every(m=>Object.keys(m.scores).length===0));
  await assert.rejects(api('record',[g1,sid,'one',other,20]),{code:'42501'},'only an admin of the specific group can edit for members');
  await as(student);
  await db.query("update public.progress set status='solved' where user_id=$1 and problem_id='one'",[student]);
  await db.query("update public.progress set status='solved' where user_id=$1 and problem_id='two'",[student]);
  const mine=(await api('list',[g1,0])).find(s=>s.id===sid);
  assert.deepEqual([mine.my_solved_count,mine.task_count],[2,2]);
  const mineDetail=await api('read',[g1,sid]);
  assert(mineDetail.tasks.every(t=>t.my_catalog_solved));
  assert.deepEqual(mineDetail.members.find(m=>m.id===student).scores,{one:250,two:100},'catalog scores drive ranking');
  await as(coach);
  assert.equal((await api('list',[g1,0])).find(s=>s.id===sid).my_solved_count,0,'cannot infer another member’s catalog completion');
  assert((await api('read',[g1,sid])).tasks.every(t=>!t.my_catalog_solved));
  await as(other);
  const groupAndCatalog=(await api('list',[g1,0])).find(s=>s.id===sid);
  assert.equal(groupAndCatalog.my_solved_count,1,'same solve from group and catalog counts once');
  assert.equal((await api('reports',[g1,[date]])).length,1,'catalog-only solves do not fabricate group report entries');
  assert.deepEqual((await api('read',[g1,sid])).members.find(m=>m.id===student).score_maxima,{});
  assert.deepEqual((await api('read',[g1,sid])).members.find(m=>m.id===student).scores,{one:250,two:100});
  await as(coach);
  await api('record',[g1,sid2,'one',student,275.5]);
  assert.equal((await api('read',[g1,sid])).members.find(m=>m.id===student).scores.one,275.5);
  await api('save',[g1,sid2,'Same caps','2026-12-12',JSON.stringify(input),1]);
  await as(student);
  assert.equal((await personal('one')).score,'275.50');
  await api('record',[g1,sid,'one',student,130]);
  assert.equal((await personal('one')).score,'130.00');
  assert.equal((await api('read',[g1,sid2])).members.find(m=>m.id===student).scores.one,130);
  await api('record',[g1,sid2,'one',student,null]);
  assert.equal((await personal('one')).score,null);
  assert.equal((await api('read',[g1,sid])).members.find(m=>m.id===student).scores.one,undefined);
  await as(coach);
  await api('record',[g1,sid2,'one',student,150]);
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/199-fixed-problem-score-maximum.sql',import.meta.url),'utf8'));
  await as(student);
  const fixed=await personal('one');
  assert.deepEqual([fixed.score,fixed.max_score,fixed.status],['150.00','100.00','solved']);
  const afterFixed=await api('read',[g1,sid2]);
  assert(afterFixed.tasks.every(t=>t.max_score===100));
  assert.equal(afterFixed.members.find(m=>m.id===student).scores.one,150);
  await api('record',[g1,sid2,'one',student,175.25]);
  let updated=await personal('one');
  assert.deepEqual([updated.score,updated.max_score,updated.status],['175.25','100.00','solved']);
  const updatedInput=JSON.stringify([{user_id:student,problem_id:'one',status:'trying',score:175.5,max_score:350,notes:'Same score everywhere'}]);
  await db.query('select public.save_scored_progress($1)',[updatedInput]);
  updated=await personal('one');
  assert.deepEqual([updated.score,updated.max_score,updated.status],['175.50','100.00','solved']);
  assert.equal((await api('read',[g1,sid])).members.find(m=>m.id===student).scores.one,175.5);
  await api('record',[g1,sid2,'one',student,80]);
  updated=await personal('one');
  assert.deepEqual([updated.score,updated.max_score,updated.status],['80.00','100.00','trying']);
  await as(coach);
  const fixedSet=await api('save',[g1,null,'Fixed max','2026-12-13',JSON.stringify(input),null]);
  assert((await api('read',[g1,fixedSet])).tasks.every(t=>t.max_score===100));
 }finally{await db.close();}
});
