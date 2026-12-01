import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const docs=json('audit/ioi-statements/2017-WIRING-BOOKS.json');
const rows=json('tests/data/ioi17-wiring-books-r1.json');
const sql=p=>read('supabase/'+p);
const wave=sql('182-ioi-2017-wiring-books-statements.sql');
const digest=s=>createHash('sha256').update(s).digest('hex');
const integers=s=>s.match(/-?\d+/g).map(Number);
// Exhaustive over distinct red-blue wires, represented by the points already covered.
function wiring(red,blue) {
 const target=(1<<(red.length+blue.length))-1;
 let states=new Map([[0,0]]);
 for(let i=0;i<red.length;i++)for(let j=0;j<blue.length;j++){
  const next=new Map(states),wire=(1<<i)|(1<<(red.length+j)),len=Math.abs(red[i]-blue[j]);
  for(const [prev,cost] of states)next.set(prev|wire, Math.min(next.get(prev|wire)??Infinity,cost+len));
  states=next;
 }
 return states.get(target);
}
// Dijkstra over explicit locations, every book on the shelf, and the one held slot.
function books(p,s) {
 const start=[s,-1,...p],goal=[s,-1,...p.map((_,i)=>i)].join();
 const queue=[[0,start]],best=new Map([[start.join(),0]]);
 while(queue.length) {
  queue.sort((a,b)=>b[0]-a[0]);
  const [cost,state]=queue.pop(), [pos,held,...tables]=state, key=state.join();
  if(cost!==best.get(key))continue;
  if(key===goal)return cost;
  const add=(next,inc)=>{const k=next.join(),z=cost+inc;if(z<(best.get(k)??Infinity)){best.set(k,z);queue.push([z,next]);}};
  if(held!==-1||tables[pos]!==-1){
   const next=tables.slice();next[pos]=held;add([pos,tables[pos],...next],0);
  }
  if(pos>0)add([pos-1,held,...tables],1);
  if(pos+1<p.length)add([pos+1,held,...tables],1);
 }
 return Infinity;
}
test('official grader samples in both languages and independent optima',()=>{
 assert.deepEqual(docs,JSON.parse(wave.split('$wave$')[1]));
 for(const row of rows){
  const wire=row.problem_id==='task-709',name=wire?'min_total_length':'minimum_walk';
  const {statement,statementProvenance:p}=docs[row.problem_id];
  assert.equal(assertProblemStatementReady({...row.body,...docs[row.problem_id]}).statement,statement);
  for(const s of [statement,statement.translations.en]){
   const traces=s.sections[4].blocks.filter(b=>b.type==='table').map(b=>b.rows).filter(r=>r[0]?.[1]==='call');
   const io=s.sections[5].blocks.filter(b=>b.type==='code');
   assert.equal(traces.length,1);assert.equal(io.length,2);
   assert.ok(s.sections[1].blocks.some(b=>b.type==='code'&&b.text.includes('long long '+name+'(')));
   const [[call,ret]] = traces;
   const [inp,out]=io;
   assert.deepEqual([inp.language,out.language],['Input','Output']);
   assert.equal(digest(inp.text),p.fixtureMembers['public/examples/01.in']);assert.equal(digest(out.text),p.fixtureMembers['public/examples/01.out']);
   const [first,a,b]=inp.text.trim().split('\n').map(integers);
   const args=wire?[a,b]:[a,first[1]];
   assert.deepEqual(JSON.parse('['+call[2].slice(name.length+1,-1)+']'),args);
   if(wire){assert.deepEqual(first,[a.length,b.length]);assert.equal(wiring(...args),10);}
   else {assert.equal(first[0],a.length);assert.equal(books(...args),6);}
   assert.equal(+ret[2],+out.text);assert.equal(+out.text,wire?10:6);
   const scores=s.sections[3].blocks.find(b=>b.type==='table').rows;
   assert.equal(scores.reduce((a,r)=>a+Number(r[1]),0),100);
  }
 }
 assert.equal(books([0],0),0);
 assert.equal(wiring([0,1,2,3],[1e9]),3999999994);
});
async function dbWithCurrentValidators(){
 const db=await editorialDatabase({installPriority:false});
 await db.exec(fs.readFileSync('supabase/proposals/036-new-problem-metadata-import.sql','utf8'));
 await db.exec(fs.readFileSync('supabase/038-native-inline-problem-statements.sql','utf8'));
 const current=fs.readFileSync('supabase/039-native-inline-problem-editorials.sql','utf8');
 function installed(prefix,delimiter){
  const a=current.indexOf(prefix),b=current.indexOf(delimiter,current.indexOf('AS ',a)+4);
  assert.ok(a>=0&&b>a);return current.slice(a,current.indexOf(';',b+delimiter.length)+1);
 }
 for(const sig of [
  ['CREATE FUNCTION public.validate_native_problem_editorial','$native_editorial$'],
  ['CREATE OR REPLACE FUNCTION public.validate_learning_problem','$function$'],
  ['CREATE OR REPLACE FUNCTION public.get_catalog','$function$'],
 ])await db.exec(installed(...sig));
 return db;
}
test('late drift rolls back the whole exact two-row batch; successful replay denied',async()=>{
 const db=await dbWithCurrentValidators();
 try{
  await db.exec(sql('091-native-problem-protocol-examples.sql'));await db.exec(sql('164-native-problem-grader-api-examples.sql'));
  const get=async id=>(await db.query('select revision,archived,md5(body::text) as seal,body from problem_catalog where problem_id=$1',[id])).rows[0];
  for(const r of rows){
   await db.query('insert into problem_catalog(problem_id,number,revision,body) values($1,$2,$3,$4)',[r.problem_id,r.number,r.revision,r.body]);
   assert.equal((await get(r.problem_id)).seal,r.seal);
  }
  await db.query('insert into problem_catalog(problem_id,number,body) values($1,$2,$3)',['untouched',800,{id:'untouched'}]);
  const other=await get('untouched');
  await db.exec("update problem_catalog set body=body||'{\"different\":true}'::jsonb where problem_id='task-926'");
  await assert.rejects(db.exec(wave),/182 live task-926 exact baseline differs/);await db.exec('rollback');
  assert.equal((await get('task-709')).seal,rows[0].seal);
  assert.deepEqual((await db.query('select * from problem_changes')).rows,[]);
  await db.query("update problem_catalog set body=$1 where problem_id='task-926'",[rows[1].body]);
  await db.exec(wave);
  const expected=[];
  for(const r of rows){
   const live=await get(r.problem_id),after={...r.body,...docs[r.problem_id]};
   assert.deepEqual(live.body,after);assert.equal(live.revision,2);console.log(r.problem_id,'after seal',live.seal);
   expected.push({action:'edit',previous_body:r.body,next_body:after});
  }
  assert.deepEqual((await db.query('select action,previous_body,next_body from problem_changes order by problem_id')).rows,expected);
  assert.deepEqual(await get('untouched'),other);
  await assert.rejects(db.exec(wave),/182 live task-709 exact baseline differs/);await db.exec('rollback');
  assert.equal((await db.query('select * from problem_changes')).rows.length,2);
 }finally{await db.close();}
});

