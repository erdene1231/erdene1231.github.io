import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import {dualReaderDatabase,fixtureActor} from './tutorial-dual-reader-database.mjs';
import {planGraphHeight} from '../graph-height.js';
import {asSemanticTable} from '../tutorial-graph-studio.js';

const legacy={type:'table',headers:['Colors','Math'],rows:[['$x$','blue']],
  gridPresentation:{merges:[],colors:[{row:0,col:1,color:'#123456'}],fontSizes:[{row:-1,col:0,size:18}]}};
const modern=asSemanticTable(legacy);
const path=['sections','0','blocks','0'];
const english=['translations','en',...path];
const sections=(block,prose='Adjacent text')=>[{title:'Table',blocks:[structuredClone(block),{type:'p',text:prose}]}];
const body=(id,block=legacy)=>({id,title:'Хүснэгт',summary:'Fixture',category:'Test',levelKey:'beginner',level:'Анхан шат',
  order:900,related:[],prerequisiteIds:[],sections:sections(block),
  translations:{en:{title:'Table',summary:'Example',sections:sections(block)}}});
const gateError={code:'22023',message:'PUBLIC_READER_COMPATIBILITY_REQUIRED'};

test('reviewed reader mappings protect both editions across publication, changes, hide, restore and rollback',async()=>{
 const db=await dualReaderDatabase({actors:[fixtureActor]});
 const id='dual-reader-mapping', original=body(id), canonical=body(id,modern);
 const one=async(sql,params=[])=>(await db.query(sql,params)).rows[0]?.v;
 const rpc=(name,...args)=>one('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') v',args);
 const role=async(name,subject='')=>{
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[subject]);
  await db.exec('set role '+name);
 };
 const author=()=>role('authenticated',fixtureActor),owner=()=>role('postgres');
 const stage=(p,rev=7,src=legacy,dst=modern)=>one(
  'select study_private.stage_tutorial_reader_legacy_block($1,$2::text[],$3,$4,$5) v',[id,p,rev,src,dst]);
 const entries=()=>one('select count(*)::int v from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1',[id]);
 const current=()=>one('select jsonb_build_array(body,revision,published) v from tutorial_catalog where id=$1',[id]);
 const update=(doc,rev,visible=true)=>db.query('update tutorial_catalog set body=$2,revision=$3,published=$4 where id=$1',[id,doc,rev,visible]);
 const header=value=>db.query("select set_config('request.headers',$1,false)",[JSON.stringify(value)]);
 const reads=async(canonical=false)=>{
  await role('anon');await header(canonical?{'x-erdene-tutorial-reader':'canonical-v1'}:{});
  const detail=await rpc('get_published_tutorial',id),all=await rpc('get_tutorials');
  await owner();
  return {detail,all};
 };
 const visible=async(oldDoc,newDoc,revision)=>{
  const legacyRead=await reads(),canonicalRead=await reads(true);
  const index=result=>result.all.map(row=>[row.body.id,row.body.order,row.revision]);
  assert.deepEqual(index(legacyRead),index(canonicalRead));
  assert(legacyRead.all.length>1); // The baseline also includes other public lesson fixtures.
  const orders=legacyRead.all.map(row=>row.body.order);
  assert.deepEqual(orders,[...orders].sort((a,b)=>a-b));
  for(const [result,expected] of [[legacyRead,oldDoc],[canonicalRead,newDoc]]){
   const listed=result.all.find(row=>row.body.id===id);
   if(expected===null){assert.equal(listed,undefined);assert.equal(result.detail,null);continue;}
   assert.deepEqual(listed,{body:expected,revision});
   assert.deepEqual(result.detail.body,expected);assert.equal(result.detail.revision,revision);
  }
 };
 const denied=fn=>assert.rejects(fn,gateError);
 const guardPair=(a,b)=>one('select study_private.tutorial_reader_conversion_matches($1,$2) v',[a,b]);
 try{
  await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,7,true)',[id,original]);
  await denied(update(canonical,8));assert.deepEqual(await current(),[original,7,true]);
  await assert.rejects(stage(path,8),{code:'40001'});
  await assert.rejects(stage(path,7,{...legacy,headers:['wrong']}),{code:'22023'});
  await assert.rejects(stage(['sections','0','blocks','1']),{code:'22023'});
  const wrong=structuredClone(modern);wrong.shapes[0].rows[0][0]='wrong';
  await assert.rejects(stage(path,7,legacy,wrong),{code:'22023'});
  const wrongStyle=structuredClone(modern);wrongStyle.shapes[0].cellColors['0,1']='#ffffff';
  await assert.rejects(stage(path,7,legacy,wrongStyle),{code:'22023'});
  for(const text of ['$unclosed','\\(q\\)','\\begin{equation}x\\end{equation}','\\ref{q}']){
   const src=structuredClone(legacy);src.rows[0][0]=text;
   const dst=structuredClone(modern);dst.shapes[0].rows[0][0]=text;
   assert.equal(await guardPair(src,dst),false);
  }
  const merged=structuredClone(legacy);merged.gridPresentation.merges=[{row:0,col:0,rowSpan:1,colSpan:2}];
  const mergedDst=structuredClone(modern);mergedDst.shapes[0].merges=[[0,0,1,2]];
  assert.equal(await guardPair(merged,mergedDst),false);
  merged.rows[0][1]=merged.rows[0][0];mergedDst.shapes[0].rows[0][1]=merged.rows[0][0];
  assert.equal(await guardPair(merged,mergedDst),true);
  merged.gridPresentation.fontSizes.push({row:0,col:1,size:20});
  mergedDst.shapes[0].cellFontSizes={'0,1':20};mergedDst.lessonGrid.presentation.fontSizes.push('0,1');
  assert.equal(await guardPair(merged,mergedDst),false);
  const layered={...modern,layers:[{name:'Invented',members:[]}]};
  await assert.rejects(stage(path,7,legacy,layered),{code:'22023'});
  for(const login of ['anon','authenticated','service_role']){
   await role(login,login==='authenticated'?fixtureActor:'');
   await assert.rejects(stage(path),{code:'42501'});
  }
  await role('postgres',fixtureActor);await assert.rejects(stage(path),{code:'42501'});
  await owner();
  await db.query('insert into tutorial_drafts(tutorial_id,editor_id,body,base_revision,revision) values($1,$2,$3,7,1)',[id,fixtureActor,original]);
  await assert.rejects(stage(path),{code:'40001',message:'Active tutorial draft prevents staging.'});
  await db.query('delete from tutorial_drafts where tutorial_id=$1',[id]);
  await db.exec('begin');await stage(path);await denied(update(canonical,8));await db.exec('rollback');
  assert.equal(await entries(),0);assert.deepEqual(await current(),[original,7,true]);
  await stage(path);await stage(english);
  await denied(update(canonical,9));assert.deepEqual(await current(),[original,7,true]);
  // A metadata-only legacy update invalidates a staged source revision.
  await update({...original,title:'Revised legacy'},8);assert.equal(await entries(),0);
  await denied(update(canonical,9));
  await db.exec('begin');await stage(path,8);await stage(english,8);await update(canonical,9);await db.exec('commit');
  await visible(original,canonical,9);
  await author();await header({});
  assert.deepEqual((await rpc('get_published_tutorial',id)).body,original);
  const editor=await rpc('admin_tutorial_document',id);
  assert.deepEqual(editor.current.body,canonical);assert.equal(editor.current.revision,9);assert.equal(editor.draft,null);
  const prose=structuredClone(editor.current.body);prose.title='Published revision';prose.sections[0].blocks[1].text='Шинэ тайлбар';
  prose.translations.en.sections[0].blocks[1].text='The published English paragraph changed.';
  const oldView=structuredClone(prose);oldView.sections[0].blocks[0]=legacy;oldView.translations.en.sections[0].blocks[0]=legacy;
  // Real publication procedure traverses BEFORE INSERT and BEFORE UPDATE on upsert.
  await author();
  const marked={...prose,__erdeneGraphWriter:152};
  const draft=await rpc('admin_save_tutorial_draft',id,marked,editor.current.revision,0,fixtureActor);
  const publish=await rpc('admin_publish_tutorial_draft',id,marked,9,draft.revision,fixtureActor);
  assert.equal(publish.revision,10);assert.deepEqual(publish.body,prose);assert.equal(publish.draft,null);
  await owner();await visible(oldView,prose,10);
  const moved=structuredClone(prose);moved.sections[0].blocks.reverse();
  await denied(update(moved,11));
  const altered=structuredClone(prose);altered.sections[0].blocks[0].shapes[0].rows[0][1]='cyan';
  await denied(update(altered,11));
  assert.equal(await entries(),2);assert.deepEqual(await current(),[prose,10,true]);
  await update(prose,11,false);await visible(null,null);assert.equal(await entries(),2);
  await assert.rejects(stage(path,11),{code:'40001'});
  await update(prose,12,true);await visible(oldView,prose,12);
  await update(prose,13,false);await update(altered,14,false);assert.equal(await entries(),1);
  await denied(update(altered,15,true));await visible(null,null);
  // Restore only the remaining exact English mapping; reset the changed MN block to source.
  const partial=structuredClone(prose);partial.sections[0].blocks[0]=legacy;
  await update(partial,15,true);await visible(oldView,partial,15);assert.equal(await entries(),1);
  await update(oldView,16,true);await visible(oldView,oldView,16);assert.equal(await entries(),0);
  await denied(update(prose,17));
  await db.exec('begin');await stage(path,16);await stage(english,16);await update(prose,17);await db.exec('commit');
  // Path shifts can be saved privately. Publication must leave the saved
  // draft, both overlay rows, catalog and the previous publication history intact.
  const publicationState=async()=>({
   catalog:await one('select to_jsonb(c) v from tutorial_catalog c where id=$1',[id]),
   history:(await db.query('select * from tutorial_changes where tutorial_id=$1 order by change_id',[id])).rows,
   overlays:(await db.query('select * from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1 order by path',[id])).rows
  });
  const beforeShift=await publicationState();
  assert.equal(beforeShift.catalog.revision,17);assert.deepEqual(beforeShift.catalog.body,prose);
  assert.equal(beforeShift.history.length,1);assert.equal(beforeShift.history[0].revision,10);
  assert.deepEqual(beforeShift.history[0].new_body,prose);assert.equal(beforeShift.overlays.length,2);
  await author();await header({});
  const reopen=await rpc('admin_tutorial_document',id);
  const shifted=structuredClone(reopen.current.body);
  shifted.translations.en.sections[0].blocks.unshift({type:'p',text:'Inserted before the mapped visual.'});
  const payload={...shifted,__erdeneGraphWriter:152};
  const savedShift=await rpc('admin_save_tutorial_draft',id,payload,reopen.current.revision,0,fixtureActor);
  assert.deepEqual(savedShift.body,shifted);assert.equal(savedShift.base_revision,17);assert.equal(savedShift.revision,1);
  await denied(rpc('admin_publish_tutorial_draft',id,payload,savedShift.base_revision,savedShift.revision,fixtureActor));
  const recovered=await rpc('admin_tutorial_document',id);
  assert.deepEqual(recovered.current,reopen.current);assert.deepEqual(recovered.draft,savedShift);
  await owner();assert.deepEqual(await publicationState(),beforeShift);await visible(oldView,prose,17);
  await db.query('delete from tutorial_catalog where id=$1',[id]);assert.equal(await entries(),0);
  const fresh=body('fresh-unsupported',modern);
  await denied(db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,1,true)',[fresh.id,fresh]));
  await author();const saved=await rpc('admin_save_tutorial_draft',fresh.id,{...fresh,__erdeneGraphWriter:152},0,0,fixtureActor);
  assert.deepEqual(saved.body,fresh);await denied(rpc('admin_publish_tutorial_draft',fresh.id,{...fresh,__erdeneGraphWriter:152},0,saved.revision,fixtureActor));
  await owner();

  // Padded pairs remain auditable by the conversion matcher, but the first
  // rollout can stage only exact ("lossless") artboard or semantic mappings.
  for(const [pixelHeight,result] of [[320,'padded'],[400,'exact']]){
   const graph={type:'diagram',kind:'graph',artboard:{width:800,height:pixelHeight},nodes:[{id:'A',x:30,y:24,label:'Node'}],edges:[]};
   const before=body('artboard-hold-'+result,graph),mapped=planGraphHeight(graph);
   assert.equal(mapped.kind,result);assert.equal(await guardPair(graph,mapped.document),true);
   await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,1,true)',[before.id,before]);
   const staging=one('select study_private.stage_tutorial_reader_legacy_block($1,$2::text[],1,$3,$4) v',[before.id,path,graph,mapped.document]);
   if(result==='padded'){
    await assert.rejects(staging,{code:'22023',message:'PADDED_TUTORIAL_READER_CONVERSION_HELD'});
    assert.deepEqual(await rpc('get_published_tutorial',before.id).then(x=>x.body),before);
   }else await staging;
   assert.equal(await one('select count(*)::int v from study_private.tutorial_reader_legacy_blocks where tutorial_id=$1',[before.id]),result==='padded'?0:1);
  }

  // Every reviewed published source/canonical pair is public data in these immutable files.
  // No lesson data is loaded into the fixture for this conversion proof.
  for(const [file,count] of [['public-review',376],['artboard-review',28]]){
   const json=JSON.parse(gunzipSync(readFileSync(new URL('../audit/tutorial-visual-inventory/'+file+'.json.gz',import.meta.url))));
   let reviewed=0;
   for(const p of json.plans)for(const op of p.positions){
    if(!await one('select study_private.graph_v152_fields($1) v',[op.after]))continue;
    assert.equal(await guardPair(op.before,op.after),true);reviewed++;
    if(op.kind==='padded'){
     const bad=structuredClone(op.after);bad.nodes[0].y+=0.000001;
     assert.equal(await guardPair(op.before,bad),false);
    }
   }
   assert.equal(reviewed,count);
  }
 }finally{await db.close();}
});
