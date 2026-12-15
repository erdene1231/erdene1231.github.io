export const judges = {codeforces:'Codeforces', atcoder:'AtCoder'};
const handlePattern = /^[a-zA-Z0-9_.-]{1,40}$/;
const cfIndex = /^[a-z][a-z0-9]{0,7}$/i;
const acIndex = /^[a-z0-9_]{1,100}$/i;
const localID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/;
export const validJudgeHandle = handle => typeof handle==='string' && handlePattern.test(handle);

export function judgeKey(problem) {
 try {
    const url = new URL(problem.url);
    const host = url.hostname.toLowerCase();
    if (['codeforces.com','www.codeforces.com'].includes(host)) {
      const m = /^\/(?:problemset\/problem\/(\d+)\/([a-z0-9]+)|(?:contest|gym)\/(\d+)\/problem\/([a-z0-9]+))\/?$/i.exec(url.pathname);
      const index=m&&(m[2]||m[4]);
      if(index&&cfIndex.test(index))return 'codeforces:'+(m[1]||m[3])+':'+index.toUpperCase();
    }
    if(host==='atcoder.jp'){
      const m=/^\/contests\/[^/]+\/tasks\/([a-z0-9_]+)\/?$/i.exec(url.pathname);
      if(m&&acIndex.test(m[1]))return 'atcoder:'+m[1].toLowerCase();
    }
 } catch {}
 return null;
}

const sleep = (ms,signal) => new Promise((resolve,reject)=>{
 signal?.throwIfAborted();
 const done=()=>{signal?.removeEventListener('abort',abort);resolve();};
 const abort=()=>{clearTimeout(timer);reject(signal.reason);};
 const timer=setTimeout(done,ms);
 signal?.addEventListener('abort',abort,{once:true});
});

function normalize(provider,row){
 if(!row||!Number.isSafeInteger(row.id)||row.id<1)throw new Error('invalid-response');
 const cf=provider==='codeforces';
 if(cf){
   const {contestId,index}=row.problem||{};
   return {key:Number.isSafeInteger(contestId)&&contestId>0&&typeof index==='string'&&cfIndex.test(index)?'codeforces:'+contestId+':'+index.toUpperCase():null,
     solved:row.verdict==='OK',score:row.points};
 }
 if(!Number.isSafeInteger(row.epoch_second)||row.epoch_second<0)throw new Error('invalid-response');
 return {key:typeof row.problem_id==='string'&&acIndex.test(row.problem_id)?'atcoder:'+row.problem_id.toLowerCase():null,
   solved:row.result==='AC',score:row.point,second:row.epoch_second};
}

// Read public submission metadata only. Do not fetch submitted programs, authenticate
// to either judge, or publish/import an incomplete snapshot after a failed page.
export async function fetchAccepted(provider,handle,{fetcher=fetch,wait=sleep,signal,onPage=()=>{},maxPages=80}={}){
 if(!Object.hasOwn(judges,provider)||!validJudgeHandle(handle))throw new Error('invalid-handle');
 const cf=provider==='codeforces',pageSize=500;
 const seen=new Set(),accepted=new Map();
 let cursor=cf?1:0;
 for(let page=0;page<maxPages;page++){
   if(page)await wait(cf?2100:1100,signal);
   const url=cf?new URL('https://codeforces.com/api/user.status'):new URL('https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions');
   url.search=cf?new URLSearchParams({handle,from:cursor,count:pageSize}):new URLSearchParams({user:handle,from_second:cursor});
   const timeout=AbortSignal.timeout(20000);
   const response=await fetcher(url,{signal:signal?AbortSignal.any([signal,timeout]):timeout,credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)throw new Error(response.status===429?'rate-limit':'unavailable');
   const doc=await response.json();
   if(cf&&doc?.status!=='OK'){
     const comment=String(doc?.comment||'');
     throw new Error(/limit/i.test(comment)?'rate-limit':/not found/i.test(comment)?'invalid-handle':'unavailable');
   }
   const rows=cf?doc.result:doc;
   if(!Array.isArray(rows)||rows.length>pageSize)throw new Error('invalid-response');
   let next=cursor,newRows=0;
   for(const row of rows){
     const v=normalize(provider,row);
     if(!cf)next=Math.max(next,v.second);
     if(seen.has(row.id))continue;
     seen.add(row.id);newRows++;
     if(!v.solved||!v.key)continue;
     const score=typeof v.score==='number'&&Number.isFinite(v.score)&&v.score>0?v.score:null;
     accepted.set(v.key,score===null?accepted.get(v.key)??null:Math.max(score,accepted.get(v.key)??0));
   }
   onPage(seen.size);
   if(rows.length<pageSize){
     if(!cf&&!seen.size)throw new Error('no-history');
     return accepted;
   }
   if(!newRows||(!cf&&next===cursor))throw new Error('incomplete');
   // Leave the boundary second in the next page so same-second attempts are
   // not skipped; deduplicate by submission ID.
   cursor=cf?cursor+rows.length:next;
 }
 throw new Error('incomplete');
}

export function matchJudgeSolves(provider, accepted, problems){
 const result={};
 for(const problem of problems){
   if(!localID.test(problem.id)||['constructor','prototype'].includes(problem.id))continue;
   const key=judgeKey(problem);
   if(key?.startsWith(provider+':')&&accepted.has(key))result[problem.id]=accepted.get(key);
 }
 return result;
}

export function judgeOverlay(problems,snapshots){
 const result=new Map();
 for(const problem of problems){
   const provider=judgeKey(problem)?.split(':')[0];
   const solves=snapshots[provider]?.solves;
   if(solves&&Object.hasOwn(solves,problem.id)) result.set(problem.id,{provider,score:solves[problem.id]});
 }
 return result;
}

export function combineSolved(progress,imported){
 if(!imported.size)return progress;
 const result={...progress};
 for(const id of imported.keys())if(progress[id]?.status!=='solved')result[id]={...progress[id],status:'solved'};
 return result;
}
