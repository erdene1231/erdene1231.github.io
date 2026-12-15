import test from 'node:test';
import assert from 'node:assert/strict';

test('authenticated status restores only the caller’s active challenge without mutation',async t=>{
 const a='00000000-0000-4000-8000-000000000001';
 const b='00000000-0000-4000-8000-000000000002';
 const c='00000000-0000-4000-8000-000000000003';
 const issued=Date.now()-30*60_000;
 let bind;
 t.mock.method(globalThis,'fetch',async (url,options)=>{
   const uri=new URL(url);
   if(uri.pathname==='/auth/v1/user'){
     const auth=options.headers.authorization;
     return auth==='Bearer a'?Response.json({id:a}):auth==='Bearer b'?Response.json({id:b}):new Response(null,{status:401});
   }
   assert.equal(uri.pathname,'/rest/v1/external_judge_claims');
   assert.equal(options.method,'GET');
   assert.equal(options.headers.authorization,'Bearer service-test');
   assert.equal(uri.searchParams.get('provider'),'eq.codeforces');
   return Response.json(uri.searchParams.get('user_id')==='eq.'+a?
     [{handle:'test',task_key:'4:A',challenge_id:c,issued_at:new Date(issued).toISOString(),last_check_at:null}]:[]);
 });
 globalThis.Deno={env:{get:key=>({SUPABASE_URL:'https://db.invalid',SUPABASE_ANON_KEY:'anon-test',SUPABASE_SERVICE_ROLE_KEY:'service-test'})[key]},
   serve:cb=>{bind=cb;}};
 t.after(()=>{delete globalThis.Deno;});
 await import('../supabase/functions/verify-judge-account/index.ts');
 const status=(token,provider='codeforces',action='status')=>bind(new Request('https://example.invalid',{method:'POST',
   headers:{authorization:'Bearer '+token}, body:JSON.stringify({provider,action,user_id:a})}));
 const own=await status('a');
 assert.equal(own.headers.get('cache-control'),'no-store');
 assert.deepEqual(await own.json(),{status:'challenge',handle:'test',challenge:c,
   url:'https://codeforces.com/problemset/problem/4/A',expires:issued+3_600_000,submitBy:issued+3_600_000});
 assert.deepEqual(await (await status('b')).json(),{status:'idle'});
 assert.equal((await status('invalid')).status,401);
 for(const action of ['start','check','status']){
   const disabled=await status('a','atcoder',action);
   assert.equal(disabled.status,400);
   assert.deepEqual(await disabled.json(),{status:'invalid'});
 }

});
