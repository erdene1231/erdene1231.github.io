import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {applyProtocol091,protocolAvailable} from './cses-batch24-protocol-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-57.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-2229","2229",607,["4 3\n","6\n"]],
 ["cses-2176","2176",608,["5 4\n","2728\n"]],
 ["cses-2228","2228",609,["6 4\n","1560\n"]],
 ["cses-1078","1078",610,["3 1\n2 2\n","2\n"]],
 ["cses-1075","1075",611,["5\n","14\n"]],
 ["cses-2429","2429",612,["5\n.....\n..AB.\n.....\nB....\n...A.\n","16\n"]],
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
      const limits=doc.sections[3].blocks[1].text;
      assert.match(limits,/512 MB/);
      assert.match(limits,/1 (?:second|секунд)/u);
      assert.match(doc.sections[1].blocks[1].text,/(?:standard input|Стандарт оролтоос)/u);
      assert.match(doc.sections[2].blocks[1].text,/(?:standard output|Стандарт гаралт)/u);
      const bounds=doc.sections[3].blocks[0].text;
      const output=doc.sections[2].blocks[0].text;
      const task=doc.sections[0].blocks[0].text;
      const input=doc.sections[1].blocks[0].text;
      const standard={
        'cses-2229':'$1\\le n\\le500$, $0\\le k\\le\\frac{n(n-1)}{2}$.',
        'cses-2176':'$1\\le n\\le500$, $1\\le k\\le n^2$.',
        'cses-2228':'$1\\le k\\le n\\le10^6$.',
        'cses-1078':'$1\\le n\\le10^6$, $1\\le m\\le1000$, $1\\le y,x\\le n$.',
        'cses-1075':'$1\\le n\\le1000$.',
        'cses-2429':'$2\\le n\\le500$.',
      };
      assert.equal(bounds,standard[id]);
      assert.ok(output.includes('$10^9+7$'));
      if(id==='cses-2229'){
        assert.ok(task.includes('$i<j$')&&task.includes('$p_i>p_j$'));
        const extra=doc.sections[0].blocks[1].text;
        assert.equal(extra.match(/\$\[[0-9,]+\]\$/g).length,6);
      }
      if(id==='cses-2176') assert.match(task,/(?:diagonal in either direction|Аль нэг чиглэлийн ижил диагональ)/u);
      if(id==='cses-2228'){
        assert.match(task,/(?:at least once|дор хаяж нэг удаа)/u);
        assert.match(doc.sections[0].blocks[1].text,/\[1,3,1,4,3,2\].*\[2,2,1,3,4,2\]/u);
      }
      if(id==='cses-1078'){
        assert.match(input,/(?:row \$y\$ and column \$x\$|мөр \$y\$, багана \$x\$)/u);
        assert.match(input,/(?:Neither endpoint is trapped|Эхлэх болон төгсөх нүдэнд занга байхгүй)/u);
      }
      if(id==='cses-1075') assert.match(task,/(?:absolute value|абсолют утга)/u);
      if(id==='cses-2429'){
        assert.match(task,/(?:exactly one A and exactly one B|яг нэг A, яг нэг B)/u);
        assert.match(input,/(?:at most one A and at most one B|нэгээс олон A, нэгээс олон B байхгүй)/u);
      }
      assert.ok(!('exampleMode' in doc));
    }
    assert.deepEqual(validateProblem({...base,...p}).statement,p.statement);
  }
});

test('exact installed 091 validator, lazy catalog, and revision CAS', {skip:!protocolAvailable&&'exact 091 fixture not available'},async()=>{
  const db=await editorialDatabase({installPriority:false});
  try{
    await db.exec(read('supabase/proposals/036-new-problem-metadata-import.sql'));
    await db.exec(read('supabase/038-native-inline-problem-statements.sql'));
    await db.exec(read('supabase/039-native-inline-problem-editorials.sql'));
    await applyProtocol091(db);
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
