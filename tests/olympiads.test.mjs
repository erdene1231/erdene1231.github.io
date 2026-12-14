import test from 'node:test';
import assert from 'node:assert/strict';
import {olympiadPath,olympiadTrail,olympiadTree} from '../olympiads.js';

const ids = (source,ref,metadata={}) => olympiadPath({source,ref,...metadata})?.map(step=>step.id);
test('known catalog refs map to real contest years, rounds and cities',()=>{
  assert.deepEqual(ids('IOI','IOI09_garage'),['ioi','2009']);
  assert.deepEqual(ids('APIO','APIO26_party'),['apio','2026']);
  assert.deepEqual(ids('EGOI','2021 · Day 1 · zeros'),['egoi','2021']);
  assert.deepEqual(ids('EGOI','EGOI26_ferriswheel'),['egoi','2026']);
  assert.deepEqual(ids('JOI','joi2015ho_a'),['joi','2015']);
  assert.deepEqual(ids('JOI','JOI19_ho_t4'),['joi','2019']);
  assert.deepEqual(ids('JOIG','JOI/JOIG 2025/2026 Semifinal A'),['joig','2025-2026','semifinal']);
  assert.deepEqual(ids('JOIG','JOIG 2022/2023 Spring Training G'),['joig','2022-2023','spring-training']);
  assert.deepEqual(ids('ICPC','ICPC Asia East 2024 Hong Kong B'),['icpc','east-asia','2024','hong-kong']);
  assert.deepEqual(ids('ICPC',"ICPC Asia East 2026 Xi'an M"),['icpc','east-asia','2026','xi-an']);
  assert.deepEqual(ids('ICPC','ICPC Asia East 2026 Shenyang J'),['icpc','east-asia','2026','shenyang']);
  assert.deepEqual(ids('BOI','BOI18_genetics'),['boi','2018']);
  assert.deepEqual(ids('CEOI','CEOI17_palindromic'),['ceoi','2017']);
  assert.deepEqual(ids('COCI','COCI16_mag'),['coci','2016']);
  assert.deepEqual(ids('USACO','1565',{sourceCategory:'2026 Second Bronze'}),['usaco','2026','second-bronze']);
  assert.deepEqual(ids('USACO','1565',{title:'USACO 2026 Second Bronze — Purchasing Milk'}),['usaco','2026','second-bronze']);
  assert.deepEqual(ids('USACO','1565'),['usaco','undated']);
  assert.deepEqual(ids('ICPC','2024 Final, practice'),['icpc','other']);
  assert.equal(ids('Codeforces','1234/A'),undefined);
});
test('no copies, archives or guessed site paths; deep links resolve by nested slug',()=>{
  const row = {id:'task-2099', source:'ICPC',ref:'ICPC Asia East 2026 Shenyang A'};
  const other = {id:'task-2000', source:'ICPC',ref:'ICPC Asia East 2026 Shenyang B',archived:true};
  const tree = olympiadTree([row,row,other,{id:'task-4',source:'CSES',ref:'2026'}]);
  assert.equal(tree.count,1);
  const hit = olympiadTrail(tree,'#olympiads/icpc/east-asia/2026/shenyang');
  assert.equal(hit.missing,false);
  assert.deepEqual(hit.trail.at(-1).problems,[row]);
  assert.equal(olympiadTrail(tree,'#olympiads/icpc/east-asia/2026/hong-kong').missing,true);
});
