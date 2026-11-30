import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
const importerPath=(source,target)=>[...source.matchAll(new RegExp(`['"]\\./(${target}\\.js\\?v=\\d+)['"]`,'g'))].map(m=>m[1]);

test('all public/native/tutorial consumers share one MathJax loader/queue module and refreshed cache chain',()=>{
 assert.match(read('index.html'),/src="app\.js\?v=\d+"/);
 const [tutorial]=importerPath(read('app.js'),'tutorials');
 assert.ok(tutorial);
 for(const name of ['app.js','learning.js','problem-statement.js','problem-editorial.js','tutorial-editor.js']){
  const paths=[...read(name).matchAll(/from ['"]\.\/(tutorials\.js(?:\?v=\d+)?)['"]/g)].map(m=>m[1]);
  assert.deepEqual(paths,[tutorial],name);
 }
 for(const [file,imports] of [['app.js',['learning','problem-statement','problem-editorial','admin']],['admin.js',['problem-statement','problem-editorial']],['tutorials.js',['tutorial-editor']]])
  for(const target of imports)assert.equal(importerPath(read(file),target).length,1,file+' cache '+target);
 const graphLoader=read('graph-math-label.js').match(/from '\.\/(mathjax-loader\.js\?v=\d+)'/)?.[1];
 assert.ok(graphLoader,'Graph Studio must use a versioned loader');
 assert(read('tutorials.js').includes("from './"+graphLoader+"'"),'Prose and graph labels must share exactly one loader URL');
});
