import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {dualReaderDatabase,fixtureActor} from './tutorial-dual-reader-database.mjs';
import {dualReaderHash,dualReaderLessonBatch,losslessLessonBatch} from '../tools/tutorial-jsonb-lossless-batch.mjs';
import {prepareLosslessLessonPlan} from '../tools/tutorial-jsonb-reconciliation.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {planGraphHeight} from '../graph-height.js';

const id='synthetic-raw-pg-batch',revision=7;
const mn=['sections',0,'blocks',1],en=['translations','en','sections',0,'blocks',0];
const graph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:21.25,y:31.75}],edges:[],artboard:{width:500,height:300}};
const table={type:'table',headers:['Formula'],rows:[['$x^2$']]};
const untouched={...graph,nodes:[{id:'u',label:'$u$',x:12.375,y:28.5}]};
const fixture={id,title:'Синтетик хүснэгт',summary:'Unique untouched prose marker',category:'Test',levelKey:'beginner',level:'Анхан шат',order:5,
 related:[],prerequisiteIds:[],sections:[{title:'MN',blocks:[untouched,graph]}],
 translations:{en:{title:'Synthetic table',summary:'Fixture',sections:[{title:'EN',blocks:[table]}]}}};
const raw=JSON.stringify(fixture).replace('"y":28.5','"y":28.5000')
 .replace('"x":12.375','"x":12.375000000000000000123456789')
 .replace('"x":21.25','"x":21.25000000000000000000000123');
const position=(path,before,after)=>({path,before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after)});

