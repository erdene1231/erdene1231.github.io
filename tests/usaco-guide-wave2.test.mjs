import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {linkSql} from '../tools/guide_link_import.mjs';
import {parseCatalog} from '../problem-store.js';
const sql=n=>fs.readFileSync('supabase/'+n,'utf8');
async function install(){
 const db=await editorialDatabase({installPriority:false});
 await db.exec(sql('proposals/036-new-problem-metadata-import.sql'));
 await db.exec(sql('038-native-inline-problem-statements.sql'));
 const p039=sql('039-native-inline-problem-editorials.sql');
 for(const sig of [
  ['CREATE FUNCTION public.validate_native_problem_editorial','$native_editorial$'],
  ['CREATE OR REPLACE FUNCTION public.validate_learning_problem','$function$'],
  ['CREATE OR REPLACE FUNCTION public.get_catalog','$function$'],
 ]){
  const a=p039.indexOf(sig[0]),b=p039.indexOf(sig[1],p039.indexOf('AS ',a)+4);
  assert.ok(a>=0&&b>a);
  await db.exec(p039.slice(a,p039.indexOf(';',b+sig[1].length)+1));
 }
 await db.exec(sql('091-native-problem-protocol-examples.sql'));
 await db.exec("insert into public.problem_sources values('USACO'),('Codeforces') on conflict do nothing; select setval('public.problem_number_seq',1064,true)");
 return db;
}
test('Guide catalog links add exactly the reviewed tasks with intact existing rows and history',async()=>{
 const data=Array.from('abcde',ch=>JSON.parse(fs.readFileSync('audit/usaco-guide-wave2/codeforces-'+ch+'.json','utf8')));
 const groups=data.map(batch=>batch.map(row=>row.body)),all=groups.flat();
 const files=Array.from('abcde',ch=>sql('173'+ch+'-usaco-guide-codeforces-links.sql'));
 assert.equal(all.length,312);
 assert.equal(new Set(all.map(b=>b.ref)).size,312);
 assert.equal(new Set(all.map(b=>b.title.toLowerCase())).size,312);
 assert.ok(data.flat().every(p=>p.guide.length&&p.guide.every(m=>m.module.startsWith('https://usaco.guide/'))));
 assert.deepEqual(groups,files.map(f=>JSON.parse(f.split('$guide_reviewed_links$')[1])));
 assert.equal(await linkSql(groups[4]),files[4]);
 await assert.rejects(linkSql([{...all[0],statement:{}}]));
 const db=await install();
 try{
  const archived={...all[0],title:'Archived legacy variant',ref:'old',sourceId:'old',url:all[0].url.replace(/\/contest\/(\d+)\/problem/,'/problemset/problem/$1')+'?lang=en',id:'old-example',number:1};
  await db.query("insert into public.problem_catalog(problem_id,number,body,revision,archived) values('old-example',1,$1,3,true)",[archived]);
  await assert.rejects(db.exec(files[0]),/Duplicate canonical, archived/);
  await db.exec('rollback');
  assert.equal((await db.query('select last_value from public.problem_number_seq')).rows[0].last_value,1064);
  const existing={...archived,id:'existing-unrelated',ref:'0/A',sourceId:'0/A',url:'https://codeforces.com/contest/0/problem/A'};
  await db.query("update public.problem_catalog set problem_id='existing-unrelated',body=$1 where problem_id='old-example'",[existing]);
  await db.query("insert into public.problem_changes(problem_id,actor_id,action,previous_body,next_body) values('existing-unrelated',null,'create',null,$1)",[existing]);
  const prior=(await db.query("select * from public.problem_catalog")).rows[0],priorHistory=(await db.query("select * from public.problem_changes")).rows[0];
  for(const f of files)await db.exec(f);
  const rows=(await db.query("select * from public.problem_catalog order by number")).rows, history=(await db.query("select * from public.problem_changes order by change_id")).rows;
  assert.deepEqual(rows[0],prior);assert.deepEqual(history[0],priorHistory);
  assert.equal(rows.length,313);assert.equal(history.length,313);
  const sourceIndex=new Map(all.map(b=>[b.ref,b]));
  for(const [i,row] of rows.slice(1).entries()){
   const {id,number,pack,...b}=row.body;
   assert.deepEqual(b,sourceIndex.get(b.ref));assert.equal(row.problem_id,id);assert.equal(row.revision,1);assert.equal(row.archived,false);
   assert.equal(history[i+1].problem_id,row.problem_id);assert.equal(history[i+1].action,'create');
   assert.deepEqual(history[i+1].next_body,row.body);
  }
  const rpc=(await db.query('select public.get_catalog() as catalog')).rows[0].catalog;
  assert.equal(parseCatalog(rpc).problems.length,312);
  await assert.rejects(db.exec(files[0]),/Duplicate canonical, archived/);await db.exec('rollback');
  assert.equal((await db.query('select last_value from public.problem_number_seq')).rows[0].last_value,1376);
 }finally{await db.close();}
});
