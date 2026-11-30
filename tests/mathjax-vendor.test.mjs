import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
test('optional MathJax components, fonts and speech maps match the pinned official distribution',()=>{
 const m=JSON.parse(fs.readFileSync('audit/mathjax-saved-settings/vendor.json'));
 assert.equal(m.package,'mathjax@3.2.2');assert.equal(m.files.length,47);
 for(const file of m.files){const bytes=fs.readFileSync('vendor/mathjax/'+file.path);assert.equal(bytes.length,file.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);}
 assert(fs.readFileSync('vendor/mathjax/LICENSE','utf8').includes('Apache License'));
});
test('every current reverse importer shares the renderer singleton and fresh loader',()=>{
 const closure=JSON.parse(fs.readFileSync('audit/mathjax-saved-settings/cache-closure.json'));
 const loader=fs.readFileSync('tutorials.js','utf8').match(/from '\.\/mathjax-loader\.js\?v=(\d+)'/)?.[1];
 assert.ok(loader);
 const versions=new Map(closure.map(file=>[file,new Set()]));
 let graphAndReader=0;
 for(const file of fs.readdirSync('.').filter(p=>/\.(js|html)$/.test(p))){
  const text=fs.readFileSync(file,'utf8');
  for(const match of text.matchAll(/([\w.-]+\.js)\?v=(\d+)/g)){
   if(versions.has(match[1]))versions.get(match[1]).add(match[2]);
   if(match[1]==='mathjax-loader.js'){assert.equal(match[2],loader,file);graphAndReader++;}
  }
 }
 for(const [file,set] of versions)assert.equal(set.size,1,file+' must have exactly one versioned module URL');
 assert.ok(graphAndReader>=2,'Graph Studio and prose both use the shared loader');
});
