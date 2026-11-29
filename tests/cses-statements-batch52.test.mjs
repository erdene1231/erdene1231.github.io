import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {mathProseWarnings} from '../math-prose.js';
import {validateProblem} from '../problem-store.js';
import {splitGraphForLibrary,restoreTutorialGraph} from '../graph-format.js';
import {installCurrentGraphValidator} from './cses-batch48-graph-validator.mjs';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {applyProtocol091,protocolAvailable} from './cses-batch24-protocol-fixture.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const batch = JSON.parse(read('audit/cses-statements/statement-patches-52.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-2179","2179",577,["4 4\n1 2\n2 3\n3 4\n1 4\n","1 2\n3 2\n3 4\n1 4\n"]],
 ["cses-1707","1707",578,["5 6\n1 2\n1 3\n2 4\n2 5\n3 4\n4 5\n","3\n"]],
 ["cses-3357","3357",579,["4 5 6\n1 2\n2 3\n1 3\n2 4\n3 4\n1 2 2\n1 4 1\n1 4 5\n2 2 1\n2 2 2\n3 4 8\n","YES\nNO\nYES\nNO\nYES\nYES\n"]],
 ["cses-3111","3111",580,["4\n1 2 5\n2 3 1\n2 4 2\n","12\n"]],
 ["cses-3407","3407",581,["5 6\n1 2 4\n1 3 2\n2 4 2\n3 4 1\n3 5 3\n4 5 3\n","NO\nYES\nYES\nYES\nYES\nYES\n"]],
 ["cses-3408","3408",582,["5 6 4\n1 2 4\n1 3 2\n2 4 2\n3 4 1\n3 5 3\n4 5 3\n3\n2 3 4\n1\n1\n2\n2 6\n2\n5 6\n","YES\nNO\nYES\nNO\n"]],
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
      assert.deepEqual(runs.filter(x=>x.href).map(x=>x.href),[url,license,notice,...(id==='cses-3111'?[prov.sourceFigureUrl]:[])]);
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
      const graph='$1\\le n\\le10^5$, $1\\le m\\le2\\cdot10^5$, $1\\le a,b\\le n$';
      const standard={
        'cses-2179':graph+'.',
        'cses-1707':'$1\\le n\\le2500$, $1\\le m\\le5000$.',
        'cses-3357':'$2\\le n\\le2500$, $1\\le m\\le5000$, $1\\le q\\le10^5$, $0\\le x\\le10^9$.',
        'cses-3111':'$1\\le n\\le2\\cdot10^5$, $1\\le x\\le10^6$.',
        'cses-3407':graph+', $1\\le w\\le10^9$.',
        'cses-3408':'$1\\le n\\le10^5$, $1\\le m,q\\le2\\cdot10^5$, $1\\le a,b\\le n$, $1\\le w\\le10^9$.',
      };
      assert.equal(bounds,standard[id]);
      if(id==='cses-2179'){
        assert.match(task,/(?:even outdegree|гарах ирмэгийн тоо тэгш)/u);
        assert.ok(output.includes('$\\mathtt{IMPOSSIBLE}$'));
      }
      if(id==='cses-1707') assert.ok(output.includes('$-1$'));
      if(id==='cses-3357'){
        assert.ok(output.includes('$x=0$')&&output.includes('$a=b$'));
        assert.equal(doc.sections[4].blocks.length,8);
      }
      if(id==='cses-3111'){
        const digest='16b814426d2f0b3ccec778ce5c70779d0d400d53fd7a8b6c152803effe49c302';
        assert.equal(prov.sourceFigureUrl,'https://cses.fi/file/'+digest);
        assert.equal(prov.sourceFigureSha256,digest);
        assert.match(task,/(?:slowest connection|хамгийн удаан холболтын)/u);
        const art=doc.sections[4].blocks[4];
        assert.deepEqual([art.type,art.kind,art.artboard.width,art.artboard.height],['diagram','graph',313,177]);
        assert.deepEqual(art.nodes.map(n=>n.label),['1','2','3','4']);
        assert.deepEqual(art.edges,[['1','2'],['2','3'],['2','4']]);
        assert.deepEqual(art.edgeStyles.map(s=>[s.direction,s.label]),[['none','5'],['none','1'],['none','2']]);
        assert.equal(art.shapes.length,28);
        const {document,tutorialFields}=splitGraphForLibrary(art);
        assert.deepEqual(restoreTutorialGraph(document,tutorialFields),art);
      }
      if(id==='cses-3407') assert.match(task,/(?:tested independently|тус тусад нь шалгах)/u);
      if(id==='cses-3408') {
        assert.match(task,/(?:every edge of that set together|бүх ирмэгийг нэгэн зэрэг)/u);
        const note=doc.sections[4].blocks.at(-1).text;
        assert.ok(note.includes('$m=6$')&&note.includes('$3+1+2+2=8$'));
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
