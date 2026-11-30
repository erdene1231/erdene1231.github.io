// Shared, DOM-free relationships and statistics. Problem IDs remain unchanged.
export const CHECKS = ['purpose', 'correctness', 'complexity', 'implementation', 'mistakes'];
export function canonicalKey(problem) {
  try {
    const url = new URL(problem.url);
    const match = url.pathname.match(/^\/problemset\/task\/(\d+)\/?$/);
    if (url.hostname === 'cses.fi' && match) return 'cses|' + match[1];
  } catch {}
  return String(problem.source).trim().toLowerCase() + '|' + String(problem.ref).trim().toLowerCase();
}
export function problemReferenceKey(problem){return Number.isSafeInteger(problem.number)&&problem.number>0?String(problem.number):canonicalKey(problem);}
export function normalizeProblemReferences(value,problems){const idx=problemIndex(problems),copy=structuredClone(value);const key=k=>idx.has(String(k))?problemReferenceKey(idx.get(String(k))):k;function walk(v){if(!v||typeof v!=='object')return;if(v.type==='problem')v.problemKey=key(v.problemKey);if(v.learningRelations?.practice)for(const p of v.learningRelations.practice)p.key=key(p.key);if(typeof v._draftRelationsText==='string')try{const r=JSON.parse(v._draftRelationsText);for(const p of r.practice||[])p.key=key(p.key);v._draftRelationsText=JSON.stringify(r,null,2);}catch{}for(const x of Object.values(v))if(x&&typeof x==='object')walk(x);}walk(copy);return copy;}
export function problemIndex(problems) {
  const index = new Map();
  for (const p of problems) { index.set(p.id, p);if(Number.isSafeInteger(p.number)&&p.number>0)index.set(String(p.number),p); if (!index.has(canonicalKey(p))) index.set(canonicalKey(p), p); }
  return index;
}
// Build once per catalog identity; aliases resolve through the same source of truth as dayCompletion.
export function planProblemDays(days, problemsByKey) {
  const daysByProblem = new Map();
  for (const day of days) {
    const ids = new Set();
    for (const key of day.required.concat(day.challenge)) {
      const problem = problemsByKey.get(key);
      if (problem) ids.add(problem.id);
    }
    for (const id of ids) {
      if (!daysByProblem.has(id)) daysByProblem.set(id, []);
      daysByProblem.get(id).push(day.day);
    }
  }
  return daysByProblem;
}
export function resolvePractice(list, problems, prebuiltIndex) {
  const index = prebuiltIndex ?? problemIndex(problems);
  return list.map(row => ({...row, problem: index.get(row.key) || index.get(row.problemId)}));
}
// Sort only the displayed practice panel. Authored links, priorities and
// embedded problem blocks stay intact (and seed-only problems stay read-only).
export function orderedTutorialPractice(rows, seedIndex = new Map()) {
  const sortable = rows.map(row => {
    const p = row.problem ?? seedIndex.get(String(row.key));
    return {row, rating: p?.ratingKind !== 'unrated' && Number.isFinite(p?.rating) ? p.rating : Infinity,
      number: Number.isSafeInteger(p?.number) && p.number > 0 ? p.number : Infinity,
      id: String(p?.id ?? row.key)};
  });
  sortable.sort((a,b) => a.rating - b.rating || a.number - b.number || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return sortable.map(x => x.row);
}
export function tutorialMastery(id, record, practice, progress) {
  const confirmed = CHECKS.every(key => (record?.checks || []).includes(key));
  const priority = practice.filter(row => row.priority);
  return {read: !!record?.viewedAt || (record?.readSections || []).length > 0, confirmed,
    mastered: confirmed && priority.length > 0 && priority.every(row => row.problem && progress[row.problem.id]?.status === 'solved')};
}
export function dayCompletion(day, index, records, progress, checks = []) {
  const required = day.required.map(key => index.get(key));
  const missing = required.some(p => !p), solved = required.filter(p => p && progress[p.id]?.status === 'solved').length;
  const understood = day.completionMode === 'daily-practice'
    ? day.tutorials.every(id => (day.tutorialSections?.[id] || []).length > 0 && day.tutorialSections[id].every(i => (records[id]?.readSections || []).includes(i)))
    : day.tutorials.every(id => CHECKS.every(c => (records[id]?.checks || []).includes(c)));
  return {missing, solved, understood, total: required.length,
    complete: !missing && solved === required.length && understood && day.checklist.every((_, i) => checks.includes(i))};
}
const activityTimeZone = 'Asia/Ulaanbaatar';
const makeDayFormatter = timeZone => new Intl.DateTimeFormat('en-CA', {timeZone, year:'numeric', month:'2-digit', day:'2-digit'});
const activityDayFormatter = makeDayFormatter(activityTimeZone);
export function dateKey(date, timeZone = activityTimeZone) {
  const formatter = timeZone === activityTimeZone ? activityDayFormatter : makeDayFormatter(timeZone);
  const parts = Object.fromEntries(formatter.formatToParts(new Date(date)).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function addDays(key, n) { const d = new Date(key + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function monday(key) { return addDays(key, -(new Date(key + 'T12:00:00Z').getUTCDay() + 6) % 7); }
export function withArchivedProblems(problems, progress) {
  const known=new Set(problems.map(p=>p.id));
  const archived=Object.entries(progress).filter(([id,row])=>!known.has(id)&&['trying','solved'].includes(row.status)).map(([id])=>({id,title:'Идэвхгүй бодлого · '+id,rating:null,ratingKind:'unrated',tags:[],archived:true}));
  return problems.concat(archived);
}
// Stored activity dates are instants. Never use timezone-less, invalid or future dates.
function recordedActivityDay(stamp, today) {
  if (typeof stamp !== 'string') return null;
  const day = /^(\d{4}-\d{2}-\d{2})[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.exec(stamp)?.[1];
  if (!day) return null;
  const calendarDay = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(calendarDay.valueOf()) || calendarDay.toISOString().slice(0,10) !== day) return null;
  const epoch = Date.parse(stamp);
  if (!Number.isFinite(epoch)) return null;
  const key = dateKey(epoch);
  return key <= today ? key : null;
}
export function buildStatistics(problems, progress, dates = {}, today = dateKey(new Date())) {
  const solved = [], trying = [], seen = new Set();
  for (const p of problems) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    const status = progress[p.id]?.status;
    if (status === 'solved') solved.push(p);
    else if (status === 'trying') trying.push(p);
  }
  const activity = new Map(), ratings = new Map(), tags = new Map(); let unknownDate = 0, unrated = 0;
  for (const p of solved) {
    const key = recordedActivityDay(dates[p.id]?.first_solved_at, today);
    if (key) activity.set(key, (activity.get(key) || 0) + 1); else unknownDate++;
    if (Number.isFinite(p.rating) && p.ratingKind !== 'unrated') { const key = p.ratingKind + '|' + p.rating; ratings.set(key, (ratings.get(key) || 0) + 1); } else unrated++;
    for (const tag of new Set(p.tags || [])) tags.set(tag, (tags.get(tag) || 0) + 1);
  }
  const keys = [...activity.keys()].sort(); let longest = 0, run = 0, previous;
  for (const key of keys) { run = previous === addDays(key, -1) ? run + 1 : 1; longest = Math.max(longest, run); previous = key; }
  let current = 0, key = activity.has(today) ? today : addDays(today, -1);
  while (activity.has(key)) { current++; key = addDays(key, -1); }
  const within = n => keys.filter(k => k >= addDays(today, 1-n) && k <= today).reduce((sum,k) => sum + activity.get(k), 0);
  return {solved, trying, activity, ratings, tags, unrated, unknownDate, today, current, longest, last7: within(7), last30: within(30), last365: within(365)};
}
export function weekStatistics(stats, dates, start) {
  const end = addDays(start, 7), today = stats.today ?? dateKey(new Date());
  const inWeek = stamp => { const day = recordedActivityDay(stamp, today); return day !== null && day >= start && day < end; };
  const solved = stats.solved.filter(p => inWeek(dates[p.id]?.first_solved_at));
  const attempted = [...stats.solved, ...stats.trying].filter(p => inWeek(dates[p.id]?.first_attempted_at));
  const rated = solved.filter(p => Number.isFinite(p.rating) && p.ratingKind !== 'unrated');
  return {solved, attempted, highest: rated.length ? Math.max(...rated.map(p => p.rating)) : null,
    average: rated.length ? Math.round(rated.reduce((sum,p) => sum + p.rating, 0) / rated.length) : null};
}
export function validateRelations(value, topicId, topics, problems, prebuiltIndex) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Relationship object шаардлагатай.');
  const ids = new Set(topics.map(t => t.id)), index = prebuiltIndex ?? problemIndex(problems), stages = ['Warm-up','Standard','Observation','Application','Challenge','Olympiad extension'];
  const checkId = id => { if (id === topicId || !ids.has(id)) throw new Error('Published tutorial ID-гаа шалгана уу: ' + id); };
  if (!Array.isArray(value.variants) || value.variants.length > 20 || !Array.isArray(value.practice) || value.practice.length > 30) throw new Error('Variants 0–20, practice 0–30 байна.');
  for (const v of value.variants) { checkId(v.tutorialId); for (const field of ['description','descriptionEn']) if (v[field]!==undefined&&(typeof v[field] !== 'string' || v[field].length > 1000)) throw new Error('Variant-ийн хоёр хэлний тайлбар шаардлагатай.'); }
  if (value.next) checkId(value.next);
  const seen = new Set();
  for (const row of value.practice) { if (!index.has(row.key) || seen.has(row.key)) throw new Error('Practice key байхгүй эсвэл давхардсан: ' + row.key); seen.add(row.key); if (!stages.includes(row.stage) || typeof row.priority !== 'boolean') throw new Error('Practice stage / priority буруу.'); if (row.reason!==undefined&&(typeof row.reason !== 'string' || row.reason.length > 1000)) throw new Error('Priority сонголтын үндэслэл шаардлагатай.'); }
  return {variants:value.variants.map(v => ({tutorialId:v.tutorialId,description:(v.description||'').trim(),descriptionEn:(v.descriptionEn||'').trim()})), next:value.next || null,
    practice:value.practice.map(row => ({key:row.key,stage:row.stage,priority:row.priority,reason:row.priority ? (row.reason||'').trim() : ''}))};
}
export function stableStringify(value) { if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']'; if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stableStringify(value[key])).join(',') + '}'; return JSON.stringify(value); }
export async function bodyHash(value) { const result = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stableStringify(value))); return [...new Uint8Array(result)].map(x => x.toString(16).padStart(2,'0')).join(''); }
let contentPromise;
export function loadLearningContent() {
  return contentPromise ??= Promise.all(['curriculum.json','study-plan.json','tutorial-editions.json','learning-problems.json'].map(async name => { const resource=name==='study-plan.json'&&globalThis.THINK_CP_CONFIG?.course100Version!==2?'audit/course100-v2/legacy-plan.json':name; const response = await fetch('./' + resource + (name==='curriculum.json'?'?v=95':name==='study-plan.json'?'?v=95':'?v=23')); if (!response.ok) throw new Error('Сургалтын агуулга ачаалсангүй.'); return response.json(); })).then(([curriculum,plan,editions,catalog]) => {if(!Array.isArray(curriculum.order)||!curriculum.lessons||!Array.isArray(plan.days)||plan.days.length!==100||!editions.editions||!Array.isArray(catalog.problems))throw new Error('Сургалтын агуулгын бүтэц буруу байна.');return {curriculum,plan,editions,catalog};});
}
