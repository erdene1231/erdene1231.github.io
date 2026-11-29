// Pure profile metrics; no persistence or access changes.
export function ratingColor(rating){
 if(rating<1200)return'grey';if(rating<1400)return'green';if(rating<1600)return'cyan';if(rating<1900)return'blue';if(rating<2100)return'magenta';if(rating<2400)return'orange';if(rating<3000)return'red';return'black';
}
export function ratingColumns(stats){
 const groups=new Map();let unknown=stats.unrated||0;
 for(const[key,count]of stats.ratings){const[kind,raw]=key.split('|'),rating=Number(raw);if(!Number.isFinite(rating)||rating<0){unknown+=count;continue;}const bucket=rating<800?700:Math.floor(rating/100)*100,row=groups.get(bucket)||{rating:bucket,official:0,estimated:0,total:0};row[kind==='official'?'official':'estimated']+=count;row.total+=count;groups.set(bucket,row);}
 if(!groups.size)return{columns:[],unknown,max:1};const first=groups.has(700)?700:800,last=Math.max(...groups.keys()),columns=[];
 for(let rating=first;rating<=last;rating+=100){const row=groups.get(rating)||{rating,official:0,estimated:0,total:0};columns.push({...row,label:rating===700?'<800':String(rating),range:rating===700?'800-аас доош':rating+'–'+(rating+99),color:ratingColor(rating)});}
 return{columns,unknown,max:Math.max(1,...columns.map(row=>row.total))};
}
export function highestSolvedProblem(week){return week.solved.filter(p=>Number.isFinite(p.rating)&&p.rating>=0&&p.ratingKind!=='unrated').reduce((best,p)=>!best||p.rating>best.rating?p:best,null);}
export function validActivityDay(day){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
 const stamp=Date.parse(day+'T00:00:00Z');return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===day;
}
export function weeklyTutorialActivity(records,start,end,dateKey){
 const viewed=[],completed=[];let unknownRead=0;
 const within=stamp=>typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))&&dateKey(stamp)>=start&&dateKey(stamp)<end;
 for(const[id,value]of Object.entries(records||{})){
  const r=value&&typeof value==='object'?value:{},days=Array.isArray(r.viewedDays)?r.viewedDays.filter(validActivityDay):[];
  if(within(r.viewedAt)||days.some(day=>day>=start&&day<end))viewed.push(id);
  if(within(r.completedAt))completed.push(id);
  if(Array.isArray(r.readSections)&&r.readSections.length&&!Number.isFinite(Date.parse(r.viewedAt))&&!days.length)unknownRead++;
 }
 return{viewed,completed,unknownRead};
}
export function averageSolvedRating(week){
 const rated=week.solved.filter(p=>Number.isFinite(p.rating)&&p.rating>=0&&p.ratingKind!=='unrated');return rated.length?Math.round(rated.reduce((sum,p)=>sum+p.rating,0)/rated.length):null;
}

// Date-only arithmetic: input dates already use the site's Ulaanbaatar day.
const shiftActivityDay=(day,days)=>new Date(Date.parse(day+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
export function activityWindow(activity,today,period,year){
 const dated=new Map(),years=new Set();
 let allSolved=0;
 for(const [date,count] of activity){
  if(!validActivityDay(date)||date>today||!Number.isSafeInteger(count)||count<1)continue;
  dated.set(date,count);years.add(date.slice(0,4));allSolved+=count;
 }
 const yearOptions=[...years].sort().reverse();
 const selectedYear=yearOptions.includes(year)?year:yearOptions[0]||today.slice(0,4);
 const end=period==='all'&&selectedYear!==today.slice(0,4)?selectedYear+'-12-31':today;
 const start=period==='all'?selectedYear+'-01-01':shiftActivityDay(today,1-([7,30,365].includes(Number(period))?Number(period):365));
 const days=[];let visibleSolved=0;
 for(let date=start;date<=end;date=shiftActivityDay(date,1)){
  const count=dated.get(date)||0;days.push({date,count});visibleSolved+=count;if(date===end)break;
 }
 return {days,start,end,yearOptions,selectedYear,visibleSolved,total:period==='all'?allSolved:visibleSolved};
}
