// Optional full historical-public fixture audit. Never run against a remote DB.
// TUTORIAL_PUBLIC_SNAPSHOT=/tmp/public.json node tests/tutorial-dual-reader-public-audit.mjs
// Optional PUBLIC_DUAL_READER_BROWSER_FIXTURE=/tmp/fixture.json exports only the
// already-published local snapshot and isolated reader responses for browser QA.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {validateTutorial} from '../tutorial-model.js';
import {compactNativeLessonGrid} from '../tutorial-native-grid.js';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {graphIndependentReadingSize} from '../graph-format.js';
import {dualReaderDatabase} from './tutorial-dual-reader-database.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const file=p=>fs.readFileSync(path.join(root,p));
const sha=v=>createHash('sha256').update(v).digest('hex');
const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?
 Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
const digest=v=>sha(JSON.stringify(sorted(v)));
const get=(body,path)=>path.reduce((v,k)=>v[k],body);
const key=(id,path)=>id+'|'+JSON.stringify(path);
const protectedIds=new Set(['sorting','segment-tree','complexity','binary-search','monotonic-stack']);
const legacyRef='a91afab06861d21787b32ef66a10dfbb058d50e8';
const stamp='2026-12-01T00:00:00+00:00',editedStamp='2026-12-02T00:00:00+00:00';
const marker=' [local unrelated metadata audit]';

function set(body,{path,before,after},reverse=false){
 assert.deepEqual(get(body,path),reverse?after:before);
 get(body,path.slice(0,-1))[path.at(-1)]=structuredClone(reverse?before:after);
}
function oldAssets(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'erdene-old-reader-'));
 const names=execFileSync('git',['ls-tree','--name-only',legacyRef],{cwd:root,encoding:'utf8'})
   .trim().split('\n').filter(s=>s.endsWith('.js')||s==='package.json');
 const archive=execFileSync('git',['archive',legacyRef,'--',...names],{cwd:root,maxBuffer:67108864});
 execFileSync('tar',['-xf','-','-C',dir],{input:archive});
 return {dir,load:name=>import(pathToFileURL(path.join(dir,name)))};
}

function prepare(raw){
 const metadata=JSON.parse(file('audit/tutorial-reader-compatibility/inventory.json'));
 assert.equal(sha(raw),metadata.snapshot.sourceSha256);
 const source=JSON.parse(raw),rows=new Map(source.map(r=>[r.body.id,r]));
 assert.equal(rows.size,76);
 const deferred=new Map(metadata.positions.filter(p=>p.status==='deferred').map(p=>[key(p.id,p.path),p]));
 const groups=new Map(),seen=new Set();
 for(const [kind,name] of [['semantic','public'],['artboard','artboard']]){
  const bytes=file('audit/tutorial-visual-inventory/'+name+'-review.json.gz');
  assert.equal(sha(bytes),name==='public'?metadata.snapshot.publicVisualReviewGzipSha256:metadata.snapshot.artboardReviewGzipSha256);
  for(const plan of JSON.parse(gunzipSync(bytes)).plans){
   const row=rows.get(plan.id);
   assert.equal(row.revision,plan.revision);assert.equal(digest(row.body),plan.beforeSha256);
   const individual=structuredClone(row.body);
   for(const pos of plan.positions){
    assert.equal(digest(pos.before),pos.beforeSha256);assert.equal(digest(pos.after),pos.afterSha256);
    set(individual,pos);
    const id=key(plan.id,pos.path),expected=deferred.get(id);
    if(!expected)continue;
    assert(!seen.has(id)&&!protectedIds.has(plan.id));seen.add(id);
    assert.equal(expected.beforeSha256,pos.beforeSha256);assert.equal(expected.afterSha256,pos.afterSha256);
    const group=groups.get(plan.id)??{id:plan.id,revision:plan.revision,before:row.body,positions:[]};
    assert.equal(group.revision,plan.revision);
    group.positions.push({...pos,kind,artboardKind:kind==='artboard'?pos.kind:null});
    groups.set(plan.id,group);
   }
   assert.equal(digest(individual),plan.afterSha256);
  }
 }
 assert.equal(seen.size,deferred.size);assert.equal(seen.size,404);assert.equal(groups.size,66);
 const cohort=JSON.parse(gunzipSync(file('audit/tutorial-dual-reader/dual-reader-review.json.gz')));
 assert.equal(cohort.snapshotSha256,sha(raw));assert.equal(cohort.plans.length,groups.size);
 for(const plan of cohort.plans){
  const g=groups.get(plan.id);
  assert.equal(g.revision,plan.revision);assert.equal(digest(g.before),plan.beforeSha256);
  assert.deepEqual(new Set(g.positions.map(p=>key(g.id,p.path))),
   new Set(plan.positions.map(p=>key(g.id,p.path))));
  for(const p of plan.positions){
   const independent=g.positions.find(q=>isDeepStrictEqual(q.path,p.path));
   assert.deepEqual(independent.before,p.before);assert.deepEqual(independent.after,p.after);
  }
  g.after=structuredClone(g.before);
  for(const p of g.positions)set(g.after,p);
  assert.equal(digest(g.after),plan.afterSha256);
 }
 return {source,rows,groups,cohort};
}

