// Local-only PostgREST-shaped HTTP bridge for the browser integration test.
// Public projection requests execute the installed SQL RPCs under anon, with
// actual HTTP request.headers in a transaction-local GUC. No Supabase calls.
import http from 'node:http';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {dualReaderBaselineDatabase,fixtureActor,dualSql} from '../tutorial-dual-reader-database.mjs';
import {dualReaderProposalSql} from '../../tools/build-tutorial-dual-reader-v154.mjs';
import {asSemanticTable} from '../../tutorial-graph-studio.js';
import {planGraphHeight} from '../../graph-height.js';
import {validateTutorial} from '../../tutorial-model.js';
import {dualReaderHash,dualReaderLessonBatch} from '../../tools/tutorial-dual-reader-batch.mjs';
import {pgBodyHash} from '../../tools/tutorial-visual-batch.mjs';

const id='synthetic-dual-reader-browser-fixture',control='synthetic-dual-reader-ordinary-fixture',unpublished='synthetic-dual-reader-unpublished-fixture';
const revision=7,token=randomUUID(),headerKey='x-erdene-tutorial-reader';
const cloned=x=>structuredClone(x);
const groupsMode=process.env.DUAL_READER_GROUPS_FIXTURE==='1';
const groupId='00000000-0000-0000-0000-000000000003',otherActor='00000000-0000-0000-0000-000000000098';
const groupToken='synthetic-local-groups-fixture-only',groupDate='2026-10-31';
const groupActor=headers=>groupsMode&&headers.authorization==='Bearer '+groupToken?fixtureActor:null;
const groupReport={user_id:fixtureActor,full_name:'Synthetic report owner',report_date:groupDate,can_edit:true,is_member:true,
 has_report:true,solved_problems:'Manual problem',problem_count:9,difficulty:'Keep difficulty',topics:'  Manual topic  \n',notes:'Keep notes',revision:4};
const table=lang=>({type:'table',headers:lang==='en'?['State','Value']:['Төлөв','Утга'],rows:[['shared','shared'],[lang==='en'?'Second':'Хоёр','22']],
 gridPresentation:{merges:[{row:0,col:0,rowSpan:1,colSpan:2}],colors:[{row:1,col:1,color:'#247744'}]}});
const graph=(height,lang)=>({type:'diagram',kind:'graph',artboard:{width:800,height},
 nodes:[{id:'a',label:lang==='en'?'Start':'Эхлэл',x:21,y:26,color:'#2468a1',textColor:'#ffffff'},
   {id:'b',label:lang==='en'?'End':'Төгсгөл',x:74,y:66}],edges:[['a','b']],edgeStyles:[{direction:'forward',label:height===480?'6':'100.5',color:'#984616'}]});
const sections=lang=>[{title:lang==='en'?'Reference visuals':'Лавлах дүрслэл',blocks:[
 {type:'p',text:lang==='en'?'EN-UNCHANGED-BEFORE':'MN-UNCHANGED-BEFORE'},table(lang),graph(480,lang),graph(804,lang),
 {type:'p',text:lang==='en'?'EN-UNCHANGED-AFTER':'MN-UNCHANGED-AFTER'}]}];
const original={id,title:'Synthetic dual reader · MN',summary:'MN public summary',category:'Test',level:'Анхан шат',levelKey:'beginner',order:1,
 related:[control],prerequisiteIds:[],aliases:'dual fixture',sections:sections('mn'),
 translations:{en:{title:'Synthetic dual reader · EN',summary:'EN public summary',sections:sections('en')}}};
const plain=(name,order)=>({...original,id:name,title:'Ordinary fixture '+name,summary:'Ordinary public control',order,related:[],
 sections:[{title:'Ordinary',blocks:[{type:'p',text:'Ordinary unchanged body'}]}],translations:{en:{title:'Ordinary fixture '+name,summary:'Ordinary public control',sections:[{title:'Ordinary',blocks:[{type:'p',text:'Ordinary unchanged body'}]}]}}});
