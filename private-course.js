// The course is deliberately not part of the public Pages assets.
export async function readPrivateCourse(client) {
 const {data,error}=await client.from('private_course_assets').select('gzip_base64').eq('id','olympiad-100-v1').maybeSingle();
 if(error)throw error;
 if(!data)return null;
 const bytes=Uint8Array.from(atob(data.gzip_base64),char=>char.charCodeAt(0));
 const plan=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 if(plan.id!=='olympiad-100-v1'||plan.version!==2||!Array.isArray(plan.days)||plan.days.length!==100||!plan.days.every((d,i)=>d.day===i+1))throw new Error('Invalid private course');
 return plan;
}