function project(g,body=g.after){
 const result=structuredClone(body);
 for(const p of g.positions)if(isDeepStrictEqual(get(result,p.path),p.after))set(result,p,true);
 return result;
}
function edited(body){
 const value=structuredClone(body);
 value.summary=(value.summary??'')+marker;
 if(value.translations?.en)value.translations.en.summary=(value.translations.en.summary??'')+marker;
 return value;
}
function referenceKeys(rows){
 const result=new Set();
 const walk=v=>{if(!v||typeof v!=='object')return;
  if(/^\d+$/.test(String(v.problemKey??'')))result.add(String(v.problemKey));
  if(Array.isArray(v.learningRelations?.practice))for(const item of v.learningRelations.practice)result.add(String(item.key));
  for(const x of Object.values(v))walk(x);
 };
 for(const r of rows)walk(r.body);
 return [...result];
}

// This replaces only the historical synthetic catalog in a newly allocated
// PGlite instance. Seed all related lesson IDs first so the actual validator
// can check references; re-enable triggers BEFORE validating or applying.
async function seed(db,source){
 await db.exec('alter table public.tutorial_catalog disable trigger user');
 try{
  await db.exec('delete from public.tutorial_catalog');
  for(const r of source)await db.query(
   'insert into public.tutorial_catalog(id,body,revision,published,updated_at) values($1,$2,$3,true,$4)',
   [r.body.id,r.body,r.revision,stamp]);
 }finally{await db.exec('alter table public.tutorial_catalog enable trigger user');}
 let i=0;
 for(const k of referenceKeys(source)){
  const exists=(await db.query(`select exists(select 1 from public.problem_catalog where not archived and
    (number::text=$1 or coalesce('cses|'||(regexp_match(body->>'url','^https://cses[.]fi/problemset/task/([0-9]+)/?([?#].*)?$'))[1],lower(btrim(body->>'source'))||'|'||lower(btrim(body->>'ref')))= $1)) ok`,[k])).rows[0].ok;
  if(exists)continue;
  const numeric=/^\d+$/.test(k),[source,ref]=numeric?['fixture',k]:k.split('|');
  assert(source&&ref,'Invalid public practice key');
  // Unknown task bodies are synthetic references, never actual learner data.
  await db.query('insert into public.problem_catalog(problem_id,number,body,archived) values($1,$2,$3,false)',
   ['dual-reader-public-qa-'+(++i),numeric?k:2147480000+i,{source,ref}]);
 }
 for(const r of source)await db.query('select public.validate_tutorial_publication($1,$2)',[r.body.id,r.body]);
 return i;
}
async function role(db,canonical){
 await db.exec('reset role');
 await db.query("select set_config('request.jwt.claim.sub','',false),set_config('request.headers',$1,false)",
  [canonical?'{"x-erdene-tutorial-reader":"canonical-v1"}':'{}']);
 await db.exec('set role anon');
}
const resultMap=(rows)=>new Map(rows.map(r=>[r.body.id,r]));
async function all(db,canonical){
 await role(db,canonical);
 return (await db.query('select public.get_tutorials() rows')).rows[0].rows;
}
async function checkReads(db,source,groups,{afterEdit=false}={}){
 const a=await all(db,false),legacy=resultMap(a),b=await all(db,true),canonical=resultMap(b);
 assert.equal(legacy.size,source.length);assert.equal(canonical.size,source.length);
 for(const r of source){
  const g=groups.get(r.body.id),expectedRevision=r.revision+(g?(afterEdit?2:1):0);
  assert.equal(legacy.get(r.body.id).revision,expectedRevision);
  assert.equal(canonical.get(r.body.id).revision,expectedRevision);
  assert.deepEqual(legacy.get(r.body.id).body,g&&afterEdit?edited(r.body):r.body);
  assert.deepEqual(canonical.get(r.body.id).body,g?(afterEdit?edited(g.after):g.after):r.body);
 }
 for(const version of [false,true]){
  await role(db,version);
  for(const g of groups.values()){
   const r=(await db.query('select public.get_published_tutorial($1) row',[g.id])).rows[0].row;
   const expected=(version?canonical:legacy).get(g.id);
   assert.equal(r.revision,expected.revision);assert.deepEqual(r.body,expected.body);
   assert.equal(Date.parse(r.updatedAt),Date.parse(afterEdit?editedStamp:stamp));
  }
 }
 return {legacy:a,canonical:b};
}

