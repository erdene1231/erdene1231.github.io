import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {applyProtocol091,protocolAvailable} from './cses-batch24-protocol-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-55.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-1704","1704",595,["5\n1 2\n1 3\n3 4\n3 5\n","2\n2 4\n4 5\n"]],
 ["cses-1705","1705",596,["5 6 3\n1 2\n1 3\n2 3\n2 4\n3 4\n4 5\n1 4 2\n3 5 4\n3 5 2\n","YES\nNO\nYES\n"]],
 ["cses-1752","1752",597,["5 3\n1 2\n2 3\n3 4\n3 5\n","2\n1 4\n"]],
 ["cses-1685","1685",598,["4 5\n1 2\n2 3\n3 1\n1 4\n3 4\n","1\n4 2\n"]],
 ["cses-3413","3413",599,["5 3\nABBBC\nBBBBC\nBCAAA\nAAAAA\nAAAAA\n","21\n10\n3\n"]],
 ["cses-3414","3414",600,["5 3\nABBBC\nBBBBC\nBCAAA\nAAAAA\nAAAAA\n","64\n24\n4\n"]],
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
      const graph='$1\\le n\\le10^5$, $1\\le m\\le2\\cdot10^5$';
      const grid='$1\\le n\\le3000$, $1\\le k\\le26$.';
      const standard={
        'cses-1704':'$3\\le n\\le10^5$, $1\\le a,b\\le n$.',
        'cses-1705':graph+', $1\\le q\\le10^5$, $1\\le a,b,c\\le n$.',
        'cses-1752':'$1\\le n,d\\le2\\cdot10^5$, $1\\le a,b\\le n$.',
        'cses-1685':graph+', $1\\le a,b\\le n$.',
        'cses-3413':grid,
        'cses-3414':grid,
      };
      assert.equal(bounds,standard[id]);
      if(id==='cses-1704'){
        assert.match(task,/(?:any single connection fails|ямар ч нэг холболт тасарсан)/iu);
        assert.match(output,/(?:minimum number|хамгийн бага тоо)/u);
      }
      if(id==='cses-1705'){
        assert.match(task,/(?:never visits city|хотыг огт дайрахгүй)/u);
        assert.ok(output.includes('$\\mathtt{YES}$')&&output.includes('$\\mathtt{NO}$'));
      }
      if(id==='cses-1752'){
        assert.match(task,/(?:at least|хамгийн багадаа)/u);
        assert.match(output,/(?:maximum possible|боломжит хамгийн их)/u);
      }
      if(id==='cses-1685'){
        assert.match(task,/(?:one-way|нэг чиглэлтэй)/u);
        assert.match(output,/(?:minimum number|хамгийн бага тоо)/u);
      }
      if(index>=4){
        assert.ok(task.includes('$n\\times n$'));
        assert.match(input,/(?:uppercase|том үсгийг)/u);
        assert.match(output,/(?:starting with A|A үсгээс эхлэн)/u);
      }
      if(id==='cses-3413') assert.match(task,/(?:equal height and width|өндөр, өргөн тэнцүү)/u);
      if(id==='cses-3414') assert.match(task,/(?:Squares also qualify|Квадратууд мөн тэгш өнцөгтөд орно)/u);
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
