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
const batch = JSON.parse(read('audit/cses-statements/statement-patches-58.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-2421", "2421", 613, ["aabc\n", "6\n"]],
 ["cses-3232", "3232", 614, ["3\n", "2\n0\n6\n"]],
 ["cses-3157", "3157", 615, ["3\n", "1\n4\n1\n"]],
 ["cses-2415", "2415", 616, ["3\n", "17\n9\n1\n"]],
 ["cses-1087", "1087", 617, ["ACGTACGT\n", "AAA\n"]],
 ["cses-3150", "3150", 618, ["5\n1 2 3 1 1\n", "29\n"]],
];
const bounds = {
 "cses-2421": "$1\\le n\\le5000$.",
 "cses-3232": "$1\\le n\\le500$.",
 "cses-3157": "$1\\le n\\le5000$.",
 "cses-2415": "$1\\le n\\le5000$.",
 "cses-1087": "$1\\le n\\le10^6$.",
 "cses-3150": "$1\\le n\\le2\\cdot10^5$, $1\\le x_i\\le10^9$."
};
const figureIds = new Set(['cses-2415']);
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
      if(id==='cses-2421') {
        assert.match(task,/distinct strings|ялгаатай мөр/u);
        assert.match(task,/neighboring characters|зэргэлдээ хоёр үсэг/u);
        assert.match(doc.sections[0].blocks[1].text,/abac, abca, acab, acba, baca, (?:and )?caba/);
      }
      if(id==='cses-3232') {
        assert.match(task,/exactly one directed edge|яг нэг чиглэлтэй ирмэг/u);
        assert.match(task,/strongly connected|хүчтэй холбоост/u);
      }
      if(id==='cses-3157') {
        assert.match(task,/exactly \$k\$ rounds|яг \$k\$ үе/u);
        assert.match(task,/scan the array once from left to right|зүүнээс баруун тийш нэг удаа/u);
        assert.ok(note.includes('$[3,2,1]$'));
      }
      if(id==='cses-1087') {
        assert.match(task,/not a subsequence|дэд дараалал биш/u);
        assert.match(out,/any of them is accepted|алийг нь ч хэвлэж/u);
      }
      if(id==='cses-3150') {
        assert.match(task,/all non-empty subarrays|Бүх хоосон биш дэд массивын/u);
        assert.ok(note.includes('$6\\cdot1+4\\cdot2+5\\cdot3=29$'));
      }
      if(figureIds.has(id)) {
        assert.match(task,/without regard to edge direction|Чиглэлийг үл тооцож/u);
        assert.match(task,/may point back to itself|өөрийн орой руу буцаж болно/u);
        assert.match(prov.sourceFigureUrl,/^https:\/\/cses\.fi\/file\/[0-9a-f]{64}$/);
        assert.equal(prov.sourceFigureSha256,prov.sourceFigureUrl.split('/').at(-1));
        const g=doc.sections[0].blocks[1];
        assert.deepEqual([g.type,g.kind,g.directed,g.artboard.width,g.artboard.height,g.artboard.font],['diagram','graph',undefined,396,180,'serif']);
        assert.equal(g.shapes,undefined);
        assert.equal(g.caption,undefined);
        assert.equal(doc.sections[0].blocks.filter(b=>b.type==='diagram').length,1);
        assert.deepEqual(g.nodes.map(n=>[n.id,n.label]),Array.from({length:9},(_,i)=>[String(i+1),String(i+1)]));
        assert.deepEqual(g.edges,[['9','3'],['3','7'],['7','1'],['1','3'],['2','5'],['5','2'],['6','2'],['4','6'],['8','6']]);
        assert.deepEqual([...new Set(g.edges.map(([a])=>a))].sort(),g.nodes.map(n=>n.id));
        assert.ok(g.edgeStyles.every(e=>e.arrowhead==='open'&&e.direction==='forward'));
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