test('current exact native diagram validator accepts both languages',async()=>{
 const {db}=await foundationDatabase();
 try{
  await db.exec(`create schema study_private; create role service_role;
   revoke all on function public.validate_tutorial_body(text,jsonb) from public;
   grant execute on function public.validate_tutorial_body(text,jsonb) to service_role;`);
  await db.exec(sql('037-tutorial-grid-regions.sql'));
  await db.exec(sql('042-graph-studio-library.sql'));
  const defs=sql('156-graph-vector-toolkit.sql').match(/CREATE OR REPLACE FUNCTION public\.(?:validate_tutorial_extended_block|save_my_studio_graph)[\s\S]*?\$function\$;/g);
  assert.equal(defs.length,2);await db.exec(defs.join('\n'));
  await db.exec(`
   revoke all on function public.validate_tutorial_extended_block(jsonb) from public,anon,authenticated;
   grant execute on function public.validate_tutorial_extended_block(jsonb) to service_role;
   revoke all on function public.save_my_studio_graph(uuid,text,jsonb,integer) from authenticated;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to service_role;
   grant execute on function public.save_my_studio_graph(uuid,text,jsonb,integer) to authenticated;`);
  for(const n of ['157-graph-library-unique-names.sql','158-graph-canvas-height-units.sql','159-graph-object-groups.sql','160-linked-pen-handles.sql','161-graph-studio-raster-images.sql','162-graph-studio-layer-order.sql','163-graph-text-font-sizes.sql','168-diagram-table-typography.sql'])await db.exec(sql(n));
  await db.exec(sql('171-native-studio-grid-shapes.sql'));
  await db.exec(sql('178-graph-edge-curves.sql'));
  await db.exec(JSON.parse(sql('audit/production-before-032.json')).functions.find(f=>f.name==='valid_task_url').definition);
  await db.exec(sql('164-native-problem-grader-api-examples.sql').match(/CREATE OR REPLACE FUNCTION public\.validate_native_problem_statement[\s\S]*?\$function\$;/)[0]);
  for(const {statement,statementProvenance} of Object.values(docs))await db.query('select public.validate_native_problem_statement($1,$2)',[statement,statementProvenance]);
 }finally{await db.close();}
});
