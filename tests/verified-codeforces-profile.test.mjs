import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {buildStatistics} from '../learning-model.js';
import {fetchVerifiedCodeforcesKeys,syncVerifiedCodeforces} from '../supabase/functions/verify-judge-account/codeforces-sync.mjs';

const response=result=>new Response(JSON.stringify({status:'OK',result}));
const row=(id,index,verdict='OK',handle='CF_OWNER')=>({id,problem:{contestId:123,index},verdict,author:{members:[{handle}]}});
test('only accepted submissions from the server-proven handle are kept; pages dedupe and incomplete imports fail',async()=>{
 const calls=[], pages=[[row(1,'A'),row(2,'B','PARTIAL'),row(3,'C','OK','other')],[row(1,'A'),row(4,'D')]];
 const keys=await fetchVerifiedCodeforcesKeys('cf_owner',{pageSize:3,delay:async()=>{},fetcher:async url=>{
   calls.push([url.hostname,url.searchParams.get('handle'),url.searchParams.get('from')]);return response(pages[calls.length-1]);
 }});
 assert.deepEqual(keys,['123:A','123:D']);
 assert.deepEqual(calls,[['codeforces.com','cf_owner','1'],['codeforces.com','cf_owner','4']]);
 await assert.rejects(fetchVerifiedCodeforcesKeys('cf_owner',{pageSize:1,maxPages:1,fetcher:async()=>response([row(1,'A')])}),/incomplete/);
});
test('the edge worker begins with the authenticated owner and writes only complete server results',async()=>{
 const calls=[], db=async(path,method,body)=>{
  calls.push([path,method,body]);return path.includes('begin_')?{status:'ready',handle:'verified-handle',lease:'one'}:{status:'synced',solves:{real:null}};
 };
 assert.deepEqual(await syncVerifiedCodeforces(db,'real-user',{ifStale:true,fetchKeys:async handle=>{
   assert.equal(handle,'verified-handle');return ['123:A'];
 }}),{status:'synced',solves:{real:null}});
 assert.deepEqual(calls[1][2],{p_owner:'real-user',p_lease:'one',p_keys:['123:A']});
 calls.length=0;
 assert.deepEqual(await syncVerifiedCodeforces(db,'real-user',{fetchKeys:async()=>{throw Error('incomplete');}}),{status:'incomplete'});
 assert.equal(calls.length,1);
});

