import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {applyProtocol091,protocolAvailable,validatorPins} from './cses-batch24-protocol-fixture.mjs';
import {installCurrentGraphValidator} from './cses-batch48-graph-validator.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const statement = read('supabase/132-cses-bilingual-statements-batch51.sql');
const patches = JSON.parse(statement.split('$cses_payload$')[1]);
const documents = JSON.parse(read('audit/cses-statements/statement-patches-51.json'));
const bySource=new Map(documents.map(p=>[p.id,p]));
const fixture = process.env.CSES_BATCH51_PUBLIC_FIXTURE;

test('132 strictly limits this content-only acquisition to six checked CSES rows',()=>{
  assert.deepEqual(patches.map(p=>[p.id,p.number,p.revision,p.ref]),[
    ['cses-3303',571,1,'3303'],
    ['cses-1134',572,1,'1134'],
    ['cses-1702',573,1,'1702'],
    ['cses-1757',574,1,'1757'],
    ['cses-1756',575,1,'1756'],
    ['cses-2177',576,1,'2177'],
  ]);
  for(const p of patches){
    assert.equal(p.source,'CSES');
    assert.match(p.body_md5,/^[a-f0-9]{32}$/);
    assert.deepEqual(p.statement,bySource.get(p.id).statement);
    assert.deepEqual(p.statementProvenance,bySource.get(p.id).statementProvenance);
  }
  assert.ok(validatorPins.every(hash=>statement.includes(hash)));
  assert.match(statement,/2b417ded11f42f942ae989a11e131977/);
  assert.match(statement,/pg_advisory_xact_lock\(72483160\)/);
  assert.match(statement,/old\.body \?\| array\['statement','statementProvenance'\]/);
  assert.match(statement,/where problem_id=old\.problem_id and revision=old\.revision and body=old\.body/);
  assert.match(statement,/next_body-array\['statement','statementProvenance'\] is distinct from old\.body/);
});

test('exact 132 candidate joins fresh real public bodies, rejects a late stale target atomically, and edits only six rows',
  {skip:(!fixture||!protocolAvailable)&&'exact 091 and public row fixtures required'},async()=>{
  const publicFixture = JSON.parse(readFileSync(fixture,'utf8'));
  const originals=new Map(publicFixture.rows.map(row=>[row.id,row]));
  const db=await editorialDatabase({installPriority:false});
  try{
    for(const file of ['supabase/proposals/036-new-problem-metadata-import.sql','supabase/038-native-inline-problem-statements.sql','supabase/039-native-inline-problem-editorials.sql']){
      await db.exec(read(file));
    }
    await db.exec("insert into problem_sources values('CSES');select setval('problem_number_seq',1064,true)");
    await db.exec("insert into problem_catalog(problem_id,number,body,revision)values('sentinel',900,'{\"keep\":true}',9);insert into problem_changes(problem_id,action,next_body)values('sentinel','edit','{\"keep\":true}')");
    for(const p of patches){
      const base=originals.get(p.id);
      assert.ok(base.body);
      const digest=(await db.query('select md5($1::jsonb::text) hash',[base.body])).rows[0].hash;
      assert.equal(digest,p.body_md5,p.id+' guard equals raw anonymous body normalized by PostgreSQL');
      await db.query('insert into problem_catalog(problem_id,number,body,revision)values($1,$2,$3,$4)',[p.id,p.number,base.body,p.revision]);
    }
    const rows=async()=> (await db.query('select * from problem_catalog order by number')).rows;
    const history=async()=> (await db.query('select * from problem_changes order by change_id')).rows;
    const oldHistory=await history();
    const last=patches.at(-1);
    const initial=await rows();
    await assert.rejects(db.exec(statement),/132 reviewed baseline drift/);
    await db.exec('rollback');
    assert.deepEqual(await rows(),initial);
    assert.deepEqual(await history(),oldHistory);
    await applyProtocol091(db);
    // Even with the right statement policy, the old graph validator fails the preflight.
    await assert.rejects(db.exec(statement),/132 reviewed baseline drift/);
    await db.exec('rollback');
    assert.deepEqual(await rows(),initial);
    assert.deepEqual(await history(),oldHistory);
    await installCurrentGraphValidator(db);
    await db.query('update problem_catalog set revision=revision+1 where problem_id=$1',[last.id]);
    const stale=await rows();
    await assert.rejects(db.exec(statement),/132 target, revision or license baseline differs: cses-2177/);
    await db.exec('rollback');
    assert.deepEqual(await history(),oldHistory);
    assert.deepEqual(await rows(),stale);
    await db.query('update problem_catalog set revision=revision-1 where problem_id=$1',[last.id]);
    const before=await rows();
    await db.exec(statement);
    const after=await rows(), logs=await history();
    assert.equal(after.length,before.length);
    assert.deepEqual(after.find(r=>r.problem_id==='sentinel'),before.find(r=>r.problem_id==='sentinel'));
    assert.equal(logs.length,oldHistory.length+6);
    assert.deepEqual(logs.slice(0,oldHistory.length),oldHistory);
    for(const p of patches){
      const row=after.find(r=>r.problem_id===p.id), old=before.find(r=>r.problem_id===p.id);
      const log=logs.find(r=>r.problem_id===p.id);
      assert.deepEqual(row.body,{...old.body,statement:p.statement,statementProvenance:p.statementProvenance});
      assert.deepEqual([row.revision,row.number,row.archived],[old.revision+1,old.number,old.archived]);
      assert.deepEqual([log.actor_id,log.action,log.previous_body,log.next_body],[null,'edit',old.body,row.body]);
    }
    assert.equal((await db.query('select last_value from problem_number_seq')).rows[0].last_value,1064);
    assert.equal((await db.query('select count(*) count from progress')).rows[0].count,1);
    await assert.rejects(db.exec(statement),/132 target, revision or license baseline differs/);
    await db.exec('rollback');
    assert.deepEqual(await history(),logs);
    assert.deepEqual(await rows(),after);
  }finally{await db.close();}
});
