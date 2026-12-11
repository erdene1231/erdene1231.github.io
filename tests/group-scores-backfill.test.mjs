import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';

test('earlier results keep raw points, ignore former members, and do not change notes or fabricate dates',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   create role anon;create role authenticated;create schema auth;create schema study_private;
   create function auth.uid() returns uuid language sql as $$select null::uuid$$;
   create table public.progress(user_id uuid not null,problem_id text not null,status text not null default 'new',hints integer default 0,notes text default '',primary key(user_id,problem_id));
   create table public.study_group_members(group_id uuid,user_id uuid);
   create table study_private.practice_sets(id uuid,group_id uuid);
   create table study_private.practice_tasks(set_id uuid,problem_id text,max_score numeric);
   create table study_private.practice_scores(set_id uuid,problem_id text,user_id uuid,score numeric,full_on date);
  `);
  for(const name of ['017-real-progress-dates.sql','191-personal-problem-scores.sql','192-personal-score-maxima.sql'])await db.exec(await readFile(new URL('../supabase/'+name,import.meta.url),'utf8'));
  const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
  const [a,b,group,older,higher]=[1,2,3,4,5].map(id);
  await db.exec(`
   insert into public.study_group_members values ('${group}','${a}');
   insert into study_private.practice_sets values ('${older}','${group}'),('${higher}','${group}');
   insert into study_private.practice_tasks values ('${older}','one',100),('${higher}','one',250),('${higher}','two',250);
   insert into study_private.practice_scores values ('${older}','one','${a}',100,'2026-12-11'),('${higher}','one','${a}',250,'2026-12-11'),('${higher}','two','${a}',49.75,null),('${higher}','one','${b}',250,'2026-12-11');
   insert into public.progress(user_id,problem_id,status,notes,hints,score,max_score)
    values ('${a}','one','trying','private note',2,50,100),('${a}','two','solved','stronger personal solve',1,100,100);
  `);
  const sql=await readFile(new URL('../supabase/194-project-existing-group-scores.sql',import.meta.url),'utf8');
  await db.exec(sql);await db.exec(sql);
  const rows=(await db.query('select problem_id,status,hints,notes,score::text,max_score::text,first_solved_at from public.progress order by problem_id')).rows;
  assert.deepEqual(rows,[{problem_id:'one',status:'solved',score:'250.00',max_score:'250.00',hints:2,notes:'private note',first_solved_at:null},
   {problem_id:'two',status:'solved',score:'100.00',max_score:'100.00',hints:1,notes:'stronger personal solve',first_solved_at:null}]);
 }finally{await db.close();}
});
