import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('v152 writer and local-storage assets have a complete reverse cache closure',()=>{
 const manifest=JSON.parse(fs.readFileSync('audit/graph-format-safety/cache-closure.json','utf8'));
 assert.equal(manifest.cache_version,153);
 assert.equal(manifest.writer_protocol,152);
 const closure=new Set(manifest.closure);
 for(const entry of ['index.html','graph-studio.html','app.js','graph-studio-page.js','graph-local-workspace.js','graph-write-protocol.js','graph-library.js','tutorial-editor.js','tutorial-drafts.js','tutorial-draft-recovery.js','tutorial-publication.js','learning.js'])assert(closure.has(entry),entry);
 for(const name of fs.readdirSync('.').filter(n=>/\.(?:js|css|html)$/.test(n))){
  const source=fs.readFileSync(name,'utf8');
  for(const match of source.matchAll(/([\w.-]+\.(?:js|css))(?:\?v=(\d+))?(?=['"])/g)){
   if(!closure.has(match[1]))continue;
   assert(closure.has(name),name+' missing from reverse cache closure');
   assert(Number(match[2])>=manifest.cache_version,name+' requests stale cache for '+match[1]);
  }
 }
});
