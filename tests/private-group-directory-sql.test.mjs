import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';

test('directory projection discovers names without allowing protected group access',async()=>{
 const db=new PGlite(),owner='00000000-0000-4000-8000-000000000001',
 outsider='00000000-0000-4000-8000-000000000002',gid='00000000-0000-4000-8000-000000000011',
 sid='00000000-0000-4000-8000-000000000012';
 const query=async(sql,params=[]) => (await db.query(sql,params)).rows;
 const actor=async(role,user='')=>{
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
  await db.exec('set role '+role);
 };
 const denials=async()=>{
  for(const statement of [
   'select public.study_group_detail($1::uuid)',
   "select public.study_report_data($1::uuid,array[date '2026-12-01'])",
   'select public.study_practice_list($1::uuid,0)',
   'select public.study_join_queue($1::uuid)'
  ])await assert.rejects(query(statement,[gid]),{code:'42501'});
  await assert.rejects(query('select public.study_practice_read($1::uuid,$2::uuid)',[gid,sid]),{code:'42501'});
 };
 const directory=async()=>(await query('select public.study_group_directory() as result'))[0].result;
 const expected=[
  {name:'Private training',link_slug:'private-training',visibility:'private'},
  {name:'Public training',link_slug:'public-training',visibility:'public'}
 ];
 try{
  await db.exec(`
   create role anon;create role authenticated;create schema auth;
   create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to authenticated,anon;
   create function public.is_admin() returns boolean language sql stable as $$select false$$;
   create table public.profiles(user_id uuid primary key,username text,full_name text,school text);
   create table public.problem_catalog(problem_id text primary key, body jsonb, archived boolean not null default false);
  `);
  for(const name of ['013-study-groups.sql','189-group-practice-sets.sql','195-study-group-join-requests.sql','196-study-group-readable-links.sql','210-public-group-directory.sql'])await db.exec(await readFile(new URL('../supabase/'+name,import.meta.url),'utf8'));
  await query('insert into auth.users values ($1),($2)',[owner,outsider]);
  await query("insert into public.profiles(user_id,username,full_name,school) values ($1,'secret-user','Secret Member','Secret School')",[owner]);
  await query("insert into public.study_groups(id,name,description,visibility,created_by) values ($1,'Private training','Secret group metadata','private',$2),(gen_random_uuid(),'Public training','Public listing detail','public',$2)",[gid,owner]);
  await query("insert into public.study_group_members(group_id,user_id,role) values($1,$2,'admin')",[gid,owner]);
  await query("insert into public.study_reports(group_id,user_id,report_date,notes) values($1,$2,date '2026-12-01','Secret report')",[gid,owner]);
  await query("insert into study_private.practice_sets(id,group_id,title,practice_date) values ($1,$2,'Secret practice set',date '2026-12-01')",[sid,gid]);
  await actor('anon');
  assert.deepEqual(await directory(),expected);
  await assert.rejects(query('select * from public.study_groups'),{code:'42501'});
  await assert.rejects(query('select * from public.study_group_members'),{code:'42501'});
  await assert.rejects(query('select * from public.study_reports'),{code:'42501'});
  await assert.rejects(query('select public.study_request_join($1::uuid)',[gid]),{code:'42501'});
  await assert.rejects(query("select public.study_resolve_link('private-training',null)"),{code:'42501'});
  await denials();
  await actor('authenticated',outsider);
  assert.deepEqual(await directory(),expected);
  for(const [table,id] of [['study_groups','id'],['study_group_members','group_id'],['study_reports','group_id']])
   assert.deepEqual(await query(`select * from public.${table} where ${id}=$1`,[gid]),[]);
  assert.equal((await query('select public.study_list_groups() as result'))[0].result.groups.some(group=>group.id===gid),false);
  await denials();
  const route=(await query("select public.study_resolve_link('private-training','secret-practice-set') as result"))[0].result;
  assert.deepEqual(route,{group_id:gid,set_id:null});
  assert.equal((await query('select public.study_request_join($1::uuid) as result',[gid]))[0].result,'pending');
  await denials(); // a pending request does not make the user a member.
  await actor('authenticated',owner);
  assert.deepEqual(await directory(),expected);
  assert.equal((await query('select public.study_group_detail($1::uuid) as result',[gid]))[0].result.group.description,'Secret group metadata');
  assert.equal((await query("select public.study_report_data($1::uuid,array[date '2026-12-01']) as result",[gid]))[0].result[0].notes,'Secret report');
  assert.equal((await query('select public.study_practice_list($1::uuid,0) as result',[gid]))[0].result[0].title,'Secret practice set');
  await query('select public.study_review_join($1::uuid,$2::uuid,true)',[gid,outsider]);
  await actor('authenticated',outsider);
  assert.equal((await query('select public.study_group_detail($1::uuid) as result',[gid]))[0].result.is_member,true);
 }finally{await db.close();}
});
