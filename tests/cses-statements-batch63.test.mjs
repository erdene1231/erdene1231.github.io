import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-63.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-1147", "1147", 643, ["4 7\n...*.*.\n.*.....\n.......\n......*\n", "12\n"]],
 ["cses-1162", "1162", 644, ["8\n7 8 2 6 5 1 3 4\n", "20 6 5 6\n"]],
 ["cses-1191", "1191", 645, ["8 5\n2 2 2 1 3 1 2 1\n", "3\n"]],
 ["cses-2414", "2414", 646, ["4\n4 4 4 6 6 6\n", "1 3 3 3\n"]],
 ["cses-3215", "3215", 647, ["6\n3 4 0\n3 4 1\n3 4 2\n3 4 3\n3 4 4\n42 1337 123456789\n", "1 1 0\n2 2 0\n3 3 1\n2 4 2\n1 3 3\n34 300 3101295\n"]],
 ["cses-3216", "3216", 648, ["4\n3 4\n2 2\n19 18\n42 1337\n", "12 6\n2 2\n612 171\n109552 28077\n"]],
];
const bounds = {
 "cses-1147": "$1\\le n,m\\le1000$.",
 "cses-1162": "$1\\le n\\le2\\cdot10^5$.",
 "cses-1191": "$1\\le n\\le2\\cdot10^5$, $1\\le x_i\\le10^9$, $1\\le k\\le10^{18}$.",
 "cses-2414": "$3\\le n\\le100$, $1\\le k\\le10^9$.",
 "cses-3215": "$1\\le t\\le1000$, $2\\le n,m\\le10^9$, $0\\le k\\le10^{18}$.",
 "cses-3216": "$1\\le t\\le1000$, $2\\le n,m\\le10^9$."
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

      const note=doc.sections[4].blocks.at(-1).text;
      if(id==='cses-1147') {
        assert.match(task,/without cutting down any trees|Нэг ч мод тайрахгүйгээр/u);
        assert.match(input,/dot \(\.\).*asterisk \(\*\)|цэг \(\.\).*од \(\*\)/u);
      }
      if(id==='cses-1162'){
        const methods=doc.sections[0].blocks[1];
        assert.equal(methods.type,'ordered');
        assert.deepEqual(methods.items.map(x=>x.split(' ')[0]),doc===p.statement?
          ['Зэргэлдээ','Дурын','Дурын','Дурын']:['Swap','Swap','Remove','Remove']);
        assert.match(methods.items[3],/at the front|массивын эхэнд/u);
      }
      if(id==='cses-1191'){
        assert.match(task,/cross from the end back to the beginning|төгсгөлөөс эхлэл рүү/u);
        assert.ok(note.includes('$[2,2,1]$')&&note.includes('$[3,1]$')&&note.includes('$[2,1,2]$'));
      }
      if(id==='cses-2414'){
        assert.match(task,/unordered pair of different positions|ялгаатай байрлалын эрэмбэгүй хос/u);
        assert.match(input,/not a separate input field|оролтоор тусад нь өгөхгүй/u);
        assert.ok(note.includes('$[1,3,3,3]$')&&note.includes('$[2,2,2,4]$'));
        assert.ok(doc.sections[0].blocks[1].text.includes('$B=[3,4,5]$'));
      }
      if(id==='cses-3215'){
        assert.match(task,/corner bounce counts as one|Буланд ойхыг нэг/u);
        assert.match(task,/starting position does not count|Эхлэх байрлалыг ойсон гэж тооцохгүй/u);
      }
      if(id==='cses-3216'){
        assert.match(task,/first return|анх буцаж/u);
        assert.match(task,/including the starting cell|эхлэх нүдийг оролцуулаад/u);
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
