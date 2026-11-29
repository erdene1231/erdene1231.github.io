import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-44.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ['cses-2113','2113',529,['5 3\n1 3 2 1 4\n1 2 3\n','3 11 13 10 16 9 4\n']],
 ['cses-2101','2101',530,['5 4 3\n1 2\n2 3\n1 3\n2 5\n1 3\n3 4\n3 5\n','2\n-1\n4\n']],
 ['cses-2133','2133',531,['5 3 3\n1 4\n2 3\n3 5\n1 2 5\n2 3 5\n1 1 2\n','2 2 2 1\n']],
 ['cses-2121','2121',532,['4 5 3\n1 2 5 100\n1 3 10 50\n1 4 7 500\n2 4 8 350\n3 4 2 100\n','750\n']],
 ['cses-2129','2129',533,['4\n17 8 16 9\n7 15 12 19\n6 9 10 11\n14 7 13 10\n','33\n1 4\n2 1\n3 3\n4 2\n']],
 ['cses-2130','2130',534,['8 10 2\n1 2\n1 3\n2 5\n2 4\n3 5 \n3 6\n4 8\n5 8\n6 7 \n7 8\n','6\n4\n1 2 4 8 \n4\n1 3 5 8 \n']],
];
const bounds = {
 'cses-2113':String.raw`$1\le n,m\le2\cdot10^5$, $1\le a_i,b_i\le100$.`,
 'cses-2101':String.raw`$1\le n,m,q\le2\cdot10^5$, $1\le a,b\le n$.`,
 'cses-2133':String.raw`$2\le n\le10^5$, $1\le m,k\le10^5$, $1\le a,b\le n$.`,
 'cses-2121':String.raw`$2\le n\le500$, $1\le m\le1000$, $1\le k\le100$, $1\le a,b\le n$, $1\le r,c\le1000$.`,
 'cses-2129':String.raw`$1\le n\le200$, $1\le c_{ij}\le1000$.`,
 'cses-2130':String.raw`$2\le n\le500$, $1\le m\le1000$, $1\le k\le n-1$, $1\le a,b\le n$.`,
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
      const note=doc.sections[4].blocks.at(-1).text;
      if(id==='cses-2113') assert.ok(out.includes('$n+m-1$')&&note.includes('$2\\cdot1+3\\cdot3=11$'));
      if(id==='cses-2101') assert.ok(task.includes('$a=b$')&&task.includes('$0$')&&out.includes('$-1$'));
      if(id==='cses-2133') assert.ok(input.includes('$t=1$')&&input.includes('$t=2$')&&out.includes('$k+1$'));
      if(id==='cses-2121') assert.ok(out.includes('$-1$')&&note.includes('$1\\rightarrow2\\rightarrow4$')&&note.includes('$2\\cdot150=300$'));
      if(id==='cses-2129') assert.ok(out.includes('$a$')&&out.includes('$b$')&&note.includes('$9+7+10+7=33$'));
      if(id==='cses-2130') assert.ok(task.includes('$k$')&&out.includes('$-1$')&&out.includes('$1$')&&out.includes('$n$'));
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
