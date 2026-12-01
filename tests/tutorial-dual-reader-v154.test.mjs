import test from 'node:test';
import assert from 'node:assert/strict';
import {dualReaderBaselineDatabase,dualReaderDatabase} from './tutorial-dual-reader-database.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {dualReaderProposalSql} from '../tools/build-tutorial-dual-reader-v154.mjs';

const legacyTable={type:'table',headers:['A','B'],rows:[['$x$','2']],gridPresentation:{fontSizes:[{row:-1,col:0,size:18}]}};
const nativeTable=asSemanticTable(legacyTable);
const oldGraph={type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:20,y:25}],edges:[],edgeStyles:[],artboard:{width:800,height:480}};
const shortGraph={...oldGraph,artboard:{...oldGraph.artboard,heightUnits:60}};
const sourceBody=(id,title,order,blocks,english)=>({id,title,summary:'Original metadata',category:'Test',levelKey:'beginner',level:'Анхан шат',order,related:[],prerequisiteIds:[],sections:[{title:'MN',blocks}],
 ...(english?{translations:{en:{title:'English title',summary:'English summary',sections:[{title:'EN',blocks:english}]}}}:{})});
const readNames=['public.get_tutorials()','public.get_published_tutorial(text)'];
const oldHashes=['02ec6f7e5cdebf27bab9565819a3b918','c88840f0cb1793892af5218ef7297112'];
const metadata=async db=>(await db.query(`select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) hash,p.proacl::text acl,p.proowner::regrole::text owner,p.provolatile::text volatility,p.prosecdef,p.proconfig
 from pg_proc p where p.oid in('public.get_tutorials()'::regprocedure,'public.get_published_tutorial(text)'::regprocedure,'public.get_tutorial_index()'::regprocedure,
 'public.validate_tutorial_extended_block(jsonb)'::regprocedure,'public.validate_tutorial_body(text,jsonb)'::regprocedure,'public.validate_tutorial_publication(text,jsonb)'::regprocedure)
 order by signature`)).rows;
const stripHash=({hash,...rest})=>rest;
const call=async(db,name,...args)=>(await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') result',args)).rows[0].result;
const pathMN=['sections','0','blocks','0'],pathEN=['translations','en','sections','0','blocks','0'];
const store=async(db,body,revision,published=true)=>db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,$3,$4)',[body.id,body,revision,published]);
const gateSql=dualReaderProposalSql();

test('reader installation denies unproven existing incompatible publication before any schema/data changes',async()=>{
 const db=await dualReaderBaselineDatabase();
 try{
  const before=await metadata(db),id='reader-preflight-unproven';
  const unsafe=sourceBody(id,'Synthetic existing incompatible',900,[nativeTable]);
  // Test-only reconstruction of a public row that predates the v153 defer.
  await db.exec('alter table public.tutorial_catalog disable trigger tutorial_publication_check');
  await store(db,unsafe,7);await db.exec('alter table public.tutorial_catalog enable trigger tutorial_publication_check');
  await assert.rejects(db.exec(gateSql),/v154 reader requires reviewed source proof for existing incompatible public content/);await db.exec('rollback');
  assert.deepEqual(await metadata(db),before);
  assert.deepEqual((await db.query('select body,revision from tutorial_catalog where id=$1',[id])).rows[0],{body:unsafe,revision:7});
  assert.deepEqual((await db.query("select to_regclass('study_private.tutorial_reader_legacy_blocks') overlay,to_regprocedure('study_private.tutorial_reader_legacy_body(text,jsonb)') helper")).rows[0],{overlay:null,helper:null});
  await db.query('delete from tutorial_catalog where id=$1',[id]);
  // A routine hash drift is independently rejected and does not install a
  // partial selector, overlay, or changed RPC signatures/ACLs.
  const old=(await db.query("select pg_get_functiondef('public.get_tutorials()'::regprocedure) d")).rows[0].d;
  await db.exec(old.replace(' select coalesce',' -- synthetic routine drift\n select coalesce'));
  await assert.rejects(db.exec(gateSql),/v154 reader baseline differs: public.get_tutorials/);await db.exec('rollback');
  assert.equal((await db.query("select to_regclass('study_private.tutorial_reader_legacy_blocks') overlay")).rows[0].overlay,null);
  await db.exec(old);assert.deepEqual(await metadata(db),before);
  await db.exec(gateSql);
  const after=await metadata(db);
  assert.deepEqual(after.map(stripHash),before.map(stripHash));
  const affected=after.filter(x=>['get_tutorials()','get_published_tutorial(text)'].includes(x.signature));
  assert.equal(affected.find(x=>x.signature==='get_tutorials()').hash,'3f4d524cc0cd1f390ee3563eacb0863c');
  assert.equal(affected.find(x=>x.signature==='get_published_tutorial(text)').hash,'d01e5236cbf483e0a5cda44acdc37c54');
  assert.deepEqual(after.filter(x=>!affected.includes(x)),before.filter(x=>!['get_tutorials()','get_published_tutorial(text)'].includes(x.signature)));
 }finally{await db.close();}
});

