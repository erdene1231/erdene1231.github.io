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
const batch = JSON.parse(read('audit/cses-statements/statement-patches-50.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ['cses-3422','3422',565,['5\n1 3 2 5 4\n4 1 3 2 5\n','3 2 5 4 1\n']],
 ['cses-3423','3423',566,['5\n','2 1 3 5 4\n5 1 4 2 3  \n']],
 ['cses-1697','1697',567,['5\n1 3 2 0 2\n','4\n1 2\n2 3\n2 5\n3 5\n']],
 ['cses-3424','3424',568,['5\n','2 3 1 1 1 \n1 5 5 3 3 \n2 3 5 2 4 \n5 4 5 4 1 \n2 3 4 4 2\n']],
 ['cses-2423','2423',569,['2\n4 6\n4 7\n','YES\nAADDBB\nACCDEB\nBCAEEC\nBBAACC\nNO\n']],
 ['cses-2418','2418',570,['5\n1 3 1 1 1 3\n1 3 1 2 1 3\n2 2 1 1 2 2\n2 2 1 1 2 1\n4 7 1 3 3 6\n','YES\nRR\nNO\nNO\nYES\nRDL\nYES\nRRRRDDDLLLLLLUUURDDRURDRURD\n']],
];
const bounds = {
 'cses-3422':String.raw`$2\le n\le10^5$.`,
 'cses-3423':String.raw`$1\le n\le10^5$.`,
 'cses-1697':String.raw`$1\le n\le10^5$, $\sum_{i=1}^{n}x_i\le2\cdot10^5$.`,
 'cses-3424':String.raw`$1\le n\le1000$.`,
 'cses-2423':String.raw`$1\le t\le100$, $1\le n,m\le100$.`,
 'cses-2418':String.raw`$1\le t\le100$, $1\le n,m\le50$.`,
};
const figureIds = new Set(['cses-2423','cses-2418']);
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
      assert.deepEqual(runs.filter(x=>x.href).map(x=>x.href),[url,license,notice,...(figureIds.has(id)?[prov.sourceFigureUrl]:[])]);
      assert.ok(runs.some(x=>x.text.includes('Antti Laaksonen')));
      assert.equal(doc.sections[3].blocks.length,id==='cses-2418'?3:2);
      assert.equal(doc.sections[3].blocks[0].text,bounds[id]);
      const limits=doc.sections[3].blocks[1].text;
      assert.match(limits,/512 MB/);
      assert.match(limits,/1 (?:second|секунд)/u);
      assert.match(doc.sections[1].blocks[1].text,/(?:standard input|Стандарт оролтоос)/u);
      assert.match(doc.sections[2].blocks[1].text,/(?:standard output|Стандарт гаралт)/u);
      const task=doc.sections[0].blocks[0].text;
      const out=doc.sections[2].blocks[0].text;
      const note=doc.sections[4].blocks.at(-1).text;
      if(!figureIds.has(id)) assert.ok(out.includes('$\\mathtt{IMPOSSIBLE}$'));
      if(id==='cses-3422') assert.ok(task.includes('$a_i\\ne b_i$')&&task.includes('$c_i$'));
      if(id==='cses-3423') assert.ok(task.includes('$a_i+b_i$')&&note.includes('$1+1=2$'));
      if(id==='cses-1697') assert.ok(out.includes('$k$'));
      if(id==='cses-3424') assert.ok(task.includes('$2n$')&&note.includes('$\\{8,11,12,14,15,16,17,18,19,20\\}$'));
      if(figureIds.has(id)) {
        assert.match(prov.sourceFigureUrl,/^https:\/\/cses\.fi\/file\/[0-9a-f]{64}$/);
        assert.equal(prov.sourceFigureSha256,prov.sourceFigureUrl.split('/').at(-1));
        assert.ok(out.includes('$\\mathtt{YES}$')&&out.includes('$\\mathtt{NO}$'));
        const g=doc.sections[0].blocks[1];
        assert.deepEqual([g.type,g.kind,g.artboard.width,g.artboard.height,g.shapesOnly,g.shapes.length],['diagram','graph',240,160,true,id==='cses-2423'?24:55]);
        assert.equal(doc.sections[0].blocks.filter(b=>b.type==='diagram').length,1);
        const {document,tutorialFields}=splitGraphForLibrary(g);
        assert.deepEqual(restoreTutorialGraph(document,tutorialFields),g);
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
