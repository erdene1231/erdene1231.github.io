import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {csesSections} from '../cses-index.js';
import {formatAcceptance, indexCsesProblems, sortTasks} from '../cses.js';

test('official CSES sections list 400 unique tasks and every task reuses a catalog entry',()=>{
 const data=JSON.parse(readFileSync(new URL('../problems.json',import.meta.url)));
 const index=indexCsesProblems(data.problems);
 const tasks=csesSections.flatMap(g=>g[3]);
 assert.equal(csesSections.length,18);
 assert.equal(new Set(csesSections.map(g=>g[0])).size,18);
 assert.equal(tasks.length,400);
 assert.equal(new Set(tasks.map(g=>g[0])).size,400);
 for(const [id,name,solved,attempted] of tasks){
  assert.ok(name&&index.has(id),String(id));
  assert.ok(Number.isInteger(solved)&&solved>=0&&attempted>=solved);
 }
 assert.equal(csesSections[0][3].length,24);
 assert.equal(csesSections[0][3][0][0],1068);
 assert.equal(csesSections.find(g=>g[0]==='graph-algorithms')[3][0][0],1192);
});

test('catalog matching uses source ID and URL, not ambiguous titles or Erdene ID',()=>{
 const a={source:'CSES',id:'task-24',sourceId:'1068'};
 const b={source:'CSES',id:'cses-1068',url:'https://cses.fi/problemset/task/1068/'};
 const c={source:'EGOI',id:'task-857',ref:'1068'};
 const d={source:'CSES',id:'task-108',ref:'1083'};
 const expected=new Map([[1068,b],[1083,d]]);
 assert.deepEqual(indexCsesProblems([a,c,b,d]),expected);
 assert.deepEqual(indexCsesProblems([b,a,c,d]),expected);
});

test('sorting keeps the original list intact',()=>{
 const tasks=[[1,'Z',30,40],[2,'B',20,40],[3,'A',35,50]];
 assert.deepEqual(sortTasks(tasks,'official').map(r=>r[0]),[1,2,3]);
 assert.deepEqual(sortTasks(tasks,'name').map(r=>r[0]),[3,2,1]);
 assert.deepEqual(sortTasks(tasks,'solved').map(r=>r[0]),[3,1,2]);
 assert.deepEqual(tasks.map(r=>r[0]),[1,2,3]);
});

test('acceptance ratio distinguishes zero, absent and impossible user counts',()=>{
 assert.equal(formatAcceptance([1,'Weird Algorithm',186693,194853]),'95.8%');
 assert.equal(formatAcceptance([1,'Zero solved',0,9]),'0.0%');
 for(const counts of [[0,0],[3],[3,2],[-1,3],[0.5,5],[0,null],['0',5],[Infinity,6]]){
  assert.equal(formatAcceptance([1,'Invalid',...counts]),'—');
 }
});

test('sort uses precise ratios, preserves original ties and puts unavailable ratios last',()=>{
 const rows=[
  [1,'High',90,100], [2,'More solved but low',100,200],
  [3,'Rounds to 66.7',6666,10000], [4,'Also rounds to 66.7',2,3],
  [5,'Exactly tied',18,20], [6,'No attempts',0,0], [7,'Zero solved',0,2], [8,'Missing attempts',100],
 ];
 assert.deepEqual(sortTasks(rows,'ac-desc').map(r=>r[0]),[1,5,4,3,2,7,6,8]);
 assert.deepEqual(sortTasks(rows,'ac-asc').map(r=>r[0]),[7,2,3,4,1,5,6,8]);
 assert.deepEqual(sortTasks(rows,'official').map(r=>r[0]),[1,2,3,4,5,6,7,8]);
 const n=Number.MAX_SAFE_INTEGER;
 assert.deepEqual(sortTasks([[1,'Lower',n-2,n-1],[2,'Higher',n-1,n]],'ac-desc').map(r=>r[0]),[2,1]);
});
