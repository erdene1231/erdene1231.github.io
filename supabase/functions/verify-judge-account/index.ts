import {tasks,findProof,submissionDeadline,verificationDeadline,verificationWindowMs} from './proof.mjs';
const url=Deno.env.get('SUPABASE_URL')!, anon=Deno.env.get('SUPABASE_ANON_KEY')!, service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const origins=new Set(['https://erdeneclub.com','https://www.erdeneclub.com']);
const validHandle=/^[a-zA-Z0-9_.-]{1,40}$/;
const db=async(path:string,method='GET',body?:unknown,prefer='return=representation')=>{
 const r=await fetch(url+'/rest/v1/'+path,{method,headers:{apikey:service,authorization:'Bearer '+service,'Content-Type':'application/json',Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw new Error('database');
 return r.status===204?null:await r.json();
};
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 const headers={'content-type':'application/json','cache-control':'no-store','vary':'Origin','access-control-allow-origin':origins.has(origin)?origin:'https://erdeneclub.com','access-control-allow-headers':'authorization, apikey, content-type, x-client-info','access-control-allow-methods':'POST, OPTIONS'};
 const send=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return send(405,{status:'invalid'});
 const auth=req.headers.get('authorization');
 if(!auth?.startsWith('Bearer '))return send(401,{status:'unauthorized'});
 try{
  const session=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,authorization:auth}});
  if(!session.ok)return send(401,{status:'unauthorized'});
  const uid=(await session.json()).id;
  if(typeof uid!=='string'||!/^[a-f0-9-]{36}$/i.test(uid))return send(401,{status:'unauthorized'});
  let input;
  try {const s=await req.text();if(s.length>1000)return send(400,{status:'invalid'});input=JSON.parse(s);} catch {return send(400,{status:'invalid'});}
  const {provider,action}=input||{};
  if((provider!=='codeforces'&&provider!=='atcoder')||!['start','check','unlink'].includes(action))return send(400,{status:'invalid'});
  if(action==='unlink'){
   await db('rpc/unlink_external_judge','POST',{p_owner:uid,p_provider:provider});
   return send(200,{status:'unlinked'});
  }
  const filter='user_id=eq.'+uid+'&provider=eq.'+provider;
  const query='external_judge_claims?'+filter;
  const now=Date.now();
  let [claim]=await db(query);
  const expires=(c:any)=>verificationDeadline(provider,c);
  if(action==='start'){
   if(typeof input.handle!=='string'||!validHandle.test(input.handle))return send(400,{status:'invalid'});
   const handle=input.handle.toLowerCase();
   const [linked]=await db('external_judge_links?'+filter+'&handle=eq.'+encodeURIComponent(handle)+'&select=provider');
   if(linked)return send(200,{status:'verified'});
   const handleFilter='provider=eq.'+provider+'&handle=eq.'+encodeURIComponent(handle);
   const [occupied]=await db('external_judge_links?'+handleFilter+'&select=provider');
   if(occupied)return send(200,{status:'conflict'});
   if(!claim||claim.handle!==handle||expires(claim)<=now){
    if(claim&&now-Date.parse(claim.issued_at)<8000)return send(200,{status:'wait'});
    const list=tasks[provider], [task_key]=list[crypto.getRandomValues(new Uint32Array(1))[0]%list.length];
    const updated={handle,task_key,issued_at:new Date(now).toISOString(),challenge_id:crypto.randomUUID(),last_check_at:null};
    await db('external_judge_claims?'+handleFilter+'&issued_at=lt.'+encodeURIComponent(new Date(now-verificationWindowMs(provider)).toISOString())+'&user_id=neq.'+uid,'DELETE');
    const [reserved]=await db('external_judge_claims?'+handleFilter+'&user_id=neq.'+uid+'&select=provider');
    if(reserved)return send(200,{status:'conflict'});
    const batch=claim?await db(query+'&challenge_id=eq.'+claim.challenge_id,'PATCH',updated):
     await db('external_judge_claims?on_conflict=user_id,provider','POST',{user_id:uid,provider,...updated},'resolution=ignore-duplicates,return=representation');
    [claim]=batch;if(!claim)return send(200,{status:'wait'});
   }
   return send(200,{status:'challenge',handle,challenge:claim.challenge_id,url:tasks[provider].find(v=>v[0]===claim.task_key)?.[1],expires:expires(claim),submitBy:submissionDeadline(claim)});
  }
  if(!claim||claim.challenge_id!==input.challenge||expires(claim)<=now)return send(200,{status:'expired'});
  const claimQuery=query+'&challenge_id=eq.'+claim.challenge_id;
  const cutoff=encodeURIComponent(new Date(now-8000).toISOString());
  const locked=await db(claimQuery+'&or=(last_check_at.is.null,last_check_at.lt.'+cutoff+')','PATCH',{last_check_at:new Date(now).toISOString()});
  if(!locked.length)return send(200,{status:'wait'});
  const cf=provider==='codeforces';
  const upstream=cf?new URL('https://codeforces.com/api/user.status'):new URL('https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions');
  upstream.search=cf?new URLSearchParams({handle:claim.handle,from:'1',count:'10'}).toString():
   new URLSearchParams({user:claim.handle,from_second:String(Math.floor(Date.parse(claim.issued_at)/1000))}).toString();
  const upstreamResponse=await fetch(upstream,{signal:AbortSignal.timeout(10000)});
  if(!upstreamResponse.ok)return send(200,{status:'unavailable'});
  const result=await upstreamResponse.json();
  if(cf&&result.status!=='OK')return send(200,{status:/not found/i.test(result.comment||'')?'missing':'unavailable'});
  if(!cf&&(!Array.isArray(result)||result.length>=500))return send(200,{status:'unavailable'});
  const proof=findProof(provider,cf?result.result:result,claim,Math.min(Date.now(),submissionDeadline(claim)));
  if(!proof)return send(200,{status:cf?'missing':'atcoder_pending'});
  const linked=await db('rpc/confirm_external_judge','POST',{p_owner:uid,p_provider:provider,p_challenge:claim.challenge_id,p_submission:String(proof.id),p_submitted_at:new Date(proof.stamp).toISOString()});
  return send(200,{status:linked?'verified':'conflict'});
 }catch{return send(503,{status:'unavailable'});}
});