const canonical=cloned(original),positions=[];
for(const scope of [[],['translations','en']]){
 const before=scope.reduce((o,k)=>o[k],original),after=scope.reduce((o,k)=>o[k],canonical);
 for(const i of [1,2,3]){
  const source=before.sections[0].blocks[i];let target;
  if(i===1)target=asSemanticTable(source);
  else{const plan=planGraphHeight(source);assert.equal(plan.kind,'exact');target=plan.document;}
  assert(target);assert.notDeepEqual(target,source);
  after.sections[0].blocks[i]=target;
  positions.push({path:[...scope,'sections',0,'blocks',i],source,target});
 }
}
validateTutorial(original);validateTutorial(canonical);
assert.equal(canonical.sections[0].blocks[2].artboard.heightUnits,60);
assert.equal(canonical.sections[0].blocks[3].artboard.heightUnits,100.5);

const db=await dualReaderBaselineDatabase({actors:groupsMode?[fixtureActor,otherActor]:[fixtureActor]});
const baselineSqlFingerprints=(await db.query(`select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) definition_md5
 from pg_proc p where p.oid in ('public.get_tutorials()'::regprocedure,'public.get_published_tutorial(text)'::regprocedure,
 'public.check_tutorial_publication()'::regprocedure) order by signature`)).rows;
assert.equal(baselineSqlFingerprints.find(row=>row.signature==='check_tutorial_publication()')?.definition_md5,'72bab7959d632cf4ae60227d7d532ebe');
await db.exec(dualReaderProposalSql());
const sqlFingerprints=(await db.query(`select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) definition_md5
 from pg_proc p where p.oid in ('public.get_tutorials()'::regprocedure,'public.get_published_tutorial(text)'::regprocedure,
 'public.check_tutorial_publication()'::regprocedure,'study_private.stage_tutorial_reader_legacy_block(text,text[],integer,jsonb,jsonb)'::regprocedure,
 'study_private.tutorial_reader_conversion_matches(jsonb,jsonb)'::regprocedure,
 'study_private.tutorial_reader_cache_headers()'::regprocedure) order by signature`)).rows;
