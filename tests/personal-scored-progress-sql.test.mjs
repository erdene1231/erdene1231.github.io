import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';

test('personal score and status agree, existing attempt→solve records a day, and nonowners are denied',async()=>{
 const db=new PGlite(),u='00000000-0000-4000-8000-000000000001',v='00000000-0000-4000-8000-000000000002';
 try{
  await db.exec(`
   create role anon;create role authenticated;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to authenticated,anon;
   create table public.progress(user_id uuid,problem_id text,status text not null default 'new',hints integer default 0,notes text default '',primary key(user_id,problem_id));
   insert into public.progress values ('${u}','old','solved',2,'Legacy note');
   alter table public.progress enable row level security;
   grant select,insert,update on public.progress to authenticated;
   create policy test_policy on public.progress for all to authenticated using (auth.uid()=user_id) with check(auth.uid()=user_id);
  `);
  for(const name of ['017-real-progress-dates.sql','191-personal-problem-scores.sql','192-personal-score-maxima.sql'])await db.exec(await readFile(new URL('../supabase/'+name,import.meta.url),'utf8'));
  async function actor(uid,role='authenticated'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec('set role '+role);}
  async function save(data){await db.query('select public.save_scored_progress($1::jsonb)',[JSON.stringify(data)]);}
  async function row(id){return (await db.query('select status,score::text as score,notes,first_attempted_at,first_solved_at,record_activity from public.progress where problem_id=$1',[id])).rows[0];}
  const entry={user_id:u,problem_id:'task',notes:'Preserve me',hints:0};
  await actor(u);
  const original=await row('old');assert.equal(original.score,null);assert.equal(original.first_solved_at,null);
  await save([{user_id:u,problem_id:'old',status:'solved',score:100,notes:'Updated note'}]);
  assert.equal((await db.query("select hints from public.progress where problem_id='old'")).rows[0].hints,2);
  await save([{...entry,status:'new',score:0,record_activity:true}]);
  let snap=await row('task');
  assert.equal(snap.status,'trying');assert.equal(snap.score,'0.00');assert(snap.first_attempted_at);assert.equal(snap.first_solved_at,null);
  await save([{...entry,status:'trying',score:63.25,record_activity:true}]);assert.equal((await row('task')).score,'63.25');
  await save([{...entry,status:'solved',score:100,record_activity:true}]);snap=await row('task');
  assert.equal(snap.status,'solved');assert.equal(snap.score,'100.00');assert(snap.first_solved_at);assert.equal(snap.notes,'Preserve me');assert.equal(snap.record_activity,false);
  await db.exec("update public.progress set status='trying' where problem_id='task'");assert.equal((await row('task')).score,null);
  await db.exec("update public.progress set status='solved' where problem_id='task'");assert.equal((await row('task')).score,'100.00');
  assert.deepEqual((await row('task')).first_solved_at,snap.first_solved_at);
  await save([{...entry,status:'new',score:null}]);assert.equal((await row('task')).status,'new');assert.equal((await row('task')).score,null);
  await save([{...entry,problem_id:'backup',status:'solved',score:100}]);assert.equal((await row('backup')).first_solved_at,null);
  await assert.rejects(save([{...entry,status:'trying',score:20.005}]),{message:'SCORE_INVALID_ROWS'});
  await assert.rejects(save([{...entry,status:'trying',score:101}]),{message:'SCORE_INVALID_ROWS'});
  await save([{...entry,problem_id:'custom',status:'trying',score:250,max_score:350,record_activity:true}]);
  assert.equal((await row('custom')).status,'trying');assert.equal((await row('custom')).score,'250.00');
  await save([{...entry,problem_id:'custom',status:'solved',score:350,max_score:350,record_activity:true}]);
  assert.equal((await row('custom')).status,'solved');assert.equal((await row('custom')).score,'350.00');
  await actor(v);assert.equal(await row('task'),undefined);
  await assert.rejects(save([{...entry,status:'trying',score:30}]),{message:'SCORE_INVALID_ROWS'});
  await actor('','anon');await assert.rejects(save([]),{code:'42501'});
 }finally{await db.close();}
});
