// Real SDK + local HTTP + exact SQL JSONB text serialization. Synthetic only.
// Run: node tests/browser/tutorial-jsonb-read-path.mjs
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import {dualReaderBaselineDatabase} from '../tutorial-dual-reader-database.mjs';
import {dualReaderProposalSql} from '../../tools/build-tutorial-dual-reader-v154.mjs';
import {asSemanticTable} from '../../tutorial-graph-studio.js';
import {pgBodyHash} from '../../tools/tutorial-visual-batch.mjs';
import {getPublicTutorials,getPublishedTutorial} from '../../tutorial-public-reader.js';

const sha=s=>createHash('sha256').update(s).digest('hex');
const selector='x-erdene-tutorial-reader',ack='x-erdene-tutorial-reader-mode';
const names=['get_tutorials','get_published_tutorial'],revision=7;
const id=key=>'synthetic-jsonb-'+key;
const keys=['control','scale-only','precision'];
const table={type:'table',headers:['A','B'],rows:[['1','2']]};
const native=asSemanticTable(table);
const rawFixture=(key,index)=>{
 const lesson={id:id(key),title:'Synthetic '+key,summary:'Synthetic fixture',level:'Анхан шат',levelKey:'beginner',order:index+1,
   revision:1,sections:[{title:'MN',blocks:[table,{type:'diagram',kind:'graph',nodes:[{id:'a',label:'A',x:12.34,y:25}],edges:[],edgeStyles:[],artboard:{width:800,height:480}}]}]};
 const raw=JSON.stringify(lesson);
 const number=key==='scale-only'?'12.3400':key==='precision'?'12.340000000000000000001':'12.34';
 return raw.replace('"x":12.34','"x":'+number);
};
const db=await dualReaderBaselineDatabase();
let server,base,serial=Promise.resolve(),phase='before-bootstrap';
const wire=[],captures=[];
const headersSeed=[{'cache-control':'max-age=9999'},{Vary:'Accept, Origin, X-Fixture-Dimension'},{'X-Erdene-Tutorial-Reader-Mode':'old-mode'}];
const ownerRows=async()=>(await db.query(`select id,revision,(body->>'revision')::int "embeddedRevision",
 encode(sha256(convert_to(body::text,'UTF8')),'hex') as hash
 from public.tutorial_catalog order by (body->>'order')::int`)).rows;
