import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {applyProtocol091,protocolAvailable} from './cses-batch24-protocol-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-47.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-3139","3139",547,["3\n? 3 2\nNO\n? 3 1\nYES\n! 3 1 2\n"]],
 ["cses-3305","3305",548,["3 1\nF 1\n9\nS 1\n8\n! 9\n"]],
 ["cses-3228","3228",549,["3\n? 100\n100\n? 010\n001\n? 001\n010\n! 1 3 2\n"]],
 ["cses-3273","3273",550,["5\n? 1\nR\n? 2\nB\n? 3\nB\n! 2\n"]],
 ["cses-3140","3140",551,["3\n1 2\n1\n2 3\n0\n"]],
 ["cses-1146","1146",552,["7\n","12\n"]],
];
const fixtures = new Map(batch.map(p=>[p.id, seed.find(item=>item.id===p.id)]));

test('existing CSES identities, bilingual native statements, literal samples and visible separate license',()=>{
  assert.equal(batch.length,official.length);
  for(const [index,p] of batch.entries()){
    const [id,ref,number,examples]=official[index], base=fixtures.get(p.id), prov=p.statementProvenance;
    const url='https://cses.fi/problemset/task/'+ref;
    assert.deepEqual([base.id,base.number,base.ref,base.url.replace(/\/$/,''),base.title],[id,number,ref,url,p.title]);
    assert.equal(base.source,'CSES');
    assertProblemStatementReady({...base,...p});
    assert.deepEqual(mathProseWarnings(p.statement),[]);
    assert.equal(prov.rightsBasis,'licensed');
    assert.equal(prov.rightsReference,notice);
    assert.equal(prov.licenseUrl,license);
    assert.equal(prov.sourceUrl,url);
    assert.equal(prov.sourceSha256,p.source_html_sha256);
    const protocol=index<5;
    assert.equal(p.statement.exampleMode,protocol?'protocol-v1':undefined);
    if(protocol) assert.throws(()=>assertProblemStatementReady({...base,...p,tags:[],level:'General'}),/require an interactive/u);
    for(const doc of[p.statement,p.statement.translations.en]){
      const got=samples(doc);
      if(protocol){
        assert.equal(got.length,1);
        const code=doc.sections[4].blocks.find(b=>b.type==='code');
        assert.equal(code.language,'Text');
        const raw=got[0].slice(0,-1).split('\n').map((line,i)=>{
          const leader=i%2?'[program] ':'[grader] ';
          assert.ok(line.startsWith(leader),id+' speaker '+i);
          return line.slice(leader.length);
        }).join('\n')+'\n';
        assert.deepEqual([raw],examples);
      } else assert.deepEqual(got,examples);
      const blocks=doc.sections[5].blocks;
      const runs=blocks[0].content;
      assert.deepEqual(runs.filter(x=>x.href).map(x=>x.href),[url,license,notice]);
      assert.ok(runs.some(x=>x.text.includes('Antti Laaksonen')));
      assert.equal(doc.sections[3].blocks.length,2);
      const limits=doc.sections[3].blocks[1].text;
      assert.match(limits,/512 MB/);
      assert.match(limits,/1 (?:second|секунд)/u);
      assert.match(doc.sections[1].blocks[1].text,/(?:standard input|стандарт оролт)/iu);
      const bounds=doc.sections[3].blocks[0].text;
      const input=doc.sections[1].blocks[0].text;
      const ending=doc.sections[2].blocks[0].text;
      if(protocol) {
        assert.match(doc.sections[1].blocks[1].text,/(?:standard input and standard output|стандарт оролт, стандарт гаралт)/u);
        assert.match(ending,/(?:terminate|програмаа дуусга)/iu);
        if(id!=='cses-3140') assert.match(input,/flush/u);
      } else {
        assert.match(doc.sections[2].blocks[1].text,/(?:standard output|Стандарт гаралт)/u);
      }
      if(id==='cses-3139') {
        assert.ok(['$a_i<a_j$','$\\mathtt{YES}$','$\\mathtt{NO}$'].every(x=>input.includes(x)));
        assert.ok(bounds.includes('$10^4$'));
      }
      if(id==='cses-3305') {
        assert.ok(['$\\mathtt{F}\\ i$','$\\mathtt{S}\\ i$','$1\\le i\\le n$'].every(x=>input.includes(x)));
        assert.ok(['$1\\le k\\le2n$','$100$'].every(x=>bounds.includes(x)));
      }
      if(id==='cses-3228') {
        assert.ok(input.includes('$b_{a_1}b_{a_2}\\ldots b_{a_n}$'));
        assert.ok(bounds.includes('$10$'));
      }
      if(id==='cses-3273') {
        assert.match(bounds,/(?:odd|сондгой)/u);
        assert.ok(bounds.includes('$20$')&&ending.includes('$i=n$'));
      }
      if(id==='cses-3140') assert.ok(ending.includes('$0$') && !ending.includes('!') && bounds.includes('$4n$'));
      if(id==='cses-1146') assert.equal(bounds,'$1\\le n\\le10^{15}$.');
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
