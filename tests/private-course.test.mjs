import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {readPrivateCourse} from '../private-course.js';

const clientFor=(result,calls=[])=>({from(table){calls.push(table);return{select(column){calls.push(column);return{eq(...values){calls.push(values);return{maybeSingle:async()=>result};}};}};}});
const fixture=()=>({id:'olympiad-100-v1',version:2,days:Array.from({length:100},(_,i)=>({day:i+1,title:'Өдөр '+(i+1)}))});
const pack=value=>({gzip_base64:gzipSync(JSON.stringify(value)).toString('base64')});

test('private course loader preserves all 100 days and does not fall back to a public resource',async()=>{
 const plan=fixture(),calls=[];
 assert.deepEqual(await readPrivateCourse(clientFor({data:pack(plan)},calls)),plan);
 assert.deepEqual(calls,['private_course_assets','gzip_base64',['id','olympiad-100-v1']]);
 assert.equal(await readPrivateCourse(clientFor({data:null})),null);
 await assert.rejects(readPrivateCourse(clientFor({error:new Error('denied')})),/denied/);
 await assert.rejects(readPrivateCourse(clientFor({data:pack({...plan,days:[]})})),/Invalid private course/);
});

test('public learning data and navigation no longer expose the plan',async()=>{
 const oldFetch=globalThis.fetch,requests=[];
 globalThis.fetch=async url=>{requests.push(String(url));return{ok:true,json:async()=>JSON.parse(fs.readFileSync(String(url).split('?')[0]))};};
 try{
  const {loadLearningContent}=await import('../learning-model.js?private-course-test');
  assert.deepEqual(Object.keys(await loadLearningContent()).sort(),['catalog','curriculum','editions']);
  assert.equal(requests.length,3);
  assert(!requests.some(url=>/study-plan|course100/.test(url)));
 }finally{globalThis.fetch=oldFetch;}
 const html=fs.readFileSync('index.html','utf8');
 assert.doesNotMatch(html,/data-route="plan" href="#plan\/advanced"/);
 assert.match(html,/id="private-roadmap-nav" href="#plan\/advanced" class="admin-hub-card" hidden/);
});
