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
import {problemMaxScore} from './problem-score-limits.js?v=1';
export const MAX_PROGRESS_SCORE=100;
export const PROGRESS_SCORE_CAP=1e9;
const validPointValue=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=PROGRESS_SCORE_CAP&&Number(value.toFixed(2))===value;
export function progressMaxScore(problemId){return problemMaxScore(problemId);}
export function parseProgressScore(raw,limit=PROGRESS_SCORE_CAP){
  const text=String(raw??'').trim();
  if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text))return null;
  const n=Number(text);return validPointValue(n)&&n<=limit?n:null;
}
export function personalScorePatch(_value,score){return {score};}
export function progressScore(value,problemId){
  const max=progressMaxScore(problemId);
  if(validPointValue(value?.score))return Math.min(value.score,max);
  if(value?.status==='solved')return max;
  return null;
}
export function cleanProgress(value,problemId) {
  const max=progressMaxScore(problemId);
  if(!value||!['new','trying','solved'].includes(value.status)||typeof value.notes!=='string'||value.notes.length>5000)throw new Error('Progress-ийн бүтэц буруу байна.');
  if(value.score!=null&&!validPointValue(value.score))throw new Error('Progress-ийн оноо буруу байна.');
  const score=progressScore(value,problemId);
  const status=score!==null?(score>=max?'solved':'trying'):value.status;
  return {status,notes:value.notes,...(score===null?{}:{score})};
}
export function updateProgress(value,patch,problemId) {
  const max=progressMaxScore(problemId);
  const next={...value,...patch};
  if(Object.hasOwn(patch,'score')){
    const score=patch.score;
    if(score!==null&&(!validPointValue(score)||score>max))throw new Error('Progress-ийн оноо буруу байна.');
    return cleanProgress({...next,status:score!==null?(score>=max?'solved':'trying'):value.status==='new'?'new':'trying'},problemId);
  }
  if(!Object.hasOwn(patch,'status'))return cleanProgress(next,problemId);
  if(patch.status==='solved')return cleanProgress({...next,score:max},problemId);
  return cleanProgress({...next,score:patch.status==='trying'&&value.status==='trying'?progressScore(value,problemId):null},problemId);
}
export function parseCurrentBackup(value,ids) {
  if(![1,2,3].includes(value?.version)||!value.progress||typeof value.progress!=='object'||Array.isArray(value.progress))throw new Error('Think CP-ийн progress файл сонгоно уу.');
  const out={};for(const[id,e]of Object.entries(value.progress)){if(!ids.has(id)||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(id)||['constructor','prototype'].includes(id))throw new Error('Танихгүй бодлогын ID: '+id);out[id]=cleanProgress(e,id);}return out;
}
export function progressRows(userId,progress,activity={}) {
  return Object.entries(progress).map(([problem_id,e])=>{
    const {status,notes}=cleanProgress(e,problem_id);return {user_id:userId,problem_id,status,notes,score:progressScore(e,problem_id),max_score:progressMaxScore(problem_id),record_activity:Boolean(activity[problem_id])};
  });
}
