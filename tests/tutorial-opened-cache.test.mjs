import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source = await readFile(new URL('../tutorial-opened-cache.js', import.meta.url),'utf8');
const {loadOpenedTutorial} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const id='sample', config={supabaseUrl:'https://example.invalid',supabaseKey:'public-key'};
const row=(revision,nid=id)=>({id:nid,saved:Date.now(),revision,body:{id:nid,sections:['lesson']}});
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
const eventLoop=()=>new Promise(r=>setImmediate(r));
const response=(body,status=200)=>({ok:status>=200&&status<300,status,json:async()=>body});
function session({local=row(1),fetcher,valid=()=>true}={}){
 const reads=[], events=[];
 const opts={id,config,valid,validate:x=>x,
  show:(x,hit)=>events.push(['show',x.revision,hit]),unavailable:()=>events.push(['unavailable']),
  cache:{get:async()=>local,put:async x=>events.push(['put',x.revision]),remove:async k=>events.push(['remove',k])},
  fetcher:(url,req)=>{reads.push([url,req]);return fetcher();}};
 return {events,reads,load:()=>loadOpenedTutorial(opts)};
}
test('cached before remote; changed revision; anonymous explicit canonical request',async()=>{
 const net=deferred(),s=session({fetcher:()=>net.promise});
 const done=s.load();await eventLoop();
 assert.deepEqual(s.events,[['show',1,true]]);
 const [url,req]=s.reads[0];
 assert.equal(url.pathname,'/rest/v1/rpc/get_published_tutorial');
 assert.equal(req.credentials,'omit');
 assert.equal(req.headers['x-erdene-tutorial-reader'],'canonical-v1');
 assert.equal(req.headers.Authorization,undefined);
 assert.deepEqual(JSON.parse(req.body),{p_id:id});
 net.resolve(response(row(2)));await done;
 assert.deepEqual(s.events,[['show',1,true],['show',2,false],['put',2]]);
});
test('valid authoritative absence purges; transient error preserves cached display',async()=>{
 for(const [status,body,expected] of [[200,null,[['remove',id],['unavailable']]],[403,null,[['remove',id],['unavailable']]],[503,null,[]]]){
  const net=deferred(),s=session({fetcher:()=>net.promise});
  const done=s.load();await eventLoop();net.resolve(response(body,status));await done;
  assert.deepEqual(s.events,[['show',1,true],...expected]);
 }
});
test('fresh response cannot be replaced by a later cached read',async()=>{
 const local=deferred(),s=session({local:local.promise,fetcher:async()=>response(row(2))});
 await s.load();local.resolve(row(1));await eventLoop();
 assert.deepEqual(s.events,[['show',2,false],['put',2]]);
});
test('does not accept drafts or wrong-ID responses; switching route blocks updates',async()=>{
 const draft=row(2);draft.body.published=false;
 for(const answer of [row(2,'nope'),draft]){
  const s=session({local:null,fetcher:async()=>response(answer)});
  await s.load();assert.deepEqual(s.events,[]);
 }
 let active=true;const net=deferred(),s=session({valid:()=>active,fetcher:()=>net.promise});
 const done=s.load();await eventLoop();active=false;net.resolve(response(row(2)));await done;
 assert.deepEqual(s.events,[['show',1,true]]);
});
