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
const batch = JSON.parse(read('audit/cses-statements/statement-patches-49.json'));
const seed = JSON.parse(read('problems.json')).problems;
const license = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
const notice = 'https://cses.fi/problemset/text/2433';
const samples = document => document.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);
const official = [
 ["cses-3194","3194",559,["8\n2 10 5 12 9 5 1 5\n","2 8 7 1 11 4 15 9\n"]],
 ["cses-3195","3195",560,["8 5\n2 10 5 12 9 5 1 5\n","1 10 5 1 8\n"]],
 ["cses-1654","1654",561,["5\n3 7 2 9 2\n","3 2 5\n4 1 5\n2 4 4\n1 1 3\n2 4 4\n"]],
 ["cses-3141","3141",562,["4\n3 1 3 4\n","7 4 0 3 1\n"]],
 ["cses-2214","2214",563,["5 4\n","1 5 2 4 3\n"]],
 ["cses-2215","2215",564,["3\n5 3\n5 2\n7 7\n","2 1 4 5 3\nIMPOSSIBLE\n1 2 3 4 5 6 7\n"]],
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
      assert.deepEqual(runs.filter(x=>x.href).map(x=>x.href),[url,license,notice,...(index<2?[prov.sourceFigureUrl]:[])]);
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
      const common='$1\\le n\\le2\\cdot10^5$';
      const standard={
        'cses-3194':common+', $1\\le a_i\\le10^9$.',
        'cses-3195':'$1\\le k\\le n\\le2\\cdot10^5$, $1\\le a_i\\le10^9$.',
        'cses-1654':common+', $1\\le x_i\\le10^6$.',
        'cses-3141':common+', $0\\le a_i\\le n$.',
        'cses-2214':'$1\\le n\\le10^6$, $0\\le k\\le\\frac{n(n-1)}{2}$.',
        'cses-2215':'$1\\le t\\le1000$, $1\\le k\\le n\\le100$.',
      };
      assert.equal(bounds,standard[id]);
      if(index<2){
        const digest='382652cc16953396bbaeeabf0e98daec74a4bda09afb8db8da0e67870205fc76';
        assert.equal(prov.sourceFigureUrl,'https://cses.fi/file/'+digest);
        assert.equal(prov.sourceFigureSha256,digest);
        const art=doc.sections[0].blocks[1];
        assert.deepEqual([art.type,art.kind,art.artboard.width,art.artboard.height,art.nodes.length,art.edges.length],['diagram','graph',330,330,36,0]);
        assert.equal(art.nodes[0].label,'9');
        assert.deepEqual(art.nodes.slice(-8).map(n=>n.label),['2','10','5','12','9','5','1','5']);
        assert.ok(art.nodes.every(n=>n.size===40&&n.form==='square'));
        const {document,tutorialFields}=splitGraphForLibrary(art);
        assert.deepEqual(restoreTutorialGraph(document,tutorialFields),art);
      }
      if(id==='cses-3194') assert.match(output,/(?:starting at the bottom|Доод мөрөөс орой хүртэл)/u);
      if(id==='cses-3195') assert.ok(output.includes('$k$'));
      if(id==='cses-1654') assert.ok(['$x\\mid y=x$','$x\\mathrel{\\&}y=x$','$x\\mathrel{\\&}y\\ne0$'].every(value=>task.includes(value)));
      if(id==='cses-3141') assert.ok(output.includes('$n+1$')&&output.includes('$10^9+7$'));
      if(id==='cses-2214') assert.ok(task.includes('$p_a>p_b$'));
      if(id==='cses-2215') assert.ok(output.includes('$\\mathtt{IMPOSSIBLE}$')&&task.includes('$[4,3]$'));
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