async function main(){
 const raw=fs.readFileSync(process.env.TUTORIAL_PUBLIC_SNAPSHOT);
 const {source,groups,cohort}=prepare(raw);
 const old=oldAssets();
 const counts={semantic:0,artboard:0,exact:0,padded:0};
 let oldCanonicalRejects=0,legacyProjections=0,unrelated=0,readingEstimateComparisons=0;
 try{
  const [model,grid,format]=await Promise.all([old.load('tutorial-model.js'),old.load('tutorial-native-grid.js'),old.load('graph-format.js')]);
  const minutes=size=>Math.max(10,Math.round(size/1500));
  for(const r of source){model.validateTutorial(r.body);validateTutorial(r.body);}
  for(const g of groups.values()){
   validateTutorial(g.after);
   try{model.validateTutorial(g.after);}catch{oldCanonicalRejects++;}
   assert.deepEqual(project(g),g.before);model.validateTutorial(project(g));legacyProjections++;
   assert.deepEqual(project(g,edited(g.after)),edited(g.before));unrelated++;
   for(const language of ['mn','en']){
    const sections=body=>language==='mn'?body.sections:body.translations?.en?.sections??[];
    assert.equal(minutes(graphIndependentReadingSize(sections(g.after))),
      minutes(format.graphIndependentReadingSize(sections(g.before))),g.id+' '+language+' reading estimate');
    readingEstimateComparisons++;
   }
   for(const p of g.positions){
    counts[p.kind]++;assert(needsGraphWriter(p.after));
    if(p.kind==='semantic'){
     assert.deepEqual(compactNativeLessonGrid(p.after),p.before);
     assert.equal(grid.compactNativeLessonGrid(p.after),null);
    }else counts[p.artboardKind]++;
   }
  }
 }finally{fs.rmSync(old.dir,{recursive:true,force:true});}
 assert.deepEqual(counts,{semantic:376,artboard:28,exact:14,padded:14});
 assert.equal(oldCanonicalRejects,6);
 assert.equal(readingEstimateComparisons,132);
 console.error('PASS source/combined/current/legacy/unrelated model checks;',groups.size,'lessons, 404 positions');

 const db=await dualReaderDatabase();
 try{
  const syntheticReferenceCount=await seed(db,source);
  const {rows:initial}=(await db.query('select id,body,revision from public.tutorial_catalog'));
  assert.equal(initial.length,76);
  for(const g of groups.values()){
   await db.exec('reset role; begin');
   try{
    for(const p of g.positions)await db.query(
     'insert into study_private.tutorial_reader_legacy_blocks(tutorial_id,path,source_block,canonical_block,source_revision) values($1,$2,$3,$4,$5)',
     [g.id,p.path.map(String),p.before,p.after,g.revision]);
    const result=await db.query('update public.tutorial_catalog set body=$1,revision=revision+1,updated_at=$2 where id=$3 and revision=$4 and body=$5 returning revision',
     [g.after,stamp,g.id,g.revision,g.before]);
    assert.equal(result.rows[0].revision,g.revision+1);
    await db.exec('commit');
   }catch(e){await db.exec('rollback');throw e;}
  }
  const first=await checkReads(db,source,groups);
  console.error('PASS actual SQL dual reader after all 404 registrations and 66 guarded publications');
  await db.exec('reset role');
  for(const g of groups.values())await db.query('update public.tutorial_catalog set body=$1,revision=revision+1,updated_at=$2 where id=$3 and revision=$4',
   [edited(g.after),editedStamp,g.id,g.revision+1]);
  const second=await checkReads(db,source,groups,{afterEdit:true});
  assert.equal(second.legacy.length,76);
  await db.exec('reset role');
  assert.equal(+(await db.query('select count(*) n from study_private.tutorial_reader_legacy_blocks')).rows[0].n,404);
  if(process.env.PUBLIC_DUAL_READER_BROWSER_FIXTURE)fs.writeFileSync(process.env.PUBLIC_DUAL_READER_BROWSER_FIXTURE,JSON.stringify({source,legacy:first.legacy,canonical:first.canonical}));
  console.log(JSON.stringify({
   status:'PASS',scope:'isolated PGlite and archived v150 reader model; historical public snapshot only',
   snapshotSha256:sha(raw),sourceReaderRef:legacyRef,sourceLessons:source.length,convertedLessons:groups.size,
   counts,oldDirectCanonicalLessonRejections:oldCanonicalRejects,
   exactLegacyProjectedBodies:legacyProjections,unrelatedMetadataProjectionMatches:unrelated,
   readingEstimateComparisons,readingEstimateMismatches:0,
   actualSqlCatalogReads:4,actualSqlIndividualReaderResponses:groups.size*4,
   exactCurrentRevisionsAndMetadata:true,syntheticReferenceCount,
   cohortPlanCount:cohort.plans.length,registeredMappings:404,
   protectedCandidateCount:0,activeDraftStatus:'not queried; fixture only'
  },null,2));
 }finally{await db.close();}
}

try{await main()}catch(e){console.error(e.message);process.exitCode=1;}