const owner='00000000-0000-0000-0000-000000000001',visitor='00000000-0000-0000-0000-000000000002',noPublicProfile='00000000-0000-0000-0000-000000000003';
const stamp='2026-12-15T10:00:00Z';
test('public profile and ranking see the verified 119 uniques, no import dates, private details or forged rows',async()=>{
 const db=new PGlite();
 const query=async(sql,args=[])=> (await db.query(sql,args)).rows;
 const exec=sql=>db.exec(sql);
 const createSummary=`
 create view public.community_summary as
 select pr.user_id,pr.username,pr.full_name,pr.school,pr.avatar_path,
 count(pg.problem_id) filter(where pg.status='solved') as solved_count,
 count(pg.problem_id) filter(where pg.status='trying') as trying_count
 from public.profiles pr left join public.progress pg using(user_id) group by pr.user_id;
 create function public.get_public_profile(p_user_id uuid)
 returns table(user_id uuid,username text,full_name text,school text,avatar_path text,solved_count bigint,trying_count bigint,rank bigint)
 language sql stable security definer set search_path='' as $$
 select r.* from (select s.*,dense_rank() over(order by s.solved_count desc) as rank from public.community_summary s) r where r.user_id=p_user_id;
 $$;`;
 await exec(`
 create schema auth;
 create role anon; create role authenticated; create role service_role;
 create table auth.users(id uuid primary key,created_at timestamptz not null default now(),email text);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create table public.profiles(user_id uuid primary key,username text,full_name text,school text,avatar_path text,bio text default '');
 create table public.problem_catalog(problem_id text primary key,number int,archived boolean default false,body jsonb);
 create table public.progress(user_id uuid,problem_id text,status text,first_solved_at timestamptz,first_attempted_at timestamptz,notes text,primary key(user_id,problem_id));
 create table public.learning_records(user_id uuid,kind text,key text,value jsonb);
 create table public.external_judge_links (user_id uuid,provider text,handle text,submission_id text,primary key(user_id,provider));
 ${createSummary}
 insert into auth.users(id,email) values ('${owner}','private@example.invalid'),('${visitor}','visitor@example.invalid'),('${noPublicProfile}','no-profile@example.invalid');
 insert into public.profiles(user_id,username,full_name,school) values ('${owner}','public_owner','Fixture Owner',''),('${visitor}','public_visitor','Fixture Visitor','');
 insert into public.problem_catalog
 select 'p'||n,n,false,jsonb_build_object('url',case when n=120 then 'https://atcoder.jp/contests/abc100/tasks/abc100_a' else 'https://codeforces.com/contest/'||(1000+n)||'/problem/A' end)
 from generate_series(1,123) n;
 update public.problem_catalog set archived=true where problem_id='p122';
 insert into public.progress select '${owner}','p'||n,'solved','${stamp}','${stamp}','private native notes' from generate_series(1,10) n;
 insert into public.progress values('${owner}','p24','trying',null,'${stamp}','private attempt');
 insert into public.external_judge_links values('${owner}','codeforces','private_cf_handle','receipt'),('${owner}','atcoder','private_ac_handle','legacy'),('${noPublicProfile}','codeforces','private_unlisted_handle','private_receipt');
 `);
 await exec(fs.readFileSync('supabase/204-private-external-judge-progress.sql','utf8'));
 await exec(fs.readFileSync('supabase/207-external-judge-leaderboard-opt-in.sql','utf8'));
 await exec(`insert into public.external_judge_progress(user_id,provider,handle,solves) values
 ('${owner}','codeforces','private_cf_handle','{"p7":42,"p121":null,"p122":null,"not-in-catalog":null}'),
 ('${owner}','atcoder','private_ac_handle','{"p120":null}');`);
 await exec(fs.readFileSync('supabase/217-verified-codeforces-public-solves.sql','utf8'));
 const profile=async()=> (await query('select public.get_learning_profile($1) as p',[owner]))[0].p;
 assert.equal((await profile()).profile.solved_count,10,'untrusted legacy import never auto-promotes');
 await exec('set role authenticated');
 await assert.rejects(query('select public.begin_verified_codeforces_sync($1,true)',[owner]),/permission denied/i);
 await exec('reset role; set role service_role');
 const take=async id=>(await query('select public.begin_verified_codeforces_sync($1,true) as x',[id]))[0].x;
 const finish=async(id,lease,keys)=>(await query('select public.finish_verified_codeforces_sync($1,$2,$3) as x',[id,lease,keys]))[0].x;
 const lease=await take(owner);
 assert.equal(lease.status,'ready');
 assert.equal((await take(owner)).status,'wait');
 const keys=Array.from({length:113},(_,i)=>(1007+i)+':A').concat(['1122:A','99999:A','1007:A']);
 const committed=await finish(owner,lease.lease,keys);
 assert.equal(committed.status,'synced');
 assert.equal(committed.solves.p7,42,'preserve owner-only score metadata for a freshly verified key');
 assert.equal((await finish(owner,lease.lease,keys)).status,'stale');
 assert.equal((await take(owner)).status,'current');
 const privateLease=await take(noPublicProfile);
 assert.equal((await finish(noPublicProfile,privateLease.lease,['1007:A'])).status,'synced');
 await exec('reset role; set role anon');
 const publicData=await profile();
 assert.equal(publicData.profile.solved_count,119);
 const solved=publicData.progress.filter(r=>r.status==='solved');
 assert.equal(solved.length,119);
 assert.equal(solved.filter(r=>r.first_solved_at).length,10);
 assert.equal(solved.find(r=>r.problem_id==='p24').first_solved_at,null);
 assert.ok(solved.find(r=>r.problem_id==='p24').first_attempted_at,'preserve the existing native attempt date');
 const progress=Object.fromEntries(publicData.progress.map(r=>[r.problem_id,r]));
 const stats=buildStatistics(publicData.progress.map(r=>({id:r.problem_id})),progress,progress,'2026-12-15');
 assert.equal(stats.solved.length,119);assert.equal(stats.last7,10);assert.equal(stats.unknownDate,109);assert.equal(stats.current,1);
 assert.doesNotMatch(JSON.stringify(publicData),/private_cf_handle|private_ac_handle|private@example|receipt|native notes|not-in-catalog/);
 assert.ok(!progress.p120&&!progress.p121&&!progress.p122);
 assert.equal((await query('select count(*)::int as n from public.get_public_progress($1)',[owner]))[0].n,119);
 assert.equal((await query('select count(*)::int as n from public.get_public_progress($1)',[noPublicProfile]))[0].n,0);
 assert.equal((await query('select public.get_learning_profile($1) as p',[noPublicProfile]))[0].p,null);
 assert.equal(Number((await query('select solved_count from public.get_leaderboard() where user_id=$1',[owner]))[0].solved_count),119);
 assert.deepEqual((await query("select username from public.get_problem_solvers('p7')")).map(x=>x.username),['public_owner']);
 await assert.rejects(query('select * from public.verified_codeforces_snapshots'),/permission denied/i);
 await assert.rejects(query('select * from public.community_problem_progress'),/permission denied/i);
 await exec('reset role; set role authenticated');
 await query("select set_config('request.jwt.claim.sub',$1,false)",[visitor]);
 assert.deepEqual((await query('select public.get_learning_profile($1) as p',[owner]))[0].p,publicData);
 await exec('reset role');
 assert.equal((await query("select count(*)::int n from public.progress where status='solved'"))[0].n,10);
 await query("delete from public.external_judge_links where user_id=$1 and provider='codeforces'",[owner]);
 assert.equal((await profile()).profile.solved_count,10);
 await db.close();
});
