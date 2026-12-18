import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {canSortSavedSet,practiceRating,restorePracticeOrder,sortPracticeTasks,standings} from '../group-practice-model.js';

const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const [coach,student,other,siteAdmin,g1,g2]=[1,2,3,4,10,11].map(id);

test('saved, same-group workspace administrators are required in the editor',()=>{
 const doc={set:{id:id(55),group_id:g1,revision:1}};
 assert.equal(canSortSavedSet(g1,doc,true),true);
 for(const [group,book,admin] of [[g1,null,true],[g2,doc,true],[g1,doc,false],[g1,doc,undefined],[g1,{set:{...doc.set,id:'new'}},true],[g1,{set:{...doc.set,revision:null}},true]]){
  assert.equal(canSortSavedSet(group,book,admin),false);
 }
});

test('rating order is stable, numeric and restores surviving IDs without guessing scores',()=>{
 const old=[
  {id:'two',rating:1700,ratingKind:'official',max_score:160},
  {id:'unknown',rating:0,ratingKind:'unrated',max_score:100},
  {id:'tie',rating:1700,ratingKind:'estimated',max_score:120},
  {id:'first',rating:950,ratingKind:'estimated',max_score:100}
 ];
 const ids=rows=>rows.map(t=>t.id), members=[{id:student,scores:{two:116,tie:40,first:0}},{id:other,scores:{unknown:100}}];
 const up=sortPracticeTasks(old,'asc',practiceRating),down=sortPracticeTasks(old,'desc',practiceRating);
 assert.deepEqual(ids(up),['first','two','tie','unknown']);
 assert.deepEqual(ids(down),['two','tie','first','unknown']);
 assert.deepEqual(ids(old),['two','unknown','tie','first']);
 assert.equal(up[2],old[2]);
 assert.deepEqual(standings(members,down),standings(members,old));
 assert.deepEqual(restorePracticeOrder([...up.filter(t=>t.id!=='tie'),{id:'new',max_score:100}],ids(old)).map(t=>t.id),['two','unknown','first','new']);
});

test('SQL rechecks group role and keeps original score IDs, maxima, totals and rank after order-only save',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
    create role authenticated;create role anon;create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${coach}'),('${student}'),('${other}'),('${siteAdmin}');
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated,anon;
    create function public.is_admin() returns boolean language sql stable as $$select auth.uid()='${siteAdmin}'::uuid$$;
    create table public.profiles(user_id uuid primary key,username text,full_name text);
    create table public.problem_catalog(problem_id text primary key,number bigint,body jsonb,archived boolean default false);
    insert into public.problem_catalog values ('task-727',727,'{"title":"High points"}',false),('task-728',728,'{"title":"Second"}',false),('ordinary',5,'{"title":"Ordinary"}',false);
    create table public.progress(user_id uuid,problem_id text,status text not null default 'new',hints integer default 0,notes text default '',primary key(user_id,problem_id));
    alter table public.progress enable row level security;
    create policy owner on public.progress for all to authenticated using (user_id=auth.uid()) with check(user_id=auth.uid());
    grant select,insert,update on public.progress to authenticated;
  `);
  const mig=async file=>db.exec(await readFile(new URL('../supabase/'+file,import.meta.url),'utf8'));
  await mig('013-study-groups.sql');
  await db.exec(`
    insert into public.study_groups(id,name,visibility,created_by) values ('${g1}','first','public','${coach}'),('${g2}','second','public','${other}');
    insert into public.study_group_members(group_id,user_id,role) values
    ('${g1}','${coach}','admin'),('${g1}','${student}','member'),('${g1}','${other}','member'),('${g2}','${other}','admin');
  `);
  for(const file of [
   '017-real-progress-dates.sql','189-group-practice-sets.sql','190-own-group-practice-scores.sql','191-personal-problem-scores.sql',
   '192-personal-score-maxima.sql','193-group-admin-and-personal-score-sync.sql','196-study-group-readable-links.sql',
   '197-study-practice-personal-completion.sql','198-study-practice-shared-scores.sql','199-fixed-problem-score-maximum.sql',
   '201-group-report-partial-scores.sql','203-catalog-problem-score-limits.sql','218-group-practice-rating-order.sql'
  ])await mig(file);
  async function as(uid){
   await db.exec('reset role');
   await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);
   await db.exec('set role authenticated');
  }
  async function call(fn,args){
   return (await db.query('select public.study_practice_'+fn+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as value',args)).rows[0].value;
  }
  const normal=['task-727','ordinary','task-728'], reverse=[...normal].reverse(), date='2026-12-18';
  const save=(group,set,order,rev,label='set')=>call('save',[group,set,label,date,JSON.stringify(order.map(id=>({id,max_score:999}))),rev]);
  await as(coach);
  const s=await save(g1,null,normal,null);
  await call('record',[g1,s,'task-727',student,112.25]);await call('record',[g1,s,'ordinary',student,0]);
  await call('record',[g1,s,'task-728',other,120]);
  const before=await call('read',[g1,s]);assert.equal(before.set.group_id,g1);
  await as(student);
  await assert.rejects(()=>save(g1,s,reverse,1),{code:'42501'});
  await as(other);
  await assert.rejects(()=>save(g1,s,reverse,1),{code:'42501'},'being an administrator of a different group is not enough');
  await assert.rejects(()=>save(g2,s,reverse,1),{message:'GROUP_PRACTICE_MISSING'},'matching the actor role without the set group does not authorize an edit');
  await as(siteAdmin);
  await assert.rejects(()=>save(g1,s,reverse,1),{message:'GROUP_PRACTICE_ORDER_ACCESS'});
  await save(g1,s,normal,1,'metadata still editable');
  await as(coach);
  await assert.rejects(()=>save(g1,s,reverse,1),{code:'40001'},'stale revisions do not overwrite the draft');
  await save(g1,s,reverse,2);
  const after=await call('read',[g1,s]);
  assert.deepEqual(after.tasks.map(t=>[t.id,t.max_score]),[['task-728',120],['ordinary',100],['task-727',160]]);
  assert.deepEqual(after.members,before.members);
  assert.deepEqual(standings(after.members,after.tasks),standings(before.members,before.tasks));
  await db.exec('reset role');
  await db.query("update public.study_group_members set role='member' where group_id=$1 and user_id=$2",[g1,coach]);
  await as(coach);
  await assert.rejects(()=>save(g1,s,normal,3),{code:'42501'},'revocation while the editor is open blocks the next save');
  assert.deepEqual((await call('read',[g1,s])).tasks.map(t=>t.id),reverse);
 }finally{await db.close();}
});
