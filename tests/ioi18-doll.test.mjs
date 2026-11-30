import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assertProblemStatementReady} from '../problem-statement-policy.js';
import {editorialDatabase} from './problem-editorial-fixture.mjs';
const sql=p=>fs.readFileSync('supabase/'+p,'utf8');
const base=JSON.parse(fs.readFileSync('tests/data/ioi18-doll-r1.json'));
const content=JSON.parse(fs.readFileSync('audit/ioi-statements/2018-DOLL.json'));
const candidate={...base,...content};
const migration=sql('167-ioi-2018-doll-statement.sql');
const {statement,statementProvenance:source}=content;
const inputs=['4 4\n1 2 1 3\n','4 3\n2 1 4\n','5 16\n1 2 1 3 3 2 5 1 1 2 1 4 3 4 1 3\n','1 3\n1 1 1\n'];
const sha=b=>createHash('sha256').update(b).digest('hex');
test('exact official API witness is consistent with every transition, without synthetic output pairs',()=>{
 assert.equal(assertProblemStatementReady(candidate),candidate);
 assert.deepEqual(JSON.parse(migration.split('$doll$')[1]),content);
 assert.equal(source.sourceAuthor,'Tomasz Idziaszek');assert.equal(source.licenseLabel,'CC BY');
 for(const [i,data] of inputs.entries())assert.equal(sha(data),source.fixtureMembers['in/sample-0'+(i+1)+'.txt']);
 const expectedFigures=['origin','trigger','switch','circuit'];
 for(const name of expectedFigures)assert.equal(sha(fs.readFileSync('assets/ioi2018/doll/'+name+'.jpg')),source.figureSha256[name+'.jpg']);
 const trace=ver=>ver.sections[4].blocks.find(b=>b.type==='table').rows;
 const calls=trace(statement);
 const args=(str)=>JSON.parse('['+str.substring(str.indexOf('(')+1,str.length-1)+']');
 assert.deepEqual(calls.map(r=>r.slice(0,2)),[['program','call'],['grader','call'],['grader','return'],['program','return']]);
 assert.deepEqual(calls.slice(2).map(r=>r[2]),['<void>','<void>']);
 const [M,A]=args(calls[0][2]),[C,X,Y]=args(calls[1][2]);assert.equal(M,4);assert.deepEqual(A,[1,2,1,3]);
 let curr=0,P=0;const st=X.map(()=>0),route=[0],seen=[];
 do{
   if(curr>=0)curr=C[curr];
   else {const i=-curr-1;curr=(st[i]===0?X:Y)[i];st[i]^=1;P++;}
   route.push(curr);if(curr>0)seen.push(curr);assert.ok(route.length<20);
 }while(curr!==0);
 assert.deepEqual(route,[0,1,-1,2,-2,-2,1,-1,3,0]);assert.deepEqual(seen,A);
 assert.deepEqual(st,[0,0]);assert.equal(P,4);
 for(const ver of [statement,statement.translations.en]){
   assert.deepEqual(trace(ver),calls);assert.equal(ver.sections[3].blocks.find(b=>b.type==='math').tex,'0.5+0.4\\left(\\frac{2N-S}{N-\\log_2 N}\\right)^2');
   assert.deepEqual(ver.sections.flatMap(s=>s.blocks).filter(b=>b.type==='diagram').length,4);
   assert.equal(ver.sections[4].blocks.some(b=>b.type==='code'),false);
   assert.deepEqual(ver.sections[5].blocks.filter(b=>b.type==='code').map(b=>[b.language,b.text]),[['Input',inputs[0]]]);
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
test('exact single-row publication, untouched neighbour, complete history and fail-closed replay in local PostgreSQL', async()=>{
 const db=await dbWithCurrentValidators();
 try{
   await db.exec(sql('091-native-problem-protocol-examples.sql'));await db.exec(sql('164-native-problem-grader-api-examples.sql'));
   const row=async id=>(await db.query('select revision,archived,body,md5(body::text) as hash from problem_catalog where problem_id=$1',[id])).rows[0];
   const add=async(id,number,body)=>db.query('insert into problem_catalog(problem_id,number,body) values($1,$2,$3)',[id,number,body]);
   await add('task-927',927,base);await add('untouched',800,{id:'untouched'});const other=await row('untouched');
   assert.equal((await row('task-927')).hash,'a170f85ce927ee35512cd9060596a91f');
   await db.exec(migration);
   const after=await row('task-927');assert.equal(after.revision,2);assert.deepEqual(after.body,candidate);assert.deepEqual(await row('untouched'),other);
   const history=async()=>(await db.query('select problem_id,action,previous_body,next_body from problem_changes')).rows;
   assert.deepEqual(await history(),[{problem_id:'task-927',action:'edit',previous_body:base,next_body:candidate}]);
   await assert.rejects(db.exec(migration),/167 live task-927 exact baseline differs/);await db.exec('rollback');
   assert.equal((await history()).length,1);assert.deepEqual(await row('task-927'),after);console.log('Exact r2 PostgreSQL body MD5:',after.hash);
 }finally{await db.close();}
});
