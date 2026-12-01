import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('Graph Studio and tutorial entry points use the reviewed asset cache closure',()=>{
 const manifest=JSON.parse(fs.readFileSync('audit/graph-tutorial-roundtrip/cache-closure.json','utf8'));
 const closure=new Set(manifest.closure);
 assert.equal(manifest.cache_version,151);
 for(const entry of ['index.html','graph-studio.html','app.js','graph-studio-page.js','graph-studio.js','tutorial-editor.js']){
  assert(closure.has(entry),entry);
 }
 const assets=fs.readdirSync('.').filter(name=>/\.(js|css|html)$/.test(name));
 for(const name of assets){
  const source=fs.readFileSync(name,'utf8');
  for(const match of source.matchAll(/([\w.-]+\.(?:js|css))(?:\?v=(\d+))?(?=['"])/g)){
   if(!closure.has(match[1]))continue;
   assert(Number(match[2])>=manifest.cache_version,name+' requests stale cache for '+match[1]);
  }
 }
});
