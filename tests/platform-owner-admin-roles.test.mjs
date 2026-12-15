import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';

const migration=await readFile(new URL('../supabase/211-platform-owner-admin-roles.sql',import.meta.url),'utf8');
const existing=await readFile(new URL('../supabase/005-json-import-admins.sql',import.meta.url),'utf8');
const owner='00000000-0000-4000-8000-000000000008',admin='00000000-0000-4000-8000-000000000009',target='00000000-0000-4000-8000-000000000010';
const seed=`
 create role anon; create role authenticated; create schema auth; grant usage on schema auth to anon,authenticated;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create table public.profiles(user_id uuid primary key references auth.users(id),username text,full_name text);
 create table public.admin_accounts(user_id uuid primary key references auth.users(id),is_primary boolean not null default false);
 create unique index one_primary_admin on admin_accounts(is_primary) where is_primary;
 alter table admin_accounts enable row level security;
 revoke all on admin_accounts from public,anon,authenticated;
 create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.admin_accounts where user_id=auth.uid()) $$;
 insert into auth.users values('${owner}'),('${admin}'),('${target}');
 insert into profiles values('${owner}','fixture_owner','Owner'),('${admin}','fixture_admin','Admin'),('${target}','fixture_target','Target');
 insert into admin_accounts values('${owner}',true),('${admin}',false);
`;
test('only the original owner can manage administrators, with idempotent audit and protected owner',async()=>{
 const db=new PGlite(),rows=async(q,args=[]) => (await db.query(q,args)).rows;
 const role=async(name,uid='')=>{
  await db.exec('reset role');await rows("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec('set role '+name);
 };
 try{
  await db.exec(seed+existing.slice(existing.indexOf('create table'),existing.indexOf('create or replace function public.admin_import_problems'))+
   'revoke all on function public.admin_grant(uuid),public.admin_list() from public;grant execute on function public.admin_grant(uuid),public.admin_list() to authenticated;');
  await db.exec(migration);
  await role('anon');
  await assert.rejects(rows('select public.is_platform_owner()'),{code:'42501'});
  await assert.rejects(rows('select public.admin_grant($1)',[target]),{code:'42501'});
  for(const actor of [target,admin]){
   await role('authenticated',actor);
   assert.equal((await rows('select public.is_platform_owner() as allowed'))[0].allowed,false);
   if(actor===admin)assert.equal((await rows('select * from public.admin_list()')).length,2);
   await assert.rejects(rows('select public.admin_grant($1)',[target]),{code:'42501'});
   await assert.rejects(rows('select public.admin_revoke($1)',[admin]),{code:'42501'});
   await assert.rejects(rows('select platform_access_private.revoke_admin($1)',[admin]),{code:'42501'});
   await assert.rejects(rows('insert into public.admin_accounts values($1,true)',[target]),{code:'42501'});
  }
  await role('authenticated',owner);
  assert.equal((await rows('select public.is_platform_owner() as allowed'))[0].allowed,true);
  for(let i=0;i<2;i++)await rows('select public.admin_grant($1)',[target]);
  assert.equal((await rows('select is_primary from public.admin_list() where user_id=$1',[target]))[0].is_primary,false);
  await assert.rejects(rows('select public.admin_revoke($1)',[owner]),{code:'42501'});
  await role('authenticated',target);
  assert.equal((await rows('select public.is_admin() as allowed'))[0].allowed,true);
  await role('authenticated',owner);
  for(let i=0;i<2;i++)await rows('select public.admin_revoke($1)',[target]);
  await role('authenticated',target);
  assert.equal((await rows('select public.is_admin() as allowed'))[0].allowed,false);
  await db.exec('reset role');
  assert.equal((await rows('select * from public.admin_grants')).length,1);
  assert.equal((await rows('select * from platform_access_private.admin_revocations')).length,1);
  assert.deepEqual((await rows('select user_id,is_primary from public.admin_accounts order by user_id')),
   [{user_id:owner,is_primary:true},{user_id:admin,is_primary:false}]);
 }finally{await db.close()}
});

test('owner user directory is paginated and role-sorted; all profile editing gates fail closed',async()=>{
 const db=new PGlite(),rows=async(q,args=[]) => (await db.query(q,args)).rows;
 const wrapper=await readFile(new URL('../supabase/212-platform-owner-user-directory.sql',import.meta.url),'utf8');
 const profileGateSignatures=[
  ['admin_profile_for_edit','p_username text,p_target uuid','jsonb',"'{}'::jsonb"],
  ['admin_save_profile','p_target uuid,p_expected text,p_changes jsonb','jsonb',"'{}'::jsonb"],
  ['admin_prepare_profile_avatar','p_target uuid,p_expected text','text',"'fixture.webp'"],
  ['can_upload_admin_profile_avatar','p_path text','boolean','true'],
  ['can_cleanup_admin_profile_avatar','p_path text','boolean','true'],
 ];
 try{
  await db.exec(seed+existing.slice(existing.indexOf('create table'),existing.indexOf('create or replace function public.admin_import_problems')));
  await db.exec(profileGateSignatures.map(([name,args,returns,result])=>`
   create function public.${name}(${args}) returns ${returns} language plpgsql security definer set search_path='' as $$
   begin if not public.is_admin()then raise exception 'Admin required'using errcode='42501';end if;return ${result};end;$$;
  `).join('\n'));
  await db.exec(migration);await db.exec(wrapper);
  await rows("select set_config('request.jwt.claim.sub',$1,false)",[admin]);await db.exec('set role authenticated');
  await assert.rejects(rows('select public.owner_list_users()'),{code:'42501'});
  await assert.rejects(rows('select public.admin_profile_for_edit($1,$2)',[null,target]),{code:'42501'});
  await assert.rejects(rows("select public.admin_save_profile($1,'snapshot','{}'::jsonb)",[target]),{code:'42501'});
  await db.exec('reset role');await rows("select set_config('request.jwt.claim.sub',$1,false)",[owner]);await db.exec('set role authenticated');
  const {data}= (await rows('select public.owner_list_users() as data'))[0];
  assert.deepEqual(data.users.map(x=>x.user_id),[owner,admin,target]);
  assert.deepEqual(Object.keys(data.users[0]).sort(),['full_name','is_admin','is_owner','user_id','username']);
  assert.equal(data.total,3);
  assert.equal((await rows("select public.owner_list_users('fixture_target',0) as data"))[0].data.total,1);
  assert.deepEqual((await rows("select public.owner_list_users('',50) as data"))[0].data.users,[]);
  assert.deepEqual((await rows('select public.admin_profile_for_edit($1,$2) as profile',[null,target]))[0].profile,{});
  await db.exec('reset role;set role anon');
  await assert.rejects(rows('select public.owner_list_users()'),{code:'42501'});
 }finally{await db.close()}
});
