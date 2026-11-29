import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-65.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-2430", "2430", 655, ["6\n", "101\n"]],
 ["cses-1706", "1706", 656, ["5 3\n1 2\n2 3\n1 5\n", "10011\n"]],
 ["cses-1709", "1709", 657, ["3\n..o\no.o\n...\n", "2\n1 2\n2 3\n"]],
 ["cses-3312", "3312", 658, ["3 4\nAAAA\nCCBB\nABCA\n", "BCBC\nABCA\nCABC\n"]],
 ["cses-2426", "2426", 659, ["2 1 4\n3 7\n9 8\n1 5\n4 2\n", "20\n"]],
 ["cses-2174", "2174", 660, ["27\n", "5\n"]],
];
const bounds = {
 "cses-2430": "$1\\le n\\le10^6$.",
 "cses-1706": "$1\\le n\\le10^5$, $0\\le m\\le10^5$, $1\\le a,b\\le n$.",
 "cses-1709": "$1\\le n\\le100$.",
 "cses-3312": "$1\\le n,m\\le500$.",
 "cses-2426": "$1\\le n\\le2\\cdot10^5$, $0\\le a,b\\le n$, $a+b\\le n$, $1\\le x,y\\le10^9$.",
 "cses-2174": "$1\\le n\\le10^{18}$."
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
      if(id==='cses-2430'){
        assert.match(task,/distinct non-empty subsequences|хоосон биш дэд дараалалтай/u);
        assert.match(out,/any shortest binary string|хамгийн богино хоёртын мөр/u);
        assert.match(doc.sections[0].blocks[1].text,/0, 1, 01, 10, 11, (?:and )?101/u);
      }
      if(id==='cses-1706'){
        assert.match(task,/must choose the same attraction|нэг газраа хамт/u);
        assert.match(out,/indexed from \$1\$|\$1\$-ээс дугаарлана/u);
        assert.match(note,/1, 4, or 5|1, 4 эсвэл 5/u);
      }
      if(id==='cses-1709'){
        assert.match(input,/lowercase o|жижиг o/u);
        assert.match(out,/minimum move count|хамгийн бага үйлдлийн тоо/u);
        assert.match(out,/\$1\$ for a row or \$2\$ for a column|\$1\$ \(мөр сонгосон\) эсвэл \$2\$ \(багана сонгосон\)/u);
      }
      if(id==='cses-3312'){
        assert.match(task,/different from that cell’s original letter|хуучин үсгээс өөр/u);
        assert.match(task,/sharing a side|Тал талаараа нийлсэн/u);
        assert.match(out,/IMPOSSIBLE/);
      }
      if(id==='cses-2426'){
        assert.match(task,/at most one role|ихдээ нэг ажилд/u);
        assert.match(task,/exactly \$a\$|яг \$a\$/u);
        assert.ok(note.includes('$9+4+7=20$'));
      }
      if(id==='cses-2174'){
        assert.match(task,/current number’s decimal representation|одоогийн тооны аравтын бичлэг/u);
        assert.ok(note.includes('$27\\rightarrow20\\rightarrow18\\rightarrow10\\rightarrow9\\rightarrow0$'));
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
