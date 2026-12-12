import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const script=(name,bindings,expr)=>vm.runInNewContext(read(name)
 .replace(/^import .+;\n/gm,'').replace(/^export /gm,'')+'\n'+expr,bindings);
const groupId='abc00000-1234-4321-abcd-000000000001';
const setId='abc00000-1234-4321-abcd-000000000002';
const links=script('problem-links.js',{URLSearchParams,previewIds:new Set(['task-1'])},
 '({problemPracticePath,problemPracticeScope,problemSharePath,siteRouteHash,bindProblemLink})');
const turn=()=>new Promise(resolve=>setImmediate(resolve));
const n=tag=>({tagName:tag,isConnected:true,hidden:false,open:false,children:[],events:{},
 append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;},
 addEventListener(k,f){this.events[k]=f;}});
const scope={groupId,setId};
const task={id:'task-1',revision:1};
const mnDoc={title:'Private',translations:{en:{title:'Private EN'}}};

test('practice links restore the same canonical problem and scope on a cold reload',()=>{
 assert.equal(links.problemSharePath('task-1'),'/problem/task-1/');
 assert.equal(links.problemSharePath('task-2'),'/#problem/task-2');
 for(const id of ['task-1','task-2']){
  const path=links.problemPracticePath(id,scope);
  const {hash,pathname,search}=new URL(path,'https://erdeneclub.com');
  assert.equal(pathname,'/');
  assert.equal(hash,'');
  assert.equal(links.siteRouteHash(hash,pathname,search),'#problem/'+id);
  const restored=links.problemPracticeScope(hash,search,pathname);
  assert.deepEqual({...restored},{...scope,problemId:id});
  assert.equal(links.problemPracticePath(id,restored),path);
  assert.equal(links.siteRouteHash('#library',pathname,search),'#library');
  assert.equal(links.problemPracticeScope('#library',search,pathname),null);
  assert.equal(links.problemPracticeScope(hash,search,'/problem/'+id+'/'),null);
  assert.equal(links.problemPracticeScope(hash,search+'&problem=other',pathname),null);
 }
 const legacy='#problem/task-1/practice/'+groupId+'/'+setId;
 assert.equal(links.siteRouteHash(legacy,'/'),'#problem/task-1');
 assert.deepEqual({...links.problemPracticeScope(legacy)},{...scope,problemId:'task-1'});
 assert.equal(links.problemPracticeScope('#problem/task-1/practice/not-a-uuid/'+setId),null);
 assert.equal(links.problemPracticeScope('#problem/task-1'),null);
 assert.equal(links.siteRouteHash('','/problem/task-1/'),'#problem/task-1');
});

test('section is directly below statement and native group links retain scoped href',()=>{
 assert.match(read('index.html'),/id="problem-statement" class="problem-card"><\/section><section id="problem-editorial" class="problem-card" hidden>/);
 const group=read('group-practice.js');
 assert.match(group,/bindProblemLink\(anchor,p,problem=>ctx\.openProblem\(problem,scope\)\)/);
 assert.match(group,/anchor\.href=problemPracticePath\(t\.id,scope\)/);
});

function harness({initialViewer='member',fetchEditorial}={}){
 let viewer=initialViewer,active='task-1',lang,onLanguage;
 const root=n('section'),calls=[],draws=[],math=[];
 const UI=script('problem-editorial.js',{
  document:{createElement:n},siteLanguage:()=> 'mn',onSiteLanguage(f){onLanguage=f;},
  window:{MathJax:{}},structuredClone,
  validateTutorial(body){assert.equal(typeof body.title,'string');},
  drawArticle(doc,target,l){lang=l;draws.push(doc.title);},typeset(nodes,opts,current){math.push(current());},
  rpc(client,method,args){calls.push([method,args]);return fetchEditorial?.()??Promise.resolve(mnDoc);},
  readProblemEditorial(){throw Error('Network not expected');},
 },'setupProblemEditorial')(root,{client:()=>({}),user:()=>viewer&&({id:viewer}),active:id=>id===active});
 return{root,calls,draws,math,UI,setViewer:v=>viewer=v,setActive:id=>active=id,setLanguage:l=>onLanguage(l),lang:()=>lang};
}
test('member sees a closed native details and math/graph renderer only runs on expand',async()=>{
 const t=harness();t.UI.render(task,scope);await turn();
 assert.equal(t.calls.length,1);assert.deepEqual({...t.calls[0][1]},{p_group_id:groupId,p_set_id:setId,p_problem_id:task.id});
 assert.equal(t.root.hidden,false);
 const details=t.root.children[0];assert.equal(details.tagName,'details');assert.equal(details.open,false);assert.deepEqual(t.draws,[]);
 details.open=true;details.events.toggle();await turn();
 assert.deepEqual(t.draws,['Private']);assert.deepEqual(t.math,[true]);
 t.setLanguage('en');await turn();assert.equal(t.lang(),'en');
});
test('public, guest and nonmember views never render scoped content',async()=>{
 const global=harness();global.UI.render(task);await turn();
 assert.equal(global.root.hidden,true);assert.equal(global.calls.length,0);
 const guest=harness({initialViewer:null});guest.UI.render(task,scope);await turn();
 assert.equal(guest.root.hidden,true);assert.equal(guest.calls.length,0);
 const denied=harness({fetchEditorial:()=>Promise.resolve(null)});denied.UI.render(task,scope);await turn();
 assert.equal(denied.root.hidden,true);assert.equal(denied.calls.length,1);
 const existing=harness();existing.UI.render({...task,editorial:{title:'Old public editorial'}});assert.equal(existing.root.hidden,false);
});
test('a slow scoped result is discarded on switch, route change or sign-out',async()=>{
 for(const reason of ['route','document','account']){
  let resolve;const t=harness({fetchEditorial:()=>new Promise(r=>resolve=r)});
  t.UI.render(task,scope);
  if(reason==='route')t.setActive('task-2');
  if(reason==='document')t.UI.render(task);
  if(reason==='account')t.setViewer(null);
  resolve(mnDoc);await turn();
  assert.equal(t.root.hidden,true);assert.deepEqual(t.draws,[]);
 }
});
