import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-61.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-3294", "3294", 631, ["5 3\n1 3 3\n3 5 3\n4 4 -1\n", "YES\n0 2 1 -1 3\n"]],
 ["cses-3213", "3213", 632, ["5 3 4\n", "6 19\nFILL A\nMOVE A B\nEMPTY B\nMOVE A B\nFILL A\nMOVE A B\n"]],
 ["cses-3214", "3214", 633, ["7\n5 3 4\n1 1 1\n1 1 2\n2 2 1\n123 456 42\n1000 999 123\n1000 998 123\n", "YES\nYES\nNO\nNO\nYES\nYES\nNO\n"]],
 ["cses-2425", "2425", 634, ["3\n2 1\n3 2\n1 1\n", ">\n<\n?\n"]],
 ["cses-3301", "3301", 635, ["7\n1 6 4 6 2 5 5\n", "1 1 2 1 4 1 2\n"]],
 ["cses-3302", "3302", 636, ["5 2\n1 1 2 3 4\n", "7\n"]],
];
const bounds = {
 "cses-3294": "$1\\le n\\le5000$, $0\\le m\\le2\\cdot10^5$, $1\\le l\\le r\\le n$, $-10^9\\le s\\le10^9$.",
 "cses-3213": "$1\\le a,b,x\\le1000$.",
 "cses-3214": "$1\\le n\\le1000$, $1\\le a,b,x\\le10^9$.",
 "cses-2425": "$1\\le n\\le2\\cdot10^5$.",
 "cses-3301": "$1\\le n\\le2\\cdot10^5$, $1\\le x_i\\le10^6$.",
 "cses-3302": "$1\\le n\\le500$, $1\\le a\\le500$, $1\\le x_i\\le500$."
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
      if(id==='cses-3294') {
        assert.match(task,/x_l\+x_\{l\+1\}\+\\ldots\+x_r=s/u);
        assert.ok(out.includes('$-10^{15}\\le x_i\\le10^{15}$'));
        assert.match(out,/Any valid array|Аль ч зөв массив/u);
      }
      if(id==='cses-3213'||id==='cses-3214') {
        assert.match(task,/sending container is empty or the receiving container is full|сав хоосрох эсвэл ус хүлээн авч буй сав дүүрэх/u);
        assert.ok(task.includes('$x$'));
        if(id==='cses-3213'){
          assert.match(task,/minimizes the total amount of water moved|зөөсөн усны нийт хэмжээг хамгийн бага/u);
          assert.match(out,/at least one unit|дор хаяж нэг нэгж/u);
          assert.ok(out.includes('$-1$'));
          assert.deepEqual(doc.sections[2].blocks[2].items.map(x=>x.split(':')[0]),
            ['FILL A','FILL B','EMPTY A','EMPTY B','MOVE A B','MOVE B A']);
        }else{
          assert.match(out,/YES/);
          assert.match(out,/NO/);
        }
      }
      if(id==='cses-2425'){
        assert.match(out,/<.*>.*\?/u);
        assert.ok(note.includes('$[2,3,4]$')&&note.includes('$[1,2,5]$'));
      }
      if(id==='cses-3301'){
        assert.match(task,/choose the longest one|хамгийн уртыг нь сонго/u);
        assert.ok(note.includes('$\\frac{6+4+6+2}{4}=4.5$'));
      }
      if(id==='cses-3302'){
        assert.match(task,/non-empty subsets of its positions|хоосон биш дэд олонлог/u);
        assert.match(task,/different positions are separate choices|өөр байрлалын ижил утгууд/u);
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
