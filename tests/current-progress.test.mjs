import test from'node:test';import assert from'node:assert/strict';import{PGlite}from'@electric-sql/pglite';import{cleanProgress,parseCurrentBackup,progressRows,updateProgress,progressScore,parseProgressScore,progressMaxScore}from'../progress.js';import{filterProblems}from'../catalog.js';
test('current progress omits usage fields and never reads legacy hint property; backups retain status/notes',()=>{
 const problems=[{id:'a',number:1,title:'A',ref:'a',tags:[],source:'fixture',rating:800},{id:'b',number:2,title:'B',ref:'b',tags:[],source:'fixture',rating:900}];assert.equal(filterProblems(problems,{a:{status:'new',get hints(){throw Error('History read');}}},{status:'hinted'}).length,2);
 const value={status:'solved',notes:'Keep',get hints(){throw Error('Historical usage was read');}};assert.deepEqual(cleanProgress(value),{status:'solved',notes:'Keep',score:100});assert.deepEqual(progressRows('fixture',{a:value}),[{user_id:'fixture',problem_id:'a',status:'solved',notes:'Keep',score:100,max_score:100,record_activity:false}]);
 for(const version of[1,2])assert.deepEqual(parseCurrentBackup({version,progress:{a:{status:'trying',notes:'Note',hints:3}}},new Set(['a'])),{a:{status:'trying',notes:'Note'}});assert.throws(()=>parseCurrentBackup({version:2,progress:{unknown:{status:'new',notes:''}}},new Set(['a'])));assert.throws(()=>cleanProgress({status:'invalid',notes:''}));
});
test('column-limited progress upsert preserves stored historical hints and unrelated rows',async()=>{
 const db=new PGlite();try{await db.exec("create table progress(user_id text,problem_id text,status text default 'new',notes text default '',score numeric(12,2),max_score numeric(12,2),hints integer not null default0,record_activity boolean default false,primary key(user_id,problem_id));insert into progress(user_id,problem_id,status,notes,hints)values('a','p','trying','Old',3),('b','p','solved','Other',2);".replace('default0','default 0'));
 const rows=progressRows('a',{p:{status:'solved',notes:'Saved',hints:0},new:{status:'trying',notes:'New'}});for(const row of rows){assert(!Object.hasOwn(row,'hints'));await db.query('insert into progress(user_id,problem_id,status,notes,score,max_score,record_activity)values($1,$2,$3,$4,$5,$6,$7) on conflict(user_id,problem_id)do update set status=excluded.status,notes=excluded.notes,score=excluded.score,max_score=excluded.max_score,record_activity=excluded.record_activity',Object.values(row));}
 const data=(await db.query('select * from progress order by user_id,problem_id')).rows;assert.equal(data.find(r=>r.user_id==='a'&&r.problem_id==='p').hints,3);assert.equal(data.find(r=>r.user_id==='a'&&r.problem_id==='p').status,'solved');assert.equal(data.find(r=>r.user_id==='b').notes,'Other');assert.equal(data.find(r=>r.problem_id==='new').hints,0);
 }finally{await db.close();}
});

test('private catalog scores normalize status, retain notes and preserve old/new backup formats',()=>{
 const e={status:'new',notes:'Preserve manual note'};
 const z=updateProgress(e,{score:0});assert.deepEqual(z,{...e,status:'trying',score:0});
 const partial=updateProgress(z,{score:47.25});assert.deepEqual(updateProgress(partial,{notes:'Updated note'}),{...partial,notes:'Updated note'});
 assert.equal(updateProgress(partial,{status:'trying'}).score,47.25);
 const full=updateProgress(partial,{score:100});assert.deepEqual(full,{...e,status:'solved',score:100});
 assert.deepEqual(updateProgress(partial,{status:'solved'}),full);
 assert.deepEqual(updateProgress(full,{status:'trying'}),{...e,status:'trying'});
 assert.deepEqual(updateProgress(full,{score:null}),{...e,status:'trying'});
 assert.deepEqual(updateProgress(partial,{status:'new'}),e);
 assert.equal(progressScore({status:'solved'}),100);
 assert.equal(parseProgressScore('99.99'),99.99);assert.equal(parseProgressScore('.25'),.25);
 for(const n of ['','-1','2e1','100.01','12.251','NaN','Infinity'])assert.equal(parseProgressScore(n),null,n);
 const ids=new Set(['a']);assert.deepEqual(parseCurrentBackup({version:3,progress:{a:partial}},ids),{a:partial});
 assert.deepEqual(parseCurrentBackup({version:1,progress:{a:{status:'solved',notes:'Old',hints:1}}},ids),{a:{status:'solved',notes:'Old',score:100}});
 assert.throws(()=>parseCurrentBackup({version:3,progress:{a:{...partial,score:120}}},ids));
 const rows=progressRows('me',{one:partial,two:{status:'trying',notes:'unscored'},three:e},{one:{}});
 assert.deepEqual(rows.map(r=>[r.score,r.record_activity]),[[47.25,true],[null,false],[null,false]]);
});

test('non-default personal maxima preserve raw points and drive status without normalization',()=>{
 const base={status:'new',notes:'Custom',max_score:350};
 const partial=updateProgress(base,{score:250});
 assert.deepEqual(partial,{...base,status:'trying',score:250});
 assert.equal(progressMaxScore(partial),350);
 assert.equal(progressScore(partial),250);
 assert.equal(parseProgressScore('250.01',350),250.01);
 assert.equal(parseProgressScore('350.01',350),null);
 assert.equal(parseProgressScore('1000000000',1e9),1e9);
 assert.equal(parseProgressScore('1000000000.01',1e9+1),null);
 for(const max_score of [0,-1,1.001,1e9+1])assert.throws(()=>cleanProgress({...base,max_score}));
 const full=updateProgress(partial,{status:'solved'});
 assert.deepEqual(full,{...base,status:'solved',score:350});
 assert.deepEqual(full,updateProgress(partial,{score:350}));
 assert.deepEqual(updateProgress(full,{status:'trying'}),{...base,status:'trying'});
 assert.deepEqual(updateProgress(partial,{status:'new'}),base);
 assert.deepEqual(updateProgress(partial,{score:250,max_score:250}),{...base,status:'solved',max_score:250,score:250});
 assert.deepEqual(parseCurrentBackup({version:3,progress:{a:partial}},new Set(['a'])),{a:partial});
 assert.deepEqual(progressRows('me',{p:partial}),[{user_id:'me',problem_id:'p',status:'trying',notes:'Custom',score:250,max_score:350,record_activity:false}]);
});
