// Public tutorial reads share the application's current Supabase session.
// The PostgREST builder owns the header for this one request.
async function canonicalRead(query){
 const request=query();
 if(typeof request.setHeader!=='function')return request;
 const response=await request.setHeader('x-erdene-tutorial-reader','canonical-v1');
 // Browsers hide a rejected CORS preflight behind a fetch network error.
 // Retry only this public read, once, with the same client and arguments.
 if(response.status===0&&/^TypeError: (Failed to fetch|Load failed|NetworkError|fetch failed|Network request failed)/i.test(response.error?.message??''))return query();
 return response;
}

export function getPublicTutorials(client){
 return canonicalRead(()=>client.rpc('get_tutorials'));
}
export function getPublishedTutorial(client,id){
 return canonicalRead(()=>client.rpc('get_published_tutorial',{p_id:id}));
}
