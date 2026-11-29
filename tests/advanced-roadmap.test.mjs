import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {roadmapTracks} from '../advanced-roadmap.js';
import {problemIndex} from '../learning-model.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('../'+name,import.meta.url)));
test('optional roadmap only points to published canonical lessons and existing practice problems',()=>{
 const publicIds=new Set(read('audit/PACKAGE03-FINAL-INVENTORY.json').lessons.map(t=>t.id));
 const catalog=problemIndex(read('audit/PART04-BASELINE.json').problems.map(r=>({...r.body,id:r.id,number:r.number}))),trackIds=new Set();
 for(const track of roadmapTracks){
  assert.match(track.id,/^[a-z-]+$/);assert(!trackIds.has(track.id),track.id);trackIds.add(track.id);
  assert(track.prerequisites.length&&track.lessons.length,track.id);
  const ids=track.prerequisites.concat(track.lessons);
  assert.equal(new Set(ids).size,ids.length);
  for(const id of ids)assert(publicIds.has(id),track.id+': '+id);
  for(const key of track.practice)assert(catalog.has(key)&&!catalog.get(key).archived,track.id+': '+key);
  for(const field of ['title','goal','checkpoint']){
   assert.equal(track[field].length,2);assert.match(track[field][0],/[А-Яа-яӨөҮү]/u);
   assert.match(track[field][1],/[A-Za-z]/u);assert.doesNotMatch(track[field][1],/[А-Яа-яӨөҮү]/u);
  }
 }
});
