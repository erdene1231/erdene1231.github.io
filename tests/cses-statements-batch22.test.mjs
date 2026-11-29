import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-22.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ['cses-1648','1648',397,['8 4\n3 2 4 5 1 1 5 3\n2 1 4\n2 5 6\n1 3 1\n2 1 4\n','14\n2\n11\n']],
 ['cses-1649','1649',398,['8 4\n3 2 4 5 1 1 5 3\n2 1 4\n2 5 6\n1 2 3\n2 1 4\n','2\n1\n3\n']],
 ['cses-1650','1650',399,['8 4\n3 2 4 5 1 1 5 3\n2 4\n5 6\n1 8\n3 3\n','3\n0\n6\n4\n']],
 ['cses-1651','1651',400,['8 3\n3 2 4 5 1 1 5 3\n2 4\n1 2 5 1\n2 4\n','5\n6\n']],
 ['cses-1652','1652',401,['4 3\n.*..\n*.**\n**..\n****\n2 2 3 4\n3 1 3 1\n1 1 2 2\n','3\n1\n2\n']],
 ['cses-1143','1143',402,['8 5\n3 2 4 1 5 5 2 6\n4 4 7 1 1\n','3 5 0 1 1\n']],
];
const bounds = {
 'cses-1648':String.raw`$1\le n,q\le2\cdot10^5$, $1\le x_i,u\le10^9$, $1\le k\le n$, $1\le a\le b\le n$.`,
 'cses-1649':String.raw`$1\le n,q\le2\cdot10^5$, $1\le x_i,u\le10^9$, $1\le k\le n$, $1\le a\le b\le n$.`,
 'cses-1650':String.raw`$1\le n,q\le2\cdot10^5$, $1\le x_i\le10^9$, $1\le a\le b\le n$.`,
 'cses-1651':String.raw`$1\le n,q\le2\cdot10^5$, $1\le x_i,u\le10^9$, $1\le k\le n$, $1\le a\le b\le n$.`,
 'cses-1652':String.raw`$1\le n\le1000$, $1\le q\le2\cdot10^5$, $1\le y_1\le y_2\le n$, $1\le x_1\le x_2\le n$.`,
 'cses-1143':String.raw`$1\le n,m\le2\cdot10^5$, $1\le h_i\le10^9$, $1\le r_i\le10^9$.`,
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
      const output=doc.sections[2].blocks[0].text;
      if(['cses-1648','cses-1649'].includes(id)) assert.ok(input.includes('$1\\ k\\ u$')&&input.includes('$2\\ a\\ b$'));
      if(id==='cses-1650') assert.ok(task.includes('$x_a\\oplus x_{a+1}\\oplus\\cdots\\oplus x_b$'));
      if(id==='cses-1651') assert.ok(input.includes('$1\\ a\\ b\\ u$')&&input.includes('$2\\ k$'));
      if(id==='cses-1652') assert.ok(input.includes('$y_1,x_1,y_2,x_2$')&&input.includes('$\\mathtt{.}$')&&input.includes('$\\mathtt{*}$'));
      if(id==='cses-1143') assert.ok(output.includes('$0$'));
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
