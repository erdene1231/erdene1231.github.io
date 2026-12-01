import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
import {foundationDatabase} from './package03-introduction-fixture.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const docs=json('audit/ioi-statements/2015-SORTING-BOXES.json');
const rows=json('tests/data/ioi15-sorting-boxes-r1.json');
const sql=p=>read('supabase/'+p);
const wave=sql('184-ioi-2015-sorting-boxes-statements.sql');
const digest=s=>createHash('sha256').update(s).digest('hex');
const swap=(a,i,j)=>{[a[i],a[j]]=[a[j],a[i]];return a;};
const ordered=a=>a.every((v,i)=>v===i);
function sorting(input,output){
 const [n,...v]=input.trim().split(/\s+/).map(Number),p=v.splice(0,n),m=v.shift();
 const [r,...wit]=output.trim().split(/\s+/).map(Number);
 assert.equal(v.length,2*m);assert.equal(wit.length,2*r);
 let options=[p],first=0;
 while(!options.some(ordered)){
  assert.ok(first<m);const ns=new Map();
  for(const a of options){
   const b=swap(a.slice(),v[2*first],v[2*first+1]);
   for(let i=0;i<n;i++)for(let j=i;j<n;j++){const c=swap(b.slice(),i,j);ns.set(c.join(),c);}
  }
  options=[...ns.values()];first++;
 }
 assert.equal(first,r);
 const ex=p.slice();
 for(let i=0;i<r;i++){swap(ex,v[2*i],v[2*i+1]);swap(ex,wit[2*i],wit[2*i+1]);}
 assert.ok(ordered(ex));return r;
}
function boxes(input){
 const [n,k,l,...places]=input.trim().split(/\s+/).map(Number);assert.equal(places.length,n);
 const q=[[0,0,0,0]],dist=new Map([['0,0,0',0]]),all=(1<<n)-1;
 const add=(x,m,h,d)=>{const s=[x,m,h].join();if((dist.get(s)??Infinity)>d){dist.set(s,d);q.push([d,x,m,h]);}};
 while(q.length){
  q.sort((a,b)=>b[0]-a[0]);const [d,x,m,h]=q.pop();
  if(d!==dist.get([x,m,h].join()))continue;
  if(x===0&&m===all)return d;
  if(x===0)add(0,m,k,d);
  if(h)places.forEach((p,i)=>{if(p===x&&!(m>>i&1))add(x,m|1<<i,h-1,d);});
  add((x+1)%l,m,h,d+1);add((x+l-1)%l,m,h,d+1);
 }
 return Infinity;
}
test('exact bilingual fixture bytes and independent sample optimization',()=>{
 assert.deepEqual(docs,JSON.parse(wave.split('$wave$')[1]));
 for(const row of rows){
  const s=row.problem_id==='task-707';
  const {statement,statementProvenance:p}=docs[row.problem_id];
  assert.equal(assertProblemStatementReady({...row.body,...docs[row.problem_id]}).statement,statement);
  for(const lang of [statement,statement.translations.en]){
   const cases=lang.sections.flatMap(x=>x.blocks).filter(b=>b.type==='code'&&['Input','Output'].includes(b.language));
   assert.equal(cases.length,s?4:2);
   for(let i=0;i<cases.length;i+=2){
    const [inp,out]=cases.slice(i,i+2),f=s?'graders/sorting'+(i/2+1):'graders/sample';
    assert.deepEqual([inp.language,out.language],['Input','Output']);
    assert.equal(digest(inp.text),p.fixtureMembers[f+'.in']);assert.equal(digest(out.text),p.fixtureMembers[f+'.out']);
    if(s)assert.equal(sorting(inp.text,out.text),3);else assert.equal(boxes(inp.text),Number(out.text));
   }
  }
 }
 assert.equal(boxes('1 1 8\n7\n'),2);
 assert.equal(boxes('2 1 8\n1 7\n'),4);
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
  await db.exec("update problem_catalog set body=body||'{\"different\":true}'::jsonb where problem_id='task-842'");
  await assert.rejects(db.exec(wave),/184 live task-842 exact baseline differs/);await db.exec('rollback');
  assert.equal((await get('task-707')).seal,rows[0].seal);
  assert.deepEqual((await db.query('select * from problem_changes')).rows,[]);
  await db.query("update problem_catalog set body=$1 where problem_id='task-842'",[rows[1].body]);
  await db.exec(wave);
  const expected=[];
  for(const r of rows){
   const live=await get(r.problem_id),after={...r.body,...docs[r.problem_id]};
   assert.deepEqual(live.body,after);assert.equal(live.revision,2);console.log(r.problem_id,'after seal',live.seal);
   expected.push({action:'edit',previous_body:r.body,next_body:after});
  }
  assert.deepEqual((await db.query('select action,previous_body,next_body from problem_changes order by problem_id')).rows,expected);
  assert.deepEqual(await get('untouched'),other);
  await assert.rejects(db.exec(wave),/184 live task-707 exact baseline differs/);await db.exec('rollback');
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
