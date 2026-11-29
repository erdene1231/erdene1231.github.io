import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-16.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-1193","1193",361,["5 8\n########\n#.A#...#\n#.##.#B#\n#......#\n########\n","YES\n9\nLDDRRRRRU\n"]],
 ["cses-1666","1666",362,["4 2\n1 2\n3 4\n","1\n2 3\n"]],
 ["cses-1667","1667",363,["5 5\n1 2\n1 3\n1 4\n2 3\n5 4\n","3\n1 4 5\n"]],
 ["cses-1668","1668",364,["5 3\n1 2\n1 3\n4 5\n","1 2 2 1 2\n"]],
 ["cses-1669","1669",365,["5 6\n1 3\n1 2\n5 3\n1 5\n2 4\n4 5\n","4\n3 5 1 3\n"]],
 ["cses-1194","1194",366,["5 8\n########\n#M..A..#\n#.#.M#.#\n#M#..#..\n#.######\n","YES\n5\nRRDDR\n"]],
];
const fixtures = new Map(batch.map(p=>[p.id, seed.find(item=>item.id===p.id)]));

test('existing CSES identities, bilingual native statements, literal samples and visible separate license',()=>{
  assert.equal(batch.length,official.length);
  for(const [index,p] of batch.entries()){
    const [id,ref,number,examples]=official[index], base=fixtures.get(p.id), prov=p.statementProvenance;
    const url='https://cses.fi/problemset/task/'+ref;
    assert.deepEqual([base.id,base.number,base.ref,base.url.replace(/\/$/,''),base.title],[id,number,ref,url,p.title]);
    assert.equal(base.source,'CSES');
    assertProblemStatementReady(p);
    assert.deepEqual(mathProseWarnings(p.statement),[]);
    assert.equal(prov.rightsBasis,'licensed');
    assert.equal(prov.rightsReference,notice);
    assert.equal(prov.licenseUrl,license);
    assert.equal(prov.sourceUrl,url);
    assert.equal(prov.sourceSha256,p.source_html_sha256);
    for(const doc of[p.statement,p.statement.translations.en]){
      assert.deepEqual(samples(doc),examples);
      const blocks=doc.sections[5].blocks;
      const runs=blocks[0].content;
      assert.deepEqual(runs.filter(x=>x.href).map(x=>x.href),[url,license,notice]);
      assert.ok(runs.some(x=>x.text.includes('Antti Laaksonen')));
      assert.equal(doc.sections[3].blocks.length,2);
      if(id==='cses-1193'||id==='cses-1194'){
        assert.equal(doc.sections[3].blocks[0].text,'$1\\le n,m\\le1000$.');
        const syntax=doc.sections[1].blocks[0].text;
        for(const token of ['.','\\#','A',id==='cses-1193'?'B':'M']){
          assert.ok(syntax.includes('$\\mathtt{'+token+'}$'));
        }
        const output=doc.sections[2].blocks[0].text;
        for(const token of ['YES','NO','D','U','L','R']){
          assert.ok(output.includes('$\\mathtt{'+token+'}$'));
        }
        if(id==='cses-1194') assert.ok(output.includes('$n\\cdot m$'));
      }else{
        const lower=id==='cses-1667'?2:1;
        assert.equal(doc.sections[3].blocks[0].text,'$'+lower+'\\le n\\le10^5$, $1\\le m\\le2\\cdot10^5$, $1\\le a,b\\le n$.');
      }

    }
    assert.deepEqual(validateProblem({...base,...p}).statement,p.statement);
  }
});

test('exact migration 038 validates, lazy catalog omits bodies, save preserves IDs and CAS',async()=>{
  const db=await editorialDatabase({installPriority:false});
  try{
    await db.exec(read('supabase/proposals/036-new-problem-metadata-import.sql'));
    await db.exec(read('supabase/038-native-inline-problem-statements.sql'));
    const admin = '00000000-0000-0000-0000-000000000001';
    await db.query('insert into admin_accounts(user_id) values ($1)',[admin]);
    await db.exec("insert into problem_sources(name)values('CSES');select setval('problem_number_seq',1200,true)");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[admin]);
    for(const p of batch){
      const base=fixtures.get(p.id),patch={statement:p.statement,statementProvenance:p.statementProvenance};
      await db.query('select validate_native_problem_statement($1,$2)',[p.statement,p.statementProvenance]);
      await db.query('insert into problem_catalog(problem_id,number,body,revision)values($1,$2,$3,$4)',[p.id,p.number,base,7]);
      const saved=(await db.query('select admin_save_problem($1,$2,$3) saved',[{...base,...patch},p.number,7])).rows[0].saved;
      assert.deepEqual([saved.id,saved.number,saved.ref,saved.url,saved.title,saved.revision],[p.id,p.number,p.ref,base.url,p.title,8]);
      assert.deepEqual(saved.statement,p.statement);
      assert.deepEqual(saved.statementProvenance,p.statementProvenance);
      await assert.rejects(db.query('select admin_save_problem($1,$2,$3)',[{...base,...patch},p.number,7]),e=>e.code==='40001');
    }
    const catalog=(await db.query('select get_catalog() result')).rows[0].result;
    assert.deepEqual(catalog.knownIds.slice().sort(),batch.map(p=>p.id).sort());
    assert.ok(catalog.problems.every(p=>p.hasStatement&&!('statement'in p)&&!('statementProvenance'in p)));
    assert.equal((await db.query('select count(*) count from problem_changes')).rows[0].count,6);
    assert.equal((await db.query('select count(*) count from progress')).rows[0].count,1);
    assert.equal((await db.query('select last_value from problem_number_seq')).rows[0].last_value,1200);
  }finally{await db.close();}
});
