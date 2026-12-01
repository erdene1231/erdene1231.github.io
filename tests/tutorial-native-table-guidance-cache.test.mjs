import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {publicationFailureMessage} from '../tutorial-publication.js';
import {NATIVE_TABLE_PUBLICATION_HELD} from '../tutorial-native-table-guidance.js';

test('only exact server compatibility rejection receives localized local table guidance; other errors unchanged',()=>{
 const table={type:'diagram',kind:'graph',lessonGrid:{kind:'table'},shapes:[{type:'table',rows:[['','2']],colLabels:['x',''],merges:[]}]};
 const doc={sections:[{blocks:[table]}]};const before=JSON.stringify(doc);
 for(const lang of ['mn','en']){
  const message=publicationFailureMessage({message:NATIVE_TABLE_PUBLICATION_HELD},doc,lang);
  assert(message.startsWith(NATIVE_TABLE_PUBLICATION_HELD));assert(message.includes('A1'));
  assert.match(message,lang==='en'?/Blank column headers: B/:/Хоосон баганын толгой: B/);
  for(const other of ['REVISION_CONFLICT: stale','GRAPH_WRITER_UPGRADE_REQUIRED','permission denied',NATIVE_TABLE_PUBLICATION_HELD+' elsewhere'])
   assert.equal(publicationFailureMessage({message:other},doc,lang),other);
 }
 assert.equal(JSON.stringify(doc),before);
});

test('v155 local guidance has a complete reverse JS/cache closure with no stale importer',()=>{
 const m=JSON.parse(fs.readFileSync('audit/tutorial-native-table-publish/guidance-cache-closure.json','utf8'));
 assert.equal(m.cache_version,155);assert.deepEqual(m.changed_assets,['tutorial-editor.js','tutorial-native-table-guidance.js','tutorial-publication.js']);
 const files=fs.readdirSync('.').filter(n=>/\.(?:js|css|html)$/.test(n)),edges=new Map(files.map(n=>[n,[...fs.readFileSync(n,'utf8').matchAll(/([\w.-]+\.(?:js|css))(?:\?v=(\d+))?(?=['"])/g)]]));
 const actual=new Set(m.changed_assets);let changed=true;
 while(changed){changed=false;for(const [name,refs] of edges)if(!actual.has(name)&&refs.some(r=>actual.has(r[1]))){actual.add(name);changed=true;}}
 assert.deepEqual([...actual].sort(),m.closure);assert(actual.has('index.html'));assert(actual.has('app.js'));
 for(const [name,refs] of edges)for(const r of refs)if(actual.has(r[1])){
  assert(actual.has(name));assert(Number(r[2])>=m.cache_version,`${name} loads stale ${r[1]}`);
 }
});
