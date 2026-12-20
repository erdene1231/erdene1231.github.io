import {priorityLevel,priorityRank,isHighPriority} from './priority.js?v=52';
export function ratingLabel(problem) {
  return problem.ratingKind==='unrated'||!Number.isFinite(problem.rating)?'Unrated':(problem.ratingKind==='estimated'?'≈ ':'')+problem.rating;
}
export function difficultyLabel(problem,lang='mn') {
  if(!Number.isFinite(problem.rating))return lang==='en'?'Unrated':'Түвшин тогтоогоогүй';
  const key=problem.difficultyCategory|| (problem.rating<=1100?'foundation':problem.rating<=1500?'standard':problem.rating<=1800?'observation':problem.rating<=2200?'challenge':'olympiad');
  const names={foundation:['Суурь','Foundation'],standard:['Стандарт','Standard'],observation:['Дунд шат','Intermediate'],challenge:['Ахисан шат','Advanced'],olympiad:['Олимпиадын түвшин','Olympiad']};
  return (names[key]||[key,key])[lang==='en'?1:0];
}
export function getTags(problems) {
  return [...new Set(problems.flatMap(p=>p.tags))].sort((a,b)=>a.localeCompare(b));
}
// Keep the applied search separate from the input so other controls can
// render without accidentally applying a query that is still being typed.
export function bindCatalogQuery(input,onCommit){
  let value=input.value,draft=value,timer=null,composing=false;
  function cancel(){if(timer!==null){clearTimeout(timer);timer=null;}}
  function schedule(force=false){
    const next=input.value;
    if(!force&&draft===next)return;
    draft=next;cancel();
    if(draft!==value)timer=setTimeout(()=>{
      timer=null;value=draft;onCommit();
    },500);
  }
  const onInput=event=>{if(!composing&&!event.isComposing)schedule();};
  const onStart=()=>{composing=true;cancel();};
  const onEnd=()=>{composing=false;schedule(true);};
  input.addEventListener('input',onInput);
  input.addEventListener('compositionstart',onStart);
  input.addEventListener('compositionend',onEnd);
  return {
    get value(){return value;},
    reset(){cancel();composing=false;value=draft=input.value;},
    destroy(){
      cancel();
      input.removeEventListener('input',onInput);
      input.removeEventListener('compositionstart',onStart);
      input.removeEventListener('compositionend',onEnd);
    }
  };
}
export function filterProblems(problems, progress, filters, personalStatus) {
  // OR within a facet, AND between facets. Scalars support older callers.
  const choices=v=>(Array.isArray(v)?v:[v]).filter(x=>typeof x==='string'&&x);
  const sources=new Set(choices(filters.sources??filters.source).map(s=>s.toLowerCase()));
  const tags=choices(filters.tags??filters.tag);
  const statuses=new Set(choices(filters.statuses??filters.status).filter(s=>s!=='hinted'));
  const priorities=new Set(choices(filters.priorities??filters.priorityLevel));
  const words=(filters.query||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const numbers=[],terms=[];
  for(const word of words){if(/^#[0-9]+$/.test(word))numbers.push(Number(word.slice(1)));else terms.push(word);}
  function matchesQuery(p){
    if(numbers.some(n=>n!==Number(p.number)))return false;
    if(!terms.length)return true;
    const padded=String(p.number).padStart(3,'0');
    const text=[p.title,p.source,p.ref,p.sourceId,p.sourceCategory,p.id,p.number,'#'+p.number,padded,'#'+padded].join(' ').toLowerCase();
    return terms.every(word=>text.includes(word));
  }
  const band=filters.ratingBand?filters.ratingBand.split('-').map(Number):null;
  const min=filters.minRating==null||filters.minRating===''?null:Number(filters.minRating),max=filters.maxRating==null||filters.maxRating===''?null:Number(filters.maxRating);
  if((min!==null&&(!Number.isInteger(min)||min<0||min>4000))||(max!==null&&(!Number.isInteger(max)||max<0||max>4000))||(min!==null&&max!==null&&min>max))return [];
  const result=problems.filter(p=>{
    const e=progress[p.id]||{status:'new'};
    return (!filters.pack||p.pack===filters.pack)
      &&(!sources.size||sources.has(p.source.toLowerCase()))
      &&(!tags.length||(filters.requireAllTags?tags.every(t=>p.tags.includes(t)):tags.some(t=>p.tags.includes(t))))
      &&(!priorities.size||priorities.has(priorityLevel(p)))
      &&(!filters.priorityOnly||isHighPriority(p))
      &&(!band||(Number.isFinite(p.rating)&&p.rating>=band[0]&&p.rating<=band[1]))
      &&(min===null||(Number.isFinite(p.rating)&&p.rating>=min))&&(max===null||(Number.isFinite(p.rating)&&p.rating<=max))
      &&(!statuses.size||statuses.has(personalStatus?.(p.id,e.status)??e.status)||e.status==='solved'&&statuses.has('solved'))
      &&matchesQuery(p);
  });
  return result.sort((a,b)=>{
    if(filters.sort==='number-asc')return a.number-b.number;
    if(filters.sort==='title')return a.title.localeCompare(b.title)||a.id.localeCompare(b.id);
    if(filters.sort==='priority'&&priorityRank(a)!==priorityRank(b))return priorityRank(b)-priorityRank(a);
    return (filters.sort==='rating-desc'?(b.rating??-1)-(a.rating??-1):(a.rating??Infinity)-(b.rating??Infinity))||a.title.localeCompare(b.title)||a.id.localeCompare(b.id);
  });
}
