import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-25.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ['cses-1739','1739',415,['4 3\n.*..\n*.**\n**..\n****\n2 2 2 3 4\n1 3 3\n2 2 2 3 4\n','3\n4\n']],
 ['cses-1735','1735',416,['6 5\n2 3 1 1 5 3\n3 3 5\n1 2 4 2\n3 3 5\n2 2 4 5\n3 3 5\n','7\n11\n15\n']],
 ['cses-1736','1736',417,['5 3\n4 2 3 1 7\n2 1 5\n1 1 5\n2 1 5\n','17\n32\n']],
 ['cses-1737','1737',418,['5 6\n2 3 1 2 5\n3 1\n2 1 1 5\n2 2 1 5\n1 2 2 5\n2 1 1 5\n2 2 1 5\n','13\n13\n13\n15\n']],
 ['cses-2184','2184',419,['5 3\n2 9 1 2 7\n2 4\n4 4\n1 5\n','4\n1\n6\n']],
 ['cses-1674','1674',420,['5\n1 1 2 3\n','4 1 1 0 0\n']],
];
const bounds = {
 'cses-1739':String.raw`$1\le n\le1000$, $1\le q\le2\cdot10^5$, $1\le y,x\le n$, $1\le y_1\le y_2\le n$, $1\le x_1\le x_2\le n$.`,
 'cses-1735':String.raw`$1\le n,q\le2\cdot10^5$, $1\le t_i,x\le10^6$, $1\le a\le b\le n$.`,
 'cses-1736':String.raw`$1\le n,q\le2\cdot10^5$, $1\le t_i\le10^6$, $1\le a\le b\le n$.`,
 'cses-1737':String.raw`$1\le n,q\le2\cdot10^5$, $1\le t_i,x\le10^9$, $1\le a\le b\le n$.`,
 'cses-2184':String.raw`$1\le n,q\le2\cdot10^5$, $1\le x_i\le10^9$, $1\le a\le b\le n$.`,
 'cses-1674':String.raw`$1\le n\le2\cdot10^5$.`,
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
      assert.equal(doc.sections[3].blocks[0].text,bounds[id]);
      const limits=doc.sections[3].blocks[1].text;
      assert.match(limits,/512 MB/);
      assert.match(limits,/1 (?:second|секунд)/u);
      assert.match(doc.sections[1].blocks[1].text,/(?:standard input|Стандарт оролтоос)/u);
      assert.match(doc.sections[2].blocks[1].text,/(?:standard output|Стандарт гаралт)/u);
      const input=doc.sections[1].blocks[0].text;
      const task=doc.sections[0].blocks[0].text;
      if(id==='cses-1739') assert.ok(input.includes('$1\\ y\\ x$')&&input.includes('$2\\ y_1\\ x_1\\ y_2\\ x_2$')&&input.includes('$\\mathtt{.}$')&&input.includes('$\\mathtt{*}$'));
      if(id==='cses-1735') assert.ok(['$1\\ a\\ b\\ x$','$2\\ a\\ b\\ x$','$3\\ a\\ b$'].every(v=>input.includes(v)));
      if(id==='cses-1736') assert.ok(task.includes('$i-a+1$'));
      if(id==='cses-1737') assert.ok(['$1\\ k\\ a\\ x$','$2\\ k\\ a\\ b$','$3\\ k$'].every(v=>input.includes(v)));
      if(id==='cses-2184') assert.ok(doc.sections[4].blocks.at(-1).text.includes('$[9,1,2]$')&&doc.sections[4].blocks.at(-1).text.includes('$[2,9,1,2,7]$'));
      if(id==='cses-1674') assert.ok(input.includes('$n-1$')&&input.includes('$n=1$'));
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
