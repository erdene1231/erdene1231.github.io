import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {csesSections} from '../cses-index.js';
import {indexCsesProblems, sortTasks} from '../cses.js';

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
