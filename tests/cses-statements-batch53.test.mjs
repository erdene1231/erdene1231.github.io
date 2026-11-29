import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-53.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-3409", "3409", 583, ["5 6\n1 2 4\n1 3 2\n2 4 2\n3 4 1\n3 5 4\n4 5 3\n", "10\n8\n8\n8\n9\n8\n"]],
 ["cses-1677", "1677", 584, ["5 5 3\n1 2\n1 3\n2 3\n3 4\n4 5\n3 4\n2 3\n4 5\n", "2 2 3\n"]],
 ["cses-3114", "3114", 585, ["5 4\n1 0 0 1 0\n2 4\n2 3\n1 3\n3 5\n1 5\n3 2\n4 4\n5 5\n", "2\n3\n0\n4\n"]],
 ["cses-3149", "3149", 586, ["5 4\n1 0 0 1 0\n2 4\n2 3\n1 3\n3 5\n1 5\n3 2\n4 4\n5 5\n", "6\n5\n6\n8\n"]],
 ["cses-1700", "1700", 587, ["2\n3\n1 2\n2 3\n1 2\n1 3\n3\n1 2\n2 3\n1 3\n3 2\n", "NO\nYES\n"]],
 ["cses-1701", "1701", 588, ["2\n3\n1 2\n2 3\n1 2\n1 3\n3\n1 2\n2 3\n1 3\n3 2\n", "YES\nYES\n"]],
];
const bounds = {
 "cses-3409": "$1\\le n\\le10^5$, $1\\le m\\le2\\cdot10^5$, $1\\le a,b\\le n$, $1\\le w\\le10^9$.",
 "cses-1677": "$1\\le n\\le10^5$, $1\\le m\\le2\\cdot10^5$, $1\\le k\\le m$, $1\\le a,b\\le n$.",
 "cses-3114": "$1\\le n,q\\le2\\cdot10^5$, $1\\le a,b\\le n$.",
 "cses-3149": "$1\\le n,q\\le2\\cdot10^5$, $1\\le a,b\\le n$.",
 "cses-1700": [
  "$1\\le t\\le1000$, $2\\le n\\le10^5$. Бүх тестийн $n$-ийн нийлбэр $10^5$-аас хэтрэхгүй.",
  "$1\\le t\\le1000$, $2\\le n\\le10^5$. The sum of $n$ over all tests is at most $10^5$."
 ],
 "cses-1701": [
  "$1\\le t\\le1000$, $2\\le n\\le10^5$. Бүх тестийн $n$-ийн нийлбэр $10^5$-аас хэтрэхгүй.",
  "$1\\le t\\le1000$, $2\\le n\\le10^5$. The sum of $n$ over all tests is at most $10^5$."
 ]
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

      if(id==='cses-3409') {
        assert.match(task,/contains that edge|заавал агуулсан/u);
        assert.match(out,/input order|өгөгдсөн дарааллаар/u);
        assert.match(input,/connected and simple|холбоост бөгөөд энгийн/u);
      }
      if(id==='cses-1677') {
        assert.match(out,/[Aa]fter each failure|Эвдрэл бүрийн дараа/u);
        assert.match(out,/isolated computer|Тусгаарлагдсан компьютер/u);
        assert.match(task,/never repaired|засахгүй/u);
      }
      if(id==='cses-3114'||id==='cses-3149') {
        assert.match(task,id==='cses-3114'?/at least one vertex|ядаж нэг орой/u:/every vertex|бүх орой/u);
        assert.match(task,/same edge again|дахин явж болно/u);
        assert.match(task,/start and end vertices|Эхлэх болон төгсөх орой/u);
        assert.ok(input.includes('$c_i=1$')&&input.includes('$c_i=0$'));
      }
      if(id==='cses-1700'||id==='cses-1701') {
        assert.match(task,id==='cses-1700'?/pairs the two roots|үндэс үндэстэйгээ/u:/unrooted|Үндэс заагаагүй/u);
        assert.equal(/root \$1\$|\$1\$ бол үндэс/u.test(input),id==='cses-1700');
        assert.match(out,/YES/);
        assert.match(out,/NO/);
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
