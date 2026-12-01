import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const docs=json('audit/ioi-statements/2016-PAINT-ALIENS.json');
const rows=json('tests/data/ioi16-paint-aliens-r1.json');
const sql=p=>read('supabase/'+p);
const wave=sql('181-ioi-2016-paint-aliens-statements.sql');
const digest=s=>createHash('sha256').update(s).digest('hex');
const integers=s=>s.match(/-?\d+/g).map(Number);
function solvePaint(s,c){
 const a=[];
 for(let mask=0;mask<2**s.length;mask++){
  const choices=Array.from(s,(_,i)=>(mask>>i&1)?'X':'_').join('');
  if(![...s].every((v,j)=>v==='.'||v===choices[j]))continue;
  const runs=choices.match(/X+/g)?.map(x=>x.length)||[];
  if(runs.join()===c.join())a.push(choices);
 }
 return [[...s].map((_,i)=>a.every(x=>x[i]===a[0][i])?a[0][i]:'?').join(''),a.length];
}
function solveAliens(m,k,points){
 const sq=[];
 for(let a=0;a<m;a++)for(let b=a;b<m;b++){
  const cells=[];for(let x=a;x<=b;x++)for(let y=a;y<=b;y++)cells.push(x*m+y);
  sq.push(new Set(cells));
 }
 let best=Infinity;
 const check=un=>{if(points.every(([x,y])=>un.has(x*m+y)))best=Math.min(best,un.size);};
 for(let i=0;i<sq.length;i++){check(sq[i]);if(k>1)for(let j=i+1;j<sq.length;j++)check(new Set([...sq[i],...sq[j]]));}
 return best;
}
test('official examples, exact fixture bytes, subtasks and editable figure grids',()=>{
 assert.deepEqual(docs,JSON.parse(wave.split('$wave$')[1]));
 for(const row of rows){
  const aliens=row.problem_id==='task-708';
  const {statement,statementProvenance:p}=docs[row.problem_id];
  assert.equal(assertProblemStatementReady({...row.body,...docs[row.problem_id]}).statement,statement);
  for(const s of [statement,statement.translations.en]){
   const traces=s.sections[4].blocks.filter(b=>b.type==='table').map(b=>b.rows);
   const io=s.sections[5].blocks.filter(b=>b.type==='code');
   assert.equal(s.sections[3].blocks[1].rows.reduce((a,r)=>a+Number(r[1]),0),100);
   assert.equal(traces.length,aliens?2:4);assert.equal(io.length,traces.length*2);
   for(let i=0;i<traces.length;i++){
    const [inp,out]=io.slice(2*i,2*i+2),[call,ret]=traces[i],f='examples/0'+(i+1);
    assert.deepEqual([inp.language,out.language],['Input','Output']);
    assert.equal(digest(inp.text),p.fixtureMembers[f]);assert.equal(digest(out.text),p.fixtureMembers[f+'.a']);
    const [first,...rest]=inp.text.trim().split('\n');
    if(aliens){
     const [n,m,k]=integers(first),pts=rest.map(integers);
     assert.equal(pts.length,n);assert.deepEqual(JSON.parse('['+call[2].split('(')[1].slice(0,-1)+']'),[n,m,k,pts.map(x=>x[0]),pts.map(x=>x[1])]);
     const best=solveAliens(m,k,pts);
     assert.equal(best,[25,16][i]);assert.equal(best,+ret[2]);assert.equal(best,+out.text);
    }else{
     const [k,...c]=integers(rest[0]);assert.equal(k,c.length);
     assert.deepEqual(JSON.parse('['+call[2].split('(')[1].slice(0,-1)+']'),[first,c]);
     const [result,n]=solvePaint(first,c);assert.equal(n,[6,1,3,2][i]);
     assert.equal(result,JSON.parse(ret[2]));assert.equal(result,out.text.trim());
    }
   }
   if(aliens){
    const figures=s.sections[4].blocks.filter(b=>b.type==='diagram');
    assert.deepEqual(figures.map(b=>b.shapes.filter(x=>x.type==='table').map(x=>Object.keys(x.cellColors??{}).length)),[[0,41,25],[0,16]]);
   }
  }
 }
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
  await db.exec("update problem_catalog set body=body||'{\"different\":true}'::jsonb where problem_id='task-848'");
  await assert.rejects(db.exec(wave),/181 live task-848 exact baseline differs/);await db.exec('rollback');
  assert.equal((await get('task-708')).seal,rows[0].seal);
  assert.deepEqual((await db.query('select * from problem_changes')).rows,[]);
  await db.query("update problem_catalog set body=$1 where problem_id='task-848'",[rows[1].body]);
  await db.exec(wave);
  const expected=[];
  for(const r of rows){
   const live=await get(r.problem_id),after={...r.body,...docs[r.problem_id]};
   assert.deepEqual(live.body,after);assert.equal(live.revision,2);console.log(r.problem_id,'after seal',live.seal);
   expected.push({action:'edit',previous_body:r.body,next_body:after});
  }
  assert.deepEqual((await db.query('select action,previous_body,next_body from problem_changes order by problem_id')).rows,expected);
  assert.deepEqual(await get('untouched'),other);
  await assert.rejects(db.exec(wave),/181 live task-708 exact baseline differs/);await db.exec('rollback');
  assert.equal((await db.query('select * from problem_changes')).rows.length,2);
 }finally{await db.close();}
});

import {foundationDatabase} from './package03-introduction-fixture.mjs';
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