async function publicRead(req,res){
 const u=new URL(req.url,'http://127.0.0.1');
 const name=u.pathname.split('/').at(-1);
 assert(['GET','POST'].includes(req.method)&&names.includes(name));
 let args={};
 if(req.method==='POST'){let content='';for await(const chunk of req)content+=chunk;args=content?JSON.parse(content):{};}
 else args=Object.fromEntries(u.searchParams.entries());
 await db.exec('begin; set local role anon;');
 try{
  await db.query("select set_config('request.headers',$1,true),set_config('request.jwt.claim.sub','',true),set_config('response.headers',$2,true)",[JSON.stringify(req.headers),JSON.stringify(phase==='before-bootstrap'?[]:headersSeed)]);
  const who=(await db.query('select current_user role,auth.uid() uid')).rows[0];assert.deepEqual(who,{role:'anon',uid:null});
  // Important: SQL produces text itself. Do not let PGlite deserialize JSONB
  // into JS numbers before the HTTP representation is delivered.
  const query=name==='get_tutorials'?'select public.get_tutorials()::text raw':'select public.get_published_tutorial($1)::text raw';
  const raw=(await db.query(query,name==='get_tutorials'?[]:[args.p_id])).rows[0].raw;
  assert.equal(typeof raw,'string');
  const headersRaw=(await db.query("select current_setting('response.headers',true) raw")).rows[0].raw;
  const responseHeaders=Object.assign({},...JSON.parse(headersRaw||'[]'));
  await db.exec('rollback');
  wire.push({phase,name,method:req.method,mode:req.headers[selector]??null,sqlRawSha256:sha(raw),
    responseAck:Object.entries(responseHeaders).find(([k])=>k.toLowerCase()===ack)?.[1]||null});
  res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(raw),...responseHeaders});res.end(raw);
 }catch(e){await db.exec('rollback');throw e;}
}
async function sqlRawRow(raw,endpoint,rowId){
 const path=endpoint==='get_tutorials'?'select value row from jsonb_array_elements($1::jsonb) where value#>>\'{body,id}\'=$2':'select $1::jsonb row where $1::jsonb#>>\'{body,id}\'=$2';
 return (await db.query(`with q as (${path}) select (row->>'revision')::int revision,
   (row#>>'{body,revision}')::int "embeddedRevision",
   encode(sha256(convert_to((row->'body')::text,'UTF8')),'hex') hash,
   (row->'body')::text "bodyText" from q`,[raw,rowId])).rows[0];
}
function verifyHeaders(h,mode){
 assert.equal(h.get(ack),phase==='before-bootstrap'?null:mode=== 'canonical-v1'?'canonical-v1':'legacy');
 if(phase!=='before-bootstrap'){
  assert.equal(h.get('cache-control'),'no-store');
  const vary=h.get('vary').toLowerCase().split(',').map(x=>x.trim());
  for(const required of ['accept','prefer','range','origin',selector,'x-fixture-dimension'])assert(vary.includes(required));
 }
}
async function verifyResponse(name,raw,parsed,owners,mode,expectedRevision){
 const rows=name==='get_tutorials'?parsed:[parsed];
 const expected=owners.filter(o=>rows.some(r=>r.body.id===o.id));
 assert.deepEqual(rows.map(r=>r.body.id),expected.map(x=>x.id));
 const result=[];
 for(const row of rows){
  const owner=expected.find(o=>o.id===row.body.id),exact=await sqlRawRow(raw,name,row.body.id);
  assert.equal(exact.revision,owner.revision);assert.equal(row.revision,owner.revision);
  assert.equal(exact.embeddedRevision,1);assert.equal(row.body.revision,1);
  assert.equal(row.revision,expectedRevision);
  const mapped=phase==='after-mapping'&&mode!=='canonical-v1';
  assert.equal(row.body.sections[0].blocks[0].type,mapped?'table':phase==='after-mapping'?'diagram':'table');
  if(!mapped)assert.equal(exact.hash,owner.hash);
  else assert.notEqual(exact.hash,owner.hash);
  const sdkHash=await pgBodyHash(db,row.body);
  const equality=(await db.query('select $1::jsonb = $2::jsonb as same',[exact.bodyText,JSON.stringify(row.body)])).rows[0].same;
  const fixture=row.body.id.slice('synthetic-jsonb-'.length);
  assert.equal(sdkHash===exact.hash,fixture==='control');
  assert.equal(equality,fixture!=='precision');
  result.push({fixture,authoritativeRevision:row.revision,embeddedRevision:row.body.revision,rawBodySha256:exact.hash,
   ownerBodySha256:owner.hash,sdkReserializedBodySha256:sdkHash,rawOwnerHashMatches:exact.hash===owner.hash,
   sdkRawHashMatches:sdkHash===exact.hash,sdkRawJsonbValueEquals:equality});
 }
 return result;
}
try{
 await db.exec('delete from public.tutorial_catalog');
 for(const [index,key] of keys.entries()){
  await db.query('insert into public.tutorial_catalog(id,body,revision,published) values($1,$2::jsonb,$3,true)',[id(key),rawFixture(key,index),revision]);
 }
 const pre=await ownerRows();
 const baselineTriggerHash=(await db.query("select md5(pg_get_functiondef('public.check_tutorial_publication()'::regprocedure)) h")).rows[0].h;
 assert.equal(baselineTriggerHash,'72bab7959d632cf4ae60227d7d532ebe');
 server=createServer((req,res)=>{
  const run=serial.then(()=>publicRead(req,res));serial=run.catch(()=>{});
  run.catch(e=>{console.error(e);res.writeHead(500,{'Content-Type':'application/json'});res.end(JSON.stringify({message:e.message}));});
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
 const sdk=createClient(base,'sb_publishable_synthetic_jsonb_fixture',{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false},
  global:{fetch:async(...args)=>{
   const response=await fetch(...args);captures.push({raw:await response.clone().text(),headers:response.headers,status:response.status});return response;
  }}});
 const proof={scope:'local synthetic only; real SDK, actual SQL; hosted caches/receipts not queried',baselineTriggerMd5:baselineTriggerHash,
  sdkVersion:JSON.parse(readFileSync(new URL('../../node_modules/@supabase/supabase-js/package.json',import.meta.url),'utf8')).version,
  phases:[]};
 async function exercise(expectedRevision){
  const owners=await ownerRows(),list=[];
  for(const name of names){
   const requested=name==='get_tutorials'?[null]:keys.map(id);
   for(const target of requested){
    for(const mode of [null,'canonical-v1','wrong','canonical-v1',null]){
     let response;
     const query=()=>name==='get_tutorials'?sdk.rpc(name):sdk.rpc(name,{p_id:target});
     if(mode==='canonical-v1')response=name==='get_tutorials'?await getPublicTutorials(sdk):await getPublishedTutorial(sdk,target);
     else if(mode==='wrong')response=await query().setHeader(selector,mode);
     else response=await query();
     assert.equal(response.status,200);assert.equal(response.error,null);
     const captured=captures.pop();assert.equal(captured.status,200);verifyHeaders(captured.headers,mode);
     const exactRaw=captured.raw;
     const calls=await verifyResponse(name,exactRaw,response.data,owners,mode,expectedRevision);
     // Direct GET and POST must deliver identical raw JSONB bytes for the
     // same selector and revision. The bridge forwards the exact SQL text.
     const directHeaders={'Content-Type':'application/json',...(mode?{[selector]:mode}:{})};
     const get=await fetch(base+'/rest/v1/rpc/'+name+(target?'?p_id='+encodeURIComponent(target):''),{headers:directHeaders});
     assert.equal(get.status,200);verifyHeaders(get.headers,mode);
     assert.equal(await get.text(),exactRaw);
     list.push({rpc:name,fixture:target?.slice('synthetic-jsonb-'.length)??null,requestMode:mode,
       responseMode:captured.headers.get(ack),cacheControl:captured.headers.get('cache-control'),vary:captured.headers.get('vary'),rawResponseSha256:sha(exactRaw),cases:calls});
    }
   }
  }
  proof.phases.push({phase,reads:list});
 }
 await exercise(revision);
 await db.exec(dualReaderProposalSql());phase='after-bootstrap';
 assert.deepEqual(await ownerRows(),pre,'Bootstrap must not rewrite body or bump revision');
 await exercise(revision);
 // Stage all three source blocks exactly in the local owner transaction.
 // Use SQL JSONB update so graph-coordinate numerics are never serialized
 // through JS. The body revision metadata remains deliberately stale.
 await db.exec('begin');
 try{
  for(const key of keys){
   await db.query(`select study_private.stage_tutorial_reader_legacy_block(id,array['sections','0','blocks','0'],revision,body#>'{sections,0,blocks,0}',$2::jsonb)
    from public.tutorial_catalog where id=$1`,[id(key),native]);
   await db.query("update public.tutorial_catalog set body=jsonb_set(body,array['sections','0','blocks','0'],$2::jsonb,false),revision=revision+1 where id=$1",[id(key),native]);
  }
  await db.exec('commit');
 }catch(e){await db.exec('rollback');throw e;}
 phase='after-mapping';await exercise(revision+1);
 assert.equal(wire.length,120);assert.equal(captures.length,0);
 // Every adjacent SDK POST + raw GET pair gets the same actual SQL response.
 for(let i=0;i<wire.length;i+=2){
  const a=wire[i],b=wire[i+1];assert.equal(a.method,'POST');assert.equal(b.method,'GET');
  assert.deepEqual({...a,method:'GET'},b);
 }
 proof.wire=wire;proof.ownerRowsUnchangedByBootstrap=true;proof.catalogRevisionAuthoritative=true;
 proof.source=sha(readFileSync(new URL('../../supabase/proposals/tutorial-dual-reader-v154.sql',import.meta.url)));
 const out=new URL('../../audit/tutorial-jsonb-reconciliation/',import.meta.url);mkdirSync(out,{recursive:true});
 writeFileSync(new URL('synthetic-read-path-proof.json',out),JSON.stringify(proof,null,2)+'\n');
 console.log('PASS 120 anonymous actual SDK/HTTP SQL reads; all methods/modes exact per revision; raw PG vs parsed SDK scale and precision discrepancy reproduced; authoritative envelope revision; bootstrap body/revision unchanged; no-store/Vary after bootstrap.');
}finally{if(server){await new Promise(r=>server.close(r));await serial;}await db.close();}
