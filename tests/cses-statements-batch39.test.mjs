import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-39.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ['cses-2194','2194',499,['4\n2 1\n4 4\n1 2\n6 3\n','2\n']],
 ['cses-2195','2195',500,['6\n2 1\n2 5\n3 3\n4 3\n4 4\n6 3\n','4\n2 1\n2 5\n4 4\n6 3\n']],
 ['cses-3410','3410',501,['5\n1 1\n3 2\n2 4\n2 1\n4 5\n','0\n3\n4\n4\n7\n']],
 ['cses-3411','3411',502,['5\n1 1\n3 2\n2 4\n2 1\n4 5\n','36\n']],
 ['cses-1740','1740',503,['3\n2 3 7 3\n3 1 3 5\n6 2 6 6\n','2\n']],
 ['cses-3427','3427',504,['4 5\n1 6\n7 2\n5 5\n10 0\n','10 8 6 5 5 6\n']],
];
const bounds = {
 'cses-2194':String.raw`$2\le n\le2\cdot10^5$, $-10^9\le x,y\le10^9$.`,
 'cses-2195':String.raw`$3\le n\le2\cdot10^5$, $-10^9\le x,y\le10^9$.`,
 'cses-3410':String.raw`$1\le n\le2\cdot10^5$, $-10^9\le x,y\le10^9$.`,
 'cses-3411':String.raw`$1\le n\le2\cdot10^5$, $-10^9\le x,y\le10^9$.`,
 'cses-1740':String.raw`$1\le n\le10^5$, $-10^6\le x_1\le x_2\le10^6$, $-10^6\le y_1\le y_2\le10^6$, $(x_1,y_1)\ne(x_2,y_2)$.`,
 'cses-3427':String.raw`$1\le n,m\le10^5$, $0\le y_1,y_2\le10^9$.`,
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
      const out=doc.sections[2].blocks[0].text;
      if(id==='cses-2194') assert.ok(task.includes('$\\sqrt{(x_1-x_2)^2+(y_1-y_2)^2}$')&&out.includes('$d^2$'));
      if(id==='cses-2195') {
        assert.match(task,/(?:middle of a hull edge|ирмэгийн дунд)/u);
        assert.match(out,/(?:in any order|дараалал хамаарахгүй)/u);
      }
      if(['cses-3410','cses-3411'].includes(id)) assert.ok(task.includes('$\\lvert x_1-x_2\\rvert+\\lvert y_1-y_2\\rvert$')&&out.includes('$0$'));
      if(id==='cses-1740') assert.match(task,/(?:no segment endpoint is an intersection point|төгсгөлийн цэг огтлолцлын цэг болохгүй)/u);
      if(id==='cses-3427') assert.ok(input.includes('$(0,y_1)$')&&input.includes('$(m,y_2)$')&&out.includes('$m+1$'));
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