test('both public reader RPCs discriminate exact opt-in, preserve metadata and headers, and deny unproved legacy reads',async()=>{
 const db=await dualReaderDatabase();
 const rawOpt='{"x-erdene-tutorial-reader":"canonical-v1"}',headerName='x-erdene-tutorial-reader';
 const id='reader-dual-fixture',hiddenId='reader-dual-hidden-fixture',neighborId='reader-dual-neighbor';
 const old=sourceBody(id,'Dual fixture',900,[legacyTable,{type:'p',text:'Ordinary original prose'}],[oldGraph]);
 const canon=structuredClone(old);canon.sections[0].blocks[0]=nativeTable;canon.translations.en.sections[0].blocks[0]=shortGraph;
 const stage=async(path,source,replacement,sourceRevision=7)=>db.query('select study_private.stage_tutorial_reader_legacy_block($1,$2::text[],$3,$4,$5)',[id,path,sourceRevision,source,replacement]);
 const currentState=async()=> (await db.query('select body,revision,published,updated_at from tutorial_catalog where id=$1',[id])).rows[0];
 const modeHeader='X-Erdene-Tutorial-Reader-Mode';
 const replacedHeaders=['cache-control','vary',modeHeader.toLowerCase()];
 const initialHeaders=[{'Access-Control-Allow-Origin':'https://fixture.invalid'},{'Access-Control-Allow-Headers':'Content-Type, Authorization'},
  {'Access-Control-Expose-Headers':'Content-Location, Content-Range'},{'Access-Control-Allow-Credentials':'true'},
  {'Vary':'Accept-Encoding, Origin'},{'vary':'X-Previous, prefer'},{'Set-Cookie':'fixtureA=1'},{'Set-Cookie':'fixtureB=2'},{'Cache-Control':'public, max-age=3600'},
  {[modeHeader]:'wrong-stale-mode'},{'x-erdene-tutorial-reader-mode':'canonical-v1'},{'X-ERDENE-TUTORIAL-READER-MODE':'legacy'}];
 const responseHeaders=async()=>JSON.parse((await db.query("select current_setting('response.headers',true) h")).rows[0].h);
 const assertMode=(response,mode)=>assert.deepEqual(response.filter(x=>Object.keys(x)[0].toLowerCase()===modeHeader.toLowerCase()),[{[modeHeader]:mode}]);
 async function read(role,raw,headers=initialHeaders){
  await db.exec('set role '+role+';begin read only;');
  try{
   if(raw!==undefined)await db.query("select set_config('request.headers',$1,true)",[raw]);
   if(headers!==undefined)await db.query("select set_config('response.headers',$1,true)",[JSON.stringify(headers)]);
   const expectedMode=raw===rawOpt?'canonical-v1':'legacy';
   const all=await call(db,'get_tutorials');assertMode(await responseHeaders(),expectedMode);
   // Reinject stale duplicates to prove the detail RPC independently replaces
   // the response mode, not merely retaining the preceding list RPC's mode.
   if(headers!==undefined)await db.query("select set_config('response.headers',$1,true)",[JSON.stringify(headers)]);
   const single=await call(db,'get_published_tutorial',id);assertMode(await responseHeaders(),expectedMode);
   const hidden=await call(db,'get_published_tutorial',hiddenId);assertMode(await responseHeaders(),expectedMode);
   assert.equal(hidden,null);assert(!all.some(x=>x.body.id===hiddenId));
   const response=await responseHeaders();
   assert.equal(response.filter(x=>Object.keys(x)[0].toLowerCase()==='cache-control').length,1);
   assert.equal(response.find(x=>Object.hasOwn(x,'Cache-Control'))['Cache-Control'],'no-store');
   assert.equal(response.filter(x=>Object.keys(x)[0].toLowerCase()==='vary').length,1);
   const vary=response.find(x=>Object.hasOwn(x,'Vary')).Vary;
   if(headers?.some(x=>Object.values(x).includes('*')))assert.equal(vary,'*');
   else for(const required of ['accept','prefer','range','origin',headerName])assert(vary.toLowerCase().split(',').map(x=>x.trim()).includes(required),vary);
   if(headers===initialHeaders){
    assert.deepEqual(response.filter(x=>!replacedHeaders.includes(Object.keys(x)[0].toLowerCase())),initialHeaders.filter(x=>!replacedHeaders.includes(Object.keys(x)[0].toLowerCase())));
    for(const required of ['accept-encoding','x-previous'])assert(vary.toLowerCase().split(',').map(x=>x.trim()).includes(required),vary);
   }
   await db.exec('commit;reset role');return {all,single,response};
  }catch(e){await db.exec('rollback;reset role');throw e;}
 }
 try{
  await store(db,old,7);await store(db,sourceBody(neighborId,'Unaffected neighbor',901,[oldGraph]),4);
  // Unpublished canonical bodies must stay private in both modes.
  await store(db,sourceBody(hiddenId,'Hidden fixture',902,[nativeTable]),3,false);
  // Exact owner-reviewed block mapping precedes the catalogue update, all in
  // one synthetic transaction. The production proposal itself rewrites none.
  await db.exec('begin');await stage(pathMN,legacyTable,nativeTable);await stage(pathEN,oldGraph,shortGraph);
  await db.query('update tutorial_catalog set body=$2,revision=8 where id=$1',[id,canon]);await db.exec('commit');
  const changed=structuredClone(canon);changed.title='Metadata updated after conversion';changed.summary='Current summary';
  changed.sections[0].blocks[1].text='Ordinary current prose';changed.translations.en.summary='Current English summary';
  await db.query('update tutorial_catalog set body=$2,revision=9,updated_at=now() where id=$1',[id,changed]);
  const projected=structuredClone(changed);projected.sections[0].blocks[0]=legacyTable;projected.translations.en.sections[0].blocks[0]=oldGraph;
  // A direct owner SELECT in a read-only transaction with no PostgREST
  // request/response GUC must remain legacy, including its own acknowledgment.
  await db.exec('begin read only');
  assert.equal((await db.query("select nullif(current_setting('request.headers',true),'') h")).rows[0].h,null);
  assert.deepEqual((await call(db,'get_tutorials')).find(x=>x.body.id===id),{body:projected,revision:9});
  assertMode(await responseHeaders(),'legacy');
  assert.deepEqual((await call(db,'get_published_tutorial',id)).body,projected);
  assertMode(await responseHeaders(),'legacy');await db.exec('commit');
  const expectedInvalid=[undefined,'','{}','not-json','null','[]','152','{"x-erdene-tutorial-reader":"legacy"}',
   '{"x-erdene-tutorial-reader":"canonical-v1 "}','{"X-Erdene-Tutorial-Reader":"canonical-v1"}',
   '{"x-erdene-tutorial-reader":null}','{"x-erdene-tutorial-reader":152}',
   '{"x-erdene-tutorial-reader":"canonical-v1, canonical-v1"}',
   '{"x-erdene-tutorial-reader":"canonical-v1","x-erdene-tutorial-reader":"canonical-v1"}',
   '{"x-erdene-tutorial-reader":"canonical-v1","X-ERDENE-TUTORIAL-READER":"other"}',
   '{"x-erdene-tutorial-reader":"\\u0000"}'];
  for(const role of ['anon','authenticated']){
   const canonical=await read(role,rawOpt);
   assert.deepEqual(canonical.single.body,changed);assert.equal(canonical.single.revision,9);
   assert.deepEqual(canonical.all.find(x=>x.body.id===id),{body:changed,revision:9});
   for(const malformed of expectedInvalid){
    const legacy=await read(role,malformed);
    assert.deepEqual(legacy.single.body,projected);assert.equal(legacy.single.revision,canonical.single.revision);
    assert.equal(legacy.single.updatedAt,canonical.single.updatedAt);
    assert.deepEqual(legacy.all.find(x=>x.body.id===id),{body:projected,revision:9});
    assert.deepEqual(legacy.all.map(x=>x.body.id),canonical.all.map(x=>x.body.id));
    assert.deepEqual(legacy.all.filter(x=>x.body.id!==id),canonical.all.filter(x=>x.body.id!==id));
   }
   // Pre-existing Vary:* is stricter than any named dimensions, and retained.
   await read(role,rawOpt,[{'Vary':'*'}]);
   // No prior headers still get the correct default Vary and no-store.
   await read(role,undefined,[]);
   for(const forbidden of ['select * from study_private.tutorial_reader_legacy_blocks','select study_private.tutorial_reader_is_canonical()',
    'select study_private.tutorial_reader_cache_headers()',`select study_private.tutorial_reader_legacy_body('${id}','{}'::jsonb)`]){
    await db.exec('set role '+role);await assert.rejects(db.query(forbidden),{code:'42501'});await db.exec('reset role');
   }
  }
  // The private table has a real owner-only ACL/RLS even where a client role
  // has schema USAGE (production study-group helpers already grant this).
  await db.exec('grant usage on schema study_private to authenticated,service_role');
  for(const role of ['authenticated','service_role']){
   await db.exec('set role '+role);await assert.rejects(db.query('select * from study_private.tutorial_reader_legacy_blocks'),{code:'42501'});
   await assert.rejects(db.query("select study_private.tutorial_reader_legacy_body('x','{}'::jsonb)"),{code:'42501'});await db.exec('reset role');
  }
  const tableAuthority=(await db.query(`select c.relacl::text acl,c.relrowsecurity,c.relforcerowsecurity,c.relowner::regrole::text owner
    from pg_class c where c.oid='study_private.tutorial_reader_legacy_blocks'::regclass`)).rows[0];
  assert.deepEqual(tableAuthority,{acl:'{postgres=arwdDxtm/postgres}',relrowsecurity:true,relforcerowsecurity:false,owner:'postgres'});
  const overlayRows=(await db.query('select path,source_block,canonical_block,source_revision from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id])).rows;
  assert.equal(overlayRows.length,2);assert(overlayRows.every(r=>r.source_revision===7));
  // Invalid private rows (even owner-entered) cannot authorize wrong paths
  // or source blocks already incompatible with an old reader.
  const insertMap=(path,source,canonical,revision=7,target=id)=>db.query('insert into study_private.tutorial_reader_legacy_blocks values($1,$2::text[],$3,$4,$5)',[target,path,source,canonical,revision]);
  for(const path of [['sections','00','blocks','0'],['sections','80','blocks','0'],['sections','0','blocks','100'],['translations','fr','sections','0','blocks','0'],['sections','0','blocks',null]])
   await assert.rejects(insertMap(path,legacyTable,nativeTable),{code:'23514'});
  await assert.rejects(insertMap(['sections','0','blocks','1'],nativeTable,shortGraph),{code:'23514'});
  await assert.rejects(insertMap(['sections','0','blocks','1'],legacyTable,oldGraph),{code:'23514'});
  await assert.rejects(insertMap(['sections','0','blocks','1'],legacyTable,nativeTable,0),{code:'23514'});
  await assert.rejects(insertMap(['sections','0','blocks','1'],legacyTable,nativeTable,7,'missing-fixture'),{code:'23503'});
  const beforeDrift=await currentState();
  // Simulate an out-of-band owner error in this local DB. The canonical read
  // can still serve the current body; an old reader must fail closed if exact
  // source proof is missing, never return unsupported canonical blocks.
  await db.query('delete from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 and path=$2::text[]',[id,pathMN]);
  for(const role of ['anon','authenticated']){
   for(const name of ['get_tutorials','get_published_tutorial']){
    await db.exec('set role '+role+';begin read only');await db.query("select set_config('request.headers','{}',true)");
    await assert.rejects(name==='get_tutorials'?call(db,name):call(db,name,id),{code:'22023',message:'TUTORIAL_READER_LEGACY_PROJECTION_REQUIRED'});await db.exec('rollback;reset role');
   }
   assert.deepEqual((await read(role,rawOpt,[])).single.body,changed);
  }
  assert.deepEqual(await currentState(),beforeDrift);
  await insertMap(pathMN,legacyTable,nativeTable);
  // A stale mapping matching neither current block nor canonical cannot
  // overwrite an ordinary current edit. Simulate a stale map after rollback.
  const ordinaryNow=structuredClone(changed);ordinaryNow.sections[0].blocks[0]={type:'p',text:'Current ordinary replacement'};
  await db.query('update tutorial_catalog set body=$2,revision=10 where id=$1',[id,ordinaryNow]);
  const staleMap=await db.query('select 1 from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 and path=$2::text[]',[id,pathMN]);
  if(!staleMap.rows.length)await insertMap(pathMN,legacyTable,nativeTable);
  const safe=await read('anon','{}',[]);assert.deepEqual(safe.single.body.sections[0].blocks[0],ordinaryNow.sections[0].blocks[0]);
  assert.deepEqual(safe.single.body.translations.en.sections[0].blocks[0],oldGraph);
  // Catalog deletion cascades only this lesson's private proof rows.
  await db.query('delete from tutorial_catalog where id=$1',[id]);
  assert.equal((await db.query('select count(*)::int n from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1',[id])).rows[0].n,0);
 }finally{await db.close();}
});
