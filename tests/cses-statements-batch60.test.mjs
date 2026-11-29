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
const batch = JSON.parse(read('audit/cses-statements/statement-patches-60.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-3306", "3306", 625, ["4 2\n1 1\n5 2\n2 6\n4 7\n1 3\n7 5\n", "5\n"]],
 ["cses-3307", "3307", 626, ["4 2\n1 1\n5 2\n2 6\n4 7\n1 3\n7 5\n", "2 5\n"]],
 ["cses-1142", "1142", 627, ["8\n4 1 5 3 3 2 4 1\n", "10\n"]],
 ["cses-2186", "2186", 628, ["abccabab\n", "5\n"]],
 ["cses-3169", "3169", 629, ["3\n3 4\n4 6\n1337 42\n", "11\n64\n602746233\n"]],
 ["cses-3193", "3193", 630, ["4\n2 2 3 6\n", "4\n"]],
];
const bounds = {
 "cses-3306": "$1\\le n,m\\le10^5$, $1\\le x,y\\le10^6$.",
 "cses-3307": "$1\\le n,m\\le10^5$, $1\\le x,y\\le10^6$.",
 "cses-1142": "$1\\le n\\le2\\cdot10^5$, $1\\le k_i\\le10^9$.",
 "cses-2186": "$1\\le n\\le2\\cdot10^5$.",
 "cses-3169": "$1\\le t\\le1000$, $2\\le n\\le10^9$, $1\\le k\\le10^9$.",
 "cses-3193": "$1\\le n\\le5000$, $1\\le x_i\\le5000$."
};
const figureIds = new Set(['cses-3306','cses-3307']);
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
      if(figureIds.has(id)) {
        assert.match(task,/Manhattan distance|Манхэттэний зай/u);
        assert.ok(task.includes('$\\lvert x_1-x_2\\rvert+\\lvert y_1-y_2\\rvert$'));
        assert.match(out,id==='cses-3306'?/maximum distance|зайнуудаас хамгийн ихийг/u:/input order|оролтод өгөгдсөн дарааллаар/u);
        assert.match(note,id==='cses-3306'?/right.*5|Баруун.*5/u:/left.*2.*right.*5|Зүүн.*2.*баруун.*5/u);
        assert.match(prov.sourceFigureUrl,/^https:\/\/cses\.fi\/file\/[0-9a-f]{64}$/);
        assert.equal(prov.sourceFigureSha256,prov.sourceFigureUrl.split('/').at(-1));
        const g=doc.sections[4].blocks[5];
        assert.deepEqual([g.type,g.kind,g.artboard.width,g.artboard.height,g.shapesOnly],['diagram','graph',249,248,true]);
        assert.equal(g.shapes.length,56);
        assert.equal(g.caption,undefined);
        assert.equal(g.edges.length,0);
        assert.equal(doc.sections.flatMap(s=>s.blocks).filter(b=>b.type==='diagram').length,1);
        const {document,tutorialFields}=splitGraphForLibrary(g);
        assert.deepEqual(restoreTutorialGraph(document,tutorialFields),g);
      }
      if(id==='cses-1142') assert.match(task,/fits entirely|хашаанаас илүү гарах ёсгүй/u);
      if(id==='cses-2186') {
        assert.match(task,/anywhere in the original string|Эх тэмдэгт мөрөнд орсон/u);
        assert.match(task,/non-empty contiguous|хоосон биш, залгаа/u);
        assert.match(note,/abc, cab, abccab, bccaba, (?:and )?ccabab/u);
      }
      if(id==='cses-3169') {
        assert.match(task,/positive integers|эерэг бүхэл/u);
        assert.ok(task.includes('$\\operatorname{lcm}(a_i,a_{i+1})=k$'));
        assert.equal(note.match(/\$\[[0-9,]+\]\$/g).length,11);
      }
      if(id==='cses-3193') {
        assert.match(task,/different positions|өөр байрлалд/u);
        assert.match(task,/empty subset|Хоосон дэд олонлогийн/u);
        assert.ok(out.includes('$10^9+7$'));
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
