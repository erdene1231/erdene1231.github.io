const cfIds=[4,50,71,96,112,116,158,231,236,263,266,281,282,339,405,448];
export const tasks={
 codeforces:cfIds.map(n=>[n+':A','https://codeforces.com/problemset/problem/'+n+'/A']),
 atcoder:Array.from({length:24},(_,i)=>100+i).map(n=>['abc'+n+'_a','https://atcoder.jp/contests/abc'+n+'/tasks/abc'+n+'_a'])
};
export function findProof(provider,rows,claim,now=Date.now()){
 if(!Array.isArray(rows))throw new Error('invalid judge response');
 const at=Date.parse(claim.issued_at);
 const stampKey=provider==='codeforces'?'creationTimeSeconds':'epoch_second';
 return [...rows].sort((a,b)=>b[stampKey]-a[stampKey]||b.id-a.id).slice(0,10).map(r=>{
   const cf=provider==='codeforces', handle=claim.handle;
   const match=cf?r.verdict==='COMPILATION_ERROR'&&r.problem?.contestId+':'+r.problem?.index===claim.task_key
    &&r.author?.members?.some(m=>m.handle?.toLowerCase()===handle):
    r.result==='CE'&&r.problem_id===claim.task_key&&r.user_id?.toLowerCase()===handle;
   return {id:r.id,stamp:(cf?r.creationTimeSeconds:r.epoch_second)*1000,match};
 }).find(r=>r.match&&Number.isSafeInteger(r.id)&&r.id>0&&Number.isSafeInteger(r.stamp)&&r.stamp>at&&r.stamp<=now);
}

// AtCoder Problems is a mirror: verification can arrive later than the valid proof.
export const submissionWindowMs=15*60_000;
export const verificationWindowMs=provider=>provider==='atcoder'?60*60_000:submissionWindowMs;
export const submissionDeadline=claim=>Date.parse(claim.issued_at)+submissionWindowMs;
export const verificationDeadline=(provider,claim)=>Date.parse(claim.issued_at)+verificationWindowMs(provider);
