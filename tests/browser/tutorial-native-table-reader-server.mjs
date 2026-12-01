// Isolated local reader/Groups backend. Actual guarded marked writer and
// dual public SQL. No network destination other than its localhost listener.
import http from 'node:http';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {nativeTablePublishDatabase,fixtureActor} from '../tutorial-native-table-publish-database.mjs';
import {dualSql} from '../tutorial-dual-reader-database.mjs';
import {asSemanticTable} from '../../tutorial-graph-studio.js';
import {compactNativeLessonGrid} from '../../tutorial-native-grid.js';
import {validateTutorial} from '../../tutorial-model.js';

const id='synthetic-native-reader-lesson',control='synthetic-native-reader-control',unpublished='synthetic-native-reader-hidden';
const revision=7,token=randomUUID(),headerKey='x-erdene-tutorial-reader';
const nextBatchMode=process.env.NATIVE_TABLE_NEXT_BATCH_FIXTURE==='1';
const sha=x=>createHash('sha256').update(x).digest('hex');
const groupId='00000000-0000-0000-0000-000000000003',otherActor='00000000-0000-0000-0000-000000000098';
const groupToken='synthetic-local-native-reader-fixture-only',groupDate='2026-10-31';
const actor=headers=>headers.authorization==='Bearer '+groupToken?fixtureActor:null;
const groupReport={user_id:fixtureActor,full_name:'Synthetic report owner',report_date:groupDate,can_edit:true,is_member:true,
 has_report:true,solved_problems:'Manual problem',problem_count:9,difficulty:'Keep difficulty',topics:'  Manual topic  \n',notes:'Keep notes',revision:4};
const table=lang=>({type:'table',headers:lang==='en'?['State','Value']:['Төлөв','Утга'],rows:[['shared','shared'],[lang==='en'?'Second':'Хоёр','22']],
 gridPresentation:{merges:[{row:0,col:0,rowSpan:1,colSpan:2}],colors:[{row:1,col:1,color:'#247744'}]}});
const graph=lang=>({type:'diagram',kind:'graph',artboard:{width:800,height:480},
 nodes:[{id:'a',label:lang==='en'?'Start':'Эхлэл',x:21,y:26,color:'#2468a1',textColor:'#ffffff'},
 {id:'b',label:lang==='en'?'End':'Төгсгөл',x:74,y:66}],edges:[['a','b']],edgeStyles:[{direction:'forward',label:'6',color:'#984616'}]});
const sections=lang=>[{title:lang==='en'?'Reference visuals':'Лавлах дүрслэл',blocks:[
 {type:'p',text:lang==='en'?'EN-UNCHANGED-BEFORE':'MN-UNCHANGED-BEFORE'},table(lang),graph(lang),
 {type:'p',text:lang==='en'?'EN-UNCHANGED-AFTER':'MN-UNCHANGED-AFTER'}]}];
const original={id,title:'Synthetic native table · MN',summary:'MN public summary',category:'Test',level:'Анхан шат',levelKey:'beginner',order:1,
 related:[control],prerequisiteIds:[],aliases:'native fixture',sections:sections('mn'),
 translations:{en:{title:'Synthetic native table · EN',summary:'EN public summary',sections:sections('en')}}};
const plain=(name,order)=>({...original,id:name,title:'Ordinary fixture '+name,summary:'Ordinary public control',order,related:[],
 sections:[{title:'Ordinary',blocks:[{type:'p',text:'Ordinary unchanged body'}]}],translations:{en:{title:'Ordinary fixture '+name,summary:'Ordinary public control',sections:[{title:'Ordinary',blocks:[{type:'p',text:'Ordinary unchanged body'}]}]}}});
