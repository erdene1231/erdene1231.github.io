import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-67.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-1159", "1159", 667, ["3 10\n2 6 3\n8 5 4\n3 5 2\n", "28\n"]],
 ["cses-3161", "3161", 668, ["5\n5 4 4 2 3\n", "22 4 1 3 1\n"]],
 ["cses-3402", "3402", 669, ["8\n3 1 2 7 9 3 4 7\n", "0 0 1 6\n"]],
 ["cses-3425", "3425", 670, ["6\n1 2 3 5 7 8\n", "2\n2 3\n1\n5\n"]],
 ["cses-1157", "1157", 671, ["3 5\n", "6\n"]],
 ["cses-1148", "1148", 672, ["4 7\n...*.*.\n.*.....\n.......\n......*\n", "24 17 13 9 6 3 1 \n16 9 7 5 3 1 0 \n9 3 2 1 0 0 0 \n3 0 0 0 0 0 0\n"]],
];
const bounds = {
 "cses-1159": "$1\\le n\\le100$, $1\\le x\\le10^5$, $1\\le h_i,s_i,k_i\\le1000$.",
 "cses-3161": "$1\\le n\\le2\\cdot10^5$, $1\\le x_i\\le n$.",
 "cses-3402": "$2\\le n\\le2\\cdot10^5$, $1\\le x_i\\le10^9$.",
 "cses-3425": "$3\\le n\\le40$, $\\sum_{i=1}^n x_i\\le2^n-2$.",
 "cses-1157": "$1\\le y,x\\le10^9$.",
 "cses-1148": "$1\\le n,m\\le1000$."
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
      if(id==='cses-1159'){
        assert.match(task,/stock limit|байгаа тооны хэмжээнд/u);
        assert.ok(input.includes('$k_1,k_2,\\ldots,k_n$'));
        assert.ok(note.includes('$3\\cdot2+3=9$')&&note.includes('$3\\cdot8+4=28$'));
      }
      if(id==='cses-3161'){
        assert.match(task,/non-empty subsets of positions|хоосон биш дэд олонлог/u);
        assert.match(task,/separate choices|тусдаа сонголт/u);
        assert.ok(out.includes('$10^9+7$'));
      }
      if(id==='cses-3402'){
        assert.match(task,/using each position in at most one pair|Нэг байрлалын элементийг ихдээ нэг хосод/u);
        assert.ok(task.includes('$\\lvert a-b\\rvert$'));
        assert.ok(note.includes('$[(1,2),(3,3),(4,7),(7,9)]$'));
      }
      if(id==='cses-3425'){
        assert.match(task,/non-empty disjoint subsets|хоосон биш хоёр дэд олонлог/u);
        assert.match(out,/IMPOSSIBLE/);
        assert.ok(note.includes('$\\{2,3\\}$')&&note.includes('$\\{5\\}$'));
      }
      if(id==='cses-1157'){
        assert.match(task,/smallest non-negative integer|хамгийн бага сөрөг биш бүхэл тоо/u);
        assert.match(input,/row \$y\$ and column \$x\$|мөрийн дугаар \$y\$, баганын дугаар \$x\$/u);
      }
      if(id==='cses-1148'){
        assert.match(out,/height \$h\$ and width \$w\$|\$h\$ өндөр, \$w\$ өргөн/u);
        assert.ok(note.includes('$2\\times4$'));
        assert.deepEqual(samples(doc)[1].trimEnd().split('\n').map(x=>x.endsWith(' ')),[true,true,true,false]);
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
