import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('v154 scoped public reader transport has a complete reverse asset cache closure',()=>{
 const manifest=JSON.parse(fs.readFileSync('audit/tutorial-dual-reader/cache-closure.json','utf8'));
 assert.equal(manifest.cache_version,154);
 assert.equal(manifest.reader_protocol,'canonical-v1');
 const closure=new Set(manifest.closure);
 for(const entry of ['index.html','app.js','tutorials.js','groups.js','learning.js','tutorial-public-reader.js'])assert(closure.has(entry),entry);
 for(const name of fs.readdirSync('.').filter(n=>/\.(?:js|css|html)$/.test(n))){
  for(const match of fs.readFileSync(name,'utf8').matchAll(/([\w.-]+\.(?:js|css))(?:\?v=(\d+))?(?=['"])/g)){
   if(!closure.has(match[1]))continue;
   assert(closure.has(name),name+' missing reverse dependency');
   assert(Number(match[2])>=manifest.cache_version,name+' loads stale '+match[1]);
  }
 }
});
