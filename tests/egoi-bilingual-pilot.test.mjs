import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
const sql=readFileSync(new URL('../supabase/047-egoi-2026-bilingual-pilot.sql',import.meta.url),'utf8');
const patches=JSON.parse(sql.match(/\$egoi_payload\$([\s\S]*?)\$egoi_payload\$/)[1]);
const samples=version=>version.sections[4].blocks.filter(b=>b.type==='code').map(b=>b.text);

test('EGOI 2026 pilot is limited to four previously empty canonical tasks',()=>{
 const exact=[[857,'ferriswheel',5],[858,'wateringplants',4],[859,'cakes',3],[901,'biscuits',5]];
 assert.equal(patches.length,exact.length);
 for(const [i,[n,ref,count]] of exact.entries()){
  const p=patches[i];
  assert.equal(p.id,'task-'+n); assert.equal(p.number,n);
  assert.equal(p.source,'EGOI'); assert.equal(p.ref,'EGOI26_'+ref);
  assert.equal(p.revision,2); assert.match(p.body_md5,/^[a-f0-9]{32}$/);
  assertProblemStatementReady(p);
  assert.equal(p.statementProvenance.rightsBasis,'licensed');
  assert.equal(p.statementProvenance.rightsReference,'https://egoi2026.it/contacts/callforproblems/');
  assert.match(p.statementProvenance.sourceUrl,new RegExp('^https://egoi2026[.]it/competition/problems/'+ref+'[.]pdf$'));
  assert.equal(samples(p.statement).length,2*count);
  assert.deepEqual(samples(p.statement),samples(p.statement.translations.en));
 }
});

test('pilot fails closed on identity, revision and contents; keeps history and unrelated body keys',()=>{
 assert.match(sql,/pg_advisory_xact_lock\(72483160\)/);
 assert.match(sql,/old\.body \?\| array\['statement','statementProvenance'\]/);
 assert.match(sql,/next_body-array\['statement','statementProvenance'\] is distinct from old\.body/);
 assert.match(sql,/where problem_id=old\.problem_id and revision=old\.revision and body=old\.body/);
 assert.match(sql,/insert into public\.problem_changes.*'edit',old\.body,next_body/s);
});
