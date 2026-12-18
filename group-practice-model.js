export const MAX_TASKS=30;
export const MAX_SCORE=1_000_000_000;

export function parseScore(value, max=MAX_SCORE, allowZero=true){
 const raw=String(value??'').trim();
 if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw))return null;
 const n=Number(raw);
 return Number.isFinite(n)&&n<=(max??MAX_SCORE)&&(allowZero?n>=0:n>0)?n:null;
}

export function shuffleProblems(problems, random=Math.random){
 const items=[...problems];
 for(let i=items.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}
 // A click should visibly change the order when possible.
 if(items.length>1&&items.every((item,i)=>item===problems[i]))items.push(items.shift());
 return items;
}

export function standings(members,tasks){
 const points=x=>Math.round(x*100);
 const active=new Set(tasks.map(t=>t.id));
 const rows=members.map(m=>({...m,totalCents:Object.entries(m.scores||{}).reduce((sum,[id,score])=>sum+(active.has(id)?points(Number(score)):0),0)}));
 rows.sort((a,b)=>b.totalCents-a.totalCents||String(a.name??a.username??'').localeCompare(String(b.name??b.username??''),'mn')||a.id.localeCompare(b.id));
 let rank=0;
 return rows.map((row,i)=>{if(!i||row.totalCents!==rows[i-1].totalCents)rank=i+1;return {...row,rank,total:row.totalCents/100};});
}

export function canSortSavedSet(groupId, doc, groupAdmin) {
 return groupAdmin === true && !!groupId && doc?.set?.group_id === groupId &&
  typeof doc.set.id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(doc.set.id) &&
  Number.isSafeInteger(doc.set.revision) && doc.set.revision > 0;
}

export function practiceRating(problem) {
 const rating=problem?.rating;
 return problem?.ratingKind==='unrated'||!Number.isFinite(rating)?null:rating;
}

export function restorePracticeOrder(tasks, originalIds) {
 const rows=new Map(tasks.map(task=>[task.id,task]));
 const restored=[];
 for(const id of originalIds) if(rows.has(id)){restored.push(rows.get(id));rows.delete(id);}
 return [...restored,...rows.values()];
}

export function sortPracticeTasks(tasks, mode, getRating) {
 const direction=mode==='asc'?1:mode==='desc'?-1:0;
 if(!direction)return [...tasks];
 return tasks.map((task,i)=>({task,i,n:getRating(task)})).sort((a,b)=>{
  if(a.n===b.n)return a.i-b.i;
  if(a.n==null)return 1;
  if(b.n==null)return -1;
  return direction*(a.n-b.n);
 }).map(row=>row.task);
}
