// Owner-operated probe of the two published tutorial RPCs. No default target.
import {pathToFileURL} from 'node:url';

const siteOrigin='https://erdeneclub.com';
const readerHeader='x-erdene-tutorial-reader';
const requiredVary=['accept','prefer','range','origin',readerHeader];
const fail=message=>{throw new Error(message);};

function publicConnection(env){
 let base;
 try{base=new URL(env.SUPABASE_URL);}catch{fail('Set SUPABASE_URL to the existing HTTPS project origin.');}
 if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash||base.pathname!=='/')
  fail('SUPABASE_URL must be an HTTPS origin without credentials, path, query or fragment.');
 const id=env.TUTORIAL_PUBLIC_ID;
 if(typeof id!=='string'||!/^[a-z0-9-]{1,80}$/.test(id))fail('Set TUTORIAL_PUBLIC_ID to a known published lesson slug.');
 const key=env.SUPABASE_ANON_KEY??'';
 if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return {base,id,headers:{apikey:key}};
 // The only other accepted credential is an existing legacy public anon key.
 // Inspect only its role; never mint, sign, or print a credential.
 const parts=key.split('.');
 if(parts.length===3&&parts.every(part=>/^[A-Za-z0-9_-]+$/.test(part))){
  let claims;
  try{claims=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));}catch{/* reject below */}
  if(claims?.role==='anon'&&!Object.hasOwn(claims,'sub'))return {base,id,headers:{apikey:key,Authorization:'Bearer '+key}};
 }
 fail('SUPABASE_ANON_KEY must be an existing public publishable or legacy anon key.');
}

function checkedVary(headers,check){
 const tokens=(headers.get('vary')??'').toLowerCase().split(',').map(v=>v.trim());
 if(tokens.length===1&&tokens[0]==='*')return ['*'];
 if(tokens.includes('*')||!requiredVary.every(token=>tokens.includes(token)))fail(check+' incomplete Vary');
 // Only record the verified dimensions. Do not echo arbitrary proxy headers.
 return [...requiredVary];
}

async function checkCase(connection,rpc,method,requestMode,fetchPublic){
 const {base,id,headers:auth}=connection;
 const url=new URL('/rest/v1/rpc/'+rpc,base),single=rpc==='get_published_tutorial';
 const headers={...auth,Origin:siteOrigin,Accept:'application/json'};
 const options={method,headers,redirect:'error',credentials:'omit',signal:AbortSignal.timeout(30000)};
 if(requestMode!=='absent')headers[readerHeader]=requestMode==='wrong'?'unrecognized-v1':requestMode;
 if(method==='POST'){
  headers['Content-Type']='application/json';
  options.body=JSON.stringify(single?{p_id:id}:{});
 }else if(single)url.searchParams.set('p_id',id);
 const check=[rpc,method,requestMode].join(' ');
 let response;
 try{response=await fetchPublic(url,options);}catch{fail(check+' request failed or redirected');}
 try{
  if(response.status!==200)fail(check+' HTTP '+response.status);
  const ack=response.headers.get('x-erdene-tutorial-reader-mode');
  if(ack!==(requestMode==='canonical-v1'?'canonical-v1':'legacy'))fail(check+' missing or incorrect mode acknowledgement');
  if(response.headers.get('cache-control')?.trim().toLowerCase()!=='no-store')fail(check+' expected Cache-Control no-store');
  const vary=checkedVary(response.headers,check);
  let data;
  try{data=await response.json();}catch{fail(check+' response was not JSON');}
  if(single?data?.body?.id!==id:!Array.isArray(data)||!data.some(row=>row?.body?.id===id))
   fail(check+' expected a published lesson in the RPC result');
  return {rpc,method,requestMode,status:200,ack,cacheControl:'no-store',vary};
 }finally{
  if(!response.bodyUsed)await response.body?.cancel().catch(()=>{});
 }
}

export async function probeReaderAck(env,fetchPublic=fetch){
 const connection=publicConnection(env),cases=[];
 for(const rpc of ['get_tutorials','get_published_tutorial']){
  for(const method of ['POST','GET']){
   // Exercise different modes on identical URLs without cache-busting parameters.
   for(const mode of ['absent','canonical-v1','wrong'])cases.push(await checkCase(connection,rpc,method,mode,fetchPublic));
  }
 }
 return {format:1,mode:'hosted-reader-ack-probe',checkedAt:new Date().toISOString(),origin:siteOrigin,cases};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{console.log(JSON.stringify(await probeReaderAck(process.env),null,2));}
 catch(error){console.error(error.message);process.exitCode=1;}
}
