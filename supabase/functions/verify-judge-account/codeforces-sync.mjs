// Do not trust caller-supplied solve IDs or snapshots. This worker receives
// only a handle looked up from the authenticated user's server-side proof.
export async function fetchVerifiedCodeforcesKeys(handle,{fetcher=fetch,delay=ms=>new Promise(r=>setTimeout(r,ms)),pageSize=5000,maxPages=8}={}){
 if(typeof handle!=='string'||!/^[A-Za-z0-9_.-]{1,40}$/.test(handle))throw Error('invalid-handle');
 const keyset=new Set(),seen=new Set();
 for(let page=0;page<maxPages;page++){
  if(page)await delay(2150);
  const url=new URL('https://codeforces.com/api/user.status');
  url.search=new URLSearchParams({handle,from:String(page*pageSize+1),count:String(pageSize)}).toString();
  const response=await fetcher(url,{signal:AbortSignal.timeout(10000),redirect:'error'});
  if(!response.ok)throw Error(response.status===429?'rate-limit':'unavailable');
  const result=await response.json();
  if(result?.status!=='OK')throw Error(/limit/i.test(String(result?.comment||''))?'rate-limit':'unavailable');
  const rows=result.result;
  if(!Array.isArray(rows)||rows.length>pageSize)throw Error('unavailable');
  let added=0;
  for(const row of rows){
   if(!Number.isSafeInteger(row?.id)||row.id<1)throw Error('unavailable');
   if(seen.has(row.id))continue;
   seen.add(row.id);added++;
   const {contestId,index}=row.problem||{};
   if(row.verdict==='OK'&&Number.isSafeInteger(contestId)&&contestId>0&&typeof index==='string'&&/^[a-z][a-z0-9]{0,7}$/i.test(index)
       &&Array.isArray(row.author?.members)&&row.author.members.some(m=>typeof m?.handle==='string'&&m.handle.toLowerCase()===handle.toLowerCase())){
     keyset.add(contestId+':'+index.toUpperCase());
   }
  }
  if(rows.length<pageSize)return [...keyset];
  if(!added)throw Error('incomplete');
 }
 throw Error('incomplete');
}

export async function syncVerifiedCodeforces(db,owner,{ifStale=false,fetchKeys=fetchVerifiedCodeforcesKeys}={}){
 const lease=await db('rpc/begin_verified_codeforces_sync','POST',{p_owner:owner,p_if_stale:ifStale});
 if(lease?.status!=='ready')return {status:['wait','current','unlinked'].includes(lease?.status)?lease.status:'unavailable'};
 try{
  const keys=await fetchKeys(lease.handle);
  const result=await db('rpc/finish_verified_codeforces_sync','POST',{p_owner:owner,p_lease:lease.lease,p_keys:keys});
  return result?.status==='synced'?result:{status:result?.status==='stale'?'stale':'unavailable'};
 }catch(error){
  return {status:['rate-limit','incomplete'].includes(error?.message)?error.message:'unavailable'};
 }
}
