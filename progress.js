export const EMPTY = {status:'new', hints:0, notes:''};
export function cleanEntry(value) {
  if (!value || !['new','trying','solved'].includes(value.status) || !Number.isInteger(value.hints) || value.hints < 0 || value.hints > 3 || typeof value.notes !== 'string' || value.notes.length > 5000) throw new Error('Progress-ийн бүтэц буруу байна.');
  return {status:value.status,hints:value.hints,notes:value.notes};
}
export function parseBackup(value, ids) {
  if (value?.version !== 1 || !value.progress || Array.isArray(value.progress) || typeof value.progress !== 'object') throw new Error('Think CP-ийн progress файл сонгоно уу.');
  const result = {};
  for (const [id, entry] of Object.entries(value.progress)) {
    if (!ids.has(id)) throw new Error('Танихгүй бодлогын ID: '+id);
    result[id] = cleanEntry(entry);
  }
  return result;
}

// Current progress excludes hint history. Legacy parsers above remain available
// only for compatibility; the application reads/writes this projection instead.
export const CURRENT_EMPTY = {status:'new',notes:''};
export const MAX_PROGRESS_SCORE=100;
export const PROGRESS_SCORE_CAP=1e9;
const validPointValue=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=PROGRESS_SCORE_CAP&&Number(value.toFixed(2))===value;
const validMax=value=>validPointValue(value)&&value>0;
const validScore=(value,max)=>validPointValue(value)&&value<=max;
export function progressMaxScore(value){
  return validMax(value?.max_score)?value.max_score:MAX_PROGRESS_SCORE;
}
export function parseProgressScore(raw,max=MAX_PROGRESS_SCORE){
  const text=String(raw??'').trim();
  if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text))return null;
  const n=Number(text);return validMax(max)&&validScore(n,max)?n:null;
}
export function personalScorePatch(value,score){
  return score===null?{score}:{score,max_score:Math.max(progressMaxScore(value),score)};
}
export function progressScore(value){
  const max=progressMaxScore(value);
  if(value?.status==='solved')return max;
  return value?.status==='trying'&&validScore(value.score,max)&&value.score<max?value.score:null;
}
export function cleanProgress(value) {
  if(!value||!['new','trying','solved'].includes(value.status)||typeof value.notes!=='string'||value.notes.length>5000)throw new Error('Progress-ийн бүтэц буруу байна.');
  if(value.max_score!=null&&!validMax(value.max_score))throw new Error('Progress-ийн дээд оноо буруу байна.');
  const max=progressMaxScore(value);
  if(value.score!=null&&!validScore(value.score,max))throw new Error('Progress-ийн оноо буруу байна.');
  const {status,notes}=value,score=progressScore(value);
  return {status,notes,...(score===null?{}:{score}),...(max===MAX_PROGRESS_SCORE?{}:{max_score:max})};
}
export function updateProgress(value,patch) {
  const next={...value,...patch},max=progressMaxScore(next);
  if(Object.hasOwn(patch,'score')){
    const score=patch.score;
    if(score!==null&&!validScore(score,max))throw new Error('Progress-ийн оноо буруу байна.');
    return cleanProgress({...next,status:score===max?'solved':score!==null||value.status!=='new'?'trying':'new'});
  }
  if(!Object.hasOwn(patch,'status')){
    if(max!==progressMaxScore(value)) {
      if(next.status==='solved')next.score=max;
      else if(next.status==='trying'&&next.score!=null&&next.score>=max){next.status='solved';next.score=max;}
    }
    return cleanProgress(next);
  }
  // Leaving solved drops its implicit full score; same-status or note edits preserve partial credit.
  return cleanProgress({...next,score:patch.status==='trying'&&value.status==='trying'?progressScore(value):null});
}
export function parseCurrentBackup(value,ids) {
  if(![1,2,3].includes(value?.version)||!value.progress||typeof value.progress!=='object'||Array.isArray(value.progress))throw new Error('Think CP-ийн progress файл сонгоно уу.');
  const out={};for(const[id,e]of Object.entries(value.progress)){if(!ids.has(id)||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(id)||['constructor','prototype'].includes(id))throw new Error('Танихгүй бодлогын ID: '+id);out[id]=cleanProgress(e);}return out;
}
export function progressRows(userId,progress,activity={}) {
  return Object.entries(progress).map(([problem_id,e])=>{
    const {status,notes}=cleanProgress(e);return {user_id:userId,problem_id,status,notes,score:progressScore(e),max_score:progressMaxScore(e),record_activity:Boolean(activity[problem_id])};
  });
}
