import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {bindProblemLink,problemHash,problemSharePath,siteRouteHash,problemIdInPath} from '../problem-links.js';
import {previewIds} from '../problem-preview-ids.js';
import {previewHtml,publicPreviewRows} from '../tools/build-problem-previews.mjs';

test('generated preview paths map to the original problem route',async()=>{
 assert.equal(problemSharePath('task-914'),'/problem/task-914/');
 assert.equal(problemSharePath('task-999999'),'/#problem/task-999999');
 assert.equal(problemHash('task-914'),'#problem/task-914');
 const html=await readFile(new URL('../problem/task-914/index.html',import.meta.url),'utf8');
 assert.match(html,/<meta property="og:title" content="Garage">/);
 assert.match(html,/location\.replace\('\/#problem\/task-914'\)/);
 assert.match(html,/<a href="\/#problem\/task-914">/);
 for(const id of previewIds){
  const page=await readFile(new URL('../problem/'+id+'/index.html',import.meta.url),'utf8');
  assert.ok(page.includes("location.replace('/#problem/"+id+"')"));
  assert.ok(page.includes('content="https://erdeneclub.com/problem/'+id+'/"'));
 }
});
test('only public metadata is rendered, with safe titles and stable IDs',()=>{
 const [row]=publicPreviewRows({problems:[
  {id:'id_1',title:'<angle> & "test"',source:'Test "Source"',number:9,hint:'secret'},
  {id:'id_2',title:'Old',archived:true},
 ]});
 const html=previewHtml(row);
 assert.match(html,/og:title" content="&lt;angle&gt; &amp; &quot;test&quot;"/);
 assert.doesNotMatch(html,/secret|<angle>|Old/);
 assert.throws(()=>publicPreviewRows({problems:[{id:'../another',title:'No'}]}));
});
test('plain clicks use the app route, Alt-click opens a tab, other gestures are native',()=>{
 const opened=[],seen=[];const old=globalThis.window;
 globalThis.window={open:(...args)=>opened.push(args)};
 try{
  const anchor={classList:{add(){}},setAttribute(){},href:''},p={id:'task-914'};
  bindProblemLink(anchor,p,problem=>seen.push(problem));
  const click=(props={})=>{const event={button:0,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...props};anchor.onclick(event);return event.defaultPrevented;};
  assert.equal(anchor.href,'/problem/task-914/');
  assert.ok(click());
  assert.ok(click({altKey:true}));
  for(const props of [{ctrlKey:true},{metaKey:true},{shiftKey:true},{button:1},{button:2}])assert.equal(click(props),false);
  assert.deepEqual(seen,[p]);
  assert.deepEqual(opened,[['/problem/task-914/','_blank','noopener']]);
 }finally{globalThis.window=old;}
});

test('legacy fragments and clean share URLs resolve the same problem, without taking over other routes',()=>{
 assert.equal(siteRouteHash('#problem/task-914','/'),'#problem/task-914');
 assert.equal(siteRouteHash('','/problem/task-914/'),'#problem/task-914');
 assert.equal(siteRouteHash('','/problem/task-914'),'#problem/task-914');
 assert.equal(siteRouteHash('#library','/problem/task-914/'),'#library');
 assert.equal(siteRouteHash('','/'),'');
 assert.equal(problemIdInPath('/problem/task-914/another'),null);
});
