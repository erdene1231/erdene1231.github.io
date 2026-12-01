import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {probeReaderAck} from '../tools/verify-tutorial-reader-ack.mjs';

const cli=fileURLToPath(new URL('../tools/verify-tutorial-reader-ack.mjs',import.meta.url));
const env={SUPABASE_URL:'https://project.example.invalid',SUPABASE_ANON_KEY:'sb_publishable_test_value',TUTORIAL_PUBLIC_ID:'synthetic-public-fixture'};
const requestHeader='x-erdene-tutorial-reader',ackHeader='X-Erdene-Tutorial-Reader-Mode';
const vary='Origin, Accept, Prefer, Range, X-Erdene-Tutorial-Reader, Accept-Encoding';
const body={id:env.TUTORIAL_PUBLIC_ID,title:'conspicuous synthetic body sentinel'};

async function fixture(t,modify=()=>{}){
 const seen=[];
 const server=createServer(async(req,res)=>{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const url=new URL(req.url,'http://fixture.invalid'),single=url.pathname.endsWith('/get_published_tutorial');
  seen.push({url,method:req.method,headers:req.headers,body:Buffer.concat(chunks).toString()});
  const response={status:200,headers:{'Content-Type':'application/json',[ackHeader]:req.headers[requestHeader]==='canonical-v1'?'canonical-v1':'legacy','Cache-Control':'no-store',Vary:vary},
   body:single?{body,revision:1}:[{body,revision:1}]};
  modify(response,req);
  res.writeHead(response.status,response.headers);
  res.end(JSON.stringify(response.body));
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>{server.closeAllConnections();return new Promise(resolve=>server.close(resolve));});
 const local='http://127.0.0.1:'+server.address().port;
 // All HTTP goes to the synthetic loopback server; the production API accepts HTTPS only.
 const fetchFixture=(url,options)=>{assert.equal(url.origin,env.SUPABASE_URL);return fetch(local+url.pathname+url.search,options);};
 return {seen,local,fetchFixture};
}

test('both public RPCs use GET/POST with all three selector modes and emit only the twelve verified cases',async t=>{
 const {seen,fetchFixture}=await fixture(t);
 const receipt=await probeReaderAck(env,fetchFixture),text=JSON.stringify(receipt);
 assert.deepEqual(Object.keys(receipt),['format','mode','checkedAt','origin','cases']);
 assert.equal(receipt.format,1);assert.equal(receipt.mode,'hosted-reader-ack-probe');
 assert.equal(receipt.origin,'https://erdeneclub.com');
 assert.equal(new Date(receipt.checkedAt).toISOString(),receipt.checkedAt);
 assert.equal(seen.length,12);
 const unique=new Set();
 for(const [i,record] of receipt.cases.entries()){
  const {rpc,method,requestMode,status,ack,cacheControl,vary}=record;
  assert.deepEqual(Object.keys(record),['rpc','method','requestMode','status','ack','cacheControl','vary']);
  unique.add([rpc,method,requestMode].join(' '));
  assert.equal(status,200);assert.equal(cacheControl,'no-store');
  assert.equal(ack,requestMode==='canonical-v1'?'canonical-v1':'legacy');
  assert.deepEqual(vary,['accept','prefer','range','origin',requestHeader]);
  const req=seen[i],single=rpc==='get_published_tutorial';
  assert.equal(req.url.pathname,'/rest/v1/rpc/'+rpc);assert.equal(req.method,method);
  assert.equal(req.headers.origin,receipt.origin);
  assert.equal(req.headers.apikey,env.SUPABASE_ANON_KEY);assert.equal(req.headers.authorization,undefined);
  assert.equal(req.headers[requestHeader],{absent:undefined,wrong:'unrecognized-v1','canonical-v1':'canonical-v1'}[requestMode]);
  assert.equal(req.url.search,method==='GET'&&single?'?p_id='+env.TUTORIAL_PUBLIC_ID:'');
  assert.equal(req.body,method==='POST'?JSON.stringify(single?{p_id:env.TUTORIAL_PUBLIC_ID}:{}):'');
 }
 assert.equal(unique.size,12);
 for(const secret of [...Object.values(env),body.title,'authorization','apikey','Accept-Encoding'])assert(!text.includes(secret));
});

test('legacy anonymous credentials and Vary star are supported without echoing a key or identity',async t=>{
 const key='fixture.'+Buffer.from(JSON.stringify({role:'anon'})).toString('base64url')+'.local';
 const {seen,fetchFixture}=await fixture(t,r=>r.headers.Vary='*');
 const receipt=await probeReaderAck({...env,SUPABASE_ANON_KEY:key},fetchFixture);
 assert(receipt.cases.every(r=>r.vary.length===1&&r.vary[0]==='*'));
 assert(seen.every(r=>r.headers.authorization==='Bearer '+key));
 assert(!JSON.stringify(receipt).includes(key));
});

test('missing, duplicate, wrong or misrouted acknowledgment, invalid cache headers, hidden rows, redirects and HTTP failures produce no receipt',async t=>{
 const variants=[
  [r=>delete r.headers[ackHeader],/mode acknowledgement/],
  [r=>r.headers[ackHeader]=['legacy','legacy'],/mode acknowledgement/],
  [r=>r.headers[ackHeader]='received-private-value',/mode acknowledgement/],
  [r=>r.headers[ackHeader]='legacy',/mode acknowledgement/],
  [r=>r.headers['Cache-Control']='public, max-age=60',/no-store/],
  [r=>r.headers.Vary='Accept, Prefer, Range, Origin',/incomplete Vary/],
  [r=>r.headers.Vary='*, Accept',/incomplete Vary/],
  [r=>r.body=null,/expected a published lesson/],
  [r=>{r.status=403;r.body='private-response-marker';},/HTTP 403/],
  [r=>{r.status=302;r.headers.Location='/should-never-be-followed';},/failed or redirected/]
 ];
 for(const [change,message] of variants){
  const {seen,fetchFixture}=await fixture(t,change);
  await assert.rejects(probeReaderAck(env,fetchFixture),e=>message.test(e.message)&&!/(private|sb_publishable|fixture)/.test(e.message));
  assert(seen.length<=2);
 }
});

test('owner must supply an explicit HTTPS origin, known public id and public key; invalid inputs never send a request',async()=>{
 const fetchFixture=()=>assert.fail('no HTTP request allowed');
 const keyFor=claims=>'fixture.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.local';
 for(const bad of [{SUPABASE_URL:''},{SUPABASE_URL:'https://user:pass@example.invalid'},{SUPABASE_URL:'http://example.invalid'},
  {SUPABASE_URL:'https://example.invalid/?credential=unsafe'},{TUTORIAL_PUBLIC_ID:''},{TUTORIAL_PUBLIC_ID:'has/slash'},
  {SUPABASE_ANON_KEY:''},{SUPABASE_ANON_KEY:'sb_secret_synthetic'},
  {SUPABASE_ANON_KEY:keyFor({role:'service_role'})},{SUPABASE_ANON_KEY:keyFor({role:'anon',sub:'some-user'})}]){
  await assert.rejects(probeReaderAck({...env,...bad},fetchFixture),/SUPABASE_URL|TUTORIAL_PUBLIC_ID|SUPABASE_ANON_KEY/);
 }
});

test('CLI exits nonzero for a stripped acknowledgment without printing body, project, slug or key',async t=>{
 const {local}=await fixture(t,r=>delete r.headers[ackHeader]);
 const preload=`const f=globalThis.fetch;globalThis.fetch=(url,options)=>{if(url.origin!=='https://project.example.invalid')throw Error();return f(${JSON.stringify(local)}+url.pathname+url.search,options)};`;
 const child=spawn(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(preload),cli],{env:{...env}});
 const stdout=[],stderr=[];child.stdout.on('data',d=>stdout.push(d));child.stderr.on('data',d=>stderr.push(d));
 const [status]=await once(child,'close');
 assert.equal(status,1);assert.equal(Buffer.concat(stdout).toString(),'');
 assert.equal(Buffer.concat(stderr).toString().trim(),'get_tutorials POST absent missing or incorrect mode acknowledgement');
});