const clone=structuredClone,canonical=clone(original),editedNative=clone(original),editedLegacy=clone(original),positions=[];
for(const [scope,lang] of [[[],'mn'],[['translations','en'],'en']]){
 const source=scope.reduce((o,k)=>o[k],original),mapped=scope.reduce((o,k)=>o[k],canonical),modern=scope.reduce((o,k)=>o[k],editedNative),legacy=scope.reduce((o,k)=>o[k],editedLegacy);
 const before=source.sections[0].blocks[1],native=asSemanticTable(before);assert(native);
 mapped.sections[0].blocks[1]=native;
 const edit=clone(native),shape=edit.shapes[0];
 shape.colLabels[0]=lang==='en'?'Updated state':'Шинэ төлөв';
 shape.rows[0]=['updated','updated'];
 shape.rows[1][1]='42';
 shape.rows.push([lang==='en'?'Third':'Гурав','33']);
 shape.cellColors['1,1']='#964617';
 const projected=compactNativeLessonGrid(edit);assert(projected,'Edited native table must remain exactly semantic');
 modern.sections[0].blocks[1]=edit;legacy.sections[0].blocks[1]=projected;
 positions.push({path:[...scope,'sections','0','blocks','1'],source:before,native,edited:edit,projected});
}
for(const doc of [original,canonical,editedNative,editedLegacy])validateTutorial(doc);

const db=await nativeTablePublishDatabase({actors:[fixtureActor,otherActor]});
await db.exec('delete from public.tutorial_catalog');
for(const [body,r,pub] of [[original,revision,true],[plain(control,2),3,true],[plain(unpublished,3),5,false]]){
 await db.query("insert into public.tutorial_catalog(id,body,revision,published,published_at,updated_at,updated_by) values($1,$2,$3,$4,'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z',$5)",[body.id,body,r,pub,fixtureActor]);
}
await db.exec('drop table public.learning_records');
await db.exec(dualSql('016-learning-records.sql'));
for(const [user,key,value] of [[fixtureActor,id,{viewedDays:[groupDate],completedAt:groupDate+'T00:00:00Z'}],
 [fixtureActor,control,{viewedDays:['2026-10-30']}],[otherActor,control,{viewedDays:[groupDate]}]]){
 await db.query("insert into public.learning_records(user_id,kind,key,value) values($1,'tutorial',$2,$3)",[user,key,value]);
}
// Next-batch regression starts with the exact installed native publication
// schema, then applies the new profile's actual lossless owner compiler.
// The older synthetic direct stage remains available as an archived fixture.
let ownerMigration=null;
if(nextBatchMode){
 const {assertLocalNativeSchema,nativePublishPatchSha256}=await import('../../tools/tutorial-lossless-native-schema.mjs');
 const {prepareLosslessLessonPlan}=await import('../../tools/tutorial-jsonb-reconciliation.mjs');
 const {losslessLessonBatch,dualReaderHash}=await import('../../tools/tutorial-jsonb-lossless-batch.mjs');
 const schemaReceipt=await assertLocalNativeSchema(db);
 const before=(await db.query('select body::text body_text,revision from public.tutorial_catalog where id=$1',[id])).rows[0];
 assert.equal(before.revision,revision);
 const reviewed={id,revision,positions:positions.map(p=>({
  path:p.path.map(k=>k==='0'||k==='1'?Number(k):k),before:p.source,after:p.native,
  beforeSha256:dualReaderHash(p.source),afterSha256:dualReaderHash(p.native)}))};
 const plan=await prepareLosslessLessonPlan(db,before.body_text,reviewed);
 assert.deepEqual(JSON.parse(plan.beforeBodyText),original);assert.deepEqual(JSON.parse(plan.afterBodyText),canonical);
 const sql=losslessLessonBatch(plan,'apply',{schemaProfile:'native-table-publish'});
 await db.exec(sql);
 const after=(await db.query('select body::text body_text,revision from public.tutorial_catalog where id=$1',[id])).rows[0];
 assert.equal(after.body_text,plan.afterBodyText);assert.equal(after.revision,revision+1);
 const history=(await db.query('select revision,actor_id,previous_body::text previous_body,new_body::text new_body from public.tutorial_changes where tutorial_id=$1',[id])).rows;
 assert.deepEqual(history,[{revision:revision+1,actor_id:null,previous_body:plan.beforeBodyText,new_body:plan.afterBodyText}]);
 const mappings=(await db.query('select count(*)::int count from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1',[id])).rows[0].count;
 assert.equal(mappings,positions.length);
 ownerMigration={schemaProfile:'native-table-publish',schemaPatchSha256:nativePublishPatchSha256,schemaReceiptSha256:dualReaderHash(schemaReceipt),
  applySha256:sha(sql),beforePgSha256:plan.beforePgSha256,afterPgSha256:plan.afterPgSha256,revision:after.revision,
  overlays:mappings,history:history.length,exactRawBody:true};
}else{
// Simulate the exact prior published conversion under owner lock. Only the
// two native semantic table paths are mapped; the graph remains ordinary.
await db.exec('begin');
try{
 for(const p of positions)await db.query('select study_private.stage_tutorial_reader_legacy_block($1,$2::text[],$3,$4,$5)',[id,p.path,revision,p.source,p.native]);
 await db.query('update public.tutorial_catalog set body=$2,revision=revision+1 where id=$1',[id,canonical]);
 await db.query('insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body) values($1,null,$2,$3,$4)',[id,revision+1,original,canonical]);
 await db.exec('commit');
}catch(e){await db.exec('rollback');throw e;}
 }
