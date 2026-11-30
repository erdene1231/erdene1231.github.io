import test from 'node:test';
import assert from 'node:assert/strict';
import {orderedTutorialPractice, problemIndex, resolvePractice, tutorialMastery, CHECKS} from '../learning-model.js';

test('practice display uses numeric official/estimated ratings, catalog number for ties, unrated last', () => {
  const problem=(id,number,rating,ratingKind='official')=>({id,number,rating,ratingKind,source:'test',ref:id});
  const live=[problem('d',20,1900),problem('u',2,900,'unrated'),problem('b',12,1200),problem('a',3,1200,'estimated')];
  const missing=problem('seed',5,1000,'estimated');
  const seed=problemIndex([missing,problem('d',20,800)]); // Never use a stale seed to rank a live problem.
  const rows=['u','20','b','test|a','5','orphan'].map((key,i)=>({key,priority:i===1,stage:'Standard',reason:'retained'}));
  const before=structuredClone(rows),resolved=resolvePractice(rows,live),sorted=orderedTutorialPractice(resolved,seed);
  assert.deepEqual(sorted.map(r=>r.key),['5','test|a','b','20','u','orphan']);
  assert.equal(sorted[0].problem,undefined,'seed-only is still read-only, not a solved live problem');
  assert.deepEqual(rows,before);
  assert.deepEqual(resolved.map(r=>r.key),before.map(r=>r.key));
  assert.strictEqual(sorted[3],resolved[1]);
  for(const list of [resolved,sorted])assert.equal(tutorialMastery('lesson',{checks:CHECKS},list,{d:{status:'solved'}}).mastered,true);
});

test('unrated or unknown number ties break deterministically even if link order changes', () => {
  const rows=[{key:'z'},{key:'a'},{key:'p',problem:{id:'p',rating:NaN}},{key:'x',problem:{id:'x',rating:Infinity}}];
  assert.deepEqual(orderedTutorialPractice(rows).map(r=>r.key),['a','p','x','z']);
  assert.deepEqual(orderedTutorialPractice([...rows].reverse()).map(r=>r.key),['a','p','x','z']);
});
