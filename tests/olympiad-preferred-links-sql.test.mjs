import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const src=read('supabase/046-olympiad-preferred-problem-links.sql');
const targets=JSON.parse(read('audit/olympiad-url-refresh/targets.json'));
const literal=/\$verified\$([^\n]+)\$verified\$::jsonb/;
test('reviewed manifest and SQL have exactly the same valid individual IOI/APIO links',()=>{
 assert.deepEqual(JSON.parse(src.match(literal)[1]),targets);
 assert.equal(targets.length,15);
 assert.equal(targets.filter(t=>t.source==='IOI').length,8);
 assert.equal(new Set(targets.map(t=>t.next_url)).size,15);
 assert.equal(new Set(targets.map(t=>t.id)).size,15);
 for(const row of targets){
  assert.match(row.body_md5,/^[a-f0-9]{32}$/);
  assert.match(row.next_url,new RegExp('^https://oj[.]uz/problem/view/'+row.source+'[a-zA-Z0-9_]+$'));
 }
});
test('atomic URL-only update preserves all other fields, history and unrelated rows; drift and replay fail',async()=>{
 const db=new PGlite();
 const rows=async(query,args=[]) => (await db.query(query,args)).rows;
 try{
  await db.exec(`create schema auth;
  create function auth.uid() returns uuid language sql as $$select null::uuid$$;
  create table public.problem_catalog (problem_id text primary key,number bigint,body jsonb,revision int,archived bool default false,updated_at timestamptz default now(),keep text default 'sentinel');
  create table public.problem_changes (problem_id text,actor_id uuid,action text,previous_body jsonb,next_body jsonb);
  create function public.valid_task_url(u text) returns bool language sql as $$select u like 'https://%'$$;
  create function public.validate_learning_problem(p jsonb) returns void language sql as $$select null::void$$;`);
  const fixture=[];
  for(const t of targets){
   const body={source:t.source,title:t.title,ref:t.ref,url:t.url,editorial:{blocks:[{type:'math',tex:'$x$'}]},priority:'high'};
   const [{h}]=await rows('insert into problem_catalog(problem_id,number,body,revision) values($1,$2,$3,$4) returning md5(body::text) h',[t.id,t.number,body,t.revision]);
   fixture.push({...t,body_md5:h});
  }
  await db.exec("insert into problem_catalog(problem_id,number,body,revision) values('other',42,'{}',9)");
  const before=await rows('select * from problem_catalog order by problem_id');
  const testSQL=version=>src.replace(literal,()=>'$verified$'+JSON.stringify(version)+'$verified$::jsonb');
  const altered=fixture.map((t,i)=>i===14?{...t,revision:t.revision+1}:t);
  await assert.rejects(db.exec(testSQL(altered)),/target baseline differs/);await db.exec('rollback');
  assert.deepEqual(await rows('select * from problem_catalog order by problem_id'),before);
  assert.deepEqual(await rows('select * from problem_changes'),[]);
  await db.exec(testSQL(fixture));
  for(const row of await rows('select * from problem_catalog order by problem_id')){
   const old=before.find(t=>t.problem_id===row.problem_id),patch=fixture.find(t=>t.id===row.problem_id);
   if(!patch){assert.deepEqual(row,old);continue;}
   assert.deepEqual({...row,updated_at:old.updated_at},{...old,revision:old.revision+1,body:{...old.body,url:patch.next_url}});
  }
  const history=await rows('select * from problem_changes');
  assert.equal(history.length,15);
  for(const h of history){
   assert.deepEqual(h.next_body,{...h.previous_body,url:fixture.find(t=>t.id===h.problem_id).next_url});
   assert.equal(h.action,'edit');assert.equal(h.actor_id,null);
  }
  await assert.rejects(db.exec(testSQL(fixture)),/target baseline differs/);await db.exec('rollback');
  assert.equal((await rows('select * from problem_changes')).length,15);
 }finally{await db.close();}
});