test('raw JSONB apply and inverse preserve unchanged decimal scale/precision, signed blocks, overlays, and history',async()=>{
 const db=await dualReaderDatabase({actors:[fixtureActor]});
 const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.v;
 const fail=async(sql,pattern)=>{await assert.rejects(db.exec(sql),pattern);await db.exec('rollback');};
 const current=()=>one('select body::text v from public.tutorial_catalog where id=$1',[id]);
 const mappings=async()=>(await db.query('select path,source_block::text source,canonical_block::text canonical,source_revision from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id])).rows;
 const history=async()=>(await db.query('select revision,previous_body::text previous,new_body::text next from public.tutorial_changes where tutorial_id=$1 order by revision',[id])).rows;
 try{
  const reviewed={id,revision,positions:[position(mn,graph,planGraphHeight(graph).document),position(en,table,asSemanticTable(table))]};
  const p=await prepareLosslessLessonPlan(db,raw,reviewed);
  assert.match(p.beforeBodyText,/12\.375000000000000000123456789/);
  assert.match(p.afterBodyText,/12\.375000000000000000123456789/);
  assert.match(p.positions[0].canonicalPgText,/21\.25000000000000000000000123/);
  const normalized=text=>one("select encode(sha256(convert_to($1::jsonb::text,'UTF8')),'hex') v",[JSON.stringify(JSON.parse(text))]);
  assert.notEqual(await normalized(p.beforeBodyText),p.beforePgSha256);
  assert.notEqual(await normalized(p.afterBodyText),p.afterPgSha256);
  const apply=losslessLessonBatch(p,'apply'),undo=losslessLessonBatch(p,'rollback');
  assert(!apply.includes(fixture.summary));assert(!undo.includes(fixture.summary));
  for(const direction of ['apply','rollback']){
   assert.throws(()=>dualReaderLessonBatch(p,direction),/Raw PostgreSQL plans require/);
   assert.throws(()=>losslessLessonBatch({...p,id:'unapproved-raw-lesson'},direction),/FRESH_RAW_OWNER_RECEIPT_REQUIRED/);
  }
  assert.throws(()=>losslessLessonBatch({...p,afterPgSha256:'0'.repeat(64)},'apply'),/Raw PostgreSQL digest differs/);
  assert.throws(()=>losslessLessonBatch({...p,positions:p.positions.map((v,i)=>i===0?{...v,path:['sections',0,'blocks',0]}:v)},'apply'),/source position differs/);
  const short={...graph,artboard:{width:800,height:250}};
  assert.throws(()=>losslessLessonBatch({...p,positions:[position(mn,short,planGraphHeight(short).document)]},'apply'),/PADDED_TUTORIAL_READER_CONVERSION_HELD/);
  await db.query('insert into public.tutorial_catalog(id,body,revision,published) values($1,$2::jsonb,$3,true)',[id,raw,revision]);
  // Equal jsonb values with different numeric scales must fail the exact whole-body guard.
  await db.query("update public.tutorial_catalog set body=jsonb_set(body,'{sections,0,blocks,0,nodes,0,y}','28.5'::jsonb) where id=$1",[id]);
  await fail(apply,/revision differs/);assert.deepEqual(await mappings(),[]);assert.deepEqual(await history(),[]);
  await db.query('update public.tutorial_catalog set body=$2::jsonb where id=$1',[id,raw]);
  await db.query('insert into public.tutorial_drafts(tutorial_id,editor_id,body,base_revision,revision) values($1,$2,$3::jsonb,$4,1)',[id,fixtureActor,raw,revision]);
  await fail(apply,/active draft/);assert.equal(await current(),p.beforeBodyText);
  await db.query('delete from public.tutorial_drafts where tutorial_id=$1',[id]);
  // Even a syntactically valid plan with a self-consistent raw hash must
  // reproduce the target from exactly these replacements in PostgreSQL.
  const afterDifferentScale=p.afterBodyText.replace('28.5000','28.50');
  assert.notEqual(afterDifferentScale,p.afterBodyText);
  const wrongTarget={...p,afterBodyText:afterDifferentScale,afterPgSha256:createHash('sha256').update(afterDifferentScale).digest('hex')};
  await fail(losslessLessonBatch(wrongTarget,'apply'),/Assembled full lesson target differs/);
  assert.equal(await current(),p.beforeBodyText);assert.deepEqual(await mappings(),[]);
  await db.exec(apply);
  assert.equal(await current(),p.afterBodyText);
  const stored=await mappings();assert.equal(stored.length,p.positions.length);
  for(const v of p.positions){
   const actual=stored.find(row=>row.path.join('/')===v.path.join('/'));
   assert.deepEqual(actual,{path:v.path.map(String),source:v.sourcePgText,canonical:v.canonicalPgText,source_revision:revision});
  }
  for(const [headers,expected] of [[{},p.beforeBodyText],[{'x-erdene-tutorial-reader':'canonical-v1'},p.afterBodyText]]){
   await db.exec('begin read only;set local role anon');
   await db.query("select set_config('request.headers',$1,true)",[JSON.stringify(headers)]);
   assert.equal(await one("select (public.get_published_tutorial($1)->'body')::text v",[id]),expected);
   assert.equal(await one("select (r->'body')::text v from jsonb_array_elements(public.get_tutorials()) r where r#>>'{body,id}'=$1",[id]),expected);
   await db.exec('commit');
  }
  await fail(apply,/revision differs/);
  // Deliberately change only numeric precision in a synthetic overlay.
  // PostgreSQL jsonb equality alone would accept this stale inverse source.
  const target=p.positions[0],path=mn.map(String);
  await db.query("update study_private.tutorial_reader_legacy_blocks set source_block=jsonb_set(source_block,'{artboard,width}','500.0'::jsonb) where tutorial_id=$1 and path=$2::text[]",[id,path]);
  await fail(undo,/legacy overlay mapping differs/);assert.equal(await current(),p.afterBodyText);assert.equal((await history()).length,1);
  await db.query('update study_private.tutorial_reader_legacy_blocks set source_block=$3::jsonb where tutorial_id=$1 and path=$2::text[]',[id,path,target.sourcePgText]);
  await db.exec(undo);
  assert.equal(await current(),p.beforeBodyText);assert.deepEqual(await mappings(),[]);
  assert.deepEqual(await history(),[{revision:8,previous:p.beforeBodyText,next:p.afterBodyText},{revision:9,previous:p.afterBodyText,next:p.beforeBodyText}]);
  await fail(undo,/revision differs/);
 }finally{await db.close();}
});
