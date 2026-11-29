import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-19.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-1751","1751",379,["5\n2 4 3 1 4\n","3 3 1 3 4\n"]],
 ["cses-1675","1675",380,["5 6\n1 2 3\n2 3 5\n2 4 2\n3 4 8\n5 1 7\n5 4 4\n","14\n"]],
 ["cses-1676","1676",381,["5 3\n1 2\n1 3\n4 5\n","4 2\n3 3\n2 3\n"]],
 ["cses-1682","1682",382,["4 5\n1 2\n2 3\n3 1\n1 4\n3 4\n","NO\n4 2\n"]],
 ["cses-1683","1683",383,["5 6\n1 2\n2 3\n3 1\n3 4\n4 5\n5 4\n","2\n1 1 1 2 2\n"]],
 ["cses-1684","1684",384,["3 5\n+ 1 + 2\n- 1 + 3\n+ 4 - 2\n","- + + + -\n"]],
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
      const standard='$1\\le n\\le10^5$, $1\\le m\\le2\\cdot10^5$, $1\\le a,b\\le n$';
      const constraints={
        'cses-1751':'$1\\le n\\le2\\cdot10^5$, $1\\le t_i\\le n$.',
        'cses-1675':standard+', $1\\le c\\le10^9$.',
        'cses-1676':standard+'.',
        'cses-1682':standard+'.',
        'cses-1683':standard+'.',
        'cses-1684':'$1\\le n,m\\le10^5$, $1\\le x\\le m$.',
      };
      assert.equal(doc.sections[3].blocks[0].text,constraints[id]);
      const limits=doc.sections[3].blocks[1].text;
      assert.match(limits,id==='cses-1675'?/128 MB/:/512 MB/);
      assert.match(limits,/1 (?:second|секунд)/u);
      const output=doc.sections[2].blocks[0].text;
      if(['cses-1675','cses-1684'].includes(id)) assert.ok(output.includes('$\\mathtt{IMPOSSIBLE}$'));
      if(id==='cses-1682') assert.ok(['YES','NO'].every(token=>output.includes('$\\mathtt{'+token+'}$')));
      if(id==='cses-1684') {
        const input=doc.sections[1].blocks[0].text;
        assert.ok(['+','-'].every(sign=>input.includes('$\\mathtt{'+sign+'}$')&&output.includes('$\\mathtt{'+sign+'}$')));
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
