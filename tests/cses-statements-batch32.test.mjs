import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {applyProtocol091,protocolAvailable} from './cses-batch24-protocol-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-32.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-1096","1096",457,["8\n","125\n"]],
 ["cses-1723","1723",458,["3 4 8\n1 2\n2 3\n3 1\n3 2\n","2\n"]],
 ["cses-1724","1724",459,["3 4 8\n1 2 5\n2 3 4\n3 1 1\n3 2 2\n","27\n"]],
 ["cses-3154","3154",460,["3 3\n2 0 1 7\n1 2 0 0\n1 3 1 2\n","2 1000000006 3\n"]],
 ["cses-3355","3355",461,["3\n5\n30\n322266\n","2 1 0 0\n1 2 3 4\n314 159 265 358\n"]],
 ["cses-3406","3406",462,["5\n1\n2\n3\n42\n1337\n","1\n2\n1\n2\n3\n"]],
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
      const graph='$1\\le n\\le100$, $1\\le m\\le n(n-1)$, $1\\le k\\le10^9$, $1\\le a,b\\le n$';
      const constraints={
        'cses-1096':'$1\\le n\\le10^{18}$.',
        'cses-1723':graph+'.',
        'cses-1724':graph+', $1\\le c\\le10^9$.',
        'cses-3154':'$1\\le n,m\\le500$, $0\\le a_{i,j},b_i<10^9+7$.',
        'cses-3406':'$1\\le t\\le100$, $1\\le n\\le10^{12}$.',
      };
      const bound=doc.sections[3].blocks[0].text;
      if(id==='cses-3355'){
        assert.ok(bound.startsWith('$1\\le t\\le1000$, $0\\le n\\le10^7$.'));
        assert.match(bound,/(?:sum|нийлбэр).*?\$10\^7\$/iu);
      } else assert.equal(bound,constraints[id]);
      if(id==='cses-1096') assert.ok(['$3+3+4$','$1+4+1+4$','$1+1+6+1+1$'].every(v=>doc.sections[4].blocks.at(-1).text.includes(v)));
      if(id==='cses-1723') assert.deepEqual(doc.sections[4].blocks.slice(-2).map(p=>p.text),['$1\\to2\\to3\\to1\\to2\\to3\\to1\\to2\\to3$','$1\\to2\\to3\\to2\\to3\\to2\\to3\\to2\\to3$']);
      if(id==='cses-3154'){
        assert.ok(doc.sections[0].blocks[0].text.includes('$\\sum_{j=1}^{m}a_{i,j}x_j\\equiv b_i\\pmod{10^9+7}$'));
        assert.ok(doc.sections[2].blocks[0].text.includes('$0\\le x_i<10^9+7$'));
      }
      if(id==='cses-3406') assert.ok(['$42=21+21$','$1337=1326+10+1$'].every(v=>doc.sections[4].blocks.at(-1).text.includes(v)));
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
