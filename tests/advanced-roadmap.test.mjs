import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {gzipSync} from 'node:zlib';
import {readPrivateRoadmap} from '../private-course.js';
import * as renderer from '../advanced-roadmap.js';

const bilingual=['Монгол','English'];
const fixture={id:'advanced-ioi-v1',version:1,intro:bilingual,instructions:bilingual,debrief:bilingual,tracks:[
 {id:'fixture',title:bilingual,goal:bilingual,checkpoint:bilingual,prerequisites:['a'],lessons:['b'],practice:['c']}
]};
const clientFor=(value,calls=[])=>({from(table){calls.push(table);return{select(column){calls.push(column);return{eq(...args){calls.push(args);return{maybeSingle:async()=>value};}};}};}});
const packed=data=>({gzip_base64:gzipSync(JSON.stringify(data)).toString('base64')});
test('roadmap fetches solely through the private asset table, never a public fallback',async()=>{
 const calls=[];
 assert.deepEqual(await readPrivateRoadmap(clientFor({data:packed(fixture)},calls)),fixture);
 assert.deepEqual(calls,['private_course_assets','gzip_base64',['id','advanced-ioi-v1']]);
 assert.equal(await readPrivateRoadmap(clientFor({data:null})),null);
 await assert.rejects(readPrivateRoadmap(clientFor({error:new Error('denied')})),/denied/);
 await assert.rejects(readPrivateRoadmap(clientFor({data:packed({...fixture,tracks:[]})})),/Invalid private roadmap/);
 assert.equal(renderer.roadmapTracks,undefined);
 assert.match(fs.readFileSync('learning.js','utf8'),/advanced&&!hasRoadmap/);
});
