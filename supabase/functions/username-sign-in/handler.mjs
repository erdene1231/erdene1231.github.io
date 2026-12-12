const allowedOrigins = new Set(['https://erdeneclub.com','https://www.erdeneclub.com']);
const usernamePattern = /^[a-z0-9_]{3,24}$/;
const uuidPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const invalidAddress = 'invalid-username@erdeneclub.invalid';

async function readPayload(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing body');
  const decoder = new TextDecoder('utf-8', {fatal:true});
  let bytes=0, text='';
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      bytes+=value.byteLength;
      if (bytes>8192) { await reader.cancel(); throw new Error('Body too large'); }
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } finally { reader.releaseLock(); }
}

export function createUsernameSignIn({supabaseUrl, anonKey, serviceKey, requestUpstream=fetch}) {
  return async request => {
    const origin=request.headers.get('origin');
    const cors=allowedOrigins.has(origin)?{
      'access-control-allow-origin':origin,
      'access-control-allow-methods':'POST, OPTIONS',
      'access-control-allow-headers':'authorization, apikey, content-type, x-client-info'
    }:{};
    const headers={...cors,'cache-control':'no-store','vary':'Origin'};
    const reply=(status,body)=>Response.json(body,{status,headers});
    if (origin&&!allowedOrigins.has(origin)) return reply(403,{error:'forbidden_origin'});
    if (request.method==='OPTIONS') return new Response(null,{status:204,headers});
    if (request.method!=='POST') return reply(405,{error:'method_not_allowed'});
    if (!supabaseUrl||!anonKey||!serviceKey) return reply(503,{error:'temporarily_unavailable'});
    let input;
    try { input=await readPayload(request); }
    catch { return reply(400,{error:'invalid_request'}); }
    const username=typeof input?.username==='string'?input.username.trim().replace(/^@/,'').toLowerCase():'';
    const password=input?.password;
    if (!usernamePattern.test(username)||typeof password!=='string'||!password||password.length>1024) {
      return reply(400,{error:'invalid_request'});
    }

    try {
      const serviceHeaders={apikey:serviceKey,Authorization:'Bearer '+serviceKey};
      const profileUrl=new URL('/rest/v1/profiles',supabaseUrl);
      profileUrl.search=new URLSearchParams({select:'user_id',username:'eq.'+username,limit:'1'}).toString();
      const profileRes=await requestUpstream(profileUrl,{headers:serviceHeaders,signal:AbortSignal.timeout(6000)});
      if (!profileRes.ok) return reply(503,{error:'temporarily_unavailable'});
      const userId=(await profileRes.json())?.[0]?.user_id;
      let email=invalidAddress;
      if (typeof userId==='string'&&uuidPattern.test(userId)) {
        const accountRes=await requestUpstream(new URL('/auth/v1/admin/users/'+userId,supabaseUrl),{headers:serviceHeaders,signal:AbortSignal.timeout(6000)});
        if (accountRes.ok) {
          const account=await accountRes.json();
          if (typeof account?.email==='string'&&account.email) email=account.email;
        } else if (accountRes.status!==404) {
          return reply(503,{error:'temporarily_unavailable'});
        }
      }

      // Use the standard Auth password grant and its rate limits. No admin token
      // minting, public email lookup, user mutation, or request/response logging.
      const loginRes=await requestUpstream(new URL('/auth/v1/token?grant_type=password',supabaseUrl),{
        method:'POST',headers:{apikey:anonKey,'content-type':'application/json'},
        body:JSON.stringify({email,password}),signal:AbortSignal.timeout(10000)
      });
      if (loginRes.status===429) return reply(429,{error:'rate_limited'});
      if (loginRes.status>=500) return reply(503,{error:'temporarily_unavailable'});
      if (!loginRes.ok||email===invalidAddress) return reply(401,{error:'invalid_credentials'});
      const data=await loginRes.json();
      if (typeof data.access_token!=='string'||!data.access_token||typeof data.refresh_token!=='string'||!data.refresh_token) {
        return reply(503,{error:'temporarily_unavailable'});
      }
      return reply(200,{access_token:data.access_token,refresh_token:data.refresh_token});
    } catch {
      return reply(503,{error:'temporarily_unavailable'});
    }
  };
}
