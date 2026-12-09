// The course is deliberately not part of the public Pages assets.
async function readPrivateAsset(client,id) {
 const {data,error}=await client.from('private_course_assets').select('gzip_base64').eq('id',id).maybeSingle();
 if(error)throw error;
 if(!data)return null;
 const bytes=Uint8Array.from(atob(data.gzip_base64),char=>char.charCodeAt(0));
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}

export async function readPrivateCourse(client) {
 const plan=await readPrivateAsset(client,'olympiad-100-v1');
 if(!plan)return null;
 if(plan.id!=='olympiad-100-v1'||plan.version!==2||!Array.isArray(plan.days)||plan.days.length!==100||!plan.days.every((d,i)=>d.day===i+1))throw new Error('Invalid private course');
 return plan;
}

export async function readPrivateRoadmap(client) {
 const value=await readPrivateAsset(client,'advanced-ioi-v1');
 if(!value)return null;
 const bilingual=pair=>Array.isArray(pair)&&pair.length===2&&pair.every(x=>typeof x==='string'&&x.length>0);
 const ids=xs=>Array.isArray(xs)&&xs.every(x=>typeof x==='string'&&x.length>0);
 if(value.id!=='advanced-ioi-v1'||value.version!==1||!['intro','instructions','debrief'].every(key=>bilingual(value[key]))||!Array.isArray(value.tracks)||!value.tracks.length||!value.tracks.every(track=>track&&typeof track.id==='string'&&['title','goal','checkpoint'].every(key=>bilingual(track[key]))&&['prerequisites','lessons','practice'].every(key=>ids(track[key]))))throw new Error('Invalid private roadmap');
 return value;
}
