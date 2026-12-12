import test from'node:test';import assert from'node:assert/strict';import{todayProblemItems,todayTutorialItems,appendActivity,loadOwnerActivity,practiceReportRows}from'../report-activity.js';
test('today is Mongolia day; only actual dated solved/viewed/completed own rows qualify',()=>{
 const rows=[{problem_id:'a',status:'solved',first_solved_at:'2026-10-30T16:00:00Z'},{problem_id:'b',status:'solved',first_solved_at:'2026-10-30T15:59:59Z'},{problem_id:'c',status:'trying',first_solved_at:'2026-10-31T01:00:00Z'},{problem_id:'d',status:'solved',first_solved_at:null},{problem_id:'a',status:'solved',first_solved_at:'2026-10-31T15:59:59Z'},{problem_id:'next',status:'solved',first_solved_at:'2026-10-31T16:00:00Z'}];assert.deepEqual(todayProblemItems(rows,[{id:'a',title:'A',url:'https://source/a'}],'2026-10-31','https://site/').map(x=>x.id),['a']);
 const records=[{kind:'tutorial',key:'old',value:{readSections:[0,1]}},{kind:'tutorial',key:'view',value:{viewedDays:['2026-10-31']}},{kind:'tutorial',key:'complete',value:{completedAt:'2026-10-31T00:00:00Z'}},{kind:'tutorial',key:'bad',value:{viewedDays:['2026-10-32']}},{kind:'bookmark',key:'notTutorial',value:{viewedDays:['2026-10-31']}}];assert.deepEqual(todayTutorialItems(records,[],'2026-10-31','https://site/').map(x=>x.id),['view','complete']);assert.equal(records[0].value.viewedAt,undefined);
});
test('append preserves literal existing whitespace, stable IDs after host changes/reload, aliases and limits',()=>{
 const a={id:'a',url:'https://site/#problem/a',aliases:['https://source/a'],line:'A — https://site/#problem/a'},b={id:'b',url:'https://site/#problem/b',aliases:[],line:'B — https://site/#problem/b'};const text='  Typed\tline  \n\n';assert.equal(appendActivity(text,[a],1000).value,text+a.line);assert.equal(appendActivity(text,[a],1000).added,1);assert.equal(appendActivity('A https://old/#problem/a',[a,b],1000).added,1);assert.equal(appendActivity('https://source/a',[a],1000).added,0);const saved=appendActivity(text,[a,b],1000).value;assert.deepEqual(appendActivity(saved,[a,b],1000),{value:saved,added:0});assert.throws(()=>appendActivity(text,[a],5),/урт/);assert.equal(appendActivity(text,[],1000).value,text);
});
test('owner reads paginate and fail closed on a later-page error',async()=>{
 const reads=[];let fail=false;const client={from:table=>({select:fields=>({eq:(key,actor)=>({order(){return this;},range:async(start,end)=>{reads.push({table,key,actor,start,end});return start===0?{data:Array.from({length:500},(_,id)=>({id})),error:null}:fail?{data:null,error:new Error('page2')}: {data:[{id:501}],error:null};}})})})};assert.equal((await loadOwnerActivity(client,'progress','problem_id','alice')).length,501);assert(reads.every(r=>r.actor==='alice'&&r.key==='user_id'));fail=true;await assert.rejects(loadOwnerActivity(client,'progress','problem_id','alice'),/page2/);
});

test('group report merges only matching days and members, without replacing authored text',()=>{
 const rows=[{user_id:'m',report_date:'2026-12-11',solved_problems:'  IOI — Garage  \nPinned'},{user_id:'other',report_date:'2026-12-11',solved_problems:''}];
 const output=practiceReportRows(rows,[
 {day:'2026-12-11',user_id:'m',problem_id:'task-914',title:'Garage'},
 {day:'2026-12-11',user_id:'m',problem_id:'task-857',title:'Ferris Wheel'},
 {day:'2026-12-11',user_id:'m',problem_id:'task-857',title:'Ferris Wheel'},
 {day:'2026-12-12',user_id:'m',problem_id:'next',title:'Tomorrow'},
 {day:'2026-12-11',user_id:'missing',problem_id:'unknown',title:'Others'}
 ],[],'https://erdeneclub.com');
 assert.equal(output[0].solved_problems,rows[0].solved_problems);
 assert.equal(output[0].practice_solved_count,1);
 assert.equal(output[0].display_solved_problems,rows[0].solved_problems+'\nFerris Wheel — https://erdeneclub.com/problem/task-857/');
 assert.equal(output[1].display_solved_problems,'');
});

test('three additional dated solves complete a five-problem report without duplicating two saved links',()=>{
 const problems=Array.from({length:5},(_,i)=>({id:'task-'+(i+1),title:'Problem '+(i+1)}));
 const manual='Problem 1 — https://erdeneclub.com/#problem/task-1\nProblem 2 — https://erdeneclub.com/problem/task-2/';
 const row={user_id:'member',report_date:'2026-12-11',solved_problems:manual};
 const items=problems.map(p=>({day:row.report_date,user_id:row.user_id,problem_id:p.id,title:p.title}));
 const [result]=practiceReportRows([row],items,problems,'https://erdeneclub.com');
 assert.equal(result.solved_problems,manual);
 assert.equal(result.practice_solved_count,3);
 assert.equal(result.display_solved_problems.split('\n').length,5);
 assert.ok(result.display_solved_problems.startsWith(manual+'\n'));
});

test('daily partial scores are separate from solves, numeric, and deduplicated',()=>{
 const row={user_id:'member',report_date:'2026-12-11',solved_problems:'Already written'};
 const data=(problem_id,title,partial_score,day=row.report_date)=>({day,user_id:row.user_id,problem_id,title,partial_score});
 const items=[data('a','A',75),data('b','B',41.25),data('a','A',null),data('b','B',41.25),data('c','C',0),data('z','Other day',5,'2026-12-12')];
 const [result]=practiceReportRows([row],items,[],'https://erdeneclub.com');
 assert.equal(result.practice_solved_count,1);
 assert.equal(result.practice_partial_count,2);
 assert.match(result.display_solved_problems,/Already written\nA — /);
 assert.doesNotMatch(result.display_solved_problems,/B — /);
 assert.equal(result.display_partial_problems,'B — 41.25/100 · https://erdeneclub.com/#problem/b\nC — 0/100 · https://erdeneclub.com/#problem/c');
});
