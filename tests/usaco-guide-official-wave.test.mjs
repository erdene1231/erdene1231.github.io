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
test('official USACO contest links match the reviewed IDs and preserve earlier catalog entries',async()=>{
 const folder='audit/usaco-guide-official-wave/';
 const names=fs.readdirSync(folder).filter(p=>p.endsWith('.json')&&/^usaco-[a-z]\.json$/.test(p)).sort();
 const groups=names.map(n=>JSON.parse(fs.readFileSync(folder+n)));
 const all=groups.flat();const nums=new Set(all.map(e=>e.body.ref));
 assert.equal(all.length,268);assert.equal(nums.size,all.length);
 const countByDivision={};
 for(const {body:b,guide,official} of all){
  assert.equal(b.ratingKind,'estimated');assert.equal(b.source,'USACO');assert.equal(b.sourceId,b.ref);
  assert.equal(b.title,'USACO '+[official.year,official.round,official.division].join(' ')+' — '+official.title);
  assert.equal(b.url,'https://usaco.org/index.php?page=viewproblem2&cpid='+b.ref);
  assert.match(official.archive,/^https:\/\/usaco\.org\/index.php\?page=(?:[a-z\d]+results|viewproblem2&cpid=\d+)$/);
  assert.equal(b.ratingSource,guide[0].module);assert.ok(guide.every(v=>v.module.startsWith('https://usaco.guide/')));
  assert.ok(b.tags.includes('usaco guide'));countByDivision[official.division]=(countByDivision[official.division]||0)+1;
 }
 assert.equal(Object.keys(countByDivision).length,4);
 const files=names.map(n=>sql('174'+n[6]+'-usaco-guide-official-links.sql'));
 assert.deepEqual(files.map(q=>JSON.parse(q.split('$guide_reviewed_links$')[1])),groups.map(g=>g.map(x=>x.body)));
 assert.equal(await linkSql(groups[0].map(x=>x.body)),files[0]);
 const db=await install();
 try{
  const key=all[0].body.ref,legacy={...all[0].body,ref:'legacy',sourceId:'legacy',url:'https://www.usaco.org/index.php?cpid='+key+'&page=viewproblem2',id:'prior',number:1};
  await db.query("insert into public.problem_catalog(problem_id,number,body,revision,archived) values('prior',1,$1,2,true)",[legacy]);
  await assert.rejects(db.exec(files[0]),/Duplicate canonical, archived/);await db.exec('rollback');
  assert.equal((await db.query('select last_value from public.problem_number_seq')).rows[0].last_value,1064);
  const old={...legacy,ref:'placeholder',sourceId:'placeholder',url:'https://usaco.org/index.php?page=viewproblem2&cpid=0'};
  await db.query("update public.problem_catalog set body=$1 where problem_id='prior'",[old]);
  const before=(await db.query("select * from public.problem_catalog where problem_id='prior'")).rows[0];
  for(const f of files)await db.exec(f);
  const catalog=parseCatalog((await db.query('select public.get_catalog() as catalog')).rows[0].catalog);
  assert.equal(catalog.problems.length,all.length);assert.equal(catalog.knownIds.length,all.length+1);
  assert.deepEqual((await db.query("select * from public.problem_catalog where problem_id='prior'")).rows[0],before);
  const history=(await db.query("select problem_id,action,previous_body,next_body from public.problem_changes order by change_id")).rows;
  assert.equal(history.length,all.length);
  for(const [i,{body}] of all.entries()){
   const row=catalog.problems[i],{id,number,pack,revision,hasStatement,hasEditorial,...meta}=row;
   assert.deepEqual(meta,body);assert.equal(revision,1);assert.equal(hasStatement,false);assert.equal(hasEditorial,false);
   assert.equal(history[i].problem_id,id);assert.equal(history[i].action,'create');assert.equal(history[i].previous_body,null);
   assert.deepEqual(history[i].next_body,{...body,id,number,pack});
  }
 }finally{await db.close();}
});
