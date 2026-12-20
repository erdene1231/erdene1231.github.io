import assert from 'node:assert/strict';
import fs from 'node:fs';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {createProblemRevisionBatch} from '../problem-library-revision.js';
import {parseProblemImport} from '../problem-store.js';
import {problemBackend} from '../problem-backend.js';

const [r3Path,r4Path,sourceRoot]=process.argv.slice(2);
assert.ok(sourceRoot,'Pass the r3 import, r4 replacements and verified v3 source tree.');
const load=path=>JSON.parse(fs.readFileSync(path,'utf8'));
const original=parseProblemImport(load(r3Path)),replacements=load(r4Path);
const exact=()=>new Uint8Array(fs.readFileSync(r4Path)).buffer;
const fetchBefore=globalThis.fetch;
globalThis.fetch=async path=>{
 assert.match(path,/^\/original\/v3\/ec-starter-\d{3}\.json$/);
 return new Response(fs.readFileSync(sourceRoot+path));
};
const capabilities=problemBackend({problemBackendVersion:32,problemStatementStorage:'catalog-inline-v1',problemEditorialStorage:'catalog-inline-v1'});
const db=await editorialDatabase({installPriority:false});
async function result(sql,args=[]){return (await db.query(sql,args)).rows[0].r;}
try{
 for(const name of ['supabase/proposals/036-new-problem-metadata-import.sql','supabase/038-native-inline-problem-statements.sql','supabase/039-native-inline-problem-editorials.sql','supabase/091-native-problem-protocol-examples.sql','supabase/164-native-problem-grader-api-examples.sql'])await db.exec(fs.readFileSync(name,'utf8'));
 const admin='00000000-0000-4000-8000-000000000001';
 await db.query('insert into admin_accounts values($1)',[admin]);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[admin]);
 await db.query("select setval('problem_number_seq',2242,false)");
 await result('select admin_import_problems($1) r',[original]);
 let writes=0,reads=0,valid=true;
 const read=async id=>(await db.query('select body,revision from problem_catalog where problem_id=$1',[id])).rows[0];
 const api={
  capabilities,current:()=>valid,catalog:()=>{reads++;return result('select get_admin_catalog() r');},
  async readStatement(id){const p=await read(id);return {body:p.body.statement,provenance:p.body.statementProvenance,problemRevision:p.revision};},
  async readEditorial(id){const p=await read(id);return {body:p.body.editorial,problemRevision:p.revision};},
  async requireNative(){
   await assert.rejects(result('select admin_save_problem($1,null,null) r',[{editorial:{__nativeEditorialProbe:true}}]),/NATIVE_EDITORIAL_VALIDATOR_READY/);
   await assert.rejects(result('select admin_save_problem($1,null,null) r',[{statement:null,statementProvenance:{capabilityProbe:true}}]),/NATIVE_STATEMENT_PROVENANCE_WITHOUT_BODY/);
  },
  async save(body,n,rev){writes++;return result('select admin_save_problem($1,$2,$3) r',[body,n,rev]);}
 };
 const untouched=await api.catalog();
 const unreadable=new Uint8Array(exact());unreadable[0]=0;
 await assert.rejects(createProblemRevisionBatch(api).preview(unreadable.buffer),/SHA-256/);
 await assert.rejects(createProblemRevisionBatch(api).preview(new TextEncoder().encode('{}').buffer),/SHA-256/);
 assert.equal(reads,1);
 assert.equal(writes,0);
 const revoke=createProblemRevisionBatch({...api,requireNative:async()=>{valid=false;}});
 await revoke.preview(exact());
 await assert.rejects(revoke.applyNext(),/session changed/);
 assert.equal(writes,0);
 valid=true;
 let updater=createProblemRevisionBatch(api);
 assert.equal((await updater.preview(exact())).length,100);
 assert.equal(updater.checkpointSize,1);
 assert.equal(writes,0);
 await updater.applyNext();
 assert.equal(writes,1);assert.equal(updater.checkpointSize,10);
 await db.query('update problem_catalog set revision=revision+1 where number=2243');
 await assert.rejects(updater.applyNext(),/drift.*No save was sent/);
 assert.equal(writes,1);
 await assert.rejects(updater.applyNext(),/No reviewed checkpoint/);
 let raced=0;
 const cas=createProblemRevisionBatch({...api,save:async(body,number,revision)=>{
  raced++;
  await db.query('update problem_catalog set revision=revision+1 where number=$1',[number]);
  return result('select admin_save_problem($1,$2,$3) r',[body,number,revision]);
 }});
 await cas.preview(exact());
 await assert.rejects(cas.applyNext(),/REVISION_CONFLICT.*Read-back differs.*No automatic retry/);
 await assert.rejects(cas.applyNext(),/No reviewed checkpoint/);
 assert.equal(raced,1);assert.equal(writes,1);
 let attempted=0;
 const ambiguous=createProblemRevisionBatch({...api,save:async()=>{attempted++;throw Error('network timeout');}});
 await ambiguous.preview(exact());
 await assert.rejects(ambiguous.applyNext(),/timeout.*Read-back still shows the reviewed baseline.*No automatic retry/);
 await assert.rejects(ambiguous.applyNext(),/No reviewed checkpoint/);
 assert.equal(attempted,1);
 assert.equal(writes,1);
 updater=createProblemRevisionBatch(api);
 const freshPlan=await updater.preview(exact());
 assert.equal(freshPlan.filter(p=>p.status==='already applied').length,1);
 assert.equal(updater.remaining,99);
 while(updater.remaining){const size=updater.checkpointSize,before=writes;await updater.applyNext();assert.equal(writes-before,size);}
 assert.equal(writes,100);
 const after=await api.catalog();
 assert.equal(after.length,100);
 for(const before of untouched){
  const row=after.find(p=>p.id===before.id);
  const {revision,...unchanged}=row, {revision:previous,...beforeMeta}=before;
  assert.equal(revision,previous+(row.number===2243?3:1));
  assert.deepEqual(unchanged,beforeMeta);
  const saved=await read(row.id), entry=replacements.byId[row.id][row.ref];
  for(const [key,document] of Object.entries(entry.replace))assert.deepEqual(saved.body[key],document);
 }
 assert.equal((await db.query("select count(*) n from problem_changes where action='edit'")).rows[0].n,100);
 console.log('PASS: no-write dry run, 100 exact replacements and proof of one canary + bounded checkpoints, drift and auth stops, no metadata loss, exact read-back, one revision/audit entry per edit.');
}finally{globalThis.fetch=fetchBefore;await db.close();}
