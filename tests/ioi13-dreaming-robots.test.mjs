import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const docs=json('audit/ioi-statements/2013-DREAMING-ROBOTS.json');
const rows=json('tests/data/ioi13-dreaming-robots-r1.json');
const sql=p=>read('supabase/'+p);
const wave=sql('186-ioi-2013-dreaming-robots-statements.sql');
const digest=s=>createHash('sha256').update(s).digest('hex');
// Exhaustive sample-sized independent oracles, not official full-limit solutions.
const nums=s=>s.trim().split(/\s+/).map(Number);
const apiArg=(call,name)=>{
 assert.ok(call.startsWith(name+'(')&&call.endsWith(')'));
 return JSON.parse('['+call.slice(name.length+1,-1)+']');
};
function dreamingInput(input){
 const [n,m,l,...rest]=nums(input);assert.equal(rest.length,3*m);
 const a=[],b=[],t=[],edges=[];
 for(let i=0;i<m;i++){a.push(rest[3*i]);b.push(rest[3*i+1]);t.push(rest[3*i+2]);edges.push([a[i],b[i],t[i]]);}
 return {n,m,l,a,b,t,edges};
}
function diameter(n,edges){
 const g=Array.from({length:n},()=>[]);
 for(const [a,b,t] of edges){g[a].push([b,t]);g[b].push([a,t]);}
 let result=0;
 for(let s=0;s<n;s++){
  let count=0;const seen=new Set([s]),stack=[[s,0]];
  while(stack.length){const [u,d]=stack.pop();count++;result=Math.max(result,d);for(const [v,w] of g[u])if(!seen.has(v)){seen.add(v);stack.push([v,d+w]);}}
  if(count!==n)return Infinity;
 }
 return result;
}
function dreaming(input){
 const {n,m,l,edges}=dreamingInput(input);
 // All missing pairs are candidates, including redundant edges. A connected
 // completion with exactly n-1 total edges is necessarily a tree.
 const existing=new Set(edges.map(([a,b])=>[Math.min(a,b),Math.max(a,b)].join()));
 const candidates=[];
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(!existing.has([i,j].join()))candidates.push([i,j,l]);
 let best=Infinity;
 function enumerate(at,selected){
  if(selected.length===n-m-1){best=Math.min(best,diameter(n,[...edges,...selected]));return;}
  for(let i=at;i<candidates.length-(n-m-1-selected.length)+1;i++)enumerate(i+1,[...selected,candidates[i]]);
 }
 enumerate(0,[]);
 return best;
}
function robotsInput(input){
 const nums1=nums(input),[a,b,t]=nums1.splice(0,3),x=nums1.splice(0,a),y=nums1.splice(0,b);
 assert.equal(nums1.length,2*t);
 const w=nums1.filter((_,i)=>i%2===0),s=nums1.filter((_,i)=>i%2===1);
 return {a,b,t,x,y,w,s};
}
function robots(input){
 const {a,b,t,x,y,w,s}=robotsInput(input);
 const eligible=Array.from({length:t},(_,j)=>[...x.map((v,i)=>w[j]<v?i:-1),...y.map((v,i)=>s[j]<v?a+i:-1)].filter(i=>i>=0));
 if(eligible.some(v=>!v.length))return -1;
 eligible.sort((i,j)=>i.length-j.length);
 for(let m=0;m<=t;m++){
  const load=Array(a+b).fill(0);
  function f(j){if(j===t)return true;for(const i of eligible[j])if(load[i]<m){load[i]++;if(f(j+1))return true;load[i]--;}return false;}
  if(f(0))return m;
 }
 return -1;
}
function checkSchedule(input,rows){
 const {a,b,t,x,y,w,s}=robotsInput(input),seen=new Set();
 assert.equal(rows.length,3);
 for(const [minute,...jobs] of rows){
  assert.ok(+minute>=1&&+minute<=3);assert.equal(jobs.length,a+b);
  jobs.forEach((toy,i)=>{
   if(toy==='—')return;
   const j=+toy;assert.ok(Number.isInteger(j)&&j>=0&&j<t&&!seen.has(j));seen.add(j);
   assert.ok(i<a?w[j]<x[i]:s[j]<y[i-a]);
  });
 }
 assert.equal(seen.size,t);
}
test('exact bilingual source fixtures, API traces, diagrams and independent sample optima',()=>{
 assert.deepEqual(docs,JSON.parse(wave.split('$wave$')[1]));
 assert.deepEqual(Object.keys(docs).sort(),['task-704','task-705']);
 for(const row of rows){
  const dream=row.problem_id==='task-704';
  const {statement,statementProvenance:p}=docs[row.problem_id];
  assert.equal(assertProblemStatementReady({...row.body,...docs[row.problem_id]}).statement,statement);
  for(const v of [statement,statement.translations.en]){
   const traces=v.sections[4].blocks.filter(b=>b.type==='table').map(b=>b.rows);
   const cases=v.sections.flatMap(s=>s.blocks).filter(b=>b.type==='code'&&['Input','Output'].includes(b.language));
   assert.equal(cases.length,dream?2:4);assert.equal(traces.length,dream?1:2);
   assert.equal(v.sections[3].blocks.find(b=>b.type==='table').rows.reduce((z,r)=>z+Number(r[1]),0),100);
   for(let i=0;i<cases.length;i+=2){
    const [inp,out]=cases.slice(i,i+2),f=dream?'sample':'sample'+(i/2+1);
    assert.deepEqual([inp.language,out.language],['Input','Output']);
    assert.equal(digest(inp.text),p.fixtureMembers[f+'.in']);assert.equal(digest(out.text),p.fixtureMembers[f+'.out']);
    const [[actor,call,arg],[returnActor,ret,retVal]]=traces[i/2];
    assert.deepEqual([actor,call,returnActor,ret],['program','call','program','return']);
    assert.equal(Number(retVal),Number(out.text));
    if(dream){
     const {n,m,l,a,b,t,edges}=dreamingInput(inp.text);
     assert.deepEqual(apiArg(arg,'travelTime'),[n,m,l,a,b,t]);
     assert.equal(dreaming(inp.text),18);assert.equal(+out.text,18);
     const newEdges=[[1,2,2],[1,6,2],[4,10,2]];
     const visuals=v.sections[4].blocks.filter(b=>b.type==='diagram');assert.equal(visuals.length,2);
     [edges,[...edges,...newEdges]].forEach((es,j)=>assert.deepEqual(visuals[j].edges.map(([a,b],k)=>[+a,+b,+visuals[j].edgeStyles[k].label]),es));
     assert.equal(diameter(n,[...edges,...newEdges]),18);
    }else{
     const {a,b,t,x,y,w,s}=robotsInput(inp.text);
     assert.deepEqual(apiArg(arg,'putaway'),[a,b,t,x,y,w,s]);
     assert.equal(robots(inp.text),Number(out.text));assert.equal(+out.text,i===0?3:-1);
     if(i===0)checkSchedule(inp.text,v.sections[5].blocks.find(b=>b.type==='table').rows);
    }
   }
  }
 }
 assert.equal(dreaming('1 0 2\n'),0);
 assert.equal(dreaming('2 0 5\n'),5);
 assert.equal(robots('1 0 1\n2\n\n2 1\n'),-1);
 assert.equal(robots('0 1 3\n\n2\n9 1\n9 1\n9 1\n'),3);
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
  // Existing history must survive both the failed attempt and successful update.
  const oldHistory={action:'seed',previous_body:null,next_body:rows[0].body};
  await db.query('insert into problem_changes(problem_id,actor_id,action,previous_body,next_body) values($1,null,$2,$3,$4)',
    [rows[0].problem_id,oldHistory.action,oldHistory.previous_body,oldHistory.next_body]);
  const history=async()=> (await db.query('select problem_id,actor_id,action,previous_body,next_body from problem_changes order by change_id')).rows;
  const historyBefore=await history();
  assert.equal(historyBefore.length,1);
  await db.exec("update problem_catalog set body=body||'{\"different\":true}'::jsonb where problem_id='task-705'");
  await assert.rejects(db.exec(wave),/186 live task-705 exact baseline differs/);await db.exec('rollback');
  assert.equal((await get('task-704')).seal,rows[0].seal);
  assert.deepEqual((await get('task-704')).body,rows[0].body);
  assert.equal((await get('task-704')).revision,rows[0].revision);
  assert.deepEqual(await get('untouched'),other);
  assert.deepEqual(await history(),historyBefore);
  await db.query("update problem_catalog set body=$1 where problem_id='task-705'",[rows[1].body]);
  await db.exec(wave);
  const expected=[];
  for(const r of rows){
   const live=await get(r.problem_id),after={...r.body,...docs[r.problem_id]};
   assert.deepEqual(live.body,after);assert.equal(live.revision,2);console.log(r.problem_id,'after seal',live.seal);
   expected.push({problem_id:r.problem_id,actor_id:null,action:'edit',previous_body:r.body,next_body:after});
  }
  assert.deepEqual(await history(),[...historyBefore,...expected]);
  assert.deepEqual(await get('untouched'),other);
  await assert.rejects(db.exec(wave),/186 live task-704 exact baseline differs/);await db.exec('rollback');
  assert.deepEqual(await history(),[...historyBefore,...expected]);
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