let published=false,phase='mapped-before-edit',events=[],queue=Promise.resolve(),probeDraftRevision=null;
const payload=async req=>{let text='';for await(const chunk of req)text+=chunk;return text?JSON.parse(text):{};};
function send(res,value,status=200,headers={}){const text=JSON.stringify(value);res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(text),'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'Cache-Control,Vary,X-Erdene-Tutorial-Reader-Mode',...headers});res.end(text);}
const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0].v;
async function state(){return {
 catalog:await one('select to_jsonb(c) v from public.tutorial_catalog c where id=$1',[id]),
 overlays:(await db.query('select path,source_revision,source_block,canonical_block from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id])).rows,
 history:(await db.query('select actor_id,revision,previous_body,new_body from public.tutorial_changes where tutorial_id=$1 order by revision',[id])).rows,
 drafts:(await db.query('select body,revision,base_revision from public.tutorial_drafts where tutorial_id=$1 order by editor_id',[id])).rows
};}
async function authorRpc(name,args){
 assert(['admin_save_tutorial_draft','admin_publish_tutorial_draft','admin_tutorial_document'].includes(name));
 await db.exec('begin;set local role authenticated;');
 try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[fixtureActor]);
 const who=(await db.query('select current_user role,auth.uid() uid')).rows[0];assert.deepEqual(who,{role:'authenticated',uid:fixtureActor});
 const out=await one('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') v',args);await db.exec('commit');return out;
 }catch(e){await db.exec('rollback');throw e;}
}
async function publish(){
 assert(!published);const before=await state();
 assert.equal(before.catalog.revision,revision+1);assert.deepEqual(before.catalog.body,canonical);assert.equal(before.overlays.length,positions.length);assert.equal(before.drafts.length,0);
 const marked={...editedNative,__erdeneGraphWriter:152};
 const saved=await authorRpc('admin_save_tutorial_draft',[id,marked,revision+1,0,fixtureActor]);
 assert.equal(saved.base_revision,revision+1);assert.deepEqual(saved.body,editedNative);
 const during=await state();assert.deepEqual(during.catalog,before.catalog);assert.deepEqual(during.overlays,before.overlays);assert.deepEqual(during.history,before.history);assert.equal(during.drafts.length,1);
 await authorRpc('admin_publish_tutorial_draft',[id,marked,saved.base_revision,saved.revision,fixtureActor]);
 const after=await state();assert.equal(after.catalog.revision,revision+2);assert.deepEqual(after.catalog.body,editedNative);assert.equal(after.drafts.length,0);
 assert.equal(after.overlays.length,positions.length);assert.equal(after.history.length,before.history.length+1);
 assert.deepEqual(after.history.at(-1),{actor_id:fixtureActor,revision:revision+2,previous_body:canonical,new_body:editedNative});
 for(const p of positions){const mapping=after.overlays.find(x=>JSON.stringify(x.path)===JSON.stringify(p.path));assert(mapping);assert.deepEqual(mapping.source_block,p.projected);assert.deepEqual(mapping.canonical_block,p.edited);}
 phase='native-table-published';published=true;
 return {published,revision:revision+2,overlays:after.overlays.length,history:after.history.length,drafts:after.drafts.length};
}
async function readPublic(name,args,headers){
 const whoActor=actor(headers);
 await db.exec(whoActor?'begin;set local role authenticated;':'begin;set local role anon;');
 try{
  await db.query("select set_config('request.headers',$1,true),set_config('request.jwt.claim.sub',$2,true),set_config('response.headers','[]',true)",[JSON.stringify(headers),whoActor||'']);
  const who=(await db.query('select current_user role,auth.uid() uid')).rows[0];assert.deepEqual(who,{role:whoActor?'authenticated':'anon',uid:whoActor});
  const value=await one(name==='get_tutorials'?'select public.get_tutorials() v':'select public.get_published_tutorial($1) v',name==='get_tutorials'?[]:[args.p_id]);
  const responseHeaders=Object.assign({},...JSON.parse(await one("select current_setting('response.headers',true) v")));
  const row=name==='get_tutorials'?value.find(r=>r.body.id===id):value;
  const canonicalMode=headers[headerKey]==='canonical-v1',expected=published?(canonicalMode?editedNative:editedLegacy):(canonicalMode?canonical:original);
  if(row?.body.id===id){assert.equal(row.revision,published?revision+2:revision+1);assert.deepEqual(row.body,expected);}
  assert.equal(responseHeaders['X-Erdene-Tutorial-Reader-Mode'],canonicalMode?'canonical-v1':'legacy');assert.equal(responseHeaders['Cache-Control'],'no-store');
  events.push({name,p_id:args.p_id??null,origin:headers.origin??null,requestHeader:headers[headerKey]??null,role:who.role,uid:who.uid,published,phase,
   returnedRevision:row?.revision??null,modern:row?.body?.sections?.[0]?.blocks?.[1]?.lessonGrid?.kind==='table',responseHeaders});
  await db.exec('rollback');return {value,responseHeaders};
 }catch(e){await db.exec('rollback');throw e;}
}
async function activity(req,res){
 const whoActor=actor(req.headers);assert.equal(whoActor,fixtureActor);
 const params=new URL(req.url,'http://127.0.0.1').searchParams,user=params.get('user_id'),kind=params.get('kind');
 assert(user?.startsWith('eq.')&&kind==='eq.tutorial'&&params.get('select')==='kind,key,value');assert.equal(params.get('order'),'key.asc');
 const offset=Number(params.get('offset')||0),limit=Number(params.get('limit')||500);assert(Number.isInteger(offset)&&offset>=0&&Number.isInteger(limit)&&limit>0&&limit<=500);
 await db.exec('begin;set local role authenticated;');
 try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[whoActor]);const who=(await db.query('select current_user role,auth.uid() uid')).rows[0];assert.deepEqual(who,{role:'authenticated',uid:whoActor});
 const rows=(await db.query('select kind,key,value from public.learning_records where user_id=$1 and kind=$2 order by key offset $3 limit $4',[user.slice(3),kind.slice(3),offset,limit])).rows;
 events.push({name:'group-owner-activity',role:who.role,uid:who.uid,filter:user.slice(3),kind:kind.slice(3),fields:params.get('select'),offset,limit,keys:rows.map(r=>r.key)});
 await db.exec('rollback');send(res,rows);
 }catch(e){await db.exec('rollback');throw e;}
}
async function prepareBlockedPublish(){
 assert(published&&probeDraftRevision===null);
 const prior=await state();assert.equal(prior.drafts.length,0);
 const saved=await authorRpc('admin_save_tutorial_draft',[id,{...editedNative,__erdeneGraphWriter:152},revision+2,0,fixtureActor]);
 const after=await state();
 assert.deepEqual(after.catalog,prior.catalog);assert.deepEqual(after.overlays,prior.overlays);assert.deepEqual(after.history,prior.history);
 assert.equal(after.drafts.length,1);assert.deepEqual(after.drafts[0].body,editedNative);
 probeDraftRevision=saved.revision;
 return {draftRevision:probeDraftRevision};
}
async function cleanupBlockedPublish(){
 assert(probeDraftRevision!==null);const prior=await state();assert.equal(prior.drafts.length,1);
 await db.query('delete from public.tutorial_drafts where tutorial_id=$1 and editor_id=$2',[id,fixtureActor]);
 const after=await state();assert.equal(after.drafts.length,0);assert.deepEqual(after.catalog,prior.catalog);
 assert.deepEqual(after.overlays,prior.overlays);assert.deepEqual(after.history,prior.history);
 probeDraftRevision=null;return {cleared:true};
}
async function blockedWriter(name,args,req,res){
 assert.equal(actor(req.headers),fixtureActor);assert(published);assert.equal(args.p_id,id);
 assert.deepEqual(args.p_body,editedLegacy);assert.equal(args.p_base_revision,revision+2);
 assert.equal(args.p_draft_revision,name==='admin_save_tutorial_draft'?0:probeDraftRevision);assert.equal(args.p_actor,fixtureActor);
 const prior=await state();
 let rejection;try{await authorRpc(name,[args.p_id,args.p_body,args.p_base_revision,args.p_draft_revision,args.p_actor]);}
 catch(e){rejection=e;}
 assert(rejection);assert.match(rejection.message,/GRAPH_WRITER_UPGRADE_REQUIRED|graph writer/i);assert.deepEqual(await state(),prior);
 events.push({name,phase,oldWriterRejected:true,code:rejection.code,message:rejection.message,stateUnchanged:true});
 send(res,{message:rejection.message,code:rejection.code},400);
}
async function handle(req,res){
 const p=new URL(req.url,'http://127.0.0.1').pathname;
 if(req.method==='OPTIONS'&&(p.startsWith('/rest/v1/rpc/')||p==='/rest/v1/learning_records')){
  res.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':req.headers['access-control-request-headers']||'','Access-Control-Max-Age':'0'});res.end();return;
 }
 if(p==='/__fixture_publish'&&req.method==='POST'&&req.headers['x-fixture-control']===token){send(res,await publish());return;}
 if(p==='/__fixture_prepare_blocked_publish'&&req.method==='POST'&&req.headers['x-fixture-control']===token){send(res,await prepareBlockedPublish());return;}
 if(p==='/__fixture_cleanup_blocked_publish'&&req.method==='POST'&&req.headers['x-fixture-control']===token){send(res,await cleanupBlockedPublish());return;}
 if(p==='/__fixture_events'&&req.method==='GET'&&req.headers['x-fixture-control']===token){send(res,events);return;}
 if(p==='/rest/v1/learning_records'&&req.method==='GET'){await activity(req,res);return;}
 if(p.startsWith('/rest/v1/rpc/')&&req.method==='POST'){
  const name=p.split('/').at(-1),args=await payload(req);
  if(['get_tutorials','get_published_tutorial'].includes(name)){const {value,responseHeaders}=await readPublic(name,args,req.headers);send(res,value,200,responseHeaders);return;}
  if(['admin_save_tutorial_draft','admin_publish_tutorial_draft'].includes(name)){await blockedWriter(name,args,req,res);return;}
  if(name.startsWith('study_')){
   const whoActor=actor(req.headers);assert.equal(whoActor,fixtureActor);
   events.push({name,role:'synthetic-fixture',uid:whoActor,write:!['study_list_groups','study_group_detail','study_report_data'].includes(name)});
   if(name==='study_list_groups'){send(res,{groups:[]});return;}
   if(name==='study_group_detail'){assert.equal(args.p_group_id,groupId);send(res,{group:{id:groupId,name:'Synthetic Group',description:'',visibility:'private'},members:[],is_member:true,can_manage:false});return;}
   if(name==='study_report_data'){assert.equal(args.p_group_id,groupId);assert.deepEqual(args.p_dates,[groupDate]);send(res,[groupReport]);return;}
   send(res,{code:'FIXTURE_WRITE_BLOCKED',message:'This fixture never saves group reports'},403);return;
  }
  if(name==='get_catalog'){send(res,{problems:[],knownIds:[]});return;}
  if(name==='is_admin'){send(res,false);return;}
  if(name.startsWith('get_')||name.startsWith('list_')){send(res,[]);return;}
  send(res,{code:'FIXTURE_WRITE_BLOCKED',message:'Unrelated endpoint unavailable'},403);return;
 }
 send(res,{message:'Fixture endpoint unavailable'},404);
}
const server=http.createServer((req,res)=>{const run=queue.then(()=>handle(req,res));queue=run.catch(()=>{});run.catch(e=>{console.error(e);if(!res.headersSent)send(res,{message:e.message,code:e.code||'FIXTURE_ERROR'},500);else res.end();});});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
console.log(JSON.stringify({url:'http://127.0.0.1:'+server.address().port,token,id,control,unpublished,revision:revision+1,original,canonical,editedNative,editedLegacy,...(ownerMigration?{ownerMigration}:{}),group:{actor:fixtureActor,otherActor,id:groupId,token:groupToken,date:groupDate,report:groupReport}}));
const stop=async()=>{server.close();await queue;await db.close();process.exit(0);};
process.on('SIGTERM',()=>void stop());process.on('SIGINT',()=>void stop());
