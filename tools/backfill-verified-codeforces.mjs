// Trusted one-owner operation, not a public route or a bulk publisher.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected in the shell only.
import {syncVerifiedCodeforces} from '../supabase/functions/verify-judge-account/codeforces-sync.mjs';
const [, , owner, ...rest] = process.argv;
const origin = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (rest.length || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(owner||'') ||
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(origin||'') || !key) {
  console.error('Requires exactly one authorized user UUID, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(2);
}
const db = async (path, method, body) => {
  const response = await fetch(origin + '/rest/v1/' + path, {
    method, body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000), redirect: 'error',
    headers: {apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},
  });
  if (!response.ok) throw Error('database');
  return response.json();
};
try {
  const result = await syncVerifiedCodeforces(db,owner,{ifStale:true});
  // Never print handles, upstream keys, the user's UUID, or the credential.
  if (result.status === 'synced') console.log(JSON.stringify({status:result.status,matched:Object.keys(result.solves).length}));
  else console.log(JSON.stringify({status:result.status}));
  if (!['synced','current'].includes(result.status)) process.exitCode = 1;
} catch {
  console.error('Sync failed before a trusted snapshot could be published.');
  process.exitCode = 1;
}
