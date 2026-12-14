import {problemSharePath} from './problem-links.js?v=2';
import {dateKey} from './learning-model.js?v=146';
import {validActivityDay} from './profile-progress.js?v=120';
import {problemMaxScore} from './problem-score-limits.js?v=1';
const datedToday=(stamp,today)=>typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))&&dateKey(stamp)===today;
export function todayProblemItems(rows,problems,today,base){
 const catalog=new Map(problems.map(p=>[String(p.id),p])),seen=new Set(),items=[];
 for(const row of rows){const id=String(row.problem_id);if(seen.has(id)||row.status!=='solved'||!datedToday(row.first_solved_at,today))continue;seen.add(id);const p=catalog.get(id),url=base+'#problem/'+encodeURIComponent(id);items.push({id,title:p?.title,url,aliases:p?.url?[p.url]:[],line:(p?.title||'Бодлого '+id)+' — '+url});}return items;
}
export function todayTutorialItems(records,tutorials,today,base){
 const titles=new Map(tutorials.map(row=>{const t=row.body||row;return[String(t.id),t.title];})),items=[],seen=new Set();
 for(const row of records){if(row.kind!=='tutorial'||seen.has(String(row.key)))continue;const r=row.value||{},days=Array.isArray(r.viewedDays)?r.viewedDays:[];if(!datedToday(r.viewedAt,today)&&!datedToday(r.completedAt,today)&&!days.some(day=>validActivityDay(day)&&day===today))continue;const id=String(row.key);seen.add(id);const url=base+'#tutorial/'+encodeURIComponent(id);items.push({id,url,aliases:[],line:(titles.get(id)||'Хичээл '+id)+' — '+url});}return items;
}
const rawUrls=value=>value.match(/https?:\/\/[^\s<>]+|#(?:problem|tutorial)\/[^\s<>]+/g)||[];
function reportIdentity(raw){
 try{
  const u=new URL(raw,'https://erdeneclub.com/');
  if(/^#(?:problem|tutorial)\/[^/]+\/?$/.test(u.hash))return decodeURIComponent(u.hash.replace(/\/$/,''));
  if(u.hostname==='erdeneclub.com'&&/^\/problem\/[^/]+\/?$/.test(u.pathname))return '#problem/'+decodeURIComponent(u.pathname.split('/')[2]);
 }catch{}
 return raw;
}
const titleKey=title=>title.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
export function appendActivity(text,items,maxLength){
 const urls=new Set(rawUrls(text).flatMap(url=>[url,reportIdentity(url)])),add=[];
 const lines=new Set(text.split(/\r?\n/).flatMap(raw=>{
  const line=titleKey(raw.replace(/https?:\/\/[^\s<>]+/g,'').replace(/\s+[—–·-]\s*$/,''));
  return [line,line.replace(/^#\d+\s*[·:—–-]\s*/,''),line.split(/\s+[—–]\s+/).at(-1)];
 }));
 for(const item of items){
  const identity=reportIdentity(item.url);
  const title=item.title?titleKey(item.title):null;
  if(urls.has(item.url)||urls.has(identity)||item.aliases.some(url=>urls.has(url))||(title&&lines.has(title)))continue;
  add.push(item.line);urls.add(item.url);urls.add(identity);if(title)lines.add(title);
 }
 const value=add.length?text+(text&&!text.endsWith('\n')?'\n':'')+add.join('\n'):text;
 if(value.length>maxLength)throw new Error('Талбарын урт хэтрэх тул юу ч нэмээгүй. Жагсаалтаа богиносгоод дахин оролдоорой.');
 return {value,added:add.length};
}

export function practiceReportRows(rows,items,problems,origin){
 const catalog=new Map(problems.map(p=>[p.id,p])),byMemberDay=new Map();
 for(const item of items){
  const key=item.user_id+':'+item.day,p=catalog.get(item.problem_id),url=new URL(problemSharePath(item.problem_id),origin).href;
  const title=item.title||p?.title||item.problem_id;
  const partial=item.partial_score,max=item.max_score??problemMaxScore(item.problem_id);
  const hasPartial=typeof partial==='number'&&Number.isFinite(partial)&&partial>=0&&partial<max;
  const line={id:item.problem_id,title,url,aliases:p?.url?[p.url]:[],line:title+' — '+url,partial:hasPartial?partial:null,max};
  if(!byMemberDay.has(key))byMemberDay.set(key,[]);
  byMemberDay.get(key).push(line);
 }
 return rows.map(row=>{
  const list=byMemberDay.get(row.user_id+':'+row.report_date)||[];
  const full=list.filter(item=>item.partial===null);
  const solvedIds=new Set(full.map(item=>item.id));
  const partials=new Map(list.filter(item=>item.partial!==null&&!solvedIds.has(item.id)).map(item=>[item.id,item]));
  const manual=row.solved_problems||'',add=appendActivity(manual,full,Infinity);
  const partialLines=[...partials.values()].map(item=>item.title+' — '+item.partial+'/'+item.max+' · '+item.url);
  return {...row,practice_solved_count:add.added,display_solved_problems:add.value,
   practice_partial_count:partialLines.length,display_partial_problems:partialLines.join('\n')};
 });
}

export async function loadOwnerActivity(client,table,fields,actor){
 const rows=[];
 for(let start=0;start<10000;start+=500){let query=client.from(table).select(fields).eq('user_id',actor);if(table==='learning_records')query=query.eq('kind','tutorial');const result=await query.order(table==='progress'?'problem_id':'key').range(start,start+499);if(result.error)throw result.error;if(!Array.isArray(result.data))throw new Error('Өдрийн үйлдлийн жагсаалт бүрэн бус байна.');rows.push(...result.data);if(result.data.length<500)return rows;}
 throw new Error('Өдрийн үйлдлийн жагсаалт хэт урт байна. Юу ч нэмээгүй.');
}
