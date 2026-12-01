import test from 'node:test';import assert from 'node:assert/strict';import{createMathJaxLoader,mathJaxComponents,fixSvgTogglePlacement,disableMathJaxCollapse}from'../mathjax-loader.js';
test('pinned SVG toggle workaround preserves tooltip offsets and is idempotent',()=>{
 class Maction {getParameters(){this.dx=0.2;this.dy=-0.2;}}
 const mj={version:'3.2.2',_:{output:{svg:{Wrappers:{maction:{SVGmaction:Maction}}}}}};
 fixSvgTogglePlacement(mj);const once=Maction.prototype.getParameters;fixSvgTogglePlacement(mj);assert.equal(Maction.prototype.getParameters,once);
 for(const action of ['toggle','tooltip','statusline']){const node=new Maction();node.node={attributes:{get:()=>action}};node.getParameters();assert.equal(node.dx,action==='toggle'?0:0.2);assert.equal(node.dy,-0.2);}
 assert.doesNotThrow(()=>fixSvgTogglePlacement({version:'4.0.0'}));
 assert.doesNotThrow(()=>fixSvgTogglePlacement({version:'3.2.2'}));
});
test('site disables only automatic collapse after MathJax restores preferences',()=>{
 const hidden=[],settings={collapsible:true,autocollapse:true,explorer:true,renderer:'CHTML',scale:1.3};
 const options={enableComplexity:true,enableExplorer:true,enableAssistiveMml:true};
 const menu={settings,menu:{find:id=>({hide:()=>hidden.push(id)})}};
 disableMathJaxCollapse({startup:{document:{options,menu}}});
 assert.deepEqual(settings,{collapsible:false,autocollapse:false,explorer:true,renderer:'CHTML',scale:1.3});
 assert.deepEqual(options,{enableComplexity:false,enableExplorer:true,enableAssistiveMml:true});
 assert.deepEqual(hidden,['Collapsible','AutoCollapse']);
 assert.doesNotThrow(()=>disableMathJaxCollapse({}));
});
function fixture(){const win={},scripts=[],timers=new Map();let seq=0;const doc={baseURI:'https://example.test/index.html#tutorial/introduction',createElement:()=>({remove(){this.removed=true}}),head:{append:s=>scripts.push(s)}};const loader=createMathJaxLoader({window:win,document:doc,setTimer:cb=>{timers.set(++seq,cb);return seq},clearTimer:id=>timers.delete(id)});return{win,scripts,timers,loader};}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject};}
test('saved menu choices choose their renderer without mutating preferences',()=>{
 const text=JSON.stringify({renderer:'CHTML',explorer:true,collapsible:true,scale:1.3});
 const storage={getItem:key=>{assert.equal(key,'MathJax-Menu-Settings');return text;},setItem:()=>assert.fail('must not change preferences')};
 assert.deepEqual(mathJaxComponents(storage),['ui/safe','a11y/complexity','a11y/explorer','output/chtml']);
 for(const value of ['null','{','{}'])assert.deepEqual(mathJaxComponents({getItem:()=>value}),['ui/safe','a11y/complexity','a11y/explorer']);
 assert.deepEqual(mathJaxComponents({getItem:()=>{throw Error('blocked storage')}}),['ui/safe','a11y/complexity','a11y/explorer']);
 assert.deepEqual(mathJaxComponents({getItem:()=>JSON.stringify({renderer:'https://untrusted.test/payload',locale:'../bad'})}),['ui/safe','a11y/complexity','a11y/explorer']);
});
test('readiness includes dependency startup, coalesces consumers, preserves safety configuration',async()=>{const f=fixture(),a=f.loader.ready(),b=f.loader.ready();assert.equal(a,b);assert.equal(f.scripts.length,1);assert.deepEqual(f.win.MathJax.loader.load,['ui/safe','a11y/complexity','a11y/explorer']);assert.equal(f.win.MathJax.options.safeOptions.allow.URLs,'none');const d=deferred();f.win.MathJax.startup.promise=d.promise;f.win.MathJax.typesetPromise=()=>Promise.resolve();f.scripts[0].onload();let complete=false;void a.then(()=>complete=true);await Promise.resolve();assert.equal(complete,false);assert.equal(f.timers.size,1);f.win.MathJax.startup.document={};d.resolve();await a;assert.equal(f.loader.status(),'ready');assert.equal(f.timers.size,0);assert.equal(f.scripts.length,1)});
test('a timed-out pending bootstrap is reused by retry and can finish late',async()=>{const f=fixture(),p=f.loader.ready(),bad=assert.rejects(p,/Could not load/);const cb=[...f.timers.values()][0];cb();await bad;assert.equal(f.loader.status(),'waiting');const q=f.loader.retry();assert.equal(f.scripts.length,1);assert(!f.scripts[0].removed);const d=deferred();f.win.MathJax.startup.promise=d.promise;f.win.MathJax.typesetPromise=()=>Promise.resolve();f.win.MathJax.startup.document={};f.scripts[0].onload();d.resolve();await q;assert.equal(f.loader.status(),'ready')});
test('component failure releases waiters; calls do not repeatedly bootstrap; explicit retry replaces only failed load',async()=>{const f=fixture(),p=f.loader.ready(),bad=assert.rejects(p,/Could not load/);f.win.MathJax.loader.failed({package:'ui/safe'});await bad;assert.equal(f.loader.status(),'failed');await assert.rejects(f.loader.ready());assert.equal(f.scripts.length,1);const q=f.loader.retry();assert.equal(f.scripts.length,2);assert(f.scripts[0].removed);f.win.MathJax.startup.promise=Promise.resolve();f.win.MathJax.startup.document={};f.win.MathJax.typesetPromise=()=>Promise.resolve();f.scripts[1].onload();await q;assert.equal(f.loader.status(),'ready')});
test('a failed partial startup is never adopted as ready during explicit recovery',async()=>{const f=fixture(),p=f.loader.ready(),failed=f.win.MathJax.loader.failed,d=deferred();f.win.MathJax.startup.promise=d.promise;f.scripts[0].onload();const bad=assert.rejects(p);failed({package:'ui/safe'});await bad;const q=f.loader.retry();assert.equal(f.scripts.length,2);assert.equal(f.win.MathJax.startup.promise,undefined);f.win.MathJax.startup.promise=Promise.resolve();f.win.MathJax.startup.document={};f.win.MathJax.typesetPromise=()=>Promise.resolve();f.scripts[1].onload();await q;});
