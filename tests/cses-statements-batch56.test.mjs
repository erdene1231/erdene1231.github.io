import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-56.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-3415", "3415", 601, ["5 3\nABBBC\nBBBBC\nBCAAA\nAAAAA\nAAAAA\n", "15\n"]],
 ["cses-3416", "3416", 602, ["5 3\nABBBC\nBBBBC\nBCAAA\nAAAAA\nAAAAA\n", "70\n"]],
 ["cses-3417", "3417", 603, ["5 3\nABBBC\nABABC\nABBBC\nABBBC\nCCCCC\n", "5\n14\n9\n"]],
 ["cses-3418", "3418", 604, ["5 3\nABBBC\nABABC\nABBBC\nABBBC\nCCCCC\n", "11\n38\n29\n"]],
 ["cses-3400", "3400", 605, ["5\n3 1 2\n2 0 1\n5 2 2\n9 3 5\n4 4 1\n", "6\n0\n4200\n976757050\n0\n"]],
 ["cses-1080", "1080", 606, ["aabccb\n", "3\n"]],
];
const bounds = {
 "cses-3415": "$1\\le n\\le3000$, $1\\le k\\le26$.",
 "cses-3416": "$1\\le n\\le500$, $1\\le k\\le26$.",
 "cses-3417": "$1\\le n\\le3000$, $1\\le k\\le26$.",
 "cses-3418": "$1\\le n\\le500$, $1\\le k\\le26$.",
 "cses-3400": "$1\\le t\\le1000$, $1\\le n\\le5000$, $0\\le a,b\\le n$.",
 "cses-1080": "$1\\le n\\le500$."
};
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
      assert.equal(doc.sections[3].blocks[0].text,Array.isArray(bounds[id])?bounds[id][+(doc===p.statement.translations.en)]:bounds[id]);
      const limits=doc.sections[3].blocks[1].text;
      assert.match(limits,/512 MB/);
      assert.match(limits,/1 (?:second|секунд)/u);
      assert.match(doc.sections[1].blocks[1].text,/(?:standard input|Стандарт оролтоос)/u);
      assert.match(doc.sections[2].blocks[1].text,/(?:standard output|Стандарт гаралт)/u);
      const input=doc.sections[1].blocks[0].text;
      const task=doc.sections[0].blocks[0].text;
      const out=doc.sections[2].blocks[0].text;

      if(/^cses-341[5-8]$/.test(id)) {
        assert.match(input,/first \$k\$ uppercase English letters|эхний \$k\$ том үсгийг/u);
        assert.match(task,['cses-3415','cses-3417'].includes(id)?/square subgrids|квадрат дэд/u:/rectangular subgrids|тэгш өнцөгт дэд/u);
        if(id==='cses-3415'||id==='cses-3416'){
          assert.match(task,/each of the \$k\$ alphabet letters appears at least once|үсэг тус бүр дор хаяж нэг удаа/u);
        }else{
          assert.match(task,/Interior cells may contain any letters|Хүрээн доторх үсгүүдэд нөхцөл тавихгүй/u);
          assert.match(out,/alphabet order|үсгийн дарааллаар/u);
        }
      }
      if(id==='cses-3400') {
        assert.match(task,/equal cards earn neither player|тэнцүү бол хэн ч оноо авахгүй/u);
        assert.match(task,/both players’ ordered card plays|хоёр тоглогчийн хөзрөө тавьсан дарааллаар/u);
        assert.ok(out.includes('$10^9+7$'));
      }
      if(id==='cses-1080') {
        assert.match(task,/adjacent equal pair|зэргэлдээ байгаа ижил хоёр үсгийг/u);
        assert.match(task,/pair of positions|Аль байрлалын хосыг/u);
        assert.ok(out.includes('$10^9+7$'));
      }
    }
    assert.deepEqual(validateProblem({...base,...p}).statement,p.statement);
  }
});

test('installed 091 validates batch input/output, lazy catalog omits bodies, save preserves IDs and CAS',async()=>{
  const db=await editorialDatabase({installPriority:false});
  try{
    await db.exec(read('supabase/proposals/036-new-problem-metadata-import.sql'));
    await db.exec(read('supabase/038-native-inline-problem-statements.sql'));
    await db.exec(read('supabase/039-native-inline-problem-editorials.sql'));
    await db.exec(read('supabase/091-native-problem-protocol-examples.sql'));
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
