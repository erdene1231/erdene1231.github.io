import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {applyProtocol091,protocolAvailable} from './cses-batch24-protocol-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-66.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-2180","2180",661,["4\n0 1 0 1\n2 0 1 3\n","5\n"]],
 ["cses-3159","3159",662,["5\n2 7 4 12 1\n","2 12\n7 10\n4 1\n3 3\n"]],
 ["cses-2432","2432",663,["5\n0 1 3 2 0\n1 2 2 0 1\n",".....\n..X..\n.XX.X\nXX...\n.....\n"]],
 ["cses-2131","2131",664,["5\n0 1 3 2 0\n1 2 2 0 1\n2 5 1 5 1\n0 2 5 1 2\n3 8 9 3 5\n1 4 3 7 3\n0 3 6 2 8\n","32\n.....\n..X..\n.XX.X\nXX...\n.....\n"]],
 ["cses-2115","2115",665,["101\n","1 4 1 0 \n"]],
 ["cses-2075","2075",666,["4\n2 3 1 4\n","2\n1 3\n2 3\n"]],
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
      const grid='$1\\le n\\le50$, $0\\le a_i\\le n$, $0\\le b_j\\le n$';
      const standard={
        'cses-2180':'$1\\le n\\le10^5$.',
        'cses-3159':'$2\\le n\\le1000$, $1\\le x_i\\le1000$.',
        'cses-2432':grid+'.',
        'cses-2131':grid+', $0\\le c_{ij}\\le1000$.',
        'cses-2115':'$1\\le n\\le2\\cdot10^5$.',
        'cses-2075':'$1\\le n\\le2\\cdot10^5$.',
      };
      assert.equal(bounds,standard[id]);
      if(id==='cses-2180') assert.ok(task.includes('$2\\times n$')&&task.includes('$2n$'));
      if(id==='cses-3159'){
        assert.ok(task.includes('$|a-b|$')&&task.includes('$n-1$')&&output.includes('$-1$'));
        assert.equal(doc.sections[4].blocks.at(-1).items.length,5);
      }
      if(id==='cses-2432'||id==='cses-2131') assert.ok(task.includes('$a_i$')&&task.includes('$b_j$')&&output.includes('$-1$'));
      if(id==='cses-2131') assert.match(output,/(?:maximum coin total|зоосны хамгийн их тоо)/u);
      if(id==='cses-2115'){
        assert.ok(output.includes('$n+1$'));
        assert.match(task,/(?:nonempty contiguous|хоосон биш залгаа)/u);
        assert.equal(doc.sections[0].blocks.at(-1).items.length,4);
      }
      if(id==='cses-2075') assert.match(task,/(?:do not have to minimize|хамгийн бага болгох шаардлагагүй)/u);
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