// The shared baseline fixture can seed other tracked-public test rows. Remove
// those in this in-memory database before exposing any browser endpoint.
await db.exec('delete from tutorial_catalog');
for(const [body,r,pub] of [[original,revision,true],[plain(control,2),3,true],[plain(unpublished,3),5,false]]){
 await db.query("insert into public.tutorial_catalog(id,body,revision,published,published_at,updated_at,updated_by) values($1,$2,$3,$4,'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z',$5)",[body.id,body,r,pub,fixtureActor]);
}
if(groupsMode){
 // Only this isolated fixture replaces its dummy baseline activity table.
 // Install the real app's existing owner-RLS schema and synthetic rows.
 await db.exec('drop table public.learning_records');
 await db.exec(dualSql('016-learning-records.sql'));
 for(const [actor,key,value] of [[fixtureActor,id,{viewedDays:[groupDate],completedAt:groupDate+'T00:00:00Z'}],
      [fixtureActor,control,{viewedDays:['2026-10-30']}],[otherActor,control,{viewedDays:[groupDate]}]]){
  await db.query("insert into public.learning_records(user_id,kind,key,value) values($1,'tutorial',$2,$3)",[actor,key,value]);
 }
}
let migrated=false,phase='initial',activePlan=null,queue=Promise.resolve(),events=[];
const payload=async req=>{let text='';for await(const chunk of req)text+=chunk;return text?JSON.parse(text):{};};
function send(res,value,status=200,headers={}){
 const text=JSON.stringify(value);res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(text),'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'Cache-Control, Vary, X-Erdene-Tutorial-Reader-Mode, X-Fixture-Preserved',...headers});res.end(text);
}
async function state(){
 const [catalog,overlays,history,drafts]=await Promise.all([
  db.query('select body,revision,published,updated_at from public.tutorial_catalog where id=$1',[id]),
  db.query('select path,source_revision,source_block,canonical_block from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id]),
  db.query('select revision,actor_id,previous_body,new_body from public.tutorial_changes where tutorial_id=$1 order by revision',[id]),
  db.query('select body,revision,base_revision from public.tutorial_drafts where tutorial_id=$1 order by editor_id',[id])]);
 return {catalog:catalog.rows,overlays:overlays.rows,history:history.rows,drafts:drafts.rows};
}
async function plan(revision){
 return {id,revision,beforeSha256:dualReaderHash(original),afterSha256:dualReaderHash(canonical),
  beforePgSha256:await pgBodyHash(db,original),afterPgSha256:await pgBodyHash(db,canonical),
  positions:positions.map(({path,source,target})=>({path,before:source,after:target,
   beforeSha256:dualReaderHash(source),afterSha256:dualReaderHash(target)}))};
}
async function migrate(){
 assert(!migrated);
 const before=await state(),old=before.catalog[0];assert.deepEqual(old.body,original);assert.equal(before.overlays.length,0);assert.equal(before.drafts.length,0);
 activePlan=await plan(old.revision);
 await db.exec(dualReaderLessonBatch(activePlan,'apply'));
 const after=await state();assert.deepEqual(after.catalog[0].body,canonical);assert.equal(after.catalog[0].revision,old.revision+1);
 assert.equal(after.overlays.length,positions.length);assert.equal(after.history.length,before.history.length+1);
 assert.deepEqual(after.history.at(-1),{actor_id:null,revision:old.revision+1,previous_body:original,new_body:canonical});
 migrated=true;phase=old.revision===revision?'migrated':'remigrated';
 return {migrated,revision:old.revision+1,positions:positions.length,overlays:after.overlays.length};
}
async function rollback(){
 assert(migrated&&activePlan&&phase==='migrated');
 const before=await state(),old=before.catalog[0];assert.equal(before.overlays.length,positions.length);
 await db.exec(dualReaderLessonBatch(activePlan,'rollback'));
 const after=await state();assert.deepEqual(after.catalog[0].body,original);assert.equal(after.catalog[0].revision,old.revision+1);
 assert.equal(after.overlays.length,0);assert.equal(after.history.length,before.history.length+1);
 assert.deepEqual(after.history.at(-1),{actor_id:null,revision:old.revision+1,previous_body:canonical,new_body:original});
 migrated=false;phase='rolled-back';
 return {rolledBack:true,revision:old.revision+1,overlays:0,history:after.history.length};
}
async function laterEditAndDenyRollback(){
 assert(!migrated&&phase==='rolled-back');
 const remigrated=await migrate();assert.equal(remigrated.overlays,positions.length);
 const edit='LATER-ORDINARY-EDIT';
 const edited=cloned(canonical),legacyEdited=cloned(original);
 edited.summary=legacyEdited.summary=edit;
 const current=await state(),nextRev=current.catalog[0].revision+1;
 await db.exec('begin');
 try{
  const up=await db.query('update public.tutorial_catalog set body=$1,revision=revision+1,updated_at=now() where id=$2 and revision=$3 returning revision',[edited,id,nextRev-1]);
  assert.deepEqual(up.rows,[{revision:nextRev}]);
  await db.query('insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body) values($1,$2,$3,$4,$5)',[id,fixtureActor,nextRev,canonical,edited]);
  await db.exec('commit');
 }catch(e){await db.exec('rollback');throw e;}
 const before=await state();assert.deepEqual(before.catalog[0].body,edited);assert.equal(before.overlays.length,positions.length);
 await assert.rejects(db.exec(dualReaderLessonBatch(activePlan,'rollback')),/Published lesson or revision differs/);
 await db.exec('rollback');assert.deepEqual(await state(),before);
 phase='edited-later';
 return {staleRollbackDenied:true,revision:nextRev,overlays:before.overlays.length,history:before.history.length,legacyEdited,canonicalEdited:edited};
}
async function readGroupsActivity(req,res){
 const actor=groupActor(req.headers);if(!actor){send(res,{message:'Synthetic actor required'},403);return;}
 const params=new URL(req.url,'http://127.0.0.1').searchParams;
 const user=params.get('user_id'),kind=params.get('kind');
 assert(user?.startsWith('eq.')&&kind==='eq.tutorial'&&params.get('select')==='kind,key,value');
 assert.equal(params.get('order'),'key.asc');
 const offset=Number(params.get('offset')||0),limit=Number(params.get('limit')||500);
 assert(Number.isInteger(offset)&&offset>=0&&Number.isInteger(limit)&&limit>0&&limit<=500);
 await db.exec('begin;set local role authenticated;');
 try{
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);
  const who=(await db.query('select current_user role,auth.uid() uid')).rows[0];assert.deepEqual(who,{role:'authenticated',uid:actor});
  const rows=(await db.query('select kind,key,value from public.learning_records where user_id=$1 and kind=$2 order by key offset $3 limit $4',[user.slice(3),kind.slice(3),offset,limit])).rows;
  events.push({name:'group-owner-activity',role:who.role,uid:who.uid,filter:user.slice(3),kind:kind.slice(3),fields:params.get('select'),offset,limit,keys:rows.map(r=>r.key)});
  await db.exec('rollback');send(res,rows);
 }catch(e){await db.exec('rollback');throw e;}
}
async function readPublic(name,args,headers){
 assert(['get_tutorials','get_published_tutorial'].includes(name));
 if(name==='get_published_tutorial')assert.equal(typeof args.p_id,'string');
 const actor=groupActor(headers);await db.exec(actor?'begin; set local role authenticated;':'begin; set local role anon;');
 try{
  // Preserve unrelated existing metadata and replace stale repeated mode
  // acknowledgments and cache-control. This also exercises Vary union.
  const seed=[{'cache-control':'public,max-age=999'},{'Vary':'Origin, X-Fixture-Dimension'},
   {'x-erdene-tutorial-reader-mode':'stale-one'},{'X-Erdene-Tutorial-Reader-Mode':'stale-two'}, {'X-Fixture-Preserved':'retained'}];
  await db.query("select set_config('request.headers',$1,true),set_config('request.jwt.claim.sub',$3,true),set_config('response.headers',$2,true)",[JSON.stringify(headers),JSON.stringify(seed),actor||'']);
  const who=(await db.query('select current_user role,auth.uid() uid')).rows[0];assert.deepEqual(who,{role:actor?'authenticated':'anon',uid:actor});
  const query=name==='get_tutorials'?'select public.get_tutorials() value':'select public.get_published_tutorial($1) value';
  const value=(await db.query(query,name==='get_tutorials'?[]:[args.p_id])).rows[0].value;
  const raw=(await db.query("select current_setting('response.headers',true) headers")).rows[0].headers;
  const groups=raw?JSON.parse(raw):[];
  const modeHeaders=groups.flatMap(Object.entries).filter(([key])=>key.toLowerCase()==='x-erdene-tutorial-reader-mode');
  assert.equal(modeHeaders.length,1);assert.equal(modeHeaders[0][1],headers[headerKey]==='canonical-v1'?'canonical-v1':'legacy');
  let responseHeaders={};for(const group of groups)Object.assign(responseHeaders,group);
  const row=name==='get_tutorials'?value.find(r=>r.body.id===id):value;
  events.push({name,p_id:args.p_id??null,origin:headers.origin??null,requestHeader:headers[headerKey]??null,role:who.role,uid:who.uid,migrated,phase,
   returnedRevision:row?.revision??null,modern:row?.body?.sections?.[0]?.blocks?.[1]?.lessonGrid?.kind==='table',responseHeaders});
  await db.exec('rollback');return {value,responseHeaders};
 }catch(e){await db.exec('rollback');throw e;}
}
async function handle(req,res){
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 if(req.method==='OPTIONS'&&(path.startsWith('/rest/v1/rpc/')||(groupsMode&&path==='/rest/v1/learning_records'))){
  // Local cross-origin browser SDK exercise; this does not assert that the
  // hosted Supabase CORS front door is configured identically.
  const requested=req.headers['access-control-request-headers']||'';
  events.push({preflight:true,path,origin:req.headers.origin??null,requested});
  res.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':groupsMode?'GET, POST, OPTIONS':'POST, OPTIONS','Access-Control-Allow-Headers':requested,'Access-Control-Max-Age':'0'});res.end();return;
 }
 if(path==='/__fixture_migrate'&&req.method==='POST'&&req.headers['x-fixture-control']===token){send(res,await migrate());return;}
 if(path==='/__fixture_rollback'&&req.method==='POST'&&req.headers['x-fixture-control']===token){send(res,await rollback());return;}
 if(path==='/__fixture_stale_rollback'&&req.method==='POST'&&req.headers['x-fixture-control']===token){send(res,await laterEditAndDenyRollback());return;}
 if(path==='/__fixture_events'&&req.method==='GET'&&req.headers['x-fixture-control']===token){send(res,events);return;}
 if(groupsMode&&path==='/rest/v1/learning_records'&&req.method==='GET'){
  await readGroupsActivity(req,res);return;
 }
 if(path.startsWith('/rest/v1/rpc/')&&req.method==='POST'){
  const name=path.split('/').at(-1),args=await payload(req);
  if(['get_tutorials','get_published_tutorial'].includes(name)){
   const {value,responseHeaders}=await readPublic(name,args,req.headers);send(res,value,200,responseHeaders);return;
  }
  if(groupsMode&&name.startsWith('study_')){
   const actor=groupActor(req.headers);assert.equal(actor,fixtureActor);
   events.push({name,role:'synthetic-fixture',uid:actor,write:!['study_list_groups','study_group_detail','study_report_data'].includes(name)});
   if(name==='study_list_groups'){send(res,{groups:[]});return;}
   if(name==='study_group_detail'){assert.equal(args.p_group_id,groupId);send(res,{group:{id:groupId,name:'Synthetic Group',description:'',visibility:'private'},members:[],is_member:true,can_manage:false});return;}
   if(name==='study_report_data'){assert.equal(args.p_group_id,groupId);assert.deepEqual(args.p_dates,[groupDate]);send(res,[groupReport]);return;}
   send(res,{code:'FIXTURE_WRITE_BLOCKED',message:'Groups fixture never allows report writes'},403);return;
  }
  // Guest app startup needs a few unrelated empty public responses. Never
  // route any other endpoint to owner SQL or to an external backend.
  if(name==='get_catalog'){send(res,{problems:[],knownIds:[]});return;}
  if(name==='is_admin'){send(res,false);return;}
  if(name.startsWith('get_')||name.startsWith('list_')||name.startsWith('study_list_')){send(res,[]);return;}
  send(res,{code:'FIXTURE_ENDPOINT_BLOCKED',message:'No writes are available through the anonymous fixture'},403);return;
 }
 send(res,{message:'Fixture endpoint unavailable'},404);
}
const server=http.createServer((req,res)=>{
 // PGlite has one SQL session; serialize transactions and private migration.
 const run=queue.then(()=>handle(req,res));queue=run.catch(()=>{});
 run.catch(e=>{console.error(e);if(!res.headersSent)send(res,{message:e.message,code:e.code||'FIXTURE_ERROR'},500);else res.end();});
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
console.log(JSON.stringify({url:`http://127.0.0.1:${server.address().port}`,token,id,control,unpublished,revision,original,canonical,positions:positions.length,baselineSqlFingerprints,sqlFingerprints,...(groupsMode?{group:{actor:fixtureActor,otherActor,id:groupId,token:groupToken,date:groupDate,report:groupReport}}:{})}));
const stop=async()=>{server.close();await queue;await db.close();process.exit(0);};
process.on('SIGTERM',()=>void stop());process.on('SIGINT',()=>void stop());
