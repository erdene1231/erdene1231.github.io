import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {nativeGraphDatabase} from './native-graph-database.mjs';

const sql = name => readFileSync('supabase/' + name + '.sql', 'utf8');
const proposal = sql('proposals/graph-library-writer-v152');
const marker = '__erdeneGraphWriter';
const marked = document => ({...document, [marker]:152});
const saver = 'public.save_my_studio_graph(uuid,text,jsonb,integer)';
const predicate = 'study_private.graph_v152_fields(jsonb)';

// Actual splitGraphForLibrary(...).document from the 23-module v150 serializer
// at a91afab06861d21787b32ef66a10dfbb058d50e8. It moved the managed layer
// into tutorialFields, which is absent from the graph-library RPC document.
const legacyDocument = {
  type:'diagram', kind:'graph', nodes:[{id:'a', label:'A', x:25, y:30}], edges:[], edgeStyles:[]
};
const layered = {...legacyDocument, layers:[{name:'Main', members:[['node','a']], locked:true}]};
const pinned = {...legacyDocument, nodes:[{...legacyDocument.nodes[0], fixed:false}]};
const board = heightUnits => ({...legacyDocument, artboard:{width:800, height:480, heightUnits}});
const lesson = block => ({sections:[{title:'Example', blocks:[block]}]});
const needsUpgrade = {code:'22023', message:'GRAPH_WRITER_UPGRADE_REQUIRED'};
const badProtocol = {code:'22023', message:'INVALID_GRAPH_WRITER_PROTOCOL'};

