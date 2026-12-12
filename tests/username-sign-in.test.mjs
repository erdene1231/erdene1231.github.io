import test from 'node:test';
import assert from 'node:assert/strict';
import {createUsernameSignIn} from '../supabase/functions/username-sign-in/handler.mjs';

const url='https://fixture.supabase.co';
const id='00000000-0000-0000-0000-000000000123';
const userEmail='fixture@example.com';
const userPassword='test password only';
const post=(username,password=userPassword,origin='https://erdeneclub.com')=>new Request(url+'/functions/v1/username-sign-in',{
 method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({username,password})
});
function fixture({exists=true,authStatus=200}={}) {
 const calls=[];
 const handler=createUsernameSignIn({supabaseUrl:url,anonKey:'anon-test-key',serviceKey:'server-test-key',
  requestUpstream:async(raw,init)=>{
   const route=new URL(raw);calls.push(route.pathname);
   if (route.pathname==='/rest/v1/profiles') {
    assert.equal(route.searchParams.get('username'),'eq.test_user');
    assert.equal(route.searchParams.get('select'),'user_id');
    assert.equal(init.headers.Authorization,'Bearer server-test-key');
    return Response.json(exists?[{user_id:id}]:[]);
   }
   if (route.pathname==='/auth/v1/admin/users/'+id) {
    assert.equal(init.headers.apikey,'server-test-key');
    return Response.json({id,email:userEmail});
   }
   assert.equal(route.pathname,'/auth/v1/token');
   assert.equal(route.searchParams.get('grant_type'),'password');
   assert.equal(init.headers.apikey,'anon-test-key');
   assert.deepEqual(JSON.parse(init.body),{email:exists?userEmail:'invalid-username@erdeneclub.invalid',password:userPassword});
   return Response.json({email:userEmail,access_token:'access-only',refresh_token:'refresh-only'},{status:authStatus});
  }
 });
 return {handler,calls};
}

test('normalized username uses standard password grant; only authenticated session tokens are returned', async()=>{
 const {handler,calls}=fixture();
 const response=await handler(post(' @Test_User '));
 assert.equal(response.status,200);
 assert.equal(response.headers.get('cache-control'),'no-store');
 assert.equal(response.headers.get('access-control-allow-origin'),'https://erdeneclub.com');
 assert.deepEqual(await response.json(),{access_token:'access-only',refresh_token:'refresh-only'});
 assert.deepEqual(calls,['/rest/v1/profiles','/auth/v1/admin/users/'+id,'/auth/v1/token']);
});
test('wrong password and unknown username return identical responses with no address',async()=>{
 for(const f of [fixture({authStatus:400}),fixture({exists:false,authStatus:400})]){
  const response=await f.handler(post('test_user'));
  assert.equal(response.status,401);
  assert.deepEqual(await response.json(),{error:'invalid_credentials'});
 }
});
test('upstream rate limits propagate without disclosing an upstream body',async()=>{
 const {handler}=fixture({authStatus:429});
 const response=await handler(post('test_user'));
 assert.equal(response.status,429);
 assert.deepEqual(await response.json(),{error:'rate_limited'});
});
test('malformed usernames, oversized bodies and off-site browser requests never reach upstream',async()=>{
 const {handler,calls}=fixture();
 assert.equal((await handler(post('x/../../invalid'))).status,400);
 assert.equal((await handler(post('test_user','x'.repeat(8200)))).status,400);
 assert.equal((await handler(post('test_user',userPassword,'https://example.com'))).status,403);
 assert.deepEqual(calls,[]);
});
