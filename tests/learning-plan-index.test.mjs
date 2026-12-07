import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {canonicalKey, planProblemDays, problemIndex, resolvePractice, validateRelations} from '../learning-model.js';

test('plan backlink index resolves numeric and legacy aliases and emits each day once', () => {
  const a = {id:'a', number:22, source:'Codeforces', ref:'100A'};
  const b = {id:'b', number:23, source:'CSES', ref:'7', url:'https://cses.fi/problemset/task/7'};
  const days = [
    {day:1, required:['a','22','codeforces|100a'], challenge:['cses|7','missing']},
    {day:2, required:['missing'], challenge:[]},
    {day:3, required:['23'], challenge:['b','cses|7']},
  ];
  assert.deepEqual([...planProblemDays(days,problemIndex([a,b]))], [['a',[1]],['b',[1,3]]]);
  assert.deepEqual([...planProblemDays(days,problemIndex([a,{...b,id:'replacement'}]))], [['a',[1]],['replacement',[1,3]]]);
});

test('optimized reverse links match the former scan over the bundled catalog and private study plan', {skip:!process.env.COURSE100_TEST_FILE}, () => {
  const read=file=>JSON.parse(fs.readFileSync(new URL('../'+file,import.meta.url)));
  const problems=read('problems.json').problems, days=process.env.COURSE100_TEST_FILE?JSON.parse(fs.readFileSync(process.env.COURSE100_TEST_FILE)).days:[];
  const index=problemIndex(problems), result=planProblemDays(days,index);
  assert.ok(result.size>0);
  for(const problem of problems){
    const expected=days.filter(day=>day.required.concat(day.challenge).some(key=>index.get(key)?.id===problem.id)).map(day=>day.day);
    assert.deepEqual(result.get(problem.id)||[],expected,canonicalKey(problem));
  }
});

test('reusing a prepared catalog index retains lesson relationship validation', () => {
  const tasks=[{id:'p',number:30,source:'CSES',ref:'7'}];
  const idx=problemIndex(tasks), topics=[{id:'next'}];
  const body={variants:[],next:'next',practice:[{key:'30',stage:'Standard',reason:'Why',priority:true}]};
  assert.deepEqual(validateRelations(body,'lesson',topics,tasks,idx),validateRelations(body,'lesson',topics,tasks));
  const bad={...body,practice:[{...body.practice[0],key:'missing'}]};
  assert.throws(()=>validateRelations(bad,'lesson',topics,tasks,idx),/Practice key/);
});

test('mastery cards reuse the active catalog index, including missing and legacy fallback keys', () => {
  const tasks=[{id:'p',source:'CSES',ref:'7'}];
  const list=[{key:'cses|7'},{key:'unknown',problemId:'p'},{key:'missing'}];
  assert.deepEqual(resolvePractice(list,tasks,problemIndex(tasks)),resolvePractice(list,tasks));
});
