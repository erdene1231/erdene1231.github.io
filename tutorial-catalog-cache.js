// Display-only index of published tutorials: no lesson bodies, editor state,
// progress, account information, or media URLs are stored.
const KEY = 'erdene:public-tutorial-index-v1';
const TTL = 7 * 86400000, MAX = 240 * 1024, ID = /^[a-z0-9-]{1,128}$/;
const clip = (v,n) => typeof v === 'string' ? v.slice(0,n) : '';
export function projectTutorialIndex(topics, minutes) {
  return topics.filter(t=>t.published!==false && ID.test(t.id)).map(t=>{
    const en=t.translations?.en;
    return {
      id:t.id, title:clip(t.title,180), summary:clip(t.summary,360),
      aliases:clip(t.aliases,350), category:clip(t.category,80), levelKey:clip(t.levelKey,32),
      priority:t.priority===true, priorityLevel:clip(t.priorityLevel,16),
      prerequisiteIds:(t.prerequisiteIds||[]).filter(id=>ID.test(id)).slice(0,60),
      minutes:minutes(t.sections), hasLesson:!!t.sections.length,
      translations:en?{en:{title:clip(en.title,180),summary:clip(en.summary,360),minutes:minutes(en.sections),hasLesson:!!en.sections.length}}:{},
    };
  });
}
export function readTutorialIndex(now=Date.now(), storage) {
  try{
    const raw=(storage??globalThis.localStorage).getItem(KEY);
    if(!raw||raw.length>MAX)return null;
    const {saved,rows}=JSON.parse(raw);
    if(!Number.isFinite(saved)||saved>now||now-saved>TTL||!Array.isArray(rows)||rows.length>1000||
       rows.some(r=>!ID.test(r?.id??'')||typeof r.title!=='string'||!Array.isArray(r.prerequisiteIds)))return null;
    return rows.map(r=>({...r,searchText:JSON.stringify(r).toLowerCase()}));
  }catch{return null;}
}
export function writeTutorialIndex(rows,now=Date.now(),storage) {
  try{
    const target=storage??globalThis.localStorage, serialized=JSON.stringify({saved:now,rows});
    if(serialized.length<=MAX)target.setItem(KEY,serialized);
    else target.removeItem(KEY);
  }catch{}
}
export function clearTutorialIndex(storage) {
  try{(storage??globalThis.localStorage).removeItem(KEY);}catch{}
}
