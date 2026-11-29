import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-46.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const transcript = '[program] ? 3\n[grader] YES\n[program] ? 6\n[grader] YES\n[program] ? 7\n[grader] NO\n[program] ! 7\n';
const official = [
 ['cses-3219','3219',541,['8 3\n1 2 1 0 5 1 1 0\n','0 3 2 2 0 2\n']],
 ['cses-1076','1076',542,['8 3\n2 4 3 5 8 1 2 1\n','3 4 5 5 2 1\n']],
 ['cses-1077','1077',543,['8 3\n2 4 3 5 8 1 2 1\n','2 2 5 7 7 1\n']],
 ['cses-3223','3223',544,['8 3\n1 2 3 2 5 2 4 4\n','0 1 1 1 2 0\n']],
 ['cses-3227','3227',545,['8 3\n4 1 5 3 3 2 4 1\n','5 6 9 6 6 4\n']],
 ['cses-3112','3112',546,[transcript]],
];
const WINDOW = String.raw`$1\le k\le n\le2\cdot10^5$, $1\le x_i\le10^9$.`;
const bounds = {
 'cses-3219':String.raw`$1\le k\le n\le2\cdot10^5$, $0\le x_i\le10^9$.`,
 'cses-1076':WINDOW,
 'cses-1077':WINDOW,
 'cses-3223':WINDOW,
 'cses-3227':WINDOW,
 'cses-3112':String.raw`$1\le x\le10^9$.`,
};
const fixtures = new Map(batch.map(p=>[p.id, seed.find(item=>item.id===p.id)]));

test('existing CSES identities, bilingual native statements, literal samples and visible separate license',()=>{
  assert.equal(batch.length,official.length);
  for(const [index,p] of batch.entries()){
    const [id,ref,number,examples]=official[index], base=fixtures.get(p.id), prov=p.statementProvenance;
    const url='https://cses.fi/problemset/task/'+ref;
    assert.deepEqual([base.id,base.number,base.ref,base.url.replace(/\/$/,''),base.title],[id,number,ref,url,p.title]);
    assert.equal(base.source,'CSES');
    assertProblemStatementReady({...base,...p});
    if(id==='cses-3112') {
      assert.ok(base.tags.includes('interactive'));
      assert.equal(base.level,'Practice');
      assert.equal(p.statement.exampleMode,'protocol-v1');
      assert.throws(()=>assertProblemStatementReady({...base,...p,tags:['dp']}),/interactive or communication task/);
    } else {
      assert.ok(!Object.hasOwn(p.statement,'exampleMode'));
    }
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
      assert.equal(doc.sections[3].blocks.length,id==='cses-3112'?3:2);
      assert.equal(doc.sections[3].blocks[0].text,bounds[id]);
      const limits=doc.sections[3].blocks[1].text;
      assert.match(limits,/512 MB/);
      assert.match(limits,/1 (?:second|секунд)/u);
      const input=doc.sections[1].blocks[0].text;
      const task=doc.sections[0].blocks[0].text;
      const out=doc.sections[2].blocks[0].text;
      if(id==='cses-3112') {
        assert.ok(input.includes('$y<x$')&&input.includes('$\\mathtt{YES}$')&&input.includes('$\\mathtt{NO}$'));
        assert.ok(out.includes('$\\mathtt{!}\\ x$')&&/(?:flush|буферийг заавал сулла)/u.test(out));
        assert.ok(doc.sections[3].blocks[2].text.includes('$30$'));
        assert.deepEqual(doc.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.language),['Text']);
      } else {
        assert.match(doc.sections[1].blocks[1].text,/(?:standard input|Стандарт оролтоос)/u);
        assert.match(doc.sections[2].blocks[1].text,/(?:standard output|Стандарт гаралт)/u);
        assert.ok(out.includes('$n-k+1$'));
      }
      if(id==='cses-3219') assert.ok(task.includes('$[3,1,4,3,0,5]$'));
      if(id==='cses-1076') assert.match(task,/(?:smaller of the middle two|голын хоёр утгын багыг)/u);
      if(id==='cses-1077') assert.match(task,/(?:absolute difference|зөрүүний абсолют утга)/u);
      if(id==='cses-3223') assert.match(task,/(?:strictly greater|их байвал)/u);
      if(id==='cses-3227') assert.match(task,/(?:need not span the whole window|цонхны бүх банзаар заавал)/u);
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
