import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {groupHash,readGroupRoute} from '../group-links.js';

test('permalinks distinguish group, list, set and ranking, and reject malformed paths',()=>{
 const g='00000000-0000-4000-8000-000000000001',s='00000000-0000-4000-8000-000000000002';
 assert.deepEqual(readGroupRoute(groupHash(g)),{groupId:g,sets:false,setId:null,view:'tasks'});
 assert.deepEqual(readGroupRoute(groupHash(g,'sets')),{groupId:g,sets:true,setId:null,view:'tasks'});
 assert.deepEqual(readGroupRoute('#groups/erkhet-erdem-1/problemset/2026-12-11-10'),{groupId:'erkhet-erdem-1',sets:true,setId:'2026-12-11-10',view:'tasks'});
 assert.equal(groupHash(g,'tasks',s),'#groups/'+g+'/problemset/'+s);
 assert.deepEqual(readGroupRoute('#groups/'+g+'/sets/'+s+'/ranking'),readGroupRoute(groupHash(g,'ranking',s)));
 assert.deepEqual(readGroupRoute(groupHash(g,'tasks',s)),{groupId:g,sets:true,setId:s,view:'tasks'});
 assert.deepEqual(readGroupRoute(groupHash(g,'ranking',s)),{groupId:g,sets:true,setId:s,view:'ranking'});
 for(const bad of ['#groups','junk','#groups/'+g+'/sets/../','#groups/'+g+'/problemset','#groups/'+g+'/problemset/'+s+'/other','#groups/'+g+'/sets/'+s+'/extra','#groups/'+g+'/sets/../','https://example.com/#groups/'+g])assert.equal(readGroupRoute(bad),null);
});