test('graph saver rejects an old serializer at the current revision and preserves library permissions', async () => {
  const db = await nativeGraphDatabase();
  const query = async (sql, args=[]) => (await db.query(sql,args)).rows;
  const scalar = async (sql, args=[]) => (await query(sql,args))[0].value;
  const actor = '00000000-0000-0000-0000-000000000152';
  const other = '00000000-0000-0000-0000-000000000153';
  const role = async (name, id='') => {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
    await db.exec('set role ' + name);
  };
  const save = (id, name, doc, revision) => scalar(
    'select public.save_my_studio_graph($1,$2,$3::jsonb,$4) value',
    [id,name,JSON.stringify(doc),revision]);
  const get = id => scalar('select public.get_my_studio_graph($1) value',[id]);
  const meta = () => query(`select p.oid,p.proowner,p.prosecdef,p.provolatile,p.proacl::text,p.proconfig,
    c.relacl::text,c.relrowsecurity,c.relforcerowsecurity from pg_proc p,pg_class c
    where p.oid=$1::regprocedure and c.oid='study_private.graph_studio_documents'::regclass`,[saver]);
  try {
    for (const name of ['178-graph-edge-curves','proposals/graph-studio-layers','proposals/semantic-table-projection']) {
      await db.exec(sql(name));
    }
    await assert.rejects(db.exec(proposal), /requires the reviewed canvas/);
    await db.exec('rollback');
    assert.equal(await scalar('select to_regprocedure($1)::text value',[predicate]),null);
    await db.exec(sql('proposals/graph-canvas-height-force'));
    const permissions = await meta();
    await db.query('insert into auth.users values($1),($2)',[actor,other]);
    await role('authenticated',actor);
    // Existing v151 rows can be created before the guard is installed.
    const original = await save(null,'Layered fixture',layered,0);
    await role('postgres');
    await db.exec(proposal);
    assert.deepEqual(await meta(),permissions);
    assert.deepEqual(await query(`select md5(pg_get_functiondef(oid)) hash from pg_proc
      where oid in ($1::regprocedure,$2::regprocedure) order by hash`,[predicate,saver]),[
      {hash:'056f15f0d649f5d4105f18236422fc83'},{hash:'dc816516c9c6864f152c411571661ca8'}]);
    await assert.rejects(db.exec(proposal), /requires the reviewed canvas/);
    await db.exec('rollback');
    const protectedFields = doc => scalar('select study_private.graph_v152_fields($1::jsonb) value',[JSON.stringify(doc)]);
    for (const block of [layered,pinned,board(50),board(100.25),{...legacyDocument,lessonGrid:{kind:'table'}}]) {
      assert.equal(await protectedFields(block),true);
      assert.equal(await protectedFields(lesson(block)),true);
      assert.equal(await protectedFields({translations:{en:lesson(block)}}),true);
      assert.equal(await protectedFields({translations:{mn:{},en:{sections:[{},...lesson(block).sections]}}}),true);
    }
    for (const value of [null, false, 'layers', [null], {}, {sections:null}, {translations:{en:1}},
      {sections:[{blocks:[{type:'text',text:'fixed',layers:[]}]}]}, legacyDocument, board(100), board(1000)]) {
      assert.equal(await protectedFields(value),false);
    }
    await role('anon');
    await assert.rejects(save(original.id,'No permission',legacyDocument,1),{code:'42501'});
    await role('authenticated',other);
    await assert.rejects(save(original.id,'Other user',legacyDocument,original.revision),{code:'P0002'});
    await assert.rejects(db.query('select study_private.graph_v152_fields($1)',[layered]),{code:'42501'});
    await role('authenticated',actor);
    await assert.rejects(save(original.id,'Stale',legacyDocument,original.revision+1),{code:'40001'});
    await assert.rejects(save(original.id,'Layer lost',legacyDocument,original.revision),needsUpgrade);
    await assert.rejects(save(original.id,'Unmarked no-op',layered,original.revision),needsUpgrade);
    assert.deepEqual(await get(original.id),original);
    const edited = await save(original.id,'Updated layer',marked({...layered,caption:'New caption'}),original.revision);
    assert.equal(edited.revision,original.revision+1);
    assert.deepEqual((await get(original.id)).document,{...layered,caption:'New caption'});

    let plain = await save(null,'Simple graph',legacyDocument,0);
    plain = await save(plain.id,'Legacy update',board(100),plain.revision);
    assert.deepEqual(plain.document,board(100));
    for (const rich of [layered,pinned,board(50),board(100.25)]) {
      await assert.rejects(save(null,'Unsupported create',rich,0),needsUpgrade);
      await assert.rejects(save(plain.id,'Unsupported update',rich,plain.revision),needsUpgrade);
      assert.deepEqual(await get(plain.id),plain);
      const created = await save(null,'New format '+richKey(rich),marked(rich),0);
      assert.deepEqual(created.document,rich);
      await assert.rejects(save(created.id,'Legacy overwrite',legacyDocument,created.revision),needsUpgrade);
      assert.deepEqual(await get(created.id),created);
      const converted = await save(created.id,created.name,marked(legacyDocument),created.revision);
      assert.deepEqual(converted.document,legacyDocument);
      assert.equal((await save(created.id,created.name,legacyDocument,converted.revision)).revision,converted.revision+1);
    }
    for (const invalid of [null,false,true,'152',151,153,{},[152]]) {
      await assert.rejects(save(plain.id,'Invalid marker',{...legacyDocument,[marker]:invalid},plain.revision),badProtocol);
    }
    for (const malformed of [null,'152',152,[],[marker]]) {
      await assert.rejects(save(plain.id,'Invalid input',malformed,plain.revision),{code:'22023'});
    }
    await assert.rejects(save(plain.id,'Updated layer',marked(legacyDocument),plain.revision),{code:'23505',message:'GRAPH_NAME_TAKEN'});
    assert.deepEqual(await get(plain.id),plain);
    await role('postgres');
    assert.equal(await scalar('select count(*)::int value from study_private.graph_studio_documents where document ? $1',[marker]),0);
  } finally {
    await db.close();
  }
});

function richKey(graph) {
  if (graph.layers) return 'layers';
  if (graph.artboard) return 'height ' + graph.artboard.heightUnits;
  return 'fixed';
}
