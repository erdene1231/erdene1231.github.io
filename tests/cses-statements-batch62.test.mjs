import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {applyProtocol091,protocolAvailable} from './cses-batch24-protocol-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-62.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-3361","3361",637,["4\n1 5 5 2\n3 1 3 1\n","3 1\n"]],
 ["cses-1747","1747",638,["4\n2 1 5 3\n","1\n"]],
 ["cses-3404","3404",639,["8 6\n3 1 2 8 5 7 6 4\n6 5 1 2 3 4\n","3\n1 2 4\n"]],
 ["cses-1188","1188",640,["001011\n3\n3 2 5\n","4 2 3\n"]],
 ["cses-1086","1086",641,["5\n","12\n"]],
 ["cses-2427","2427",642,["3\nAB..BA\n","2\nABBA..\nA..ABB\n","3\nABAB..\n","-1\n"]],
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
      const ordinary='$1\\le n\\le2\\cdot10^5$';
      const standard={
        'cses-3361':'$1\\le n\\le10^5$, $1\\le a_i,b_i\\le10^9$.',
        'cses-1747':ordinary+', $1\\le x_i\\le10^9$.',
        'cses-3404':'$1\\le n,m\\le2\\cdot10^5$, $1\\le a_i\\le n$, $1\\le b_i\\le m$.',
        'cses-1188':ordinary+', $1\\le m\\le2\\cdot10^5$, $1\\le x_i\\le n$.',
        'cses-1086':'$1\\le n\\le10^{18}$.',
        'cses-2427':'$1\\le n\\le100$.',
      };
      assert.equal(bounds,standard[id]);
      const last=doc.sections[4].blocks.at(-1).text;
      if(id==='cses-3361'){
        assert.match(task,/(?:combined length|нийт тоонд)/u);
        assert.match(output,/(?:absolute or relative|абсолют эсвэл харьцангуй)/u);
        assert.ok(output.includes('$10^{-6}$')&&last.includes('3.5'));
      }
      if(id==='cses-1747'){
        assert.match(task,/(?:peak may be an endpoint|Оргил нь эхний эсвэл сүүлийн)/u);
        assert.ok(last.includes('$[1,2,5,3]$'));
      }
      if(id==='cses-3404'){
        assert.match(task,/(?:may skip entries|элементийг алгасаж)/u);
        assert.match(output,/(?:any longest|дурын нэгийг)/u);
      }
      if(id==='cses-1188'){
        for(const value of ['000011','010011','010001']) assert.ok(last.includes(value));
      }
      if(id==='cses-1086') assert.match(task,/(?:without skipping|алгасалгүй)/u);
      if(id==='cses-2427'){
        assert.ok(task.includes('$10n$')&&output.includes('$k\\le1000$')&&output.includes('$-1$'));
        assert.match(task,/(?:preserving their left-to-right order|зүүнээс баруун тийших дарааллыг нь өөрчлөхгүй)/u);
      }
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