test('join requests require owner sign-in and designated group admin decision, without revealing private content',async()=>{
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const [coach,otherCoach,member,visitor,declined,globalAdmin,g,g2,unknown]=[1,2,3,4,5,6,10,11,12].map(id);
 const db=new PGlite();
 try{
  await db.exec(`
   create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key);
   insert into auth.users values ${[coach,otherCoach,member,visitor,declined,globalAdmin].map(v=>"('"+v+"')").join(',')};
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to authenticated,anon;
   create function public.is_admin() returns boolean language sql stable as $$select auth.uid()='${globalAdmin}'::uuid$$;
   create table public.profiles(user_id uuid primary key,username text,full_name text);
   insert into public.profiles values ('${visitor}','candidate','Candidate');
   create table public.problem_catalog(problem_id text primary key,number bigint,body jsonb,archived boolean default false);
   insert into public.problem_catalog values ('one',1,'{"title":"One"}',false);
  `);
  for(const name of ['013-study-groups.sql','189-group-practice-sets.sql','195-study-group-join-requests.sql'])
    await db.exec(await readFile(new URL('../supabase/'+name,import.meta.url),'utf8'));
  await db.query("insert into public.study_groups(id,name,visibility,created_by) values($1,'Private roster','private',$2),($3,'Other group','public',$4)",[g,coach,g2,otherCoach]);
  await db.query("insert into public.study_group_members(group_id,user_id,role) values ($1,$2,'admin'),($1,$3,'member'),($4,$5,'admin')",[g,coach,member,g2,otherCoach]);
  async function as(uid,role='authenticated'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid||'']);await db.exec('set role '+role);}
  async function api(name,...args){return (await db.query('select public.study_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args)).rows[0].result;}
  const forbidden={code:'42501'};
  await as(coach);
  const sid=await api('practice_save',g,null,'Өдрийн Бодлого','2026-12-11','[{"id":"one","max_score":250}]',null);
  await as(null,'postgres');
  await db.exec(await readFile(new URL('../supabase/196-study-group-readable-links.sql',import.meta.url),'utf8'));
  assert.equal((await db.query("select study_private.readable_slug('Эрхэт Эрдэм','group') slug")).rows[0].slug,'erkhet-erdem');
  assert.equal((await db.query("select study_private.readable_slug('École 🎯','group') slug")).rows[0].slug,'ecole');
  assert.equal((await db.query("select study_private.readable_slug('🎯','group') slug")).rows[0].slug,'group');
  for(let i=0;i<11;i++)await db.query("insert into public.study_groups(name,visibility,created_by) values('Эрхэт Эрдэм','private',$1)",[coach]);
  assert.deepEqual((await db.query("select link_slug from public.study_groups where name='Эрхэт Эрдэм'")).rows.map(x=>x.link_slug),
    ['erkhet-erdem',...Array.from({length:10},(_,i)=>'erkhet-erdem-'+(i+1))]);
  await as(coach);
  assert.equal((await api('practice_list',g,0))[0].link_slug,'odriin-bodlogo');
  const dup=await api('practice_save',g,null,'Өдрийн Бодлого','2026-12-12','[{"id":"one","max_score":100}]',null);
  assert.equal((await api('practice_read',g,dup)).set.link_slug,'odriin-bodlogo-1');
  assert.deepEqual(await api('resolve_link','private-roster','odriin-bodlogo'),{group_id:g,set_id:sid});
  await api('update_group',g,'New name','','private');
  assert.deepEqual(await api('resolve_link','private-roster','odriin-bodlogo'),{group_id:g,set_id:sid});
  await as(otherCoach);
  const otherSet=await api('practice_save',g2,null,'Өдрийн Бодлого','2026-12-13','[{"id":"one","max_score":100}]',null);
  assert.equal((await api('practice_read',g2,otherSet)).set.link_slug,'odriin-bodlogo');
  await as(null,'anon');
  await assert.rejects(api('resolve_link','private-roster','odriin-bodlogo'),forbidden);
  await assert.rejects(api('join_state',g),forbidden);
  await assert.rejects(api('request_join',g),forbidden);
  await as(visitor);
  assert.equal(await api('join_state',g),'available');
  assert.deepEqual(await api('resolve_link','private-roster','odriin-bodlogo'),{group_id:g,set_id:null});
  assert.equal(await api('join_state',unknown),'unavailable');
  assert.equal(await api('request_join',unknown),'unavailable');
  await assert.rejects(api('group_detail',g),forbidden);
  await assert.rejects(api('practice_read',g,sid),forbidden);
  await assert.rejects(api('join_queue',g),forbidden);
  await assert.rejects(api('review_join',g,visitor,true),forbidden);
  assert.equal(await api('request_join',g),'pending');
  assert.equal(await api('request_join',g),'pending');
  assert.equal(await api('join_state',g),'pending');
  await assert.rejects(api('practice_read',g,sid),forbidden);
  await as(declined);
  assert.equal(await api('join_state',g),'available');
  assert.equal(await api('request_join',g),'pending');
  for(const actor of [member,otherCoach,globalAdmin]){
   await as(actor);
   await assert.rejects(api('join_queue',g),forbidden);
   await assert.rejects(api('review_join',g,visitor,true),forbidden);
  }
  await as(coach);
  assert.deepEqual((await api('join_queue',g)).map(x=>x.user_id),[visitor,declined]);
  await api('review_join',g,visitor,true);
  await api('review_join',g,declined,false);
  assert.deepEqual(await api('join_queue',g),[]);
  await assert.rejects(api('review_join',g,declined,true),{message:'GROUP_REQUEST_NOT_PENDING'});
  await as(visitor);
  assert.equal(await api('join_state',g),'member');
  assert.equal((await api('group_detail',g)).members.find(m=>m.user_id===visitor).role,'member');
  assert.equal((await api('practice_read',g,sid)).set.title,'Өдрийн Бодлого');
  await assert.rejects(api('practice_read',g2,sid),forbidden);
  await as(declined);
  assert.equal(await api('join_state',g),'declined');
  assert.equal(await api('request_join',g),'declined');
  await assert.rejects(api('practice_read',g,sid),forbidden);
 }finally{await db.close();}
});
