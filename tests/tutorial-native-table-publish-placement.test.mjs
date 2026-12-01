import assert from 'node:assert/strict';
import test from 'node:test';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {fixtureActor,nativeTablePublishDatabase} from './tutorial-native-table-publish-database.mjs';

const mn=['sections','0','blocks','0'],en=['translations','en',...mn];
const table=(value,key)=>({type:'table',headers:['Value'],rows:[[value]],...(key?{key}:{})});
const clone=structuredClone;
const mark=body=>({...body,__erdeneGraphWriter:152});
const doc=(id,primary,english)=>({id,order:19,levelKey:'beginner',title:'Хүснэгт',sections:[{blocks:primary}],
 translations:{en:{title:'Tables',sections:[{blocks:english}]}}});

test('duplicate stable keys and cross-edition table moves are held and a raw-distinct saved draft survives',async()=>{
 const db=await nativeTablePublishDatabase({actors:[fixtureActor]});
 const rpc=async(name,...args)=>(await db.query('select public.'+name+'('+args.map((x,i)=>'$'+(i+1)).join(',')+') v',args)).rows[0].v;
 const role=async(actor=false)=>{
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[actor?fixtureActor:'']);
  if(actor)await db.exec('set role authenticated');
 };
 const seed=async(id,mnTables,enTables)=>{
  await role();
  const prior=doc(id,mnTables,enTables),modern=doc(id,mnTables.map(b=>asSemanticTable(b)),enTables.map(b=>asSemanticTable(b)));
  await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,4,true)',[id,prior]);
  await db.exec('begin');
  for(const [tables,path] of [[mnTables,mn],[enTables,en]])for(const [i,source] of tables.entries()){
   await db.query('select study_private.stage_tutorial_reader_legacy_block($1,$2::text[],4,$3,$4)',[id,[...path.slice(0,-1),String(i)],source,asSemanticTable(source)]);
  }
  await db.query('update tutorial_catalog set body=$2,revision=5 where id=$1',[id,modern]);await db.exec('commit');
  return modern;
 };
 const refused=async(id,body)=>{
  await role(true);
  const saved=await rpc('admin_save_tutorial_draft',id,mark(body),5,0,fixtureActor);
  await assert.rejects(rpc('admin_publish_tutorial_draft',id,mark(body),5,saved.revision,fixtureActor),
   {code:'22023',message:'PUBLIC_READER_COMPATIBILITY_REQUIRED'});
  const state=await rpc('admin_tutorial_document',id);
  assert.equal(state.current.revision,5);assert.deepEqual(state.draft,saved);
 };
 try{
  const keys=await seed('synthetic-duplicate-key',[table('First','repeat'),table('Second','repeat')],[table('English')]);
  const duplicateChange=clone(keys);duplicateChange.sections[0].blocks[0].shapes[0].rows=[['New']];
  await refused(keys.id,duplicateChange);
  const source=await seed('synthetic-edition-swap',[table('Монгол')],[table('English')]);
  const swapped=clone(source);
  [swapped.sections[0].blocks[0],swapped.translations.en.sections[0].blocks[0]]=
   [swapped.translations.en.sections[0].blocks[0],swapped.sections[0].blocks[0]];
  await refused(source.id,swapped);
  const raw=await seed('synthetic-raw-retained-draft',[table('Same')],[table('Same')]);
  raw.sections[0].blocks[0].shapes[0].rows=[['Зассан']];
  await role(true);
  const saved=await rpc('admin_save_tutorial_draft',raw.id,JSON.stringify(mark(raw)).replace('"order":19,','"order":19.00,'),5,0,fixtureActor);
  const out=await rpc('admin_publish_tutorial_draft',raw.id,mark(raw),5,saved.revision,fixtureActor);
  assert.equal(out.revision,6);assert.equal(out.draft.base_revision,6);assert.equal(out.draft.revision,saved.revision+1);
  await role();
  const [{draft,catalog}]=(await db.query("select d.body->'order' as parsed,(d.body->'order')::text draft,(c.body->'order')::text catalog from tutorial_drafts d join tutorial_catalog c on c.id=d.tutorial_id where d.tutorial_id=$1",[raw.id])).rows;
  assert.equal(draft,'19.00');assert.equal(catalog,'19');
 }finally{await db.close();}
});
