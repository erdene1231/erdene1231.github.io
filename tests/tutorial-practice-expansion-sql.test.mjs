import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
import {buildPracticeExpansion} from '../tools/tutorial_practice_expansion_job.mjs';
const task=(key,priority=false)=>({key,priority,stage:priority?'Standard':'Application',reason:priority?'Core task retained.':''});
test('tutorial practice patch preserves old lesson fields, existing required practice and private drafts; conflict refuses whole patch',async()=>{
 const {db}=await foundationDatabase();
 try{
  const current=fs.readFileSync('supabase/029-numeric-problem-references.sql','utf8');
  const a=current.indexOf('CREATE OR REPLACE FUNCTION public.validate_tutorial_publication');
  const b=current.indexOf('$function$',current.indexOf('AS ',a)+4);
  assert.ok(a>=0&&b>a);
  const installed=current.slice(a,current.indexOf(';',b+'$function$'.length)+1)
   .replace('not between 1 and 30','not between 0 and 30').replace('Expected 1-30 practice','Expected 0-30 practice')
   .replace("  if not exists(select 1 from jsonb_array_elements(rel->'practice') x where x->'priority'='true'::jsonb) then raise exception 'Select at least one priority task.' using errcode='22023';end if;\n",'')
   .replace("public.tutorial_require_text(row_value->'reason'", "public.tutorial_optional_text(row_value->'reason'")
   .replace("public.tutorial_require_text(row_value->'description'", "public.tutorial_optional_text(row_value->'description'");
  await db.exec(installed);
  const authority=(await db.query("select md5(pg_get_functiondef('public.validate_tutorial_publication(text,jsonb)'::regprocedure)) as seal")).rows[0].seal;
  assert.equal(authority,'75ad9bcd99bfdb63a0fb533b5e9468f7');
  await db.exec(`alter trigger publication_check on tutorial_catalog rename to tutorial_publication_check;
   alter trigger media_check on tutorial_catalog rename to tutorial_media_check;
   alter trigger published_refs on tutorial_catalog rename to tutorial_media_catalog_refs;
   alter trigger history_refs on tutorial_changes rename to tutorial_media_history_refs;
   create function public.test_tutorial_deleted_guard() returns trigger language plpgsql as $$begin return new;end$$;
   create trigger tutorial_deleted_catalog_guard before insert or update on tutorial_catalog for each row execute function public.test_tutorial_deleted_guard();`);
  const lesson={id:'practice-test',title:'Practice test',levelKey:'beginner',order:1,sections:[],
    learningRelations:{variants:[],next:null,practice:[task('1',true)]}};
  await db.query("insert into problem_catalog(problem_id,number,body) values('task-1',1,$1),('task-2',2,$2)",[{source:'CSES',ref:'1'},{source:'USACO',ref:'222'}]);
  await db.query("insert into tutorial_catalog(id,body,revision,published) values('practice-test',$1,8,true)",[lesson]);
  const hash=(await db.query("select md5(body::text) hash from tutorial_catalog where id='practice-test'")).rows[0].hash;
  const plan=[{id:'practice-test',revision:8,hash,native:true,base:lesson.learningRelations,add:[task('usaco|222')]}];
  const sql=await buildPracticeExpansion(plan);
  const bad=structuredClone(plan);bad[0].add[0].priority=true;await assert.rejects(buildPracticeExpansion(bad),/supplemental/);
  await db.exec("insert into tutorial_drafts(tutorial_id,editor_id,body) values('practice-test','00000000-0000-0000-0000-000000000001','{}')");
  await assert.rejects(db.exec(sql),/Tutorial row\/draft drift/);await db.exec('rollback');
  assert.equal((await db.query("select revision from tutorial_catalog where id='practice-test'")).rows[0].revision,8);
  await db.exec("delete from tutorial_drafts where tutorial_id='practice-test'");
  await db.exec(sql);
  const output=(await db.query("select revision,body from tutorial_catalog where id='practice-test'")).rows[0];
  const expected={...lesson,learningRelations:{...lesson.learningRelations,practice:[...lesson.learningRelations.practice,...plan[0].add]}};
  assert.deepEqual(output,{revision:9,body:expected});
  const edits=(await db.query("select previous_body,new_body,actor_id,revision from tutorial_changes where tutorial_id='practice-test'")).rows;
  assert.deepEqual(edits,[{previous_body:lesson,new_body:expected,actor_id:null,revision:9}]);
  await assert.rejects(db.exec(sql),/Tutorial row\/draft drift/);await db.exec('rollback');
 }finally{await db.close();}
});
