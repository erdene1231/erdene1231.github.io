import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-41.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ['cses-2136','2136',511,['5 6\n110111\n001000\n100001\n101000\n101110\n','1\n']],
 ['cses-3360','3360',512,['4 5\nAAAA\nCBBC\nCBBE\nAAAA\n','YES\nYES\nNO\nNO\nNO\n']],
 ['cses-2137','2137',513,['5\n00010\n11111\n00110\n11001\n00010\n','4\n']],
 ['cses-2138','2138',514,['5 6\n1 2\n1 3\n1 4\n2 3\n3 5\n4 5\n','5 3 2 2 1\n']],
 ['cses-2143','2143',515,['4 4 3\n1 2\n2 3\n3 1\n4 3\n1 3\n1 4\n4 1\n','YES\nNO\nYES\n']],
 ['cses-2072','2072',516,['7 2\nAYBABTU\n3 5\n3 5\n','AYABTUB\n']],
];
const bounds = {
 'cses-2136':String.raw`$2\le n\le2\cdot10^4$, $1\le k\le30$.`,
 'cses-3360':String.raw`$1\le n\le3000$, $1\le k\le26$.`,
 'cses-2137':String.raw`$1\le n\le3000$.`,
 'cses-2138':String.raw`$1\le n\le5\cdot10^4$, $1\le m\le10^5$.`,
 'cses-2143':String.raw`$1\le n\le5\cdot10^4$, $1\le m,q\le10^5$.`,
 'cses-2072':String.raw`$1\le n,m\le2\cdot10^5$, $1\le a\le b\le n$.`,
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
      if(id==='cses-2136') {
        const note=doc.sections[4].blocks.at(-1).text;
        assert.ok(task.includes('$0$')&&note.includes('$\\mathtt{101000}$')&&note.includes('$\\mathtt{001000}$'));
      }
      if(['cses-3360','cses-2143'].includes(id)) assert.ok(out.includes('$\\mathtt{YES}$')&&out.includes('$\\mathtt{NO}$'));
      if(id==='cses-3360') assert.ok(input.includes('$\\mathtt{A}$')&&out.includes('$k$'));
      if(id==='cses-2137') assert.ok(input.includes('$\\mathtt{1}$')&&input.includes('$\\mathtt{0}$'));
      if(id==='cses-2138') assert.match(task,/(?:starting vertex itself|Эхэлсэн орой өөрөө)/u);
      if(id==='cses-2143') assert.ok(task.includes('$a=b$'));
      if(id==='cses-2072') assert.ok(input.includes('$\\mathtt{A}$')&&input.includes('$\\mathtt{Z}$'));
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
