import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
import {installCurrentGraphValidator} from './cses-batch48-graph-validator.mjs';
import {editorialDatabase} from './problem-editorial-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-48.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ['cses-1655','1655',553,['4\n5 1 5 9\n','13\n']],
 ['cses-3191','3191',554,['4\n1 6 12 6\n','13\n']],
 ['cses-3211','3211',555,['3\n3 6 5\n','4\n']],
 ['cses-3192','3192',556,['4 9\n3 5 14 8\n','0 0 3 3 5 5 6 6 8\n']],
 ['cses-3233','3233',557,['4\n5 1 5 9\n','7\n1 4 5 8 9 12 13\n']],
 ['cses-2419','2419',558,['8\n2 10 5 12 9 5 1 5\n','9\n']],
];
const XOR = String.raw`$1\le n\le2\cdot10^5$, $0\le x_i\le10^9$.`;
const bounds = {
 'cses-1655':XOR,
 'cses-3191':XOR,
 'cses-3211':XOR,
 'cses-3192':String.raw`$1\le n\le2\cdot10^5$, $1\le k\le\min(2^n,2\cdot10^5)$, $0\le x_i\le10^9$.`,
 'cses-3233':String.raw`$1\le n\le2\cdot10^5$, $0\le x_i\le10^6$.`,
 'cses-2419':String.raw`$1\le n\le2\cdot10^5$, $1\le a_i\le10^9$.`,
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
      assert.deepEqual(runs.filter(x=>x.href).map(x=>x.href),[url,license,notice,...(id==='cses-2419'?[prov.sourceFigureUrl]:[])]);
      assert.ok(runs.some(x=>x.text.includes('Antti Laaksonen')));
      assert.equal(doc.sections[3].blocks.length,2);
      assert.equal(doc.sections[3].blocks[0].text,bounds[id]);
      const limits=doc.sections[3].blocks[1].text;
      assert.match(limits,/512 MB/);
      assert.match(limits,/1 (?:second|секунд)/u);
      assert.match(doc.sections[1].blocks[1].text,/(?:standard input|Стандарт оролтоос)/u);
      assert.match(doc.sections[2].blocks[1].text,/(?:standard output|Стандарт гаралт)/u);
      const task=doc.sections[0].blocks[0].text;
      const out=doc.sections[2].blocks[0].text;
      const note=doc.sections[4].blocks.at(-1).text;
      if(id==='cses-1655') assert.match(task,/(?:nonempty contiguous|хоосон биш залгаа)/u);
      if(id==='cses-3191') assert.match(task,/(?:need not be adjacent|залгаа байх албагүй)/u);
      if(id==='cses-3211') assert.ok(task.includes('$0$')&&note.includes('$3\\oplus6=5$')&&note.includes('$3\\oplus5=6$'));
      if(id==='cses-3192') assert.ok(task.includes('$2^n$')&&task.includes('$0$')&&out.includes('$k$'));
      if(id==='cses-3233') assert.ok(out.includes('$k$')&&/(?:nonempty contiguous|хоосон биш залгаа)/u.test(task));
      if(id==='cses-2419') {
        assert.match(prov.sourceFigureUrl,/^https:\/\/cses\.fi\/file\/[0-9a-f]{64}$/);
        assert.match(prov.sourceFigureSha256,/^[0-9a-f]{64}$/);
        const g=doc.sections[0].blocks[1];
        assert.deepEqual([g.type,g.kind,g.artboard.width,g.artboard.height,g.nodes.length,g.edges.length],['diagram','graph',330,330,36,0]);
        assert.equal(g.nodes[0].label,'9');
        const {document,tutorialFields}=splitGraphForLibrary(g);
        assert.deepEqual(restoreTutorialGraph(document,tutorialFields),g);
        assert.deepEqual(g.nodes.slice(-8).map(n=>n.label),['2','10','5','12','9','5','1','5']);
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
    await installCurrentGraphValidator(db);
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
